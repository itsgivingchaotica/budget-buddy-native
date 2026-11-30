// C4 (coach chat screen): log out clears the chat (SPEC_COACH_QA §8, §11.1).
import { act, renderHook } from "@testing-library/react-native";

const mockReplace = jest.fn();
const mockClearUser = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace, push: jest.fn() }) }));
jest.mock("@/utils/KindeConfig", () => ({ client: { logout: jest.fn().mockResolvedValue(true) } }));
jest.mock("@/utils/services", () => ({ __esModule: true, default: { clearAllData: jest.fn().mockResolvedValue(undefined) } }));
jest.mock("@/utils/api", () => ({ api: {} }));
jest.mock("@/store/budget", () => {
  const store = (sel: (s: unknown) => unknown) => sel({ clearUser: mockClearUser, fetchUserData: jest.fn() });
  (store as unknown as { persist: unknown }).persist = { clearStorage: jest.fn().mockResolvedValue(undefined) };
  return { useBudgetStore: store };
});

import { useLogout } from "@/hooks/useSession";
import { useCoachStore } from "@/store/coach";

it("log out forgets the coach chat along with the rest of the session", async () => {
  useCoachStore.setState({ items: [{ id: 1, kind: "user", text: "How much did I spend on dining out this month?" }], pending: false });
  const { result } = renderHook(() => useLogout());
  await act(async () => {
    await result.current();
  });
  expect(useCoachStore.getState().items).toEqual([]);
  expect(mockClearUser).toHaveBeenCalled();
  expect(mockReplace).toHaveBeenCalledWith("/login");
});
