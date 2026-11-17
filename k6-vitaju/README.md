# Testes K6 do Vitaju (backend Spring Boot)

Cobre os endpoints reais da API: `GET /api/health`, `POST /api/sessions`,
`GET /api/sessions` (50 mais recentes) e `GET /api/sessions/{id}`.

## Antes de começar

1. Instale o k6: `winget install k6` (Windows) | `brew install k6` (macOS).
2. Suba o backend, na pasta `meu-app-vitaju/backend`:
   ```
   docker compose up -d database
   .\mvnw.cmd spring-boot:run        (Linux/macOS: ./mvnw spring-boot:run)
   ```
3. Confira em http://localhost:8080/api/health. Se testar de outra máquina, use `-e BASE_URL=http://IP:8080`.

> Rode contra o seu ambiente local/homologação. Os testes gravam milhares de linhas
> na tabela `exercise_sessions`. Para limpar: `docker compose down -v` e suba de novo.

## Dia 17: Integração e regressão

```
k6 run 01-integracao-regressao.js
```
Valida: criação (201 + Location), persistência, listagem, ordenação, 404, 400 para
9 entradas inválidas (campos negativos, vazios, estourando o tamanho, data futura,
JSON quebrado) e valores-limite aceitos. Termina com código ≠ 0 se um check falhar.

**Regressão funcional:** rode o mesmo script a cada versão; 100% dos checks devem passar.
Complemente com os testes que o projeto já tem:
```
cd backend && .\mvnw.cmd test                                        (JUnit + H2)
cd .. && node --test src/exerciseRepetitionTracker.test.js           (contador de repetições, 6 testes)
```

**Regressão de desempenho** (compara com uma versão de referência):
```
k6 run --summary-export=resultados/baseline.json 02-carga.js   # versão estável
# ...depois da mudança...
k6 run --summary-export=resultados/atual.json 02-carga.js
node compare-baseline.js resultados/baseline.json resultados/atual.json 20
```

## Dia 10: Carga e estresse

**Carga** (uso esperado, 30 usuários simultâneos por padrão, ~3 min):
```
k6 run 02-carga.js
k6 run -e VUS=50 -e HOLD=5m 02-carga.js
```
Critérios (thresholds): erros < 1%, p95 < 500 ms, p99 < 1 s.

**Estresse** (degraus de 50 em 50 até 300 usuários, ~13 min; para sozinho se > 10% de erro):
```
k6 run 03-estresse.js
k6 run -e STEP=25 -e MAX=150 03-estresse.js     # versão menor, para notebook modesto
```

**Relatório HTML com gráficos para a apresentação:**
```
# PowerShell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="relatorio-carga.html"; k6 run 02-carga.js
# Linux/macOS
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=relatorio-carga.html k6 run 02-carga.js
```
Gere um para carga e outro para estresse.

## O que observar (hipóteses a confirmar, não resultados)

- **Pool de conexões:** a config não define `spring.datasource.hikari.maximum-pool-size`;
  o padrão do Hikari é 10 conexões. Sob estresse, a latência pode subir cedo por fila no pool.
- **Listagem:** `GET /api/sessions` ordena por `startedAt` e a coluna não tem índice. Com a tabela
  crescendo durante o teste, `listar` pode ficar mais lento que `criar`. Compare as duas tags no relatório.
- **Máquina única:** k6, Spring e PostgreSQL competindo pela mesma CPU distorcem o resultado.
  Cite isso na apresentação como limitação.
- **Sem autenticação** (README do projeto): o teste não precisa de token. Se adicionarem login, ajuste `lib/api.js`.

## Roteiro da apresentação (dia 10)

1. Objetivo e ambiente (máquina, versão do Java, PostgreSQL via Docker).
2. Cenário: 60% salvar sessão, 35% ver histórico, 5% health (reflete o uso do app).
3. Resultado da carga: p95, p99, req/s, % de erro vs. critérios.
4. Resultado do estresse: em quantos usuários degradou ou quebrou, e como recuperou.
5. Gargalos encontrados e melhorias propostas (pool, índice em `startedAt`, paginação).
