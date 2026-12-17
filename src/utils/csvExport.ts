import type { CaseAnalyticsRecord, ReferralCard } from '../engine/types.ts';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCasesCsvContent(
  analytics: CaseAnalyticsRecord[],
  referrals: ReferralCard[]
): string {
  const referralByCase = new Map<string, ReferralCard>();
  for (const ref of referrals) {
    referralByCase.set(ref.caseId, ref);
  }

  const headers = [
    'Case ID',
    'Created At',
    'Language',
    'Topic',
    'Decision',
    'Trust Status',
    'Response Time (ms)',
    'Retrieval Matched',
    'User Feedback',
    'Escalated',
    'Referral ID',
    'Referral Status',
    'Assigned Officer',
  ];

  const rows = analytics.map((rec) => {
    const ref = referralByCase.get(rec.caseId);
    return [
      rec.caseId,
      rec.createdAt,
      rec.language,
      rec.topic,
      rec.decision,
      rec.trustStatus,
      rec.responseTimeMs,
      rec.retrievalMatched ? 'Yes' : 'No',
      rec.feedback ?? 'None',
      rec.escalated ? 'Yes' : 'No',
      ref?.id ?? '-',
      ref?.status ?? '-',
      ref?.assignedOfficer ?? '-',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM for proper Arabic rendering in Excel
  return `\uFEFF${[headers.join(','), ...rows].join('\n')}`;
}

export function downloadCasesCsv(
  analytics: CaseAnalyticsRecord[],
  referrals: ReferralCard[]
): void {
  const csv = buildCasesCsvContent(analytics, referrals);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `tax02_cases_log_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
