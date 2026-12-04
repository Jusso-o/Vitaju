# Vitaju

Aplicativo mobile em React Native para apoiar a prática de exercícios leves por
pessoas 50+, com interface acessível e captura experimental de movimentos. A
detecção usa MediaPipe no aparelho; o backend Spring Boot guarda somente
resumos das sessões, sem receber imagens ou vídeos. O app usa Expo SDK 58 e
React Native 0.88.

## Pré-requisitos

- Node.js e npm.
- JDK 17 ou superior para o backend. O Maven Wrapper baixa o Maven necessário
  automaticamente; não é preciso instalar Maven globalmente.
- Android Studio/SDK para executar no Android, ou Xcode para iOS.
- Docker Desktop para iniciar o PostgreSQL localmente.

## Iniciar o backend

Na pasta `meu-app-vitaju/backend`:

```bash
docker compose up -d database
./mvnw spring-boot:run
```

O PostgreSQL do Vitaju é publicado na porta `5433` do computador para não
conflitar com instalações locais que já usam a porta padrão `5432`.
O banco aceita conexões somente do próprio computador; o celular se comunica
com a API, não diretamente com o PostgreSQL.
No Windows PowerShell, use `.\mvnw.cmd spring-boot:run`. Na primeira execução,
o wrapper baixa o Maven 3.9.16. O JDK 17+ precisa estar instalado e disponível
no terminal; o projeto compila para Java 17, inclusive usando um JDK 24.
Se `java -version` mostrar um JRE antigo, configure `JAVA_HOME` para a pasta do
JDK (a que contém `bin\javac.exe`) antes de iniciar. Por exemplo:

```powershell
$env:JAVA_HOME = "C:\caminho\para\o\JDK"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
java -version
javac -version
.\mvnw.cmd spring-boot:run
```

A API fica em `http://localhost:8080`. Verifique se está ativa em
`http://localhost:8080/api/health`. O endpoint de saúde é público; os demais
endpoints exigem um token Bearer, exceto cadastro e login:

| Método | Endpoint | Acesso / finalidade |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Público; cria conta e inicia sessão |
| `POST` | `/api/auth/login` | Público; autentica e inicia sessão |
| `GET` | `/api/auth/me` | Autenticado; consulta a conta atual |
| `POST` | `/api/auth/logout` | Autenticado; encerra a sessão |
| `GET`, `PUT` | `/api/me/preferences` | Autenticado; consulta ou atualiza preferências |
| `GET` | `/api/recommendations` | Autenticado; recomenda até três exercícios |
| `GET` | `/api/me/progress` | Autenticado; consulta sessões, XP e conquistas |
| `POST` | `/api/sessions` | Autenticado; salva uma sessão da conta |
| `GET` | `/api/sessions` | Autenticado; lista até 50 sessões da conta |
| `GET` | `/api/sessions/{id}` | Autenticado; consulta apenas sessão própria |

As sessões persistem em PostgreSQL; os testes usam H2 em memória.

## Configurar e executar o aplicativo

Na pasta `meu-app-vitaju`:

1. Copie `.env.example` para `.env`.
2. Troque `EXPO_PUBLIC_API_URL` pelo endereço IP local do computador, por
   exemplo `http://192.168.1.10:8080`. No emulador Android, use
   `http://10.0.2.2:8080`. O celular e o computador devem estar na mesma rede.
3. Gere o projeto nativo e o APK de desenvolvimento local:

```powershell
npm install
npx expo prebuild
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
.\android\gradlew.bat -p android assembleDebug
```

O APK será gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.
Instale esse APK no celular e abra o projeto com `npm start -- --lan`; no
development client do Vitaju, conecte ao servidor Metro exibido no terminal.
Não é necessário usar USB nem iniciar um emulador: transfira o APK ao celular
por um meio privado e mantenha computador e celular na mesma rede Wi-Fi.
No Windows, se o Ninja falhar ao criar diretórios C++ por causa do caminho
profundo do projeto, faça a cópia de trabalho em um caminho curto sem espaços,
como `C:\vtj`, e execute os mesmos comandos nela.

Para iOS, execute `npm run ios` em um Mac com Xcode. Depois de alterar plugins
nativos, refaça o prebuild e gere um novo APK/IPA: o JavaScript atualizado pelo
Metro não adiciona módulos nativos que não estavam no binário. O projeto exige
um development build; o Expo Go padrão não inclui Vision Camera, MediaPipe nem
SecureStore.
O build de protótipo permite HTTP para alcançar o backend local; use HTTPS
antes de publicar o app fora de um ambiente de desenvolvimento.

## Dados e limites de privacidade

A câmera e o modelo MediaPipe processam os quadros localmente. O app não envia
fotos, vídeos nem pontos de pose. Ao criar a conta, o app envia nome de exibição,
e-mail e senha à API; o servidor armazena a senha como hash BCrypt, nunca como
texto simples. O token aleatório de acesso é armazenado no dispositivo pelo
Expo SecureStore e no servidor somente como hash SHA-256; ele expira após 30
dias e pode ser revogado ao sair da conta.

Ao salvar uma sessão, o app envia o identificador do exercício, duração,
movimentos contados, quadros detectados e horário de início. Preferências,
sessões, XP e conquistas ficam associados à conta. Sessões antigas sem conta
continuam sem proprietário e não aparecem no progresso de uma conta nova. A
migração arquiva os nomes antigos dos exercícios em `legacy_session_labels`
antes de normalizar a tabela de sessões; exercícios históricos desconhecidos
permanecem inativos no catálogo.

O `.env` contém somente o endereço local da API e é ignorado pelo Git; não
coloque tokens ou senhas em variáveis `EXPO_PUBLIC_*`, pois elas são
incorporadas ao JavaScript do app. O recomendador não usa provedor externo nem
envia preferências para um LLM.

Os cinco vídeos de exemplo ficam em `meu-app-vitaju/assets/videos/` e são
reproduzidos localmente na tela de cada exercício. Para gerá-los novamente no
Windows, instale Python com Pillow e NumPy e o FFmpeg no `PATH`; depois execute
na pasta `meu-app-vitaju`:

```powershell
python scripts\gerar_videos.py
```

O APK de desenvolvimento é construído localmente pelo Gradle. Ele precisa do
Metro para carregar o JavaScript durante os testes; os dados resumidos são
transmitidos por HTTP na rede local. Use apenas uma rede Wi-Fi privada e
confiável, não configure redirecionamento de portas no roteador e não publique
o backend na internet. Antes de qualquer publicação, configure HTTPS,
credenciais fortes para o banco e uma política de retenção/exclusão de dados.

## Critérios e estado do roadmap

| Critério | Estado | Implementação e limite |
| --- | --- | --- |
| Cadastro e login | Implementado | Conta persistente no PostgreSQL; autenticação Bearer e senha protegida com BCrypt |
| Fonte ampliada | Implementado | Controles A−/A+ na entrada e no app; escala de texto ajustável até 1,5× |
| Câmera detecta movimento | Implementado, experimental | MediaPipe processa no aparelho; a contagem não é avaliação clínica e ainda requer validação no telefone-alvo |
| IA recomenda treino | Implementado | Regressão logística treinada no backend com exemplos curados; usa nível, posição e objetivo; não aprende do histórico nem usa serviço externo |
| Pontos e XP | Implementado | 20 XP por sessão salva; progresso calculado no servidor |
| Conquistas | Implementado | Primeiro passo após 1 sessão e Constância após 3 sessões |
| Compartilhar conquistas | Implementado | Compartilha sessões, XP e conquistas pelo menu nativo do sistema |
| Leitor de voz | Implementado | O controle de voz lê um resumo da tela e, na câmera, as instruções do exercício em português do Brasil |
| Validação final do MVP | Pendente | Falta gerar/instalar o novo APK e testar o fluxo completo no telefone |

### Como funciona a recomendação

No cadastro, a pessoa escolhe o esforço confortável, a posição preferida e um
objetivo (mobilidade, equilíbrio, força ou manter-se ativa). Essas preferências
podem ser alteradas no perfil e são combinadas com o foco cadastrado para cada
exercício.

O endpoint `/api/recommendations` usa uma regressão logística treinada no
backend com os 30 exemplos curados em
`backend/src/main/resources/ai/exercise-recommendation-training.csv`, expandidos
para os quatro objetivos (120 exemplos de treino). O treinamento é local e
executado ao iniciar a API. O modelo considera proximidade de dificuldade,
compatibilidade de posição e alinhamento do objetivo com o foco do exercício,
e retorna até três atividades por compatibilidade estimada. Os exemplos não
são avaliações de usuários: o modelo não aprende do histórico nem usa serviços
externos. A pontuação exibida é indicativa, não uma probabilidade calibrada.
Isso não é aconselhamento médico; a dificuldade é uma classificação interna do
app, não uma medida clínica de esforço ou segurança.

### Banco e migração

O Flyway executa a migração ao iniciar a API. Em um banco legado, faça uma
cópia de segurança antes da primeira inicialização e confira os dados após a
migração. A migração foi aplicada ao PostgreSQL local após backup: as 157.496
sessões foram preservadas e seus nomes históricos arquivados. Um teste isolado
do schema legado também confirmou a preservação das linhas e o arquivamento dos
rótulos.

## Captura de movimento e privacidade

A câmera frontal e o modelo MediaPipe são usados localmente. A contagem
experimental acompanha os exercícios dos braços, inclinação lateral, marcha
alternada, elevação lateral da perna e agachamento parcial. A detecção de pernas
e tronco calibra a posição inicial antes de começar a contar. A API recebe
somente o exercício, duração, quadros detectados, movimentos contados e horário
de início.

Para evitar confundir a aproximação da câmera com o exercício, a contagem usa
coordenadas 3D relativas ao corpo nos braços, pernas, inclinação do tronco e
agachamento. Nos movimentos alternados, cada lado completa seu próprio ciclo.

Para reduzir o uso do processador, a detecção é limitada a dez quadros por
segundo e a interface atualiza os pontos e métricas em intervalos menores. Ao
encerrar uma sessão, o app desativa o fluxo da câmera antes de removê-lo da tela.

A tela sobrepõe ao quadro da câmera o vídeo de exemplo do exercício e uma
contagem das repetições restantes. Cada exercício tem três séries: cinco ciclos
para braços, inclinação, elevação lateral da perna e agachamento parcial; dez
ciclos completos na marcha alternada. Após as duas primeiras séries, há uma
pausa automática de 30 segundos, que pode ser pulada. Ao completar as três
séries, a sessão é salva e o app mostra o XP recebido antes de voltar à lista
de exercícios. Ao iniciar, a tela centraliza o quadro da câmera. A detecção é
experimental: não avalia postura clínica nem confirma se um movimento é seguro
ou indicado. Os exercícios são informativos e não substituem a orientação de um
profissional de saúde.

## Estrutura

`meu-app-vitaju/` contém o app Expo, e `meu-app-vitaju/backend/` contém a API
Spring Boot e sua configuração de banco local. As antigas pastas
`meu-app-vitaju/meu-app-vitamove/` e
`meu-app-vitaju/meu-app-vitamove/meu-app-vitamove/` eram cópias do template
padrão do Expo e foram removidas.
