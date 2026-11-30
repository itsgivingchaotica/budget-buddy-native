// C4 (coach chat screen): the coach's pure logic, kept out of the screen so it
// can be tested. SPEC_COACH_QA §6–§8. The app does no maths: every figure is in
// the server's reply text; this only decides what to send and how to show it.
import { isAxiosError } from "axios";
import type { CoachMessage, CoachSource } from "@/utils/coachApi";

/** The four starter questions (§1, design Coach.png). Tapping one sends it. */
export const STARTERS = [
  "How much did I spend on dining out this month?",
  "Am I on track this week?",
  "What changed compared with last month?",
  "How's my car fund going?",
] as const;

/** §6: the server takes the last 10 messages, each ≤ 2,000 characters; the question ≤ 500. */
export const MAX_MESSAGES = 10;
export const MAX_CONTENT = 2000;
export const MAX_QUESTION = 500;

export type ChatItem =
  | { id: number; kind: "user"; text: string }
  | { id: number; kind: "coach"; text: string; sources: CoachSource[]; actions: string[] }
  | { id: number; kind: "error"; text: string; retryable: boolean; question: string };

/**
 * What to send for a new question: the earlier questions and answers (never
 * error bubbles), the last 9 of them, then the question. Long texts are cut to
 * the server's limits so a request is never refused for the history's sake.
 */
export function requestMessages(history: ChatItem[], question: string): CoachMessage[] {
  const earlier = history
    .filter((item): item is Extract<ChatItem, { kind: "user" | "coach" }> => item.kind === "user" || item.kind === "coach")
    .map((item): CoachMessage => ({ role: item.kind === "user" ? "user" : "assistant", content: item.text.slice(0, MAX_CONTENT) }))
    .slice(-(MAX_MESSAGES - 1));
  // The server wants the conversation to start with a question.
  while (earlier.length && earlier[0].role !== "user") earlier.shift();
  return [...earlier, { role: "user", content: question.trim().slice(0, MAX_QUESTION) }];
}

/** Money in a reply, for bold display (design Coach-Chat.png): "$1,234.56", "-$12.10", "$94". */
const MONEY = /(-?\$\d{1,3}(?:,\d{3})+(?:\.\d{2})?|-?\$\d+(?:\.\d{2})?)/g;

export function moneyParts(text: string): { text: string; bold: boolean }[] {
  return text
    .split(MONEY)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, bold: /^-?\$\d/.test(part) }));
}

/** "Based on: Spending · Nov 1–21 · data through Nov 21" (§5); several sources joined with "; ". */
export function sourcesLine(sources: CoachSource[]): string | null {
  const labels = [...new Set(sources.map((s) => s.label))];
  return labels.length ? `Based on: ${labels.join("; ")}` : null;
}

const OFFLINE = "I couldn't reach Budget Buddy. Check your connection and try again.";
const UNAVAILABLE = "The coach isn't available right now. The rest of the app still works; try again in a moment.";
const TOO_LONG = `That question is too long. Try asking it in under ${MAX_QUESTION} characters.`;

/**
 * The error bubble's text and whether Retry makes sense (§7): 429 (rate limit or
 * the daily AI cap) and 503 use the server's own friendly message; no response
 * means offline; 422 means the question itself needs changing.
 */
export function coachError(error: unknown): { text: string; retryable: boolean } {
  if (!isAxiosError(error)) return { text: UNAVAILABLE, retryable: true };
  const response = error.response;
  if (!response) return { text: OFFLINE, retryable: true };
  const message = typeof response.data?.message === "string" ? response.data.message : null;
  if (response.status === 422) return { text: TOO_LONG, retryable: false };
  if (response.status === 429 || response.status === 503) return { text: message ?? UNAVAILABLE, retryable: true };
  return { text: UNAVAILABLE, retryable: true };
}
