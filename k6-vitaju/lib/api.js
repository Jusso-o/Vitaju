import http from 'k6/http';

export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };

export const EXERCISES = [
  ['bracos', 'Mobilidade dos braços'],
  ['inclinacao_lateral', 'Inclinação lateral'],
  ['marcha', 'Marcha no lugar'],
  ['elevacao_lateral_perna', 'Elevação lateral da perna'],
  ['agachamento_parcial', 'Agachamento parcial'],
];

// startedAt precisa ser @PastOrPresent: usamos "agora - 5s" para evitar problema de relógio.
export function isoAgo(segundos = 5) {
  return new Date(Date.now() - segundos * 1000).toISOString();
}

export function sessaoValida(sobrescrever = {}) {
  const [exerciseId, exerciseName] = EXERCISES[Math.floor(Math.random() * EXERCISES.length)];
  return {
    exerciseId,
    exerciseName,
    movementCount: 3,
    detectedFrames: 84,
    durationSeconds: 90,
    startedAt: isoAgo(5),
    ...sobrescrever,
  };
}

// "endpoint" é uma tag própria: permite thresholds por endpoint e evita
// que /api/sessions/1, /api/sessions/2... virem milhares de séries diferentes.
export function health() {
  return http.get(`${BASE_URL}/api/health`, { tags: { endpoint: 'health' } });
}

export function criarSessao(body, extra = {}) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  return http.post(`${BASE_URL}/api/sessions`, payload, {
    ...JSON_HEADERS,
    tags: { endpoint: 'criar' },
    ...extra,
  });
}

export function listarSessoes() {
  return http.get(`${BASE_URL}/api/sessions`, { tags: { endpoint: 'listar' } });
}

export function buscarSessao(id, extra = {}) {
  return http.get(`${BASE_URL}/api/sessions/${id}`, { tags: { endpoint: 'buscar' }, ...extra });
}
