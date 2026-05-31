import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import type { Database } from "@/types/database";
import { ENV } from "@/lib/env";

const supabaseUrl     = ENV.supabaseUrl;
const supabaseAnonKey = ENV.supabaseAnonKey;

// Adaptador de storage usando SecureStore (cifrado en hardware en iOS/Android)
// para almacenar el token JWT de Supabase de forma segura.
//
// SecureStore limita cada valor a 2048 bytes en Android. La sesión de Supabase
// (JWT + refresh token + metadata) puede superarlo: setItemAsync lanza y revienta
// el arranque al persistir/refrescar el token. Para mantener el cifrado por
// hardware, troceamos los valores grandes en fragmentos < 2048 bytes.
const CHUNK_SIZE = 2000;        // margen bajo el límite de 2048 (tokens = ASCII, 1 char ≈ 1 byte)
const CHUNK_PREFIX = "__chunks__:";

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    const head = await SecureStore.getItemAsync(key);
    if (head === null) return null;
    // Valor pequeño guardado directamente (no troceado).
    if (!head.startsWith(CHUNK_PREFIX)) return head;

    const count = parseInt(head.slice(CHUNK_PREFIX.length), 10);
    let value = "";
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part === null) return null;   // fragmento perdido → tratar como sin sesión
      value += part;
    }
    return value;
  },

  setItem: async (key: string, value: string): Promise<void> => {
    // Limpia posibles fragmentos de un guardado anterior antes de reescribir.
    await ExpoSecureStoreAdapter.removeItem(key);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const count = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(key, `${CHUNK_PREFIX}${count}`);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    }
  },

  removeItem: async (key: string): Promise<void> => {
    const head = await SecureStore.getItemAsync(key);
    if (head?.startsWith(CHUNK_PREFIX)) {
      const count = parseInt(head.slice(CHUNK_PREFIX.length), 10);
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${key}.${i}`);
      }
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage:          ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession:   true,
    detectSessionInUrl: false,  // no aplica en React Native
  },
});
