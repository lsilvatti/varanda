# Instalação e primeira configuração

A Varanda roda em um único contêiner Docker (`amd64` e `arm64`) que serve a interface web, faz a verificação de status em segundo plano e guarda toda a Configuração, inclusive ícones e papéis de parede enviados, em um volume SQLite.

## Subindo a Varanda com o Docker Compose

Clone o repositório e construa o contêiner com o Docker Compose:

```sh
git clone https://github.com/lsilvatti/varanda.git
cd varanda
docker compose up --build --detach
```

> [!NOTE]
> Quando versões com tag forem publicadas no GitHub Container Registry (`ghcr.io`), você poderá trocar `build: .` no `compose.yaml` por `image: ghcr.io/<owner>/varanda:<version>` para rodar imagens multiarquitetura já construídas, sem clonar o repositório.

Um `compose.yaml` mínimo monta um volume persistente em `/data` e publica a porta `3000`:

```yaml
services:
  varanda:
    build: .
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - varanda-data:/data

volumes:
  varanda-data:
```

## Assumindo a instalação (Código de instalação)

Abra `http://localhost:3000` (ou `http://<ip-do-servidor>:3000`) no navegador.

Na primeira visita, a Varanda pede um **Código de instalação** e uma nova senha de Administrador (de pelo menos 12 caracteres). Exigir o código garante que ninguém mais na sua rede assuma uma instalação nova antes de você.

Leia o Código de instalação no log do contêiner:

```sh
docker compose logs varanda
```

> [!TIP]
> O Código de instalação existe só na memória e muda a cada reinício do contêiner. Copie sempre o mais recente impresso no log.

Depois de criar a senha, todo o resto é configurado direto no navegador. Aperte a engrenagem no canto inferior direito e digite a senha de novo para abrir o menu, com **Editar página** e **Configurações**. Veja [Senha de edição](./access-and-proxies.md#senha-de-edição).

## Variáveis de ambiente

A Varanda guarda todas as configurações do produto no banco de dados, então não há arquivos de configuração para sincronizar. Existem apenas duas variáveis de ambiente, do próprio processo:

| Variável   | Padrão                 | Para que serve                                            |
| ---------- | ---------------------- | --------------------------------------------------------- |
| `PORT`     | `3000`                 | Porta TCP em que o contêiner escuta.                      |
| `DATA_DIR` | `/data` (no contêiner) | Diretório com o `varanda.db` e os `backups/` automáticos. |

## Funcionando sem internet

A Varanda funciona totalmente offline. O contêiner só acessa a internet em **dois** recursos opcionais, sempre por HTTPS e a partir do servidor (nunca direto do seu navegador):

- **Ícones de serviços (`cdn.jsdelivr.net`)**: acessado só durante a edição da Página, para baixar o catálogo do [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) (guardado por uma semana) e o ícone que você escolher. Cada ícone escolhido é salvo no banco da Varanda, então continua funcionando offline, e você sempre pode enviar seus próprios arquivos PNG, JPEG, WebP ou SVG.
- **Tempo (`api.open-meteo.com` e `geocoding-api.open-meteo.com`)**: desligado até você mostrar a peça Tempo do Cabeçalho e escolher uma cidade. Depois disso, a Varanda atualiza a previsão no máximo a cada 15 minutos, e só enquanto alguém está com a Página aberta. Se a internet cair, a última previsão continua visível por 2 horas antes de dar lugar a um traço.

## Redefinindo uma senha esquecida

Se você perder a senha de Administrador, rode o comando de redefinição dentro do contêiner. Ele pede uma nova senha, que passa a valer para o login e para a edição, e encerra na hora todas as sessões ativas:

```sh
docker compose exec varanda node apps/server/src/reset-password.ts
```

## Backups e atualizações

Sempre que uma atualização muda o esquema do banco de dados, ou logo antes de você fazer uma **Importação** completa da Configuração, a Varanda salva automaticamente uma cópia do `varanda.db`, com data e hora, em `/data/backups`.

> [!WARNING]
> As cópias do banco em `/data/backups` nunca são apagadas automaticamente e contêm o hash da sua senha, as senhas do Glances e as chaves e logins das Integrações. Mantenha o volume `/data` e suas cópias privados.

Para backups portáteis do dia a dia, baixados pelo navegador, veja **[Backups, exportação e importação](./backups.md)**.

### Desfazendo uma atualização

Se um dia você precisar voltar a uma versão anterior da Varanda depois de uma migração do banco:

1. Liste as cópias automáticas do banco em `/data/backups`:

   ```sh
   docker compose exec varanda ls /data/backups
   ```

2. Pare a Varanda, separe os arquivos atuais do banco e restaure a cópia feita antes da atualização:

   ```sh
   docker compose down
   docker compose run --rm --entrypoint sh varanda -c \
     "cd /data && mkdir -p replaced && mv varanda.db* replaced/ && cp backups/<backup-file> varanda.db"
   ```

3. Faça o checkout da versão anterior da Varanda e suba o contêiner de novo. As mudanças feitas depois da atualização ficam intactas em `/data/replaced`.

## Logs do contêiner

A Varanda grava logs estruturados em JSON (um objeto por linha) na saída padrão (`docker compose logs varanda`). Senhas, cookies de sessão, chaves de Integração, coordenadas do tempo e os endereços dos Serviços verificados ficam de fora dos logs de propósito. O **Código de instalação** inicial é o único segredo impresso, e só até a senha de Administrador ser criada.

## Próximos passos

- Monte seus primeiros Grupos e Serviços em **[Editando a Página e os Blocos](./page-and-blocks.md)**.
- Adicione HTTPS e acesso sem senha em casa em **[Acesso, Senha de edição e proxies reversos](./access-and-proxies.md)**.
