import * as SecureStore from 'expo-secure-store';

const KEY_TOKEN = 'brapi.token';

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** The token is stored ONLY in SecureStore (never in code, SQLite, bundle, or backup). */
export async function getBrapiToken(): Promise<string | null> {
  const token = await SecureStore.getItemAsync(KEY_TOKEN);
  return token && token.trim() ? token.trim() : null;
}

export async function saveBrapiToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_TOKEN, token.trim(), SECURE_OPTS);
}

export async function clearBrapiToken(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_TOKEN);
}
