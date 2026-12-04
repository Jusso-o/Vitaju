import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'vitaju.access-token';

export function getStoredAuthToken() {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export function storeAuthToken(token) {
  return SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
}

export function clearStoredAuthToken() {
  return SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
}
