// C4 (coach chat screen): the chat, in memory only (SPEC_COACH_QA §8, §11.1):
// not persisted, cleared on log out and by "New chat".
import { create } from "zustand";
import { askCoach } from "@/utils/coachApi";
import { coachError, requestMessages, type ChatItem } from "@/utils/coach";

type CoachState = {
  items: ChatItem[];
  pending: boolean;
  /** Ask a question (ignored while an answer is pending or if blank). */
  send: (question: string) => Promise<void>;
  /** Ask the last failed question again (replaces its error bubble). */
  retry: () => Promise<void>;
  /** "New chat" and log out: forget everything; a late answer is dropped. */
  clear: () => void;
};

let nextId = 1;
let chat = 0; // bumped by clear(), so an answer for a cleared chat is ignored

export const useCoachStore = create<CoachState>((set, get) => {
  async function ask(question: string, history: ChatItem[]) {
    const mine = chat;
    set({ pending: true });
    try {
      const reply = await askCoach(requestMessages(history, question));
      if (mine !== chat) return;
      set((s) => ({ items: [...s.items, { id: nextId++, kind: "coach", text: reply.reply, sources: reply.sources, actions: reply.actions }] }));
    } catch (error) {
      if (mine !== chat) return;
      const { text, retryable } = coachError(error);
      set((s) => ({ items: [...s.items, { id: nextId++, kind: "error", text, retryable, question }] }));
    } finally {
      if (mine === chat) set({ pending: false });
    }
  }

  return {
    items: [],
    pending: false,

    send: async (question) => {
      const q = question.trim();
      if (!q || get().pending) return;
      const history = get().items;
      set({ items: [...history, { id: nextId++, kind: "user", text: q }] });
      await ask(q, history);
    },

    retry: async () => {
      const items = get().items;
      const last = items[items.length - 1];
      if (get().pending || !last || last.kind !== "error" || !last.retryable) return;
      const withoutError = items.slice(0, -1);
      set({ items: withoutError });
      // The question is already on screen; send the history before it.
      await ask(last.question, withoutError.slice(0, -1));
    },

    clear: () => {
      chat += 1;
      set({ items: [], pending: false });
    },
  };
});
