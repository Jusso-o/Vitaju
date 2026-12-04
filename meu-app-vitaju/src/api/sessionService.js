import { apiRequest } from './apiClient';

export function saveExerciseSession(session, token) {
  return apiRequest('/api/sessions', {
    method: 'POST',
    token,
    body: session,
  });
}
