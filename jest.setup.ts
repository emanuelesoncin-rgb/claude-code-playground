/**
 * Setup global de Jest para SeguroSmart.
 * Se ejecuta antes de cada archivo de tests.
 */

// Los matchers de jest-dom vienen integrados en @testing-library/react-native v13+
// (ya no se importa "@testing-library/jest-native/extend-expect").

// ── Mock de módulos nativos de Expo ──────────────────────────────────────────

jest.mock("expo-secure-store", () => ({
  getItemAsync:    jest.fn().mockResolvedValue(null),
  setItemAsync:    jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("expo-notifications", () => ({
  getPermissionsAsync:    jest.fn().mockResolvedValue({ status: "granted" }),
  requestPermissionsAsync:jest.fn().mockResolvedValue({ status: "granted" }),
  getExpoPushTokenAsync:  jest.fn().mockResolvedValue({ data: "ExponentPushToken[test]" }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue("notification-id-1"),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  AndroidImportance: { HIGH: 4 },
}));

jest.mock("expo-device", () => ({ isDevice: true }));

jest.mock("expo-constants", () => ({
  default: { expoConfig: { extra: { eas: { projectId: "test-project-id" } } } },
}));

jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync:       jest.fn().mockResolvedValue({ granted: true }),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchCameraAsync:       jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  MediaTypeOptions: { Images: "Images" },
}));

jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
}));

jest.mock("expo-linking", () => ({
  openURL:        jest.fn().mockResolvedValue(undefined),
  getInitialURL:  jest.fn().mockResolvedValue(null),
}));

jest.mock("react-native-gesture-handler", () => ({
  GestureHandlerRootView: ({ children }: any) => children,
  TouchableOpacity: require("react-native").TouchableOpacity,
}));

// ── Mock de expo-router ───────────────────────────────────────────────────────

jest.mock("expo-router", () => ({
  useRouter:            () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  Link:     ({ children }: any) => children,
  Redirect: () => null,
  Stack:    { Screen: () => null },
  Tabs:     { Screen: () => null },
}));

// ── Mock de Supabase ──────────────────────────────────────────────────────────
// El mock detallado está en __mocks__/lib/supabase.ts
// Aquí solo aseguramos que las variables de entorno existen

process.env.EXPO_PUBLIC_SUPABASE_URL     = "https://test.supabase.co";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";

// ── Silenciar warnings irrelevantes ──────────────────────────────────────────

const IGNORED_WARNINGS = [
  "Warning: ReactDOM.render is no longer supported",
  "Warning: An update to",
  "act(...)",
];

const originalWarn = console.warn;
console.warn = (...args: any[]) => {
  if (IGNORED_WARNINGS.some((w) => String(args[0]).includes(w))) return;
  originalWarn(...args);
};
