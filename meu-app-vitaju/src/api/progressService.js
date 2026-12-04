import { apiRequest } from './apiClient';

export function getAccountProgress(token) {
  return apiRequest('/api/me/progress', { token });
}
