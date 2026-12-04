import { apiRequest } from './apiClient';

export function registerAccount(account) {
  return apiRequest('/api/auth/register', { method: 'POST', body: account });
}

export function loginAccount(credentials) {
  return apiRequest('/api/auth/login', { method: 'POST', body: credentials });
}

export function getCurrentAccount(token) {
  return apiRequest('/api/auth/me', { token });
}

export function logoutAccount(token) {
  return apiRequest('/api/auth/logout', { method: 'POST', token });
}

export function getUserPreferences(token) {
  return apiRequest('/api/me/preferences', { token });
}

export function updateUserPreferences(token, preferences) {
  return apiRequest('/api/me/preferences', {
    method: 'PUT',
    token,
    body: preferences,
  });
}
