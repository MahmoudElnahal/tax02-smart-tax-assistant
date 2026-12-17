import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { InvestorWorkspace, type PendingAttachment } from './components/InvestorWorkspace.tsx';
import { OfficerInbox } from './components/OfficerInbox.tsx';
import { SplashScreen } from './components/SplashScreen.tsx';
import { TopNav } from './components/TopNav.tsx';
import {
  buildDeterministicFollowUps,
  createEmptyCaseFacts,
  detectLanguageHeuristic,
  evaluateTaxCase,
  getRuleFullText,
  getTopicLabelAr,
} from './engine/rules.ts';
import { SEED_ANALYTICS, SEED_REFERRALS } from './engine/seedData.ts';
import type {
  CaseAnalyticsRecord,
  CaseFacts,
  ChatMessage,
  PipelineStepStatus,
  ReferralCard,
  ThemeMode,
  UserRole,
} from './engine/types.ts';

const STORAGE_KEYS = {
  theme: 'tax02_theme',
  referrals: 'tax02_referrals_v1',
  analytics: 'tax02_analytics_v1',
};

function generateCaseId(): string {
  return `CASE-2026-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateReferralId(): string {
  return `REF-2026-${Math.floor(200 + Math.random() * 799)}`;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });

  const [role, setRole] = useState<UserRole>('investor');
  const [caseId, setCaseId] = useState<string>(() => generateCaseId());
  const [facts, setFacts] = useState<CaseFacts>(() => createEmptyCaseFacts());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [hadPiiWarning, setHadPiiWarning] = useState(false);

  const [referrals, setReferrals] = useState<ReferralCard[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.referrals);
      if (saved) return JSON.parse(saved) as ReferralCard[];
    } catch {
      // ignore invalid storage
    }
    return SEED_REFERRALS;
  });

  const [analytics, setAnalytics] = useState<CaseAnalyticsRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.analytics);
      if (saved) return JSON.parse(saved) as CaseAnalyticsRecord[];
    } catch {
      // ignore invalid storage
    }
    return SEED_ANALYTICS;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.referrals, JSON.stringify(referrals));
  }, [referrals]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.analytics, JSON.stringify(analytics));
  }, [analytics]);

  const handleStartFromSplash = (selectedRole: UserRole = 'investor') => {
    setRole(selectedRole);
    setShowSplash(false);
  };

  const handleNewCase = () => {
    setCaseId(generateCaseId());
    setFacts(createEmptyCaseFacts());
    setMessages([]);
    setErrorBanner(null);
    setHadPiiWarning(false);
  };

  const handleSendMessage = async (
    rawText: string,
    attachments: PendingAttachment[],
    channel: 'text' | 'voice' | 'file',
    options?: { resetCase?: boolean }
  ) => {
    setErrorBanner(null);
    const shouldReset = Boolean(options?.resetCase);
    const activeCaseId = shouldReset ? generateCaseId() : caseId;
    const effectivePrevFacts = shouldReset ? createEmptyCaseFacts() : facts;

    if (shouldReset) {
      setCaseId(activeCaseId);
      setFacts(effectivePrevFacts);
      setHadPiiWarning(false);
    }

    const userMsgId = `msg-u-${Date.now()}`;
    const displayMsg = rawText || `مرفق مستند (${attachments.map((a) => a.name).join('، ')})`;

    const optimisticUserMsg: ChatMessage = {
      id: userMsgId,
      caseId: activeCaseId,
      sender: 'user',
      language: detectLanguageHeuristic(displayMsg),
      timestamp: new Date().toISOString(),
      rawInput: displayMsg,
      attachmentNames: attachments.map((a) => a.name),
      inputChannel: channel,
    };

    if (shouldReset) {
      setMessages([optimisticUserMsg]);
    } else {
      setMessages((prev) => [...prev, optimisticUserMsg]);
    }
    setIsSending(true);
    setStatusBanner('تم استلام رسالتك — جارٍ فهم موضوع الاستفسار ومراجعة المصادر المعتمدة...');

    try {
      const historySummary = shouldReset
        ? ''
        : messages
            .slice(-4)
            .map((m) => `${m.sender}: ${m.rawInput.slice(0, 120)}`)
            .join('\n');

      const resp = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId: activeCaseId,
          message: rawText,
          prevFacts: effectivePrevFacts,
          attachments,
          historySummary,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        setErrorBanner(data.error || 'حدثت مشكلة تقنية؛ لم يتم تأكيد تسجيل الطلب.');
        return;
      }

      if (data.hadSensitiveData) {
        setHadPiiWarning(true);
      }

      setFacts(data.mergedFacts);

      let newReferralId: string | undefined;
      if (data.evaluation.needsReferral) {
        newReferralId = generateReferralId();
        const linkedRuleId = data.evaluation.matchedRuleIds?.[0] || '';
        const newReferral: ReferralCard = {
          id: newReferralId,
          caseId: activeCaseId,
          createdAt: new Date().toISOString(),
          questionText: data.scrubbedMessage || displayMsg,
          attachments: attachments.map((a) => a.name),
          topicCategory: getTopicLabelAr(data.mergedFacts.requestedTopic),
          collectedFacts: data.mergedFacts,
          searchedSources: (data.retrievedSources || []).map(
            (s: { lawName: string; article: string }) => `${s.lawName} — ${s.article}`
          ),
          abstentionReason:
            data.evaluation.abstentionReason ||
            data.evaluation.resultSummaryAr,
          legalReviewPoint:
            data.evaluation.legalReviewPoint ||
            'مراجعة الموقف القانوني للحالة من قِبل المختص.',
          linkedRuleId,
          linkedRuleFullText: getRuleFullText(linkedRuleId),
          status: 'جديدة',
          assignedOfficer: 'غير معيّن',
          officerDecision: null,
          language: data.language,
        };
        setReferrals((prev) => [newReferral, ...prev]);
      }

      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        caseId: activeCaseId,
        sender: 'assistant',
        language: data.language,
        timestamp: new Date().toISOString(),
        rawInput: displayMsg,
        pipelineSteps: data.pipelineSteps,
        evaluation: data.evaluation,
        groundedAnswer: data.groundedAnswer,
        feedback: null,
        responseTimeMs: data.responseTimeMs,
        referralId: newReferralId,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      const analyticsRec: CaseAnalyticsRecord = {
        caseId: activeCaseId,
        createdAt: new Date().toISOString(),
        topic: getTopicLabelAr(data.mergedFacts.requestedTopic),
        decision: data.evaluation.decision,
        trustStatus: data.evaluation.trustStatus,
        responseTimeMs: data.responseTimeMs || 500,
        retrievalMatched: (data.retrievedSources || []).length > 0,
        feedback: null,
        escalated: Boolean(data.evaluation.needsReferral),
        language: data.language,
      };
      setAnalytics((prev) => [analyticsRec, ...prev]);
    } catch {
      setErrorBanner('انقطع الاتصال بالخادم. لم يتم فقدان بياناتك المسجلة؛ يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSending(false);
      setStatusBanner(null);
    }
  };

  const handleUpdateFactsAndReevaluate = async (updatedFacts: CaseFacts) => {
    setFacts(updatedFacts);
    const lastLang = messages[messages.length - 1]?.language ?? 'ar';
    const evalResult = evaluateTaxCase(updatedFacts, lastLang, {
      prevFacts: facts,
      userMessage: 'تحديث بيانات الحالة',
    });
    const followUps = buildDeterministicFollowUps(evalResult, lastLang);

    const steps: PipelineStepStatus[] = [
      { stepNumber: 1, key: 'receive', labelAr: 'تحديث بيانات الحالة', labelEn: 'Facts updated', status: 'completed', detail: caseId },
      { stepNumber: 2, key: 'language', labelAr: lastLang === 'ar' ? 'اللغة: العربية' : 'Language: English', labelEn: 'Language', status: 'completed', detail: lastLang.toUpperCase() },
      { stepNumber: 3, key: 'extract', labelAr: 'تأكيد الوقائع المعدلة', labelEn: 'Confirmed facts', status: 'completed', detail: updatedFacts.requestedTopic ?? 'general' },
      { stepNumber: 4, key: 'retrieve', labelAr: 'مراجعة المصادر', labelEn: 'Sources checked', status: 'completed', detail: 'القانون 6 / قرار 420' },
      { stepNumber: 5, key: 'rules', labelAr: 'إعادة تطبيق القاعدة الحتمية', labelEn: 'Deterministic re-evaluation', status: 'completed', detail: evalResult.matchedRuleIds.join(', ') || 'تقييم' },
      { stepNumber: 6, key: 'phrase', labelAr: 'تجهيز الرد المحدّث', labelEn: 'Response updated', status: 'completed', detail: evalResult.trustStatus },
      { stepNumber: 7, key: 'followups', labelAr: followUps.length > 0 ? 'تحديث المتابعة' : 'حجب المتابعة', labelEn: 'Follow-ups', status: followUps.length > 0 ? 'completed' : 'skipped', detail: `${followUps.length}` },
      { stepNumber: 8, key: 'decision', labelAr: 'اكتمل التحديث', labelEn: 'Complete', status: evalResult.needsReferral ? 'escalated' : 'completed', detail: evalResult.decision },
    ];

    const updatedMsg: ChatMessage = {
      id: `msg-a-${Date.now()}`,
      caseId,
      sender: 'assistant',
      language: lastLang,
      timestamp: new Date().toISOString(),
      rawInput: 'تحديث بيانات الحالة',
      pipelineSteps: steps,
      evaluation: evalResult,
      groundedAnswer: {
        result: lastLang === 'ar' ? evalResult.resultSummaryAr : evalResult.resultSummaryEn,
        explanation: lastLang === 'ar' ? evalResult.explanationAr : evalResult.explanationEn,
        requiredAction: lastLang === 'ar' ? evalResult.requiredActionAr : evalResult.requiredActionEn,
        limitations: lastLang === 'ar' ? evalResult.limitationsAr : evalResult.limitationsEn,
        followUps,
      },
      feedback: null,
      responseTimeMs: 12,
    };

    setMessages((prev) => [...prev, updatedMsg]);
  };

  const handleFeedback = (messageId: string, feedback: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback } : m))
    );
    const targetMsg = messages.find((m) => m.id === messageId);
    if (targetMsg) {
      setAnalytics((prev) =>
        prev.map((rec, idx) =>
          idx === 0 && rec.caseId === targetMsg.caseId ? { ...rec, feedback } : rec
        )
      );
    }
  };

  const handleRequestHumanReview = (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target || target.referralId) return;

    const newRefId = generateReferralId();
    const linkedRuleId = target.evaluation?.matchedRuleIds?.[0] || '';
    const newRef: ReferralCard = {
      id: newRefId,
      caseId: target.caseId,
      createdAt: new Date().toISOString(),
      questionText: target.rawInput,
      attachments: target.attachmentNames ?? [],
      topicCategory: getTopicLabelAr(facts.requestedTopic),
      collectedFacts: facts,
      searchedSources: ['القانون 6 لسنة 2025', 'قرار وزير المالية 420 لسنة 2025'],
      abstentionReason: 'طلب الممول مراجعة بشرية إضافية للحالة.',
      legalReviewPoint: 'مراجعة الرد الاسترشادي وتأكيده من قِبل الموظف المختص.',
      linkedRuleId,
      linkedRuleFullText: getRuleFullText(linkedRuleId),
      status: 'جديدة',
      assignedOfficer: 'غير معيّن',
      officerDecision: null,
      language: target.language,
    };

    setReferrals((prev) => [newRef, ...prev]);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, referralId: newRefId } : m))
    );
  };

  const handleUpdateReferral = (referralId: string, patch: Partial<ReferralCard>) => {
    setReferrals((prev) =>
      prev.map((ref) => (ref.id === referralId ? { ...ref, ...patch } : ref))
    );
  };

  const pendingReferralsCount = referrals.filter((r) => r.status !== 'مغلقة').length;

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopNav
        activeRole={role}
        onSelectRole={(nextRole) => {
          setRole(nextRole);
          setShowSplash(false);
        }}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        pendingReferralsCount={pendingReferralsCount}
        onShowIntro={() => setShowSplash(true)}
      />

      {showSplash ? (
        <SplashScreen onStart={handleStartFromSplash} />
      ) : role === 'investor' ? (
        <InvestorWorkspace
          caseId={caseId}
          facts={facts}
          messages={messages}
          referrals={referrals}
          isSending={isSending}
          statusBanner={statusBanner}
          errorBanner={errorBanner}
          hadPiiWarning={hadPiiWarning}
          onSendMessage={handleSendMessage}
          onNewCase={handleNewCase}
          onUpdateFactsAndReevaluate={handleUpdateFactsAndReevaluate}
          onFeedback={handleFeedback}
          onRequestHumanReview={handleRequestHumanReview}
        />
      ) : role === 'officer' ? (
        <OfficerInbox referrals={referrals} onUpdateReferral={handleUpdateReferral} />
      ) : (
        <AdminDashboard analytics={analytics} referrals={referrals} />
      )}
    </div>
  );
}
