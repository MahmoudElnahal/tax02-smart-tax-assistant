export type LanguageCode = 'ar' | 'en';

export type UserRole = 'investor' | 'officer' | 'admin';

export type ThemeMode = 'light' | 'dark';

export type SourceTrustStatus = 'موثق' | 'جزئي' | 'معلّق';

export type DecisionAction =
  | 'ANSWERED'
  | 'PARTIALLY_COVERED'
  | 'NEED_DATA'
  | 'ESCALATE_REVIEW'
  | 'ABSTAIN_CONFLICT'
  | 'ABSTAIN_OUT_OF_SCOPE'
  | 'SUSPEND_SOURCE';

export type RequestIntentType =
  | 'text_interpretation'
  | 'legal_application'
  | 'burden_of_proof'
  | 'missing_info_analysis'
  | 'economic_justification'
  | 'economic_independence'
  | 'contradiction_detection'
  | 'compound_inquiry';

export type InventoryOwnershipTiming =
  | 'upon_delivery'
  | 'upon_sale'
  | 'deferred_settlement'
  | 'unclear';

export type RiskBearerType =
  | 'entity_itself'
  | 'origin_company'
  | 'shared_or_unclear';

export type InvoiceNatureType =
  | 'actual_sale'
  | 'accounting_settlement'
  | 'deferred_batch'
  | 'unclear';

export interface ActivitySplittingFacts {
  hasFamilyRelationship: boolean | null;
  hasSharedSuppliers: boolean | null;
  hasSharedTransport: boolean | null;
  hasSharedPremisesOrStaff: boolean | null;
  hasSeparateCommercialReg: boolean | null;
  hasSeparateTaxFile: boolean | null;
  hasSeparateAccountsOrInvoices: boolean | null;
  isPreExistingActivitySplit: boolean | null;
  economicJustificationClaimed: string | null;
  separateManagementOrDecision: boolean | null;
  combinedTurnoverExceeds20M: boolean | null;
  inventoryOwnershipTransferTiming?: InventoryOwnershipTiming | null;
  riskBearer?: RiskBearerType | null;
  invoiceNature?: InvoiceNatureType | null;
  hasBankTransfersBetweenEntities?: boolean | null;
  hasIndependentPricing?: boolean | null;
  returnsRiskBearer?: RiskBearerType | null;
  hasIndependentCustomers?: boolean | null;
  usesOtherCompanyWarehouse?: boolean | null;
  usesOtherCompanyEmployees?: boolean | null;
}

export interface EconomicIndependenceMatrix {
  triggered: boolean;
  threeAxisDistinctionAr: {
    apparentLegalAr: string;
    operationalAr: string;
    economicAr: string;
  };
  threeAxisDistinctionEn: {
    apparentLegalEn: string;
    operationalEn: string;
    economicEn: string;
  };
  ownershipTransferTimingAr: string;
  ownershipTransferTimingEn: string;
  riskAnalysisAr: string;
  riskAnalysisEn: string;
  invoiceAndSettlementNatureAr: string;
  invoiceAndSettlementNatureEn: string;
  commercialChainRelationAr: string;
  commercialChainRelationEn: string;
  supportingIndependenceAr: string[];
  supportingIndependenceEn: string[];
  requiringExaminationAr: string[];
  requiringExaminationEn: string[];
  impactOfNewFactsAr: string;
  impactOfNewFactsEn: string;
  missingInfoAndDocsAr: string[];
  missingInfoAndDocsEn: string[];
  legallyCertainAr: string[];
  legallyCertainEn: string[];
  notYetResolvedAr: string[];
  notYetResolvedEn: string[];
}

export interface LegalLayersBreakdown {
  explicitLegalTextAr: string;
  explicitLegalTextEn: string;
  legalInterpretationAr: string;
  legalInterpretationEn: string;
  factApplicationAr: string;
  factApplicationEn: string;
  unresolvedOrMissingAr: string;
  unresolvedOrMissingEn: string;
}

export interface SubQuestionAnswer {
  id: string;
  subQuestionAr: string;
  subQuestionEn: string;
  answerAr: string;
  answerEn: string;
  ruleId: string;
  lawCitation: string;
}

export interface ContradictionReport {
  detected: boolean;
  conflictingStatementsAr: string[];
  conflictingStatementsEn: string[];
  clarifyingQuestionAr: string;
  clarifyingQuestionEn: string;
}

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
  activitySplittingFacts?: ActivitySplittingFacts;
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
  coverageStatusAr?: 'مغطى بالكامل' | 'مغطى جزئيًا' | 'غير مغطى' | 'معلق لتعارض' | 'خارج النطاق';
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
  detectedIntents?: RequestIntentType[];
  legalLayers?: LegalLayersBreakdown;
  subQuestionAnswers?: SubQuestionAnswer[];
  burdenOfProofAr?: string;
  burdenOfProofEn?: string;
  contradiction?: ContradictionReport;
  advisoryIndicatorsNoticeAr?: string;
  advisoryIndicatorsNoticeEn?: string;
  clarifyingQuestionsAr?: string[];
  clarifyingQuestionsEn?: string[];
  economicIndependenceAnalysis?: EconomicIndependenceMatrix;
  hypotheticalIsolated?: boolean;
  verificationCheck?: {
    passed: boolean;
    notesAr: string;
  };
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
