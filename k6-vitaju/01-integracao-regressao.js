// TESTE DE INTEGRAÇÃO E REGRESSÃO (1 usuário, 1 iteração)
// Valida o contrato da API Vitaju ponta a ponta (HTTP -> validação -> JPA -> PostgreSQL).
// Rode a cada versão: se qualquer check falhar, o k6 termina com código de saída != 0.
//
//   k6 run 01-integracao-regressao.js
//   k6 run -e BASE_URL=http://192.168.1.10:8080 01-integracao-regressao.js
import http from 'k6/http';
import { check, group } from 'k6';
import { criarSessao, listarSessoes, buscarSessao, health, sessaoValida, isoAgo } from './lib/api.js';

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    checks: ['rate==1'],                 // regressão: 100% dos checks precisam passar
    http_req_duration: ['p(95)<1000'],   // sanidade de desempenho
  },
};

const esperado = (...codes) => ({ responseCallback: http.expectedStatuses(...codes) });

export default function () {
  const marcador = `k6-regressao-${Date.now()}`;
  let idCriado;
  let location;

  group('1. Health check', () => {
    const r = health();
    check(r, {
      'GET /api/health -> 200': (x) => x.status === 200,
      'status = ok': (x) => x.json('status') === 'ok',
    });
  });

  group('2. Criar sessão (fluxo principal do app)', () => {
    const body = sessaoValida({ exerciseName: marcador });
    const r = criarSessao(body);
    location = r.headers['Location'];
    idCriado = r.status === 201 ? r.json('id') : null;
    check(r, {
      'POST /api/sessions -> 201': (x) => x.status === 201,
      'header Location presente': () => !!location && location.includes('/api/sessions/'),
      'retorna id numérico': () => Number.isInteger(idCriado),
      'ecoa exerciseId': (x) => x.status === 201 && x.json('exerciseId') === body.exerciseId,
      'ecoa movementCount': (x) => x.status === 201 && x.json('movementCount') === 3,
      'ecoa detectedFrames': (x) => x.status === 201 && x.json('detectedFrames') === 84,
      'ecoa durationSeconds': (x) => x.status === 201 && x.json('durationSeconds') === 90,
      'startedAt em ISO-8601 (não timestamp numérico)': (x) =>
        x.status === 201 && typeof x.json('startedAt') === 'string',
    });
  });

  group('3. Consultar sessão criada (persistência)', () => {
    if (!idCriado) return;
    const r = buscarSessao(idCriado);
    check(r, {
      'GET /api/sessions/{id} -> 200': (x) => x.status === 200,
      'mesmo id': (x) => x.json('id') === idCriado,
      'nome persistido': (x) => x.json('exerciseName') === marcador,
    });
  });

  group('4. Listagem', () => {
    const r = listarSessoes();
    const lista = r.status === 200 ? r.json() : [];
    check(r, {
      'GET /api/sessions -> 200': (x) => x.status === 200,
      'é um array': () => Array.isArray(lista),
      'no máximo 50 itens': () => lista.length <= 50,
      'contém a sessão recém-criada': () => lista.some((s) => s.id === idCriado),
    });
  });

  group('5. Ordenação (mais recente primeiro)', () => {
    const antiga = criarSessao(sessaoValida({ exerciseName: `${marcador}-antiga`, startedAt: isoAgo(3600) }));
    const nova = criarSessao(sessaoValida({ exerciseName: `${marcador}-nova`, startedAt: isoAgo(2) }));
    const lista = listarSessoes().json();
    const posNova = lista.findIndex((s) => s.id === nova.json('id'));
    const posAntiga = lista.findIndex((s) => s.id === antiga.json('id'));
    check(null, {
      'sessão nova aparece antes da antiga': () => posNova !== -1 && (posAntiga === -1 || posNova < posAntiga),
    });
  });

  group('6. Recurso inexistente', () => {
    const r = buscarSessao(999999999, esperado(404));
    check(r, { 'GET id inexistente -> 404': (x) => x.status === 404 });
    const r2 = buscarSessao('abc', esperado(400));
    check(r2, { 'GET id não numérico -> 400': (x) => x.status === 400 });
  });

  group('7. Validações (devem responder 400)', () => {
    const casos = [
      ['movementCount negativo', { movementCount: -1 }],
      ['detectedFrames negativo', { detectedFrames: -1 }],
      ['durationSeconds = 0', { durationSeconds: 0 }],
      ['exerciseId vazio', { exerciseId: '' }],
      ['exerciseId > 40 caracteres', { exerciseId: 'x'.repeat(41) }],
      ['exerciseName vazio', { exerciseName: '   ' }],
      ['exerciseName > 120 caracteres', { exerciseName: 'x'.repeat(121) }],
      ['startedAt no futuro', { startedAt: new Date(Date.now() + 86400000).toISOString() }],
      ['startedAt ausente', { startedAt: null }],
    ];
    for (const [nome, override] of casos) {
      const r = criarSessao(sessaoValida(override), esperado(400));
      check(r, { [`rejeita ${nome} -> 400`]: (x) => x.status === 400 });
    }
    const semCampo = criarSessao({ exerciseId: 'bracos' }, esperado(400));
    check(semCampo, { 'rejeita corpo incompleto -> 400': (x) => x.status === 400 });

    const jsonQuebrado = criarSessao('{ isto nao e json', esperado(400));
    check(jsonQuebrado, { 'rejeita JSON malformado -> 400': (x) => x.status === 400 });
  });

  group('8. Valores limite aceitos', () => {
    const r = criarSessao(sessaoValida({ movementCount: 0, detectedFrames: 0, durationSeconds: 1 }));
    check(r, { 'aceita movementCount=0, frames=0, duração=1 -> 201': (x) => x.status === 201 });
    const r2 = criarSessao(sessaoValida({ exerciseId: 'x'.repeat(40), exerciseName: 'x'.repeat(120) }));
    check(r2, { 'aceita exerciseId=40 e nome=120 caracteres -> 201': (x) => x.status === 201 });
  });
}
