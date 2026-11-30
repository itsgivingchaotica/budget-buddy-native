// Client #22: which rows get the "by coach" marker, and the sheet's wording.
import { BY_COACH_EMPTY, alsoUpdatesNote, changedMessage, isByCoach } from "@/utils/byCoach";

describe("by coach (client #22)", () => {
  it("only rows the coach categorized and nobody has reviewed or corrected", () => {
    const row = { categorization_source: "ai", needs_review: false, transfer_suggested: false };
    expect(isByCoach(row)).toBe(true);
    expect(isByCoach({ ...row, needs_review: true })).toBe(false); // still on Review
    expect(isByCoach({ ...row, transfer_suggested: true })).toBe(false); // on Transfers
    for (const source of ["user", "memory", "rule", "transfer", "none"]) expect(isByCoach({ ...row, categorization_source: source })).toBe(false);
  });

  it("'Also updates N other rows from <merchant>' only when N > 0", () => {
    expect(alsoUpdatesNote(2, "SQ *HARBOR BEAN")).toBe("Also updates 2 other rows from SQ *HARBOR BEAN");
    expect(alsoUpdatesNote(1, "SQ *HARBOR BEAN")).toBe("Also updates 1 other row from SQ *HARBOR BEAN");
    expect(alsoUpdatesNote(0, "SQ *HARBOR BEAN")).toBeNull();
    expect(alsoUpdatesNote(undefined, "SQ *HARBOR BEAN")).toBeNull();
  });

  it("the toast and the empty state", () => {
    expect(changedMessage("Dining Out", 2)).toBe("Changed to Dining Out · 2 others too");
    expect(changedMessage("Dining Out", 0)).toBe("Changed to Dining Out");
    expect(BY_COACH_EMPTY).toBe("Nothing categorized by the coach to check");
  });
});
