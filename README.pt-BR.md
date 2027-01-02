# Varanda

[English](README.md) | **Português (Brasil)**

**Seu homelab em uma única página inicial, privada e visual**: Serviços, números ao vivo e a situação dos servidores organizados direto no navegador, sem nenhum arquivo YAML para manter.

_Varanda_ é um lugar calmo e acolhedor na entrada da sua rede doméstica, onde você vê de relance tudo o que roda nela, confere se algo parou e abre o que precisa com um clique.

---

## Por que a Varanda

- **Configurada 100% no navegador**: edite a página no mesmo lugar em que a vê. Arraste e redimensione seções em uma grade de 12 colunas, veja cada mudança de cor e de layout na hora e desfaça ou refaça qualquer passo (`Ctrl+Z`).
- **Privada por padrão, sem atrito em casa**: protegida pela sua senha em qualquer lugar da internet, e sem login para vê-la no Wi-Fi de casa ou nas redes do Tailscale que você escolher (**Redes sem login**). Editar sempre pede uma senha.
- **Números ao vivo sem plugins de terceiros**: vem com **16 Integrações de Serviço prontas** e um editor visual de Integrações, para você trazer números e listas de qualquer API JSON com segurança, sem rodar código de plugin arbitrário nem dar à Varanda acesso ao socket do Docker.
- **Funciona offline e o backup cabe em um arquivo**: roda em um único contêiner (`amd64` e `arm64`). Os ícones e papéis de parede escolhidos ficam dentro da sua instalação, e um arquivo portátil de **Exportação** guarda tudo.

---

## O que dá para fazer

### Organizar a Página visualmente

- Agrupe seus Serviços em **Blocos** redimensionáveis em um layout responsivo de 12 colunas (largura `Normal`, `Larga` ou `Tela cheia`) que se adapta bem até no celular.
- Misture **Mosaicos** quadrados e compactos com **Banners** cheios de informação no mesmo Grupo, com **Tamanhos** de Banner automáticos ou escolhidos (_Pequeno_, _Médio_, _Grande_, _Largo_) que se empilham sem desperdiçar espaço.
- Permita **recolher** Blocos cheios, em cada navegador: uma seção recolhida continua avisando quando algo dentro dela fica offline.
- Escolha pelo nome ícones que se adaptam ao claro e ao escuro, do [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons), ou envie as suas próprias imagens.
- Acompanhe o **Status** online/offline e a latência da resposta (escrito por extenso ou como um indicador compacto), com **Endereço de verificação** interno opcional e suporte a certificado autoassinado.

### Ver números ao vivo dos seus Serviços

Ligue uma **Integração** a qualquer Banner de Serviço para mostrar até quatro números ao vivo e uma lista opcional (com barras de progresso para reproduções e downloads ativos), consultados só enquanto alguém está com a Página aberta:

- **Mídia e jogos**: Jellyfin, RomM, Seerr
- **Automação e downloads**: Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, Cleanuparr, Maintainerr, Recyclarr
- **Rede e infraestrutura**: Pi-hole, Nginx Proxy Manager, Portainer, Beszel, TeamSpeak 6
- **Qualquer outra API JSON**: duplique uma Integração pronta ou crie a sua no navegador. Teste com um endereço real ou com JSON colado, clique nos campos direto na **árvore da resposta**, veja a prévia do Banner ao vivo e compartilhe **arquivos de integração** portáteis, com revisão obrigatória das rotas na importação.

### Ficar de olho nos Servidores

- Mostre processador, memória, GPU (_NVIDIA, AMD, Intel_), uso de disco, velocidade de rede (`RX` / `TX`), temperaturas e tempo ligado de qualquer máquina com o [Glances](https://glances.readthedocs.io), na mesma máquina ou em outra da rede, sem montar o socket do Docker.
- Escolha **Barra**, **Anel**, **Número** ou gráfico de **Histórico** dos últimos 5 minutos (coletado em memória, então o cartão SD não se desgasta), personalize a disposição (_Grade_, _Lista_, _Compacta_) e destaque discos ou memória quase cheios.

### Arrumar o Cabeçalho, os Temas e a Aparência

- Personalize o **Cabeçalho** com seu logo e o nome da instalação, **Atalhos** rápidos, **Busca** instantânea de Serviços e na web que ignora acentos, **Relógio** e previsão do **Tempo** local sem chave, com dados do [Open-Meteo](https://open-meteo.com).
- Escolha um dos quatro **Temas Cobogó** que já vêm prontos (_Manhã_, _Tarde clara_, _Tarde escura_, _Noite_), programe **trocas de Tema conforme o horário** ou crie Temas próprios com papel de parede, degradês, camada para escurecer a imagem e verificação automática de contraste.
- Ajuste a **Aparência** (cor, opacidade, desfoque, bordas, cantos arredondados, sombras e brilho) do Cabeçalho, dos Grupos, dos Serviços e dos Servidores, juntos ou separadamente, compartilhe **arquivos de tema** ou vá além com **CSS e JavaScript personalizados**.
- Disponível em **inglês** e **português**.

---

## Começo rápido

Clone o repositório e suba a Varanda com o Docker Compose:

```sh
git clone https://github.com/lsilvatti/varanda.git
cd varanda
docker compose up --build --detach
```

Abra `http://localhost:3000` no navegador. Na primeira visita, a Varanda pede o **Código de instalação**, de uso único, impresso no log do contêiner, para você criar a senha de Administrador:

```sh
docker compose logs varanda
```

A partir daí, aperte a engrenagem no canto, digite a senha e abra **Menu → Editar página** para montar sua página inicial, ou **Menu → Configurações** para ajustar temas, integrações, redes e backups.

---

## Guia do usuário (Wiki)

Os guias completos para instalar, configurar e personalizar a Varanda estão em [`docs/wiki/pt-br/`](docs/wiki/pt-br/index.md):

- **[Início da Wiki e conceitos principais](docs/wiki/pt-br/index.md)**
- **[Instalação, primeira configuração e atualizações](docs/wiki/pt-br/getting-started.md)**
- **[Editando a Página e os Blocos](docs/wiki/pt-br/page-and-blocks.md)**
- **[Serviços, ícones e verificação de status](docs/wiki/pt-br/services-and-checks.md)**
- **[Integrações de Serviço (guias das 16 prontas)](docs/wiki/pt-br/integrations.md)**
- **[Criando e compartilhando Integrações próprias](docs/wiki/pt-br/custom-integrations.md)**
- **[Monitorando Servidores com o Glances](docs/wiki/pt-br/servers.md)**
- **[Cabeçalho, Tempo, Identidade, Temas e Aparência](docs/wiki/pt-br/header-and-themes.md)**
- **[Acesso, Senha de edição e proxies reversos](docs/wiki/pt-br/access-and-proxies.md)**
- **[Backups, exportação e importação](docs/wiki/pt-br/backups.md)**
- **[Referência de CSS e JavaScript personalizados](docs/wiki/pt-br/customization.md)**

---

## Contribuição e desenvolvimento

Quer ajudar a melhorar a Varanda? Há dois ótimos caminhos:

- **Compartilhe uma Integração de Serviço (sem programar)**: se você criou na Varanda uma Integração para um programa auto-hospedado, exporte o **arquivo de integração** em _Configurações → Integrações_ e proponha-a pelo [formulário de **Integração pronta**](.github/ISSUE_TEMPLATE/integration.yml).
- **Trabalhe no código**: leia a documentação técnica em [`docs/dev/`](docs/dev/development.md) (em inglês) para rodar a Varanda localmente, entender a arquitetura e as convenções e executar os testes:
  - **[Desenvolvimento local e como estender a Varanda](docs/dev/development.md)**
  - **[Arquitetura do sistema e regras de projeto](docs/dev/architecture.md)**
  - **[Componentes de interface](docs/dev/components.md)** e **[Testes](docs/dev/testing.md)**
  - **[Registros de decisões de arquitetura (ADRs)](docs/dev/adr/)** e **[Glossário](GLOSSARY.md)**
  - **[Guia de documentação](docs/dev/documentation.md)** e **[Instruções para agentes](AGENTS.md)**

---

## Licença

[GNU General Public License v3.0](LICENSE) ou posterior (`GPL-3.0-or-later`).
