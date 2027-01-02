# Serviços, ícones e verificação de status

Todo **Serviço** pertence a um **Grupo** e abre um link `http://` ou `https://` ao ser clicado. Além do link, você escolhe quanto espaço ele ocupa, qual ícone o representa e se a Varanda verifica se ele está online.

## Banners e Mosaicos

No painel de um Serviço, **Mostrar como** alterna entre dois formatos, e um mesmo Grupo pode misturar os dois em qualquer ordem:

- **Banner**: um cartão horizontal maior com o ícone, o nome, o Status e a latência do Serviço, mais números ao vivo e uma lista opcional quando há uma [Integração](./integrations.md).
- **Mosaico**: um quadrado compacto com o ícone e o nome embaixo, ideal para juntar muitos links em um Grupo. Como o espaço é curto, um Mosaico só escreve o Status por extenso quando está **offline** (ou mostra um indicador colorido no canto, quando os indicadores de Status estão ligados).

> [!TIP]
> Mudar um Serviço de Banner para Mosaico guarda a configuração da Integração, então você pode voltar para Banner a qualquer momento sem digitar a chave de novo.

## Tamanhos de Banner e a matriz do Grupo

Dentro de cada Grupo, os Banners se organizam em uma matriz de várias linhas, em que cartões empilhados terminam alinhados. Você pode deixar **Tamanho** em **Automático** ou escolher um:

| Tamanho                   | Espaço na matriz do Grupo           | O que mostra                                                                                                                               |
| ------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Automático** _(padrão)_ | Adapta-se ao que o Serviço mostra   | **Pequeno** sem Integração; **Médio** só com números; **Grande** enquanto a lista da Integração tem itens e **Médio** enquanto está vazia. |
| **Pequeno**               | 1 coluna, 1 linha fina              | Só ícone, nome e Status. Os números da Integração não são consultados enquanto Pequeno estiver escolhido.                                  |
| **Médio**                 | 1 coluna, 2 linhas (ou 3 com lista) | Os números, mais os primeiros itens da lista da Integração, quando houver.                                                                 |
| **Grande**                | 1 coluna, 4 linhas                  | Os números e até três linhas visíveis da lista (com um contador `+ N mais` quando há mais).                                                |
| **Largo**                 | 2 colunas, 3 linhas                 | Os números de um lado e a lista do outro, ocupando duas colunas de Banner em Grupos largos.                                                |

- Dois Banners **Pequenos** empilhados têm a altura de um **Médio** com números, e um **Médio** mais dois **Pequenos** têm a altura de um **Grande**, então colunas misturadas terminam alinhadas, sem caixas vazias esticadas.
- Quando um Serviço fica **offline**, o Banner mantém o último Tamanho e mostra um aviso discreto no lugar dos números, para o layout não pular justamente quando algo precisa de atenção.

## Ícones de serviços

Um Serviço usa o mesmo ícone no Banner, no Mosaico e no [Atalho](./header-and-themes.md#o-cabeçalho) do Cabeçalho. Sem ícone, a Varanda mostra a primeira letra do nome em um quadrado colorido.

- **Correspondência automática e busca na coleção**: digitar o nome de um Serviço (ou escolher uma Integração no catálogo) encontra ícones do [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons). Você pode buscar outros nomes na seção **Ícone** do painel.
- **Adaptação ao claro e ao escuro**: muitos ícones do Dashboard Icons têm versões clara e escura. A Varanda salva as duas no banco e escolhe sozinha a que tem mais contraste com a cor atrás do Serviço.
- **Imagem própria**: envie seu arquivo PNG, JPEG, WebP ou SVG (de até `10 MB`).
- **Quadrado colorido atrás do ícone**: desligado por padrão quando há uma imagem; ligue se um logo de uma cor só precisar de moldura (Serviços offline sempre ganham o quadrado, para o ícone não sumir no vermelho).

## Verificação de status

Quando **Mostrar se está online** está marcado em um Serviço, a Varanda envia periodicamente uma requisição HTTP ou HTTPS a partir do contêiner do servidor e mede a latência da resposta:

- **O que conta como online**: qualquer código de status HTTP abaixo de `500` (inclusive redirecionamentos `3xx`, `401 Unauthorized` ou `404 Not Found`) prova que o programa responde e conta como **Online**. Redirecionamentos não são seguidos.
- **Sem alarme falso em tropeços rápidos**: um Serviço só é marcado como **Offline** (fica vermelho vivo, com _"Offline desde \<hora\>"_) depois de **2 verificações seguidas com falha**. Cada verificação expira após `10 segundos`.
- **Intervalo**: o padrão é **60 segundos** (ajustável entre `10` e `3600` segundos para a instalação toda em **Menu → Configurações → Página → Atualização e monitoramento**).
- **Gentil com cartão SD**: as latências ficam na memória; o SQLite só grava no disco quando um Serviço realmente muda entre online e offline.

### Status como Texto ou Indicador

Em **Menu → Configurações → Página → Serviços**, escolha como o Status aparece na Página inteira:

- **Texto** _(padrão)_: Banners escrevem `"Online, 12 ms"`, e Mosaicos só mostram texto quando estão offline.
- **Indicador**: adiciona um ponto verde com a latência em milissegundos (`"12 ms"`) em Banners e Mosaicos. Serviços offline continuam com o fundo vermelho, o ponto branco e o texto _"Offline"_, então o status nunca depende só da cor.

## Endereço de verificação interno e o `localhost` do Docker

As verificações e as consultas das Integrações saem de **dentro do contêiner da Varanda**, onde `localhost` (`127.0.0.1`) é o próprio contêiner, e não a máquina com o Docker.

Use o campo opcional **Endereço de verificação** sempre que a Varanda precisar acessar um Serviço por um endereço diferente do link que você abre no navegador:

- **Link público, verificação privada**: defina o **Link** como `https://jellyfin.example.com` (o que o navegador abre) e o **Endereço de verificação** como `http://192.168.1.20:8096`, ou `http://jellyfin:8096` em uma rede Docker compartilhada.
- **Privacidade**: os Endereços de verificação nunca são gravados nos logs do contêiner.

## Certificados autoassinados

Aparelhos de homelab como Proxmox, roteadores ou portas HTTPS internas costumam usar certificados TLS autoassinados. Marque **Aceitar certificado inválido, como um autoassinado** naquele Serviço (ou Servidor), para que as verificações e Integrações confiem na conexão HTTPS dele sem enfraquecer a validação no resto.

## Abrindo links em uma nova aba

Por padrão, clicar em um Serviço o abre na aba atual (ideal quando a Varanda é a página de nova aba do navegador). Para abrir Serviços e links de título de Servidor em uma nova aba, inclusive os resultados abertos com `Enter` na busca, ligue **Abrir serviços em uma nova aba** em **Menu → Configurações → Página**.
