import * as SecureStore from 'expo-secure-store';

const key = 'ecovalyze.sessionToken';

/** Keeps API calls working for this session if the phone's secure storage fails. */
let currentToken: string | null = null;

/** The session token is the only thing kept on the device. */
export const tokenStore = {
  read: async (): Promise<string | null> => currentToken ?? (await SecureStore.getItemAsync(key)),
  save: async (token: string): Promise<void> => {
    currentToken = token;
    await SecureStore.setItemAsync(key, token);
  },
  clear: async (): Promise<void> => {
    currentToken = null;
    await SecureStore.deleteItemAsync(key);
  },
};
