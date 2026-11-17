// TESTE DE CARGA: usuários simultâneos em volume ESPERADO. Objetivo: provar que
// a API atende dentro do SLA (p95 < 500 ms, < 1% de erro) sob uso normal.
//
//   k6 run 02-carga.js
//   k6 run -e BASE_URL=http://192.168.1.10:8080 -e VUS=50 -e HOLD=5m 02-carga.js
import { check, sleep } from 'k6';
import { criarSessao, listarSessoes, buscarSessao, health, sessaoValida } from './lib/api.js';

const VUS = Number(__ENV.VUS || 30);
const HOLD = __ENV.HOLD || '2m';

export const options = {
  stages: [
    { duration: '30s', target: VUS },   // sobe
    { duration: HOLD, target: VUS },    // mantém
    { duration: '20s', target: 0 },     // desce
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    'http_req_duration{endpoint:criar}': ['p(95)<500'],
    'http_req_duration{endpoint:listar}': ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const sorteio = Math.random();

  if (sorteio < 0.6) {
    // 60%: usuário termina um exercício e o app salva a sessão (fluxo real do app)
    const r = criarSessao(sessaoValida());
    check(r, { 'criar -> 201': (x) => x.status === 201 });
    if (r.status === 201 && Math.random() < 0.3) {
      const g = buscarSessao(r.json('id'));
      check(g, { 'buscar -> 200': (x) => x.status === 200 });
    }
  } else if (sorteio < 0.95) {
    // 35%: consulta do histórico recente
    const r = listarSessoes();
    check(r, { 'listar -> 200': (x) => x.status === 200 });
  } else {
    // 5%: health check
    check(health(), { 'health -> 200': (x) => x.status === 200 });
  }

  sleep(1 + Math.random() * 2); // "tempo de pensar": 1 a 3 s entre ações
}
