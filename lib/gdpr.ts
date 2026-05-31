/**
 * Utilidades RGPD: portabilidad (export) de los datos del usuario.
 *
 * `exportAndShareUserData` reúne todos los datos personales del usuario (RLS
 * garantiza que solo accede a los suyos), los escribe como JSON y abre el diálogo
 * de compartir del sistema para que el usuario los guarde/envíe.
 *
 * Nota: se exportan los METADATOS de los documentos (no los ficheros binarios);
 * los ficheros ya obran en poder del usuario y pueden descargarse desde la app.
 */

import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { supabase } from "@/lib/supabase";

export interface UserDataExport {
  exported_at: string;
  profile:   unknown;
  policies:  unknown[];
  claims:    unknown[];
  documents: unknown[];
  reminders: unknown[];
}

/** Reúne todos los datos personales del usuario autenticado. */
export async function gatherUserData(): Promise<UserDataExport> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado");

  const [profile, policies, claims, documents, reminders] = await Promise.all([
    supabase.from("users").select("*").eq("id", user.id).single(),
    supabase.from("policies").select("*"),
    supabase.from("claims").select("*"),
    supabase.from("documents").select("*"),
    supabase.from("reminders").select("*"),
  ]);

  const firstError =
    profile.error || policies.error || claims.error || documents.error || reminders.error;
  if (firstError) throw new Error(firstError.message);

  return {
    exported_at: new Date().toISOString(),
    profile:   profile.data,
    policies:  policies.data   ?? [],
    claims:    claims.data     ?? [],
    documents: documents.data  ?? [],
    reminders: reminders.data  ?? [],
  };
}

/**
 * Exporta los datos a un JSON y abre el diálogo de compartir.
 * @returns true si se compartió; false si el dispositivo no soporta compartir.
 */
export async function exportAndShareUserData(): Promise<boolean> {
  const data = await gatherUserData();
  const json = JSON.stringify(data, null, 2);

  const fileUri = `${FileSystem.documentDirectory}segurosmart-mis-datos.json`;
  await FileSystem.writeAsStringAsync(fileUri, json, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (!(await Sharing.isAvailableAsync())) return false;

  await Sharing.shareAsync(fileUri, {
    mimeType: "application/json",
    dialogTitle: "Exportar mis datos (RGPD)",
    UTI: "public.json",
  });
  return true;
}
