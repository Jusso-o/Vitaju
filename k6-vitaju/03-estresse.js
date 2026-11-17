// TESTE DE ESTRESSE: sobe a carga em degraus ALÉM do esperado para achar o ponto
// de quebra (quando erros ou latência disparam) e observar a recuperação.
// O teste se interrompe sozinho se a taxa de erro passar de 10% (abortOnFail).
//
//   k6 run 03-estresse.js
//   k6 run -e STEP=50 -e MAX=400 03-estresse.js
import { check, sleep } from 'k6';
import { criarSessao, listarSessoes, sessaoValida } from './lib/api.js';

const STEP = Number(__ENV.STEP || 50);   // tamanho de cada degrau de usuários
const MAX = Number(__ENV.MAX || 300);    // limite máximo de usuários

const stages = [];
for (let vus = STEP; vus <= MAX; vus += STEP) {
  stages.push({ duration: '1m', target: vus });   // sobe
  stages.push({ duration: '1m', target: vus });   // sustenta o degrau
}
stages.push({ duration: '1m', target: 0 });       // recuperação

export const options = {
  stages,
  thresholds: {
    // Se mais de 10% falhar, para o teste: esse é o ponto de quebra.
    http_req_failed: [{ threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '30s' }],
    http_req_duration: ['p(95)<2000'],
  },
};

export default function () {
  const r = criarSessao(sessaoValida());
  check(r, { 'criar -> 201': (x) => x.status === 201 });

  const l = listarSessoes();
  check(l, { 'listar -> 200': (x) => x.status === 200 });

  sleep(0.5);
}
