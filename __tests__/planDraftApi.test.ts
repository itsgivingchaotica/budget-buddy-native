// C6: approving twice (a double tap, or a retry after a timeout) answers 409
// already_approved, which means the plan is saved: success, not an error.
const mockPost = jest.fn();
jest.mock("@/utils/api", () => ({ api: { post: (...a: unknown[]) => mockPost(...a) } }));
jest.mock("@/utils/activityApi", () => ({
  apiError: (e: { response?: { status?: number; data?: { error?: string } } }) => ({ status: e?.response?.status, code: e?.response?.data?.error }),
}));
import { approveDraft } from "@/utils/planDraftApi";

const rejection = (status: number, error: string) => Promise.reject({ response: { status, data: { error } } });

describe("approveDraft", () => {
  it("approved, with the bills and goals that were kept", async () => {
    mockPost.mockResolvedValueOnce({ data: { kept: [{ type: "bill", name: "Rent" }] } });
    await expect(approveDraft(7)).resolves.toEqual({ status: "approved", kept: [{ type: "bill", name: "Rent" }] });
    expect(mockPost).toHaveBeenCalledWith("/plan_proposals/7/approve");
  });

  it("409 already_approved → success; stale (422) or replaced (409 not_a_draft) → refresh; anything else → error", async () => {
    mockPost.mockReturnValueOnce(rejection(409, "already_approved"));
    await expect(approveDraft(7)).resolves.toEqual({ status: "approved", kept: [] });
    mockPost.mockReturnValueOnce(rejection(422, "stale"));
    await expect(approveDraft(7)).resolves.toEqual({ status: "stale" });
    mockPost.mockReturnValueOnce(rejection(409, "not_a_draft"));
    await expect(approveDraft(7)).resolves.toEqual({ status: "stale" });
    mockPost.mockReturnValueOnce(rejection(422, "invalid"));
    await expect(approveDraft(7)).rejects.toBeTruthy();
  });
});
