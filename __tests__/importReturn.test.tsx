// K-6 (import returns to Plan, not onboarding): leaving Add account and Import
// goes back to where the user started: onboarding step 1, or Activity.
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { leave, originOf, originParams } from "@/utils/returnTo";

const mockRouter = { back: jest.fn(), dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: "file:///checking.csv", name: "checking.csv", mimeType: "text/csv" }] })),
}));
const account = { id: 3, name: "Everyday Checking", kind: "checking", purpose: "spending", data_through: null, transaction_count: 0 };
jest.mock("@/utils/activityApi", () => ({
  apiError: () => ({ status: 500 }),
  listAccounts: jest.fn(async () => [account]),
  importCsv: jest.fn(async () => ({ id: 9, inserted_count: 923, duplicate_count: 0, row_count: 923, error_rows: [], data_from: "2024-11-21", data_through: "2026-11-20",
                                     categorized: { remaining: 0, needs_review: 80 } })),
  categorizeUntilDone: jest.fn(async () => ({ remaining: 0 })),
  countTransactions: jest.fn(async () => 80),
  createAccount: jest.fn(async () => ({ id: 4, name: "Rainy Day Savings" })),
  templateUrl: () => "http://example.test/t.csv",
}));

import ImportScreen from "@/app/(tabs)/activity/import";
import NewAccountScreen from "@/app/(tabs)/activity/new-account";

async function importThenDone() {
  render(<ImportScreen />);
  fireEvent.press(await screen.findByRole("button", { name: "Choose file" }));
  await screen.findByText("checking.csv");
  fireEvent.press(screen.getByRole("button", { name: "Import" }));
  fireEvent.press(await screen.findByRole("link", { name: "Done for now" }));
}

describe("K-6: back to where the import started", () => {
  beforeEach(() => jest.clearAllMocks());

  it("the helper: onboarding → dismissTo('/onboarding'); anything else → back()", () => {
    expect(originOf("onboarding")).toBe("onboarding");
    expect(originOf(["onboarding"])).toBe("onboarding");
    expect(originOf(undefined)).toBeNull();
    expect(originOf("plan")).toBeNull();
    leave(mockRouter, "onboarding");
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/onboarding");
    leave(mockRouter, null);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(originParams("onboarding")).toEqual({ from: "onboarding" });
    expect(originParams(null)).toEqual({});
  });

  it("an import started in onboarding: Done for now returns to onboarding step 1", async () => {
    mockParams = { accountId: "3", from: "onboarding" };
    await importThenDone();
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/onboarding");
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("an import started from Activity: Done for now still returns to Activity", async () => {
    mockParams = { accountId: "3" };
    await importThenDone();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  });

  it("Import's back link follows the same rule", async () => {
    mockParams = { accountId: "3", from: "onboarding" };
    render(<ImportScreen />);
    fireEvent.press(await screen.findByRole("button", { name: "Back" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/onboarding");
  });

  it("Add account passes the origin on to Import, and Save without importing / Cancel return to onboarding", async () => {
    mockParams = { from: "onboarding" };
    render(<NewAccountScreen />);
    fireEvent.changeText(screen.getByLabelText("Name"), "Rainy Day Savings");
    fireEvent.press(screen.getByRole("button", { name: "Savings" }));
    fireEvent.press(screen.getByRole("button", { name: "Saving for goals" }));
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Save and import CSV" })));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/activity/import", params: { accountId: "4", from: "onboarding" } });

    fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/onboarding");
  });

  it("from Activity, Add account → Import carries no origin", async () => {
    mockParams = {};
    render(<NewAccountScreen />);
    fireEvent.changeText(screen.getByLabelText("Name"), "Rainy Day Savings");
    fireEvent.press(screen.getByRole("button", { name: "Savings" }));
    fireEvent.press(screen.getByRole("button", { name: "Saving for goals" }));
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Save and import CSV" })));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/activity/import", params: { accountId: "4" } });
  });
});
