import { apiRequest } from './apiClient';

export function getExerciseRecommendations(token) {
  return apiRequest('/api/recommendations', { token });
}
