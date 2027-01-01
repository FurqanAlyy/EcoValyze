import * as SecureStore from 'expo-secure-store';

const key = 'ecovalyze.sessionToken';

/** The session token is the only thing kept on the device. */
export const tokenStore = {
  read: () => SecureStore.getItemAsync(key),
  save: (token: string) => SecureStore.setItemAsync(key, token),
  clear: () => SecureStore.deleteItemAsync(key),
};
