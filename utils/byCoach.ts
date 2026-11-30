// Client #22: the "by coach" marker, filter and Change category sheet (owner,
// 2026-11-30; D-027 change 1). Pure helpers, kept out of the screens so they
// can be tested. The app does no categorizing: the server decides which rows
// change and how many.
import type { Transaction } from "@/utils/activityApi";
import { plural } from "@/utils/format";

/** Categorized by the coach (Claude) and not reviewed or corrected: the rows that get the marker. */
export function isByCoach(t: Pick<Transaction, "categorization_source" | "needs_review" | "transfer_suggested">): boolean {
  return t.categorization_source === "ai" && !t.needs_review && !t.transfer_suggested;
}

/** "Also updates 2 other rows from SQ *HARBOR BEAN", or null when nothing else changes. */
export function alsoUpdatesNote(count: number | undefined, merchant: string): string | null {
  if (!count || count <= 0) return null;
  return `Also updates ${count} other ${count === 1 ? "row" : "rows"} from ${merchant}`;
}

/** The toast after saving: "Changed to Dining Out · 2 others too". */
export function changedMessage(categoryName: string, alsoUpdated: number): string {
  return alsoUpdated > 0 ? `Changed to ${categoryName} · ${plural(alsoUpdated, "other")} too` : `Changed to ${categoryName}`;
}

export const BY_COACH_EMPTY = "Nothing categorized by the coach to check";
