// K-6 (import returns to Plan, not onboarding): Add account and Import can be
// opened from onboarding step 1 or from Activity. They sit in the Activity
// tab's stack, so a plain router.back() after an import started in onboarding
// went somewhere else (the Plan tab). Onboarding passes from=onboarding, the
// screens pass it on, and leaving goes back to where the user started.
type Leaver = { back: () => void; dismissTo: (href: "/onboarding") => void };

export type Origin = "onboarding" | null;

/** The route param, normalized: only "onboarding" counts. */
export function originOf(param: string | string[] | undefined): Origin {
  return (Array.isArray(param) ? param[0] : param) === "onboarding" ? "onboarding" : null;
}

/** Back to onboarding step 1 when the flow started there, else back to Activity. */
export function leave(router: Leaver, from: Origin): void {
  if (from === "onboarding") router.dismissTo("/onboarding");
  else router.back();
}

/** Extra params to carry the origin to the next screen ({} from Activity). */
export function originParams(from: Origin): { from?: "onboarding" } {
  return from ? { from } : {};
}
