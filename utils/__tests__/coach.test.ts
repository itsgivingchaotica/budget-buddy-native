// C4 (coach chat screen): what the app sends and how it shows answers (SPEC_COACH_QA §6–§8).
import { AxiosError, AxiosHeaders } from "axios";
import { MAX_QUESTION, coachError, moneyParts, requestMessages, sourcesLine, type ChatItem } from "@/utils/coach";

const user = (id: number, text: string): ChatItem => ({ id, kind: "user", text });
const coach = (id: number, text: string): ChatItem => ({ id, kind: "coach", text, sources: [], actions: [] });
const axiosError = (status?: number, data?: unknown) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError("x", "ERR", config, {}, status ? { status, statusText: "", headers: {}, config, data } : undefined);
};

describe("requestMessages (§6)", () => {
  it("sends the earlier questions and answers, then the question; error bubbles are left out", () => {
    const history: ChatItem[] = [
      user(1, "Dining out this month?"),
      coach(2, "You've spent $186.40 on Dining Out."),
      user(3, "And groceries?"),
      { id: 4, kind: "error", text: "Couldn't reach Budget Buddy.", retryable: true, question: "And groceries?" },
    ];
    expect(requestMessages(history, "  Am I on track?  ")).toEqual([
      { role: "user", content: "Dining out this month?" },
      { role: "assistant", content: "You've spent $186.40 on Dining Out." },
      { role: "user", content: "And groceries?" },
      { role: "user", content: "Am I on track?" },
    ]);
  });

  it("at most 10 messages, starting with a question; long texts cut to the server's limits", () => {
    const history = Array.from({ length: 14 }, (_, i) => (i % 2 === 0 ? user(i, `q${i}`) : coach(i, `a${i}`)));
    const sent = requestMessages(history, "new");
    // The last 9 earlier messages start with an answer (a5), so it's dropped: 8 + the question.
    expect(sent).toHaveLength(9);
    expect(sent[0]).toEqual({ role: "user", content: "q6" });
    expect(sent[sent.length - 1]).toEqual({ role: "user", content: "new" });
    expect(requestMessages([coach(1, "x".repeat(2500))], "q")).toEqual([{ role: "user", content: "q" }]);
    expect(requestMessages([user(1, "y".repeat(2500))], "q")[0].content).toHaveLength(2000);
    expect(requestMessages([], "z".repeat(600))[0].content).toHaveLength(MAX_QUESTION);
  });
});

describe("moneyParts (display only)", () => {
  it("bolds every amount, as the server wrote it", () => {
    expect(moneyParts("You spent $2,949.03 against $3,118.21, down -$169.18 (5.4%). $94 left.")).toEqual([
      { text: "You spent ", bold: false },
      { text: "$2,949.03", bold: true },
      { text: " against ", bold: false },
      { text: "$3,118.21", bold: true },
      { text: ", down ", bold: false },
      { text: "-$169.18", bold: true },
      { text: " (5.4%). ", bold: false },
      { text: "$94", bold: true },
      { text: " left.", bold: false },
    ]);
    expect(moneyParts("No figures here.")).toEqual([{ text: "No figures here.", bold: false }]);
  });
});

describe("sourcesLine (§5)", () => {
  it("'Based on:' with each label once; none for no sources", () => {
    const spending = { tool: "get_spending_summary", label: "Spending · Nov 1–21 · data through Nov 21" };
    expect(sourcesLine([spending])).toBe("Based on: Spending · Nov 1–21 · data through Nov 21");
    expect(sourcesLine([spending, spending, { tool: "get_week_outlook", label: "This week · Nov 16–Nov 22" }])).toBe(
      "Based on: Spending · Nov 1–21 · data through Nov 21; This week · Nov 16–Nov 22",
    );
    expect(sourcesLine([])).toBeNull();
  });
});

describe("coachError (§7)", () => {
  it("429 and 503 show the server's message with Retry; offline says so; 422 asks for a shorter question", () => {
    expect(coachError(axiosError(429, { error: "ai_cap_reached", message: "You've reached today's coach limit." }))).toEqual({
      text: "You've reached today's coach limit.",
      retryable: true,
    });
    expect(coachError(axiosError(503, { error: "coach_unavailable", message: "The coach is taking a break." })).text).toBe("The coach is taking a break.");
    expect(coachError(axiosError())).toEqual({ text: "I couldn't reach Budget Buddy. Check your connection and try again.", retryable: true });
    expect(coachError(axiosError(422, { error: "invalid" }))).toEqual({
      text: "That question is too long. Try asking it in under 500 characters.",
      retryable: false,
    });
    expect(coachError(axiosError(500)).retryable).toBe(true);
    expect(coachError(new Error("boom")).retryable).toBe(true);
  });
});
