import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { PlanStep } from "@/components/onboarding/PlanStep";
import { dollarsNearest } from "@/utils/money";
import { approvedLine, billLine, fitLine, goalText, keptMessage, monthsLine, unplannedLine, usualText, visibleCategories } from "@/utils/planDraft";
import type { DraftCategory, DraftGoal, PlanDraft } from "@/utils/planDraftApi";

// C6 (plan approval screen): SPEC_ONBOARDING_PLAN §6.5 and §7 with D-034.
// Figures are Rails' (as PL1 / PL2 send them); the screen only formats.

const mockDraft = { currentPlan: jest.fn(), createDraft: jest.fn(), adjustDraft: jest.fn(), approveDraft: jest.fn() };
jest.mock("@/utils/planDraftApi", () => ({
  currentPlan: (...a: unknown[]) => mockDraft.currentPlan(...a),
  createDraft: (...a: unknown[]) => mockDraft.createDraft(...a),
  adjustDraft: (...a: unknown[]) => mockDraft.adjustDraft(...a),
  approveDraft: (...a: unknown[]) => mockDraft.approveDraft(...a),
}));
jest.mock("@/utils/planApi", () => ({ budgetContext: jest.fn(async () => null), saveBudget: jest.fn() }));
jest.mock("@/utils/activityApi", () => ({ apiError: (e: { response?: { status?: number } }) => ({ status: e?.response?.status }) }));
jest.mock("@/utils/api", () => ({ api: {} }));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@/components/brand/Mascot", () => ({ Mascot: () => null }));

const TODAY = "2026-11-26";

const cat = (over: Partial<DraftCategory>): DraftCategory => ({
  category: "dining-out", name: "Dining Out", essential: false, new: false, usual: "193.75",
  options: { keep: "195.00", trim: "175.00" }, option: "keep", amount: "195.00", reason: null, ...over,
});

const saving = { kind: "saving", saved: "0.00", target: "400.00", remaining: "400.00", percent: 0, set_aside_this_week: "0.00", weeks_left: null,
  needed_per_week: null, still_needed_this_week: null, on_track: null, past_target_date: false, milestones: [] };

const draft = (over: Partial<PlanDraft> = {}): PlanDraft => ({
  id: 7, status: "draft", source: "model", stale: false, created_at: "2026-11-26T12:00:00Z", approved_at: null,
  intro: "Here's a gentle first plan built from your own spending.", months: 6,
  categories: [
    cat({ category: "groceries", name: "Groceries", essential: true, usual: "289.01", options: { keep: "290.00", trim: "260.00" }, amount: "290.00" }),
    cat({ option: "trim", amount: "175.00", reason: "A small easing here adds a little room." }),
    cat({ category: "entertainment", name: "Entertainment", usual: "157.01", options: { keep: "160.00", trim: "140.00" }, amount: "160.00" }),
    cat({ category: "transportation", name: "Transportation", essential: true, usual: "111.36", options: { keep: "115.00", trim: "100.00" }, amount: "115.00" }),
    cat({ category: "healthcare", name: "Healthcare", essential: true, usual: "6.95", options: { keep: "10.00" }, amount: "10.00" }),
  ],
  bills: [
    { key: "bill_0", name: "Oak Property Management Rent", amount: "1850.00", day: 1, category: "rent", included: true, from_spending: false, monthly: "1850.00" },
    { key: "bill_1", name: "Netflix", amount: "15.49", day: 3, category: "subscriptions", included: true, from_spending: false, monthly: "15.49" },
  ],
  goals: [{ key: "goal_0", kind: "emergency_fund", name: null, amount: "2000.00", date: null, included: true, figures: { ...saving, target: "2000.00" } as never, monthly_commitment: "0.00" }],
  goal_order: ["goal_0"],
  income: { monthly: "5086.43", label: "Based on your usual monthly income", basis: "median" },
  committed: { bills: "1865.49", goals: "0.00", debt: "0.00", total: "1865.49" },
  room: "3220.94", everyday_total: "750.00", fits: true, gap: "0.00", unplanned: "2470.94",
  ...over,
});

describe("C6 helpers", () => {
  it("usual in whole dollars, the months line, the fit and unplanned lines (§6.5, D-034)", () => {
    expect(dollarsNearest("289.01")).toBe("$289");
    expect(dollarsNearest("6.95")).toBe("$7");
    expect(dollarsNearest("193.50")).toBe("$194");
    expect(usualText(cat({ usual: "289.01" }))).toBe("Your usual: $289");
    expect(usualText(cat({ usual: "40.00", new: true }))).toBe("New · your usual so far: $40");
    expect(monthsLine(6)).toBe("Built from your last 6 months.");
    expect(monthsLine(1)).toBe("Built from your last month.");
    expect(fitLine({ fits: true, gap: "0.00" })).toEqual({ text: "Fits your usual income", over: false });
    // Over by 643.90 → rounded up: the gap never looks smaller than it is.
    expect(fitLine({ fits: false, gap: "643.90" })).toEqual({ text: "This plan is $644 a month over your usual income. You can adjust below.", over: true });
    expect(unplannedLine({ unplanned: "1755.93" })).toBe("Unplanned each month: $1,755");
    expect(unplannedLine({ unplanned: "0.00" })).toBeNull();
    expect(unplannedLine({ unplanned: null })).toBeNull();
  });

  it("categories: biggest first; collapsed shows the top 3 plus any the coach changed", () => {
    const list = [...draft().categories].reverse(); // arrives smallest first: the screen still shows the biggest first
    const collapsed = visibleCategories(list, false);
    expect(collapsed.shown.map((c) => c.name)).toEqual(["Groceries", "Dining Out", "Entertainment"]);
    expect(collapsed.hidden).toBe(2);
    const changedLow = list.map((c) => (c.name === "Healthcare" ? { ...c, option: "trim" as const } : c));
    expect(visibleCategories(changedLow, false).shown.map((c) => c.name)).toContain("Healthcare");
    expect(visibleCategories(list, true).hidden).toBe(0);
  });

  it("bills, goals (never \"$0.00 a month\"), the kept message, the Plan header", () => {
    expect(billLine({ name: "Rent", day: 1, from_spending: true })).toBe("Rent · monthly on the 1st · from your spending");
    const undated = goalText(draft().goals[0], TODAY);
    expect(undated).toEqual({ title: "Emergency fund", headline: "$2,000", line: "No date set · add a date to get a weekly amount", whatIf: null, addDate: true });
    const dated: DraftGoal = {
      ...draft().goals[0], kind: "upcoming_payment", name: "Car insurance", amount: "300.00", date: "2027-02-01",
      figures: { ...saving, target: "300.00", needed_per_week: "33.34", milestones: [{ percent: 25, amount: "75.00", reached: false, reached_on: null, projected_on: "2026-12-13" }] } as never,
    };
    expect(goalText(dated, TODAY)).toMatchObject({ headline: "$300 by Feb 1, 2027", line: "About $34 a week · first milestone $75 by Dec 13", addDate: false });
    const debt: DraftGoal = {
      ...draft().goals[0], kind: "debt_payoff", name: "Pay off credit card", balance: "2400.00", apr: "22.90", monthly_payment: "120.00",
      figures: { kind: "debt", balance: "2400.00", payoff: { never_pays_off: false, months: 26, payoff_month: "2029-01", total_interest: "650.12" },
        what_if: { extra: "30.00", never_pays_off: false, months: 20, payoff_month: "2028-07", total_interest: "490.00", interest_saved: "160.12", months_sooner: 6 } } as never,
    };
    expect(goalText(debt, TODAY)).toMatchObject({
      headline: "$2,400 · 22.9% APR",
      line: "At $120 a month: debt-free in about 26 months, about $651 in interest.",
      whatIf: "Paying $30 more a month gets you there about 6 months sooner and saves about $161.",
    });
    expect(keptMessage([])).toBeNull();
    expect(keptMessage([{ type: "bill", name: "Rent" }])).toBe("You already had Rent; kept yours.");
    expect(keptMessage([{ type: "bill", name: "Rent" }, { type: "goal", name: "Bike" }, { type: "bill", name: "Gym" }])).toBe("You already had Rent, Bike and Gym; kept yours.");
    expect(approvedLine("2026-11-29T15:00:00Z", "2026-11-29")).toBe("Approved Nov 29 · with your coach");
  });
});

describe("C6 screen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDraft.currentPlan.mockResolvedValue({ plan_proposal: draft(), approved_at: null });
  });

  it("shows the coach's intro, the months line, budgets with usual and reason, bills, the goal and the fit lines", async () => {
    render(<PlanStep today={TODAY} onHome={jest.fn()} />);
    expect(await screen.findByText("Here's a gentle first plan built from your own spending.")).toBeTruthy();
    expect(screen.getByText("Built from your last 6 months.")).toBeTruthy();
    expect(screen.getByText("Your usual: $194")).toBeTruthy();
    expect(screen.getByText("A small easing here adds a little room.")).toBeTruthy();
    expect(screen.getByText("$175")).toBeTruthy();
    expect(screen.getByText("Show 2 more categories")).toBeTruthy();
    expect(screen.getByText("Oak Property Management Rent · monthly on the 1st")).toBeTruthy();
    expect(screen.getByText("No date set · add a date to get a weekly amount")).toBeTruthy();
    expect(screen.queryByText(/\$0\.00 a month/)).toBeNull();
    expect(screen.getByText("Fits your usual income")).toBeTruthy();
    expect(screen.getByText("Unplanned each month: $2,470")).toBeTruthy();
    expect(screen.getByText("Nothing is saved until you approve. Estimates assume a fixed APR and no new charges.")).toBeTruthy();
    expect(mockDraft.createDraft).not.toHaveBeenCalled();
  });

  it("no open draft (or a stale one) → asks the coach for a new draft; an error offers Retry", async () => {
    mockDraft.currentPlan.mockResolvedValue({ plan_proposal: null, approved_at: null });
    mockDraft.createDraft.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(draft());
    render(<PlanStep today={TODAY} onHome={jest.fn()} />);
    expect(await screen.findByText(/Couldn't reach Budget Buddy/)).toBeTruthy();
    fireEvent.press(screen.getByText("Try again"));
    expect(await screen.findByText("Fits your usual income")).toBeTruthy();
    expect(mockDraft.createDraft).toHaveBeenCalledTimes(2);
  });

  it("Adjust a budget, rename a bill and add a date change the draft only (PATCH); the screen shows Rails' new figures", async () => {
    mockDraft.adjustDraft.mockImplementation(async (_id: number, changes: { bills?: { name?: string }[] }) =>
      changes.bills ? draft({ bills: [{ ...draft().bills[0], name: changes.bills[0].name! }, draft().bills[1]] }) : draft({ fits: false, gap: "120.00", unplanned: "0.00" })
    );
    render(<PlanStep today={TODAY} onHome={jest.fn()} />);
    fireEvent.press(await screen.findByLabelText(/^Dining Out, \$175 a month/));
    fireEvent.press(await screen.findByLabelText("Increase by $10"));
    fireEvent.press(screen.getByText("Save $185 a month"));
    await waitFor(() => expect(mockDraft.adjustDraft).toHaveBeenCalledWith(7, { budgets: [{ category: "dining-out", amount: "185" }] }));
    expect(await screen.findByText("This plan is $120 a month over your usual income. You can adjust below.")).toBeTruthy();
    expect(screen.queryByText(/Unplanned each month/)).toBeNull();

    fireEvent.press(screen.getByLabelText(/^Oak Property Management Rent · monthly on the 1st/));
    fireEvent.changeText(await screen.findByLabelText("Bill name"), "Rent");
    fireEvent.press(screen.getByText("Save to the draft"));
    await waitFor(() => expect(mockDraft.adjustDraft).toHaveBeenLastCalledWith(7, { bills: [{ key: "bill_0", name: "Rent", amount: "1850.00", included: true }] }));
    expect(await screen.findByText("Rent · monthly on the 1st")).toBeTruthy();

    fireEvent.press(screen.getByText("Add a date"));
    fireEvent.press(await screen.findByText("By May 31, 2027"));
    fireEvent.press(screen.getAllByText("Save to the draft")[0]);
    await waitFor(() => expect(mockDraft.adjustDraft).toHaveBeenLastCalledWith(7, { goals: [{ key: "goal_0", date: "2027-05-31" }] }));
    await act(async () => undefined);
  });

  it("Approve: home at once, or the kept message first; already approved counts as success; stale → Refresh my plan", async () => {
    const onHome = jest.fn();
    mockDraft.approveDraft.mockResolvedValueOnce({ status: "approved", kept: [] });
    const first = render(<PlanStep today={TODAY} onHome={onHome} />);
    fireEvent.press(await screen.findByText("Approve plan"));
    await waitFor(() => expect(onHome).toHaveBeenCalledTimes(1));
    first.unmount();

    mockDraft.approveDraft.mockResolvedValueOnce({ status: "approved", kept: [{ type: "bill", name: "Rent" }] });
    const second = render(<PlanStep today={TODAY} onHome={onHome} />);
    fireEvent.press(await screen.findByText("Approve plan"));
    expect(await screen.findByText("You already had Rent; kept yours.")).toBeTruthy();
    fireEvent.press(screen.getByText("Go to Home"));
    expect(onHome).toHaveBeenCalledTimes(2);
    second.unmount();

    mockDraft.approveDraft.mockResolvedValueOnce({ status: "stale" });
    mockDraft.createDraft.mockResolvedValueOnce(draft({ id: 8 }));
    render(<PlanStep today={TODAY} onHome={onHome} />);
    fireEvent.press(await screen.findByText("Approve plan"));
    fireEvent.press(await screen.findByText("Refresh my plan"));
    expect(await screen.findByText("Approve plan")).toBeTruthy();
    expect(mockDraft.createDraft).toHaveBeenCalledTimes(1);
  });

  it("layout events: the offsets are read at once (React Native clears the event before a state update runs); Adjust scrolls to the budgets", async () => {
    const onScrollTo = jest.fn();
    render(<PlanStep today={TODAY} onHome={jest.fn()} onScrollTo={onScrollTo} />);
    await screen.findByText("Fits your usual income");
    // Like React Native: the event's nativeEvent is gone by the time React applies the update.
    const layout = (testID: string, y: number) =>
      act(() => {
        const event: { nativeEvent: { layout: { y: number } } | null } = { nativeEvent: { layout: { y } } };
        screen.getByTestId(testID).props.onLayout(event);
        event.nativeEvent = null;
      });
    await layout("plan-step", 400);
    await layout("plan-budgets", 90);
    fireEvent.press(screen.getByText("Adjust"));
    expect(onScrollTo).toHaveBeenCalledWith(490);
  });

  it("an already approved plan shows the approved card", async () => {
    mockDraft.currentPlan.mockResolvedValue({ plan_proposal: draft({ status: "approved", approved_at: "2026-11-26T12:00:00Z" }), approved_at: "2026-11-26T12:00:00Z" });
    render(<PlanStep today={TODAY} onHome={jest.fn()} />);
    expect(await screen.findByText("Your plan is approved")).toBeTruthy();
  });
});
