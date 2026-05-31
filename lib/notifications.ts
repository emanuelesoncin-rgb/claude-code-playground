import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,   // sustituye al obsoleto shouldShowAlert en SDK 54
    shouldShowList:   true,
    shouldPlaySound:  true,
    shouldSetBadge:   false,
  }),
});

const PLACEHOLDER_PROJECT_ID = "00000000-0000-0000-0000-000000000000";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** projectId válido = UUID real y distinto del placeholder de plantilla. */
function getValidProjectId(): string | null {
  const id = Constants.expoConfig?.extra?.eas?.projectId;
  if (!id || id === PLACEHOLDER_PROJECT_ID || !UUID_RE.test(id)) return null;
  return id;
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return null;

  // El canal de Android es local: se crea siempre, independiente del push remoto.
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("reminders", {
      name:       "Recordatorios de pólizas",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  // El push remoto requiere un projectId real y un dev/prod build:
  // Expo Go (appOwnership === "expo") ya no soporta tokens push en SDK 53+.
  const projectId = getValidProjectId();
  const isExpoGo  = Constants.appOwnership === "expo";

  if (!projectId || isExpoGo) {
    if (__DEV__) {
      console.warn(
        "[notifications] Push remoto omitido: " +
          (!projectId
            ? "configura un EAS_PROJECT_ID real con `eas init`."
            : "Expo Go no soporta tokens push; usa un development build."),
      );
    }
    return null;
  }

  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (err) {
    if (__DEV__) console.warn("[notifications] getExpoPushTokenAsync falló:", err);
    return null;
  }
}

export async function scheduleLocalReminder(
  policyId:    string,
  insurerName: string,
  daysBefore:  number,
  expiryDate:  Date
): Promise<string> {
  const triggerDate = new Date(expiryDate);
  triggerDate.setDate(triggerDate.getDate() - daysBefore);
  triggerDate.setHours(9, 0, 0, 0);

  // Guard: un trigger DATE en el pasado se dispararía de inmediato. Si la fecha
  // ya pasó, omitimos la programación y devolvemos "" (sin id de notificación).
  if (triggerDate.getTime() <= Date.now()) return "";

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `Tu seguro vence en ${daysBefore} días`,
      body:  `La póliza de ${insurerName} vence el ${expiryDate.toLocaleDateString("es-ES")}.`,
      data:  { policyId },
    },
    trigger: {
      type:      Notifications.SchedulableTriggerInputTypes.DATE,
      date:      triggerDate,
      channelId: "reminders",   // ignorado en iOS; usa el canal local en Android
    },
  });
}
