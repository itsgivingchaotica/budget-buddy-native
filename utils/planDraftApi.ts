// C6 (plan approval screen): the coach's draft plan, PL1 (plan drafting) and
// PL2 (plan approval) endpoints. Every figure comes from Rails; the app only
// formats it (utils/planDraft.ts) and sends the user's changes.
import { api } from "@/utils/api";
import { apiError } from "@/utils/activityApi";
import type { GoalKind } from "@/utils/onboardingApi";
import type { DebtProgress, SavingProgress } from "@/utils/planApi";

export type DraftOption = "keep" | "trim" | "stretch" | "custom";
export type DraftCategory = {
  category: string;
  name: string;
  essential: boolean;
  new: boolean;
  usual: string;
  options: Partial<Record<"keep" | "trim" | "stretch", string>>;
  option: DraftOption;
  amount: string;
  reason: string | null;
};
export type DraftBill = { key: string; name: string; amount: string; day: number; category: string; included: boolean; from_spending: boolean; monthly: string };
export type DraftGoal = {
  key: string;
  kind: GoalKind;
  name?: string | null;
  amount?: string | null;
  date?: string | null;
  balance?: string | null;
  apr?: string | null;
  monthly_payment?: string | null;
  included: boolean;
  figures: SavingProgress | DebtProgress;
  monthly_commitment: string;
};
export type PlanDraft = {
  id: number;
  status: "draft" | "approved" | "superseded";
  source: "model" | "fallback";
  stale: boolean;
  created_at: string;
  approved_at: string | null;
  intro: string;
  months: number;
  categories: DraftCategory[];
  bills: DraftBill[];
  goals: DraftGoal[];
  goal_order: string[];
  income: { monthly: string | null; label: string; basis: string };
  committed: { bills: string; goals: string; debt: string; total: string };
  room: string | null;
  everyday_total: string;
  fits: boolean | null;
  gap: string | null;
  unplanned: string | null;
};
export type DraftChanges = {
  budgets?: { category: string; amount: string }[];
  bills?: { key: string; included?: boolean; name?: string; amount?: string; day?: number }[];
  goals?: { key: string; included?: boolean; date?: string | null }[];
};
export type Kept = { type: "bill" | "goal"; name: string };
export type ApproveResult = { status: "approved"; kept: Kept[] } | { status: "stale" };

/** The open draft (or the latest approved plan), and the approval date for the Plan header. */
export async function currentPlan(): Promise<{ plan_proposal: PlanDraft | null; approved_at: string | null }> {
  const { data } = await api.get<{ plan_proposal: PlanDraft | null; approved_at: string | null }>("/plan_proposals/current");
  return data;
}

/** A new draft from the coach (replaces the open one). */
export async function createDraft(): Promise<PlanDraft> {
  const { data } = await api.post<{ plan_proposal: PlanDraft }>("/plan_proposals");
  return data.plan_proposal;
}

/** Change the draft only; Rails recomputes the fit line and goal figures. */
export async function adjustDraft(id: number, changes: DraftChanges): Promise<PlanDraft> {
  const { data } = await api.patch<{ plan_proposal: PlanDraft }>(`/plan_proposals/${id}`, changes);
  return data.plan_proposal;
}

/**
 * Approve (PL2). A second approve answers 409 already_approved: the plan is
 * saved, so that's success too (a double tap or a retry after a timeout).
 * A stale or replaced draft asks for "Refresh my plan".
 */
export async function approveDraft(id: number): Promise<ApproveResult> {
  try {
    const { data } = await api.post<{ kept: Kept[] }>(`/plan_proposals/${id}/approve`);
    return { status: "approved", kept: data.kept ?? [] };
  } catch (e) {
    const { status, code } = apiError(e);
    if (status === 409 && code === "already_approved") return { status: "approved", kept: [] };
    if ((status === 422 && code === "stale") || (status === 409 && code === "not_a_draft")) return { status: "stale" };
    throw e;
  }
}
