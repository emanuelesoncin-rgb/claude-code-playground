/**
 * Tests: onboarding.store
 */

import { act } from "react-test-renderer";

const mockGetItem    = jest.fn();
const mockSetItem    = jest.fn();
const mockRemoveItem = jest.fn();

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem:    mockGetItem,
  setItem:    mockSetItem,
  removeItem: mockRemoveItem,
}));

import { useOnboardingStore } from "@/store/onboarding.store";

const getStore = () => useOnboardingStore.getState();
const reset    = () => useOnboardingStore.setState({
  hasCompletedOnboarding: null, profileType: null, loading: true,
});

beforeEach(() => {
  jest.clearAllMocks();
  reset();
});

describe("initialize", () => {
  it("marca hasCompletedOnboarding=false si AsyncStorage no tiene el flag", async () => {
    mockGetItem.mockResolvedValue(null);

    await act(async () => { await getStore().initialize(); });

    expect(getStore().hasCompletedOnboarding).toBe(false);
    expect(getStore().loading).toBe(false);
  });

  it("marca hasCompletedOnboarding=true si AsyncStorage tiene 'true'", async () => {
    mockGetItem.mockImplementation((key: string) =>
      Promise.resolve(key.includes("done") ? "true" : null)
    );

    await act(async () => { await getStore().initialize(); });

    expect(getStore().hasCompletedOnboarding).toBe(true);
  });

  it("restaura profileType desde AsyncStorage", async () => {
    mockGetItem.mockImplementation((key: string) =>
      Promise.resolve(key.includes("profile") ? "family" : "true")
    );

    await act(async () => { await getStore().initialize(); });

    expect(getStore().profileType).toBe("family");
  });
});

describe("completeOnboarding", () => {
  it("persiste el flag y actualiza el estado", async () => {
    mockSetItem.mockResolvedValue(undefined);

    await act(async () => { await getStore().completeOnboarding(); });

    expect(mockSetItem).toHaveBeenCalledWith("@segurosmart:onboarding_done", "true");
    expect(getStore().hasCompletedOnboarding).toBe(true);
  });
});

describe("skipOnboarding", () => {
  it("comportamiento idéntico a completeOnboarding", async () => {
    mockSetItem.mockResolvedValue(undefined);

    await act(async () => { await getStore().skipOnboarding(); });

    expect(getStore().hasCompletedOnboarding).toBe(true);
  });
});

describe("setProfileType", () => {
  it("guarda el tipo en estado y AsyncStorage", () => {
    mockSetItem.mockResolvedValue(undefined);
    getStore().setProfileType("family");

    expect(getStore().profileType).toBe("family");
    expect(mockSetItem).toHaveBeenCalledWith("@segurosmart:profile_type", "family");
  });
});

describe("resetOnboarding", () => {
  it("borra ambas claves y resetea el estado", async () => {
    mockRemoveItem.mockResolvedValue(undefined);
    useOnboardingStore.setState({ hasCompletedOnboarding: true, profileType: "individual" });

    await act(async () => { await getStore().resetOnboarding(); });

    expect(mockRemoveItem).toHaveBeenCalledTimes(2);
    expect(getStore().hasCompletedOnboarding).toBe(false);
    expect(getStore().profileType).toBeNull();
  });
});
