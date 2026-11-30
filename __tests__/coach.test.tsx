// C4 (coach chat screen): SPEC_COACH_QA §8 on a mocked coach (no network).
import React from "react";
import { AccessibilityInfo } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AxiosError, AxiosHeaders } from "axios";

const mockAsk = jest.fn();
const mockPush = jest.fn();
jest.mock("@/utils/coachApi", () => ({ askCoach: (...a: unknown[]) => mockAsk(...a) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/utils/api", () => ({ api: {} }));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("@/components/brand/Mascot", () => ({ Mascot: () => null }));

import CoachScreen from "@/app/(tabs)/coach";
import { useCoachStore } from "@/store/coach";

const DINING = "How much did I spend on dining out this month?";
const reply = (text: string, extra: Partial<{ sources: { tool: string; label: string }[]; actions: string[] }> = {}) => ({
  reply: text,
  sources: extra.sources ?? [],
  figure_check: "passed",
  actions: extra.actions ?? [],
});
const offline = () => new AxiosError("Network Error", "ERR_NETWORK", { headers: new AxiosHeaders() });

describe("Coach screen (C4)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    act(() => useCoachStore.getState().clear());
  });

  it("empty state: the four starters; tapping one sends it and shows the answer with its sources", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
    mockAsk.mockResolvedValue(
      reply("You've spent $142.39 on Dining Out so far this month.", { sources: [{ tool: "get_spending_summary", label: "Spending · Nov 1–29 · data through Nov 29" }] }),
    );
    render(<CoachScreen />);
    expect(screen.getByText("Ask me about your money")).toBeTruthy();
    for (const q of [DINING, "Am I on track this week?", "What changed compared with last month?", "How's my car fund going?"]) {
      expect(screen.getByRole("button", { name: q })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: "New chat" })).toBeNull();
    expect(screen.getByText("Answers from your own numbers")).toBeTruthy();

    fireEvent.press(screen.getByRole("button", { name: DINING }));
    expect(screen.getByLabelText(`You: ${DINING}`)).toBeTruthy();
    expect(await screen.findByText("$142.39")).toBeTruthy(); // the amount, bold, inside the answer
    expect(screen.getByText("Based on: Spending · Nov 1–29 · data through Nov 29")).toBeTruthy();
    expect(mockAsk).toHaveBeenCalledWith([{ role: "user", content: DINING }]);
    expect(announce).toHaveBeenCalledWith("Coach: You've spent $142.39 on Dining Out so far this month.");
    expect(screen.queryByRole("button", { name: "Make a plan" })).toBeNull();
    expect(screen.getByText("Answers from your numbers")).toBeTruthy(); // the design's shorter subtitle beside New chat
  });

  it("typing: the input and Send are disabled while the coach answers; a follow-up sends the history", async () => {
    let answer!: (value: unknown) => void;
    mockAsk.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    render(<CoachScreen />);
    fireEvent.changeText(screen.getByLabelText("Ask about your money"), "Am I on track?");
    fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByLabelText("The coach is answering")).toBeTruthy();
    expect(screen.getByLabelText("Ask about your money").props.editable).toBe(false);
    expect(screen.getByRole("button", { name: "Send" }).props.accessibilityState).toMatchObject({ disabled: true });
    await act(async () => answer(reply("You have $63.73 left to spend this week.")));
    expect(screen.queryByLabelText("The coach is answering")).toBeNull();

    mockAsk.mockResolvedValueOnce(reply("Groceries: $48.20."));
    fireEvent.changeText(screen.getByLabelText("Ask about your money"), "And groceries?");
    fireEvent(screen.getByLabelText("Ask about your money"), "submitEditing");
    await screen.findByText("$48.20");
    expect(mockAsk).toHaveBeenLastCalledWith([
      { role: "user", content: "Am I on track?" },
      { role: "assistant", content: "You have $63.73 left to spend this week." },
      { role: "user", content: "And groceries?" },
    ]);
  });

  it("no plan yet: the server's make_plan action shows a link to the plan flow", async () => {
    mockAsk.mockResolvedValue(reply("You don't have a plan for November yet.", { actions: ["make_plan"] }));
    render(<CoachScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Am I on track this week?" }));
    fireEvent.press(await screen.findByRole("button", { name: "Make a plan" }));
    expect(mockPush).toHaveBeenCalledWith("/onboarding");
  });

  it("offline: a friendly error with Retry; Retry asks the same question again without repeating it", async () => {
    mockAsk.mockRejectedValueOnce(offline()).mockResolvedValueOnce(reply("Your car fund is $1,260.00 of $3,000.00."));
    render(<CoachScreen />);
    fireEvent.press(screen.getByRole("button", { name: "How's my car fund going?" }));
    expect(await screen.findByText("I couldn't reach Budget Buddy. Check your connection and try again.")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("$1,260.00")).toBeTruthy();
    expect(screen.queryByText(/couldn't reach/)).toBeNull();
    expect(screen.getAllByLabelText("You: How's my car fund going?")).toHaveLength(1);
    expect(mockAsk).toHaveBeenNthCalledWith(2, [{ role: "user", content: "How's my car fund going?" }]);
  });

  it("the daily cap: the server's message, with Retry", async () => {
    const config = { headers: new AxiosHeaders() };
    mockAsk.mockRejectedValue(
      new AxiosError("cap", "ERR", config, {}, { status: 429, statusText: "", headers: {}, config, data: { error: "ai_cap_reached", message: "You've used today's coach questions." } }),
    );
    render(<CoachScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Am I on track this week?" }));
    expect(await screen.findByText("You've used today's coach questions.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("New chat clears the conversation; an answer that arrives afterwards is dropped", async () => {
    let answer!: (value: unknown) => void;
    mockAsk.mockResolvedValueOnce(reply("Fine.")).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    render(<CoachScreen />);
    fireEvent.press(screen.getByRole("button", { name: "Am I on track this week?" }));
    await screen.findByText("Fine.");
    fireEvent.press(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText("Ask me about your money")).toBeTruthy();

    fireEvent.press(screen.getByRole("button", { name: DINING }));
    act(() => useCoachStore.getState().clear());
    await act(async () => answer(reply("Late answer.")));
    expect(screen.queryByText("Late answer.")).toBeNull();
    expect(useCoachStore.getState().items).toEqual([]);
  });
});
