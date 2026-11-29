// C6 (plan approval screen): the draft's lines as text. Pure functions; every
// figure comes from Rails, and display rounding goes through utils/money.ts.
import { parseDay } from "@/utils/format";
import { dollarsDown, dollarsNearest, dollarsUp, toCents } from "@/utils/money";
import { isoDay, ordinal } from "@/utils/plan";
import type { DebtProgress, SavingProgress } from "@/utils/planApi";
import type { DraftBill, DraftCategory, DraftGoal, Kept, PlanDraft } from "@/utils/planDraftApi";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const SHOWN_CATEGORIES = 3;

/** "Feb 1" this year, "Feb 1, 2028" otherwise. */
export function shortDay(day: string, today: string): string {
  const d = parseDay(day);
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return d.getFullYear() === parseDay(today).getFullYear() ? base : `${base}, ${d.getFullYear()}`;
}

/** The app's line under the coach's intro (§6.5): "Built from your last 6 months." */
export function monthsLine(months: number): string {
  if (months <= 0) return "Built from the spending you've imported so far.";
  return months === 1 ? "Built from your last month." : `Built from your last ${months} months.`;
}

/** "Your usual: $289" (whole dollars, D-034). */
export function usualText(c: Pick<DraftCategory, "usual" | "new">): string {
  return c.new ? `New · your usual so far: ${dollarsNearest(c.usual)}` : `Your usual: ${dollarsNearest(c.usual)}`;
}

/** The biggest categories first; collapsed, the top 3 plus any the coach changed. */
export function visibleCategories(categories: DraftCategory[], expanded: boolean): { shown: DraftCategory[]; hidden: number } {
  const sorted = [...categories].sort((a, b) => toCents(b.usual) - toCents(a.usual));
  if (expanded) return { shown: sorted, hidden: 0 };
  const shown = sorted.filter((c, i) => i < SHOWN_CATEGORIES || c.option !== "keep");
  return { shown, hidden: sorted.length - shown.length };
}

/** "Rent · monthly on the 1st" (+ "· from your spending"). */
export function billLine(b: Pick<DraftBill, "name" | "day" | "from_spending">): string {
  return `${b.name} · monthly on the ${ordinal(b.day)}${b.from_spending ? " · from your spending" : ""}`;
}

export type GoalText = { title: string; headline: string; line: string; whatIf: string | null; addDate: boolean };

/** A goal's lines from its G2 figures; an undated saving goal never shows "$0.00 a month" (D-034). */
export function goalText(g: DraftGoal, today: string): GoalText {
  const title = g.name || (g.kind === "emergency_fund" ? "Emergency fund" : "Goal");
  if (g.kind === "debt_payoff") {
    const p = g.figures as DebtProgress;
    const pay = dollarsDown(g.monthly_payment ?? "0");
    const headline = `${dollarsUp(p.balance)}${g.apr ? ` · ${Number(g.apr)}% APR` : ""}`;
    const line = p.payoff.never_pays_off
      ? `At ${pay} a month this never gets paid off: the payment doesn't cover the interest.`
      : `At ${pay} a month: debt-free in about ${p.payoff.months} months, about ${dollarsUp(p.payoff.total_interest ?? "0")} in interest.`;
    const w = p.what_if as DebtProgress["what_if"] & { months_sooner?: number | null };
    const whatIf =
      !p.payoff.never_pays_off && !w.never_pays_off && w.months_sooner && w.months_sooner > 0
        ? `Paying ${dollarsDown(w.extra)} more a month gets you there about ${w.months_sooner} months sooner${w.interest_saved ? ` and saves about ${dollarsUp(w.interest_saved)}` : ""}.`
        : null;
    return { title, headline, line, whatIf, addDate: false };
  }
  const p = g.figures as SavingProgress;
  if (!g.date) return { title, headline: dollarsDown(p.target), line: "No date set · add a date to get a weekly amount", whatIf: null, addDate: true };
  const next = p.milestones.find((m) => !m.reached && m.projected_on);
  const weekly = p.needed_per_week ? `About ${dollarsUp(p.needed_per_week)} a week` : "On its way";
  return {
    title,
    headline: `${dollarsDown(p.target)} by ${shortDay(g.date, today)}`,
    line: next ? `${weekly} · first milestone ${dollarsDown(next.amount)} by ${shortDay(next.projected_on!, today)}` : weekly,
    whatIf: null,
    addDate: false,
  };
}

/** The fit line (§6.5), from Rails' fits and gap. */
export function fitLine(d: Pick<PlanDraft, "fits" | "gap">): { text: string; over: boolean } {
  if (d.fits === null) return { text: "I couldn't find your income yet, so I can't check the fit.", over: false };
  return d.fits ? { text: "Fits your usual income", over: false } : { text: `This plan is ${dollarsUp(d.gap ?? "0")} a month over your usual income. You can adjust below.`, over: true };
}

/** "Unplanned each month: $1,755" (D-034), only when Rails says some is left. */
export function unplannedLine(d: Pick<PlanDraft, "unplanned">): string | null {
  return d.unplanned && toCents(d.unplanned) > 0 ? `Unplanned each month: ${dollarsDown(d.unplanned)}` : null;
}

/** "You already had Rent and Bike; kept yours." */
export function keptMessage(kept: Kept[]): string | null {
  if (kept.length === 0) return null;
  const names = kept.map((k) => k.name);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `You already had ${list}; kept yours.`;
}

/** The Plan tab header (C6 replaces the C8 placeholder): "Approved Nov 29 · with your coach". */
export function approvedLine(approvedAt: string, today: string): string {
  return `Approved ${shortDay(isoDay(new Date(approvedAt)), today)} · with your coach`;
}
