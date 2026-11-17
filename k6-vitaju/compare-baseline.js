// Compara dois resumos do k6 (--summary-export) para detectar REGRESSÃO DE DESEMPENHO.
//   node compare-baseline.js resultados/baseline.json resultados/atual.json [tolerancia%]
// Sai com código 1 se p95 ou taxa de erro piorarem além da tolerância (padrão 20%).
const fs = require('fs');
const [, , basePath, curPath, tol = '20'] = process.argv;
if (!basePath || !curPath) {
  console.error('uso: node compare-baseline.js baseline.json atual.json [tolerancia%]');
  process.exit(2);
}
const base = JSON.parse(fs.readFileSync(basePath, 'utf8')).metrics;
const cur = JSON.parse(fs.readFileSync(curPath, 'utf8')).metrics;
const limite = 1 + Number(tol) / 100;

const linhas = [
  ['p95 (ms)', base.http_req_duration['p(95)'], cur.http_req_duration['p(95)']],
  ['média (ms)', base.http_req_duration.avg, cur.http_req_duration.avg],
  ['erros (%)', (base.http_req_failed.value ?? base.http_req_failed.rate) * 100,
                (cur.http_req_failed.value ?? cur.http_req_failed.rate) * 100],
];
let regrediu = false;
console.log(`Tolerância: ${tol}%\n`);
for (const [nome, b, c] of linhas) {
  // piso de 1 para não acusar regressão por ruído quando o valor-base é ~0
  const ruim = c > Math.max(b, 1) * limite;
  if (ruim) regrediu = true;
  console.log(`${ruim ? '✗' : '✓'} ${nome.padEnd(11)} base=${b.toFixed(2)}  atual=${c.toFixed(2)}`);
}
console.log(regrediu ? '\nREGRESSÃO DETECTADA' : '\nSem regressão');
process.exit(regrediu ? 1 : 0);
