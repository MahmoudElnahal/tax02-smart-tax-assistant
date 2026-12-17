export type LanguageCode = 'ar' | 'en';

export type UserRole = 'investor' | 'officer' | 'admin';

export type ThemeMode = 'light' | 'dark';

export type SourceTrustStatus = 'موثق' | 'جزئي' | 'معلّق';

export type DecisionAction =
  | 'ANSWERED'
  | 'NEED_DATA'
  | 'ESCALATE_REVIEW'
  | 'ABSTAIN_CONFLICT'
  | 'ABSTAIN_OUT_OF_SCOPE'
  | 'SUSPEND_SOURCE';

export type RequestedTopic =
  | 'tax_calculation'
  | 'joining_regime'
  | 'exemptions'
  | 'bookkeeping'
  | 'return_form'
  | 'opt_out'
  | 'turnover_exceedance'
  | 'activity_splitting'
  | 'consulting_exception'
  | 'procedural_facilitations'
  | 'law5_or_instructions'
  | 'turnover_criterion'
  | 'out_of_scope'
  | 'general_inquiry';

export type RegistrationStatus = 'registered' | 'unregistered' | 'in_progress' | null;

export interface CaseFacts {
  activityNature: string | null;
  annualTurnover: number | null;
  turnoverCriterionKnown: boolean | null;
  registrationStatus: RegistrationStatus;
  requestedTopic: RequestedTopic | null;
  incidentDate: string | null;
  availableDocuments: string[];
  concentratedConsultingPercent: number | null;
  concentratedClientCount: number | null;
  isFirstExceedanceIn5Years: boolean | null;
  activitySplittingMentioned: boolean | null;
  missingFieldPromptCount: number;
}

export interface LegalCitation {
  ruleId: string;
  lawName: string;
  article: string;
  effectiveDate: string;
  sourceUrl: string;
  officialPortalUrl?: string;
  trustStatus: SourceTrustStatus;
  isDraftUntilApproved: boolean;
}

export interface TaxCalculationResult {
  turnover: number;
  ratePercent: number;
  estimatedTax: number;
  bracketLabel: string;
  exceedancePercent?: number;
  label: string;
}

export interface OptOutCalculationResult {
  applicationDate: string;
  effectiveStartDate: string;
  earliestOptOutDate: string;
}

export interface RuleEvaluationOutput {
  decision: DecisionAction;
  matchedRuleIds: string[];
  trustStatus: SourceTrustStatus;
  missingFields: Array<{
    field: keyof CaseFacts;
    labelAr: string;
    labelEn: string;
    promptAr: string;
    promptEn: string;
  }>;
  resultSummaryAr: string;
  resultSummaryEn: string;
  explanationAr: string;
  explanationEn: string;
  requiredActionAr: string;
  requiredActionEn: string;
  limitationsAr: string;
  limitationsEn: string;
  citations: LegalCitation[];
  calculation?: TaxCalculationResult;
  optOutCalculation?: OptOutCalculationResult;
  exclusiveBookkeepingList?: string[];
  abstentionReason?: string;
  legalReviewPoint?: string;
  needsReferral: boolean;
  expiryAlert?: string;
}

export interface KnowledgeChunk {
  id: string;
  ruleId: string;
  titleAr: string;
  titleEn: string;
  lawName: string;
  article: string;
  effectiveDate: string;
  sourceUrl: string;
  trustStatus: SourceTrustStatus;
  keywords: string[];
  textAr: string;
  textEn: string;
}

export interface PipelineStepStatus {
  stepNumber: number;
  key: string;
  labelAr: string;
  labelEn: string;
  status: 'completed' | 'skipped' | 'escalated';
  detail: string;
}

export interface ChatMessage {
  id: string;
  caseId: string;
  sender: 'user' | 'assistant';
  language: LanguageCode;
  timestamp: string;
  rawInput: string;
  attachmentNames?: string[];
  inputChannel?: 'text' | 'voice' | 'file';
  pipelineSteps?: PipelineStepStatus[];
  evaluation?: RuleEvaluationOutput;
  groundedAnswer?: {
    result: string;
    explanation: string;
    requiredAction: string;
    limitations: string;
    followUps: string[];
  };
  feedback?: 'up' | 'down' | null;
  responseTimeMs?: number;
  referralId?: string;
}

export type ReferralStatus = 'جديدة' | 'قيد المراجعة' | 'مغلقة';

export interface ReferralCard {
  id: string;
  caseId: string;
  createdAt: string;
  questionText: string;
  attachments: string[];
  topicCategory: string;
  collectedFacts: CaseFacts;
  searchedSources: string[];
  abstentionReason: string;
  legalReviewPoint: string;
  linkedRuleId: string;
  linkedRuleFullText: string;
  status: ReferralStatus;
  assignedOfficer: string;
  officerDraftResponse?: string;
  officerDecision?: 'approved' | 'edited' | 'returned' | null;
  officerDecisionAt?: string;
  language: LanguageCode;
}

export interface CaseAnalyticsRecord {
  caseId: string;
  createdAt: string;
  topic: string;
  decision: DecisionAction;
  trustStatus: SourceTrustStatus;
  responseTimeMs: number;
  retrievalMatched: boolean;
  feedback: 'up' | 'down' | null;
  escalated: boolean;
  language: LanguageCode;
}
