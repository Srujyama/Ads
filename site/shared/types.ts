export const actorClasses = ['H1', 'H2', 'D1', 'D2', 'A1', 'A0', 'U'] as const;
export type ActorClass = typeof actorClasses[number];
export const outcomeStatuses = ['pending', 'accepted', 'converted', 'rejected', 'chargeback'] as const;
export type OutcomeStatus = typeof outcomeStatuses[number];
export type InteractionType = 'lead' | 'review' | 'pageview' | 'purchase';
export interface ReportedSignals {
  activeMs: number;
  interactionCount: number;
  visibility: number;
  automationDeclared: boolean;
  delegationClaimed: boolean;
}
export interface Classification {
  class: ActorClass;
  presence: 'supported' | 'unverified' | 'automation';
  authorization: 'verified' | 'claimed' | 'none';
  attention: 'engaged' | 'passive' | 'unmeasured';
  reasons: string[];
  policyVersion: string;
}
export interface OutcomeEvent {
  id: string;
  status: OutcomeStatus;
  note: string;
  createdAt: string;
}
export interface Appeal {
  id: string;
  interactionId: string;
  reason: string;
  status: 'open' | 'resolved';
  resolution: string | null;
  createdAt: string;
  resolvedAt: string | null;
}
export interface Interaction {
  id: string;
  reference: string;
  source: string;
  type: InteractionType;
  createdAt: string;
  signals: ReportedSignals;
  classification: Classification;
  outcome: OutcomeStatus;
  events: OutcomeEvent[];
  appeal: Appeal | null;
  synthetic: boolean;
  verification?: {decisionId:string;receiptHash:string;revokedAt:string|null;evidenceKinds:string[]};
}
export interface CreateInteraction {
  reference: string;
  source: string;
  type: InteractionType;
  signals: ReportedSignals;
}
export interface Overview {
  total: number;
  synthetic: number;
  real: number;
  supportedPresence: number;
  verifiedAuthorization: number;
  outcomesRecorded: number;
  converted: number;
  openAppeals: number;
  byClass: Record<ActorClass, number>;
  byOutcome: Record<OutcomeStatus, number>;
  daily: { date: string; total: number; supported: number; automation: number; unknown: number }[];
  recent: Interaction[];
}
