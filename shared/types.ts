export type DimensionKey = "emotionalBalance" | "physicalCondition" | "sleepRecovery" | "concentration" | "discipline" | "externalPressure" | "strategicPreparation";
export type AssessmentAnswers = Record<DimensionKey, number>;
export type BlockerKey = "impaired_by_substance" | "dangerous_sleepiness" | "revenge_trading" | "unable_to_focus";
export interface AssessmentRequest { answers: AssessmentAnswers; blockers: BlockerKey[]; }
export interface AssessmentResult { score:number; status:"favorable"|"conditional"|"unfavorable"|"blocked"; label:string; dimensions:Record<DimensionKey,number>; blockers:BlockerKey[]; explanation:string; methodologyVersion:string; }
