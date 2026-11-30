// Client #22: the "by coach" marker, filter and Change category sheet (owner, 2026-11-30).
import React from "react";
import { AccessibilityInfo } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

const mockApi = {
  listAccounts: jest.fn(),
  listCategories: jest.fn(),
  reviewGroups: jest.fn(),
  suggestedTransfers: jest.fn(),
  listTransactions: jest.fn(),
  correctionPreview: jest.fn(),
  pickCategory: jest.fn(),
  undoCorrection: jest.fn(),
};
jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  return {
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
    // Re-runs when the callback changes (a new filter), as expo-router does on a focused screen.
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@/utils/activityApi", () => ({
  listAccounts: (...a: unknown[]) => mockApi.listAccounts(...a),
  listCategories: (...a: unknown[]) => mockApi.listCategories(...a),
  reviewGroups: (...a: unknown[]) => mockApi.reviewGroups(...a),
  suggestedTransfers: (...a: unknown[]) => mockApi.suggestedTransfers(...a),
  listTransactions: (...a: unknown[]) => mockApi.listTransactions(...a),
  correctionPreview: (...a: unknown[]) => mockApi.correctionPreview(...a),
  pickCategory: (...a: unknown[]) => mockApi.pickCategory(...a),
  undoCorrection: (...a: unknown[]) => mockApi.undoCorrection(...a),
  templateUrl: () => "http://example.test/t.csv",
}));

import ActivityScreen from "@/app/(tabs)/activity/index";

const groceries = { id: 1, slug: "groceries", name: "Groceries" };
const dining = { id: 2, slug: "dining-out", name: "Dining Out" };
const other = { id: 3, slug: "other", name: "Other" };
const coachRow = {
  id: 10, account_id: 1, import_id: 1, posted_on: "2026-11-06", amount: "-12.40", description: "SQ *HARBOR BEAN",
  category: "groceries", suggested_category: null, categorization_source: "ai", needs_review: false, transfer_suggested: false,
};
const ruleRow = { ...coachRow, id: 11, description: "WHOLEFDS MKT", categorization_source: "rule" };
const page = (transactions: unknown[]) => ({ transactions, page: 1, per_page: 50, total: transactions.length });

describe("Activity: by coach (client #22)", () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
    mockApi.listAccounts.mockResolvedValue([
      { id: 1, name: "Everyday Checking", data_through: "2026-11-20" },
      { id: 2, name: "Venmo", data_through: "2026-11-20" },
    ]);
    mockApi.listCategories.mockResolvedValue([
      { ...groceries, kind: "spending" }, { ...dining, kind: "spending" }, { ...other, kind: "spending" }, { id: 9, slug: "transfers", name: "Transfers", kind: "transfer" },
    ]);
    mockApi.reviewGroups.mockResolvedValue({ remaining: 0, groups: [] });
    mockApi.suggestedTransfers.mockResolvedValue({ transfer_links: [], total: 0 });
    mockApi.listTransactions.mockResolvedValue(page([coachRow, ruleRow]));
    mockApi.correctionPreview.mockImplementation(async (_id: number, slug?: string) =>
      slug ? { merchant: "SQ *HARBOR BEAN", current: groceries, alternatives: [dining, other], category: slug, also_updates: slug === "dining-out" ? 2 : 0 }
           : { merchant: "SQ *HARBOR BEAN", current: groceries, alternatives: [dining, other] });
    mockApi.pickCategory.mockResolvedValue({ also_updated: 2, correction_id: 77 });
    mockApi.undoCorrection.mockResolvedValue({ restored_transaction_ids: [10], remaining: 0 });
  });
  afterEach(() => announce.mockRestore());

  it("the marker only on the coach's rows; only those rows open Change category", async () => {
    render(<ActivityScreen />);
    const row = await screen.findByRole("button", { name: "SQ *HARBOR BEAN, −$12.40, Groceries, categorized by your coach" });
    expect(screen.getAllByText("by coach")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /WHOLEFDS MKT/ })).toBeNull();
    fireEvent.press(row);
    expect(await screen.findByText("Change category")).toBeTruthy();
    expect(screen.getByText("Categorized by your coach")).toBeTruthy();
    expect(await screen.findByText("Groceries · now")).toBeTruthy();
    expect(mockApi.correctionPreview).toHaveBeenCalledWith(10);
  });

  it("pick → the N-rows note before saving → save → toast, the list reloads → Undo", async () => {
    render(<ActivityScreen />);
    fireEvent.press(await screen.findByRole("button", { name: /categorized by your coach/ }));
    const save = await screen.findByRole("button", { name: "Pick a category" });
    expect(save.props.accessibilityState).toMatchObject({ disabled: true });

    fireEvent.press(await screen.findByRole("button", { name: "Dining Out" }));
    expect(await screen.findByText("Also updates 2 other rows from SQ *HARBOR BEAN")).toBeTruthy();
    expect(announce).toHaveBeenCalledWith("Dining Out selected. Also updates 2 other rows from SQ *HARBOR BEAN.");
    expect(mockApi.pickCategory).not.toHaveBeenCalled();

    mockApi.listTransactions.mockResolvedValue(page([{ ...coachRow, category: "dining-out", categorization_source: "user" }, ruleRow]));
    fireEvent.press(screen.getByRole("button", { name: "Save: Dining Out" }));
    expect(await screen.findByText("Changed to Dining Out · 2 others too")).toBeTruthy();
    expect(mockApi.pickCategory).toHaveBeenCalledWith(10, "dining-out");
    await waitFor(() => expect(screen.queryByText("by coach")).toBeNull()); // corrected: no marker
    expect(announce).toHaveBeenCalledWith("Changed to Dining Out · 2 others too. Undo is available.");

    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Undo" })));
    expect(mockApi.undoCorrection).toHaveBeenCalledWith(77);
    expect(announce).toHaveBeenCalledWith("Change undone.");
  });

  it("More… lists every category except the current one and Transfers; no note when nothing else changes", async () => {
    render(<ActivityScreen />);
    fireEvent.press(await screen.findByRole("button", { name: /categorized by your coach/ }));
    fireEvent.press(await screen.findByRole("button", { name: "More…" }));
    // By exact accessibility label: a role query would also match the row behind the sheet, whose chip shows "Groceries".
    expect(screen.queryByLabelText("Transfers")).toBeNull();
    expect(screen.queryByLabelText("Groceries")).toBeNull();
    expect(screen.getByLabelText("Dining Out")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Other" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save: Other" }).props.accessibilityState).toMatchObject({ disabled: false }));
    expect(screen.queryByText(/Also updates/)).toBeNull();
  });

  it("the By coach chip: after a divider, a selected state, combines with an account, and an empty state", async () => {
    render(<ActivityScreen />);
    const chip = await screen.findByRole("button", { name: "By coach" });
    expect(chip.props.accessibilityState).toMatchObject({ selected: false });
    mockApi.listTransactions.mockResolvedValue(page([]));
    fireEvent.press(screen.getByRole("button", { name: "Venmo" }));
    fireEvent.press(chip);
    await waitFor(() => expect(mockApi.listTransactions).toHaveBeenLastCalledWith({ page: 1, per_page: 50, account_id: 2, source: "ai" }));
    expect(screen.getByRole("button", { name: "By coach" }).props.accessibilityState).toMatchObject({ selected: true });
    expect(await screen.findByText("Nothing categorized by the coach to check")).toBeTruthy();
  });

  it("Save waits for the row count, so the note is always shown before saving", async () => {
    let release!: () => void;
    mockApi.correctionPreview.mockImplementation((_id: number, slug?: string) =>
      slug
        ? new Promise((resolve) => (release = () => resolve({ merchant: "SQ *HARBOR BEAN", current: groceries, alternatives: [dining, other], category: slug, also_updates: 2 })))
        : Promise.resolve({ merchant: "SQ *HARBOR BEAN", current: groceries, alternatives: [dining, other] }));
    render(<ActivityScreen />);
    fireEvent.press(await screen.findByRole("button", { name: /categorized by your coach/ }));
    fireEvent.press(await screen.findByLabelText("Dining Out"));
    expect(screen.getByRole("button", { name: "Save: Dining Out" }).props.accessibilityState).toMatchObject({ disabled: true });
    await act(async () => release());
    expect(screen.getByText("Also updates 2 other rows from SQ *HARBOR BEAN")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save: Dining Out" }).props.accessibilityState).toMatchObject({ disabled: false });
  });
});
