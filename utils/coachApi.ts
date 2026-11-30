// C4 (coach chat screen): the coach call, through utils/api.ts (C0).
// SPEC_COACH_QA §7. Stateless: the app sends the recent messages each time.
import { api } from "@/utils/api";

export type CoachMessage = { role: "user" | "assistant"; content: string };
export type CoachSource = { tool: string; label: string };
export type CoachReply = {
  reply: string;
  sources: CoachSource[];
  figure_check: "passed" | "corrected" | "fallback";
  /** Links to show under this answer, decided by the server: "make_plan" (§7). */
  actions: string[];
};

export async function askCoach(messages: CoachMessage[]): Promise<CoachReply> {
  const { data } = await api.post<CoachReply>("/coach/messages", { messages });
  return { ...data, sources: data.sources ?? [], actions: data.actions ?? [] };
}
