export type HistoryMode = "personal" | "sample";
export type AttributeCode =
  "PHY" | "COG" | "KNO" | "SKL" | "EMT" | "SOC" | "FIN" | "EXE";
export type ActivityKind = "check" | "practice" | "application";
export type FormCode = "A" | "B" | "P" | "APP";
export type Band = "Not Yet Shown" | "Developing" | "Functional" | "Strong";
export type CriterionState = "met" | "not-yet" | "unknown";
export type Workflow =
  | "doing"
  | "paused"
  | "submitted"
  | "reviewed"
  | "skipped"
  | "safety-stopped"
  | "withdrawn"
  | "not-applicable";
export type GoalStatus = "active" | "paused" | "achieved" | "changed";
export type Adequacy = "sufficient" | "insufficient" | "not-applicable";
export type Familiarity = "first-exposure" | "seen-task" | "seen-key";
export interface Criterion {
  id: string;
  text: string;
}
export interface Capability {
  code: string;
  ref: string;
  attribute: string;
  name: string;
  definition: string;
  playable: boolean;
}
export interface TaskSnapshot {
  capabilityRef: string;
  code: string;
  taskId: string;
  taskVersion: string;
  rubricId: string;
  rubricVersion: string;
  registryVersion: string;
  sourceSha256: string;
  kind: ActivityKind;
  form: FormCode;
  title: string;
  prompt: string;
  answer: string;
  criteria: Criterion[];
  extension: string;
  scope: string;
  safety: string;
  estimate: string;
  practiceFocus: string;
}
export interface AttemptContext {
  tools: string;
  assistance: "S0" | "S1" | "S2" | "S3";
  aiUse: "none" | "access-language" | "answer-help";
  aiDetails: string;
  familiarity: Familiarity;
  keyUsedForAnswer: boolean;
  adaptation: "none" | "access" | "changed-target";
  adaptationNote: string;
  comparability: "same-target" | "narrowed" | "not-comparable";
  narrowedScope: string;
  suitability: "not-confirmed" | "suitable" | "unsuitable";
}
export interface Review {
  id: string;
  createdAt: string;
  adequacy: Adequacy;
  reason: string;
  criteria: Record<string, CriterionState>;
  band: Band | null;
  extensionMet: boolean;
  extensionEvidence: string;
  bottleneck: string;
  nextAction: string;
  note: string;
  uncertain: boolean;
  context: AttemptContext;
}
export interface AttemptEvent {
  id: string;
  at: string;
  type: string;
  detail: string;
}
export interface Attempt {
  id: string;
  goalId: string | null;
  parentAttemptId: string | null;
  kind: ActivityKind;
  purpose: "original" | "retake" | "correction";
  content: TaskSnapshot;
  createdAt: string;
  updatedAt: string;
  workflow: Workflow;
  response: string;
  context: AttemptContext;
  submission: {
    response: string;
    context: AttemptContext;
    submittedAt: string;
    completeEnough: boolean;
  } | null;
  keyRevealedAt: string | null;
  responseBeforeKey: string | null;
  nonResultReason: string;
  reviews: Review[];
  reviewDraft: Omit<Review, "id" | "createdAt"> | null;
  events: AttemptEvent[];
}
export interface GoalRevision {
  id: string;
  at: string;
  outcome: string;
  successCondition: string;
  constraints: string;
  capabilityRef: string | null;
  status: GoalStatus;
  nextAction: string;
  reason: string;
}
export interface Goal {
  id: string;
  createdAt: string;
  updatedAt: string;
  outcome: string;
  successCondition: string;
  constraints: string;
  capabilityRef: string | null;
  startingRoute: FormCode | "none";
  status: GoalStatus;
  nextAction: string;
  revisions: GoalRevision[];
}
export interface GoalReview {
  id: string;
  goalId: string;
  createdAt: string;
  usefulness: "helpful" | "unsure" | "not-yet";
  burden: "light" | "manageable" | "too-much";
  observation: string;
  evidenceAttemptIds: string[];
  decision: "continue" | "adapt" | "pause" | "finish" | "change";
  nextAction: string;
}
export interface GoalDraft {
  targetId: string | null;
  outcome: string;
  successCondition: string;
  constraints: string;
  capabilityRef: string | null;
  startingRoute: FormCode | "none";
  nextAction: string;
}
export type GoalReviewDraft = Omit<GoalReview, "id" | "createdAt"> & {
  adaptedOutcome: string;
  adaptedSuccessCondition: string;
};
export interface Exposure {
  taskId: string;
  taskVersion: string;
  seenAt: string;
  keySeenAt: string | null;
}
export interface HistoryData {
  schemaVersion: 1;
  mode: HistoryMode;
  createdAt: string;
  updatedAt: string;
  goals: Goal[];
  attempts: Attempt[];
  goalReviews: GoalReview[];
  exposures: Exposure[];
  goalDraft: GoalDraft | null;
  goalReviewDraft: GoalReviewDraft | null;
  settings: { largeText: boolean; welcomeDismissed: boolean };
}
export interface Backup {
  format: "HLS_PERSONAL_DEMO";
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  history: HistoryData;
}
