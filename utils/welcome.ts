// C9 (welcome and account screens): sign-in helpers for the Welcome screen,
// kept as plain functions so they can be tested.

export type PostLoginRoute = "/";

/**
 * Where to go after signing in: always Home (D-041, #53, amending D-023).
 * A user with no plan sees the no-plan card there, which opens onboarding
 * step 1; the first run no longer starts on Activity.
 */
export function postLoginRoute(): PostLoginRoute {
  return "/";
}

/**
 * Kinde SDK 1.3.1 returns null both when the user cancels and when sign-in
 * fails, so a failure to reach Kinde is checked first: a quick request to
 * the Kinde domain's public OpenID configuration. Offline (e.g. airplane
 * mode) this fails, and the Welcome screen shows its inline message instead
 * of opening a browser that can't load.
 */
export async function kindeReachable(
  domain: string | undefined = process.env.EXPO_PUBLIC_KINDE_APP_DOMAIN,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<boolean> {
  if (!domain) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${domain.replace(/\/$/, "")}/.well-known/openid-configuration`, {
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export type SignInOutcome = "signed_in" | "cancelled" | "unreachable";

/**
 * The Welcome screen's sign-in / sign-up flow, with its dependencies passed
 * in. Never logs token values.
 */
export async function signInFlow(deps: {
  reachable: () => Promise<boolean>;
  openKinde: () => Promise<unknown>; // client.login() or client.register()
  markLoggedIn: () => Promise<void>;
  loadUser: () => Promise<void>; // GET /me
  goTo: (route: PostLoginRoute) => void;
}): Promise<SignInOutcome> {
  if (!(await deps.reachable())) return "unreachable";
  const token = await deps.openKinde();
  if (!token) return "cancelled";

  await deps.markLoggedIn();
  try {
    await deps.loadUser();
  } catch {
    // go Home anyway: the tabs retry /me
  }
  deps.goTo(postLoginRoute());
  return "signed_in";
}

/**
 * PRIV1 (privacy basics; amends D-023): sign-up is closed while Budget Buddy is
 * invite only. Open only when the build sets EXPO_PUBLIC_SIGNUP_OPEN=true
 * exactly; anything else, or nothing, keeps it closed in every build.
 */
export const INVITE_ONLY = "Budget Buddy is invite only for now.";
export function signUpOpen(value: string | undefined = process.env.EXPO_PUBLIC_SIGNUP_OPEN): boolean {
  return value === "true";
}
