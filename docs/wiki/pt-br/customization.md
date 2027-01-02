# Personalização

O visual da Varanda pode ser mudado sem mudar o código dela. Os nomes desta página são uma interface pública: permanecem os mesmos entre versões, para que o que as pessoas constroem sobre eles continue funcionando. O que não está listado aqui, como as outras classes do HTML, pode mudar a qualquer momento.

Comece por um [Tema](./header-and-themes.md), que cobre cores, fundo, Aparência e desfoque sem nenhum código. Para o resto, **Menu → Configurações → Código personalizado** (`/settings/code`) aceita CSS e JavaScript próprios, em quantos pedaços você quiser. Cada pedaço tem um nome e carrega na ordem da sua lista.

## Onde o código personalizado vale

| Tela                         | CSS | JavaScript |
| ---------------------------- | --- | ---------- |
| Página e editor              | Sim | Sim        |
| Login e configuração inicial | Sim | Não        |
| Configurações                | Não | Não        |

Se o seu código esconder ou quebrar a página, abra `/settings` direto e corrija ali. Nem esse endereço nem os abaixo dele usam código personalizado, nem mesmo ao pedir as senhas.

- O CSS pode ser visto por quem chega à tela de login, então não coloque segredos nele.
- O JavaScript roda na Página para quem está logado, e para todos em uma [Rede sem login](./access-and-proxies.md).
- O JavaScript pode fazer tudo o que você pode na Varanda estando logado. Use só código em que confia.

## Como o CSS é organizado

- Tudo o que a Varanda entrega está dentro de camadas de cascata (cascade layers). CSS fora de uma camada vence, então regras próprias não precisam de `!important`.
- Cores, fonte e papel de parede são variáveis. Definir uma em `:root` muda a página toda, e definir em um elemento muda só o que está dentro dele.
- Cada pedaço de CSS carrega depois do que está acima na lista, então entre regras iguais o último vence. Um erro em um não estraga os outros.
- Cada parte da página tem uma classe. Atributos distinguem partes do mesmo tipo.

```css
/* A página toda */
:root {
  --varanda-font: Georgia, serif;
}

/* Um Grupo */
.varanda-group[data-name="Media"] {
  --varanda-panel: #ffe9d6;
}

/* Todo Serviço offline */
.varanda-service[data-status="offline"] {
  outline: 3px dashed currentColor;
}
```

## Como o JavaScript roda

Cada pedaço roda uma vez, na ordem da lista, como um script comum, quando os Grupos já estão na página. Depois a Varanda redesenha partes da página, por exemplo quando uma busca termina ou um Status muda, e os elementos novos chegam sem o que o seu código adicionou. Observe-os quando isso importar:

```js
function markOffline() {
  const offline = document.querySelectorAll('.varanda-service[data-status="offline"]');
  document.title = offline.length > 0 ? `(${offline.length}) offline` : "Home";
}

new MutationObserver(markOffline).observe(document.querySelector("#root"), {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ["data-status"],
});
markOffline();
```

Um erro em um pedaço não impede o próximo. Os erros aparecem no console do navegador com o nome do pedaço: um chamado "Offline count" aparece como `custom/Offline-count.js`.

Os pedaços compartilham os mesmos nomes globais, como os scripts de qualquer página. Dois deles não podem declarar `const status`, por exemplo, a menos que cada um mantenha o código dentro de um bloco: `{ … }`.

## Variáveis

| Variável                   | O que controla                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------- |
| `--varanda-background`     | Cor atrás de tudo                                                                            |
| `--varanda-wallpaper`      | O que cobre essa cor, escrito como a propriedade CSS `background`                            |
| `--varanda-wallpaper-blur` | Desfoque do papel de parede, em `px`                                                         |
| `--varanda-primary`        | Ações principais e as barras dos números de um servidor                                      |
| `--varanda-on-primary`     | Texto sobre a cor primária                                                                   |
| `--varanda-accent`         | Iniciais dos Serviços e o item do menu sob o ponteiro                                        |
| `--varanda-on-accent`      | Texto sobre a cor de acento                                                                  |
| `--varanda-panel`          | Painéis, Serviços e a maioria dos botões                                                     |
| `--varanda-field`          | Interior dos campos de formulário                                                            |
| `--varanda-ink`            | Texto                                                                                        |
| `--varanda-muted`          | Texto menos importante                                                                       |
| `--varanda-line`           | Linhas divisórias                                                                            |
| `--varanda-control`        | Bordas de campos e botões                                                                    |
| `--varanda-error`          | Mensagens de erro e a barra do que está quase cheio                                          |
| `--varanda-offline`        | Serviços e servidores offline, e o botão que confirma uma exclusão                           |
| `--varanda-on-offline`     | Texto sobre a cor de offline                                                                 |
| `--varanda-online`         | O ponto de um Serviço online                                                                 |
| `--varanda-font`           | Fonte da página toda                                                                         |
| `--varanda-width`          | Largura máxima do conteúdo, que segue a largura da página escolhida no editor                |
| `--varanda-gap`            | Espaço entre painéis                                                                         |
| `--varanda-service-row`    | Altura mínima de uma linha da matriz de um Grupo. Um Banner ocupa de 1 a 4                   |
| `--varanda-bar-height`     | Altura do topo: nome, busca e as outras peças                                                |
| `--varanda-panel-radius`   | Cantos de painéis, Serviços, janelas e menu                                                  |
| `--varanda-control-height` | Altura de botões e campos                                                                    |
| `--varanda-control-radius` | Cantos de botões, campos e nomes de Grupos                                                   |
| `--varanda-menu-room`      | Espaço ao lado do conteúdo, ou abaixo dele em janela estreita, guardado para o botão do menu |
| `--varanda-motion-quick`   | Tempo das respostas curtas, como um botão mudando de cor                                     |
| `--varanda-motion-normal`  | Tempo do que abre, fecha ou muda de lugar                                                    |
| `--varanda-motion-slow`    | Tempo da troca de cor de um Status e das barras de um servidor                               |

O Tema define as cores, menos as de offline, e o papel de parede. As outras são iguais em todos os Temas.

Quando um Tema escurece a imagem, `--varanda-wallpaper` tem duas camadas separadas por vírgula: a cobertura, como um degradê de uma cor só, e depois a imagem. Definir a variável substitui as duas.

As três últimas recebem um tempo em `ms` ou `s`, e `0s` desliga aquele movimento. Elas já são `0s` para quem pede ao sistema menos movimento. Um valor seu substitui isso também, então defina-o só para os demais:

```css
@media (prefers-reduced-motion: no-preference) {
  :root {
    --varanda-motion-normal: 400ms;
  }
}
```

## Partes

| Classe                             | Parte                                                                                                            | Atributos                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `varanda-screen`                   | Uma tela inteira                                                                                                 | `data-screen`                                                                       |
| `varanda-skip-link`                | Link que pula o topo, visível só quando focado                                                                   |                                                                                     |
| `varanda-header`                   | Topo da tela                                                                                                     | `data-stays-at-top`                                                                 |
| `varanda-header-backdrop`          | Esconde o que rola atrás do topo                                                                                 |                                                                                     |
| `varanda-header-frame`             | Linha das peças, com o fundo dela                                                                                | `data-background`                                                                   |
| `varanda-header-background`        | Fundo de um topo que tem fundo                                                                                   |                                                                                     |
| `varanda-header-inner`             | Mantém a linha na largura do conteúdo                                                                            |                                                                                     |
| `varanda-header-row`               | As peças, da esquerda para a direita                                                                             |                                                                                     |
| `varanda-header-part`              | Uma peça do topo                                                                                                 | `data-part`                                                                         |
| `varanda-brand`                    | Ícone e nome                                                                                                     |                                                                                     |
| `varanda-brand-icon`               | Ícone                                                                                                            |                                                                                     |
| `varanda-brand-name`               | Nome                                                                                                             |                                                                                     |
| `varanda-search`                   | Busca                                                                                                            |                                                                                     |
| `varanda-clock`                    | Relógio e data                                                                                                   |                                                                                     |
| `varanda-clock-time`               | Hora                                                                                                             |                                                                                     |
| `varanda-clock-date`               | Data                                                                                                             |                                                                                     |
| `varanda-weather`                  | Tempo, um botão que abre os detalhes                                                                             |                                                                                     |
| `varanda-weather-now`              | O que o botão contém                                                                                             |                                                                                     |
| `varanda-weather-icon`             | Desenho do tempo                                                                                                 |                                                                                     |
| `varanda-weather-temperature`      | Temperatura                                                                                                      |                                                                                     |
| `varanda-weather-city`             | Nome da cidade                                                                                                   |                                                                                     |
| `varanda-weather-details`          | O que abre                                                                                                       |                                                                                     |
| `varanda-weather-place`            | Cidade e região dentro dele                                                                                      |                                                                                     |
| `varanda-weather-days`             | Tabela com uma linha por dia                                                                                     |                                                                                     |
| `varanda-weather-source`           | De onde vem a previsão                                                                                           |                                                                                     |
| `varanda-shortcuts`                | Os Atalhos                                                                                                       |                                                                                     |
| `varanda-shortcut`                 | Um deles                                                                                                         | `data-name`, `data-status`                                                          |
| `varanda-menu-place`               | Canto da janela guardado para o botão do menu, e uma faixa embaixo em janela estreita                            |                                                                                     |
| `varanda-menu-backdrop`            | O que esconde os Blocos que passam atrás dessa faixa                                                             |                                                                                     |
| `varanda-menu-button`              | A engrenagem, que pede a Senha de edição e depois abre o menu                                                    | `data-locked`, `data-hidden`                                                        |
| `varanda-menu`                     | Menu                                                                                                             |                                                                                     |
| `varanda-menu-item`                | Uma linha do menu                                                                                                |                                                                                     |
| `varanda-content`                  | Tudo abaixo do topo                                                                                              |                                                                                     |
| `varanda-groups`                   | Todos os Blocos                                                                                                  |                                                                                     |
| `varanda-block`                    | Um Bloco, que é um Grupo ou um servidor                                                                          | `data-id`, `data-name`, `data-columns`, `data-collapsed`                            |
| `varanda-block-heading`            | Nome de um Bloco recolhível, com o botão. Em um Grupo, também o fundo do nome                                    |                                                                                     |
| `varanda-block-content`            | O que fica abaixo do nome de um Bloco recolhível, e desliza                                                      | `inert`                                                                             |
| `varanda-collapse`                 | O botão, que cobre a linha inteira                                                                               | `aria-expanded`                                                                     |
| `varanda-collapse-problem`         | O que está offline dentro de um Bloco recolhido                                                                  |                                                                                     |
| `varanda-group`                    | Um Grupo                                                                                                         | `data-id`, `data-name`, `data-columns`, `data-has-background`, `data-has-bare-name` |
| `varanda-group-background`         | Fundo de um Grupo que tem fundo                                                                                  |                                                                                     |
| `varanda-group-name`               | Nome do Grupo                                                                                                    |                                                                                     |
| `varanda-services`                 | Os Serviços de um Grupo                                                                                          |                                                                                     |
| `varanda-service`                  | Um Serviço                                                                                                       | `data-id`, `data-name`, `data-shown-as`, `data-size`, `data-status`, `data-has-dot` |
| `varanda-surface`                  | Aquilo sobre o que ficam um servidor, um Serviço, uma peça do topo, ou o fundo do topo ou de um Grupo            |                                                                                     |
| `varanda-service-icon`             | Ícone do Serviço, ou a primeira letra                                                                            | `data-has-background`                                                               |
| `varanda-service-image`            | Imagem dentro dele                                                                                               |                                                                                     |
| `varanda-service-name`             | Nome do Serviço, que também é o link                                                                             |                                                                                     |
| `varanda-service-status`           | Texto do Status                                                                                                  |                                                                                     |
| `varanda-service-dot`              | Ponto com a cor do Status, quando as Configurações o mostram assim                                               |                                                                                     |
| `varanda-service-integration`      | Números e lista opcional da Integração de um Serviço, em um Banner                                               |                                                                                     |
| `varanda-service-note`             | Aviso em um Banner, como ao esperar os primeiros números                                                         |                                                                                     |
| `varanda-service-figures`          | Números da Integração de um Serviço                                                                              |                                                                                     |
| `varanda-service-figure`           | Um número da Integração                                                                                          |                                                                                     |
| `varanda-service-figure-name`      | Rótulo desse número                                                                                              |                                                                                     |
| `varanda-service-figure-value`     | Valor atual, ou um traço quando indisponível                                                                     |                                                                                     |
| `varanda-service-list-part`        | Lista de uma Integração com o aviso, separada dos números                                                        | `data-at`                                                                           |
| `varanda-service-list`             | Lista de itens da Integração de um Serviço, um abaixo do outro                                                   |                                                                                     |
| `varanda-service-list-row`         | Um item dessa lista                                                                                              |                                                                                     |
| `varanda-service-list-line`        | Título, detalhe e porcentagem de um item, acima da barra                                                         |                                                                                     |
| `varanda-service-list-title`       | Título desse item                                                                                                |                                                                                     |
| `varanda-service-list-detail`      | Detalhe secundário desse item                                                                                    |                                                                                     |
| `varanda-service-progress-bar`     | Barra de progresso semântica de um item                                                                          |                                                                                     |
| `varanda-service-progress-value`   | Porcentagem ao lado da barra de progresso                                                                        |                                                                                     |
| `varanda-service-list-more`        | Quantos itens há além dos mostrados na lista                                                                     |                                                                                     |
| `varanda-server`                   | Um servidor                                                                                                      | `data-status`, `data-shown-as`, `data-layout`                                       |
| `varanda-server-name`              | Nome do servidor                                                                                                 |                                                                                     |
| `varanda-figures`                  | Os números dele                                                                                                  |                                                                                     |
| `varanda-figure`                   | Um deles                                                                                                         | `data-kind`, `data-direction`, `data-shown-as`, `data-is-almost-full`               |
| `varanda-figure-name`              | O que ele mede                                                                                                   |                                                                                     |
| `varanda-figure-value`             | Quanto está em uso, ou a velocidade de um adaptador                                                              |                                                                                     |
| `varanda-figure-model`             | Modelo do processador ou de uma GPU, ou o nome de um adaptador de rede                                           |                                                                                     |
| `varanda-meter`                    | A barra que mostra o mesmo                                                                                       |                                                                                     |
| `varanda-history`                  | Ou as colunas dos últimos minutos                                                                                |                                                                                     |
| `varanda-history-summary`          | Janela, mínimo e máximo dessas colunas                                                                           |                                                                                     |
| `varanda-ring`                     | Ou o anel em volta do número                                                                                     |                                                                                     |
| `varanda-figure-details`           | Quantidades e temperatura, em texto menor                                                                        |                                                                                     |
| `varanda-server-note`              | Tempo desde que ligou, ou desde quando não responde                                                              |                                                                                     |
| `varanda-group-tools`              | Editor: nome de um Grupo e seus botões                                                                           |                                                                                     |
| `varanda-server-tools`             | Editor: nome de um servidor e seus botões                                                                        |                                                                                     |
| `varanda-block-title`              | Editor: nome clicável de um Grupo ou servidor, que abre o painel                                                 |                                                                                     |
| `varanda-grip`                     | Por onde se arrasta um Bloco, um Serviço, uma peça do topo, um número ou uma troca de Tema                       |                                                                                     |
| `varanda-width`                    | Editor: controle de largura de um Bloco                                                                          |                                                                                     |
| `varanda-width-value`              | Editor: largura atual ao lado do rótulo                                                                          |                                                                                     |
| `varanda-width-marks`              | Editor: marcas de fração abaixo do controle de largura                                                           |                                                                                     |
| `varanda-width-handle`             | Editor: borda direita de um Bloco                                                                                |                                                                                     |
| `varanda-add`                      | Editor: botão que adiciona algo                                                                                  |                                                                                     |
| `varanda-editor-tips`              | Editor: dicas acima dos Blocos, fechadas no início                                                               | `open`                                                                              |
| `varanda-editor-tips-edge`         | Editor: dica sobre a borda direita de um Bloco, mostrada só onde dá para puxá-la                                 |                                                                                     |
| `varanda-editor-panel`             | Editor: painel com os campos do que está selecionado                                                             | `data-side`, `data-opens`                                                           |
| `varanda-editor-panel-footer`      | Editor: barra inferior do painel, com Excluir e Concluir                                                         |                                                                                     |
| `varanda-panel-summary`            | Editor: cartão de resumo no topo do painel de um Bloco ou Serviço                                                |                                                                                     |
| `varanda-panel-summary-head`       | Editor: ícone, título e ação principal dentro do cartão de resumo                                                |                                                                                     |
| `varanda-panel-chips`              | Editor: linha de selos de situação dentro do cartão de resumo                                                    |                                                                                     |
| `varanda-panel-chip`               | Editor: um selo de situação dentro do cartão de resumo                                                           |                                                                                     |
| `varanda-panel-notice`             | Editor: aviso dentro do painel, como o de mudar um Mosaico com Integração para Banner                            |                                                                                     |
| `varanda-panel-section`            | Editor: título de seção dentro do painel de um Bloco ou Serviço                                                  |                                                                                     |
| `varanda-catalog-dialog`           | Editor: janela de dois passos para escolher e configurar um Bloco, Serviço ou Integração                         |                                                                                     |
| `varanda-catalog-step`             | Editor: selo com o passo, ao lado do título da janela                                                            |                                                                                     |
| `varanda-catalog-search`           | Editor: campo de busca fixo no topo do catálogo                                                                  |                                                                                     |
| `varanda-catalog-section`          | Editor: um grupo de categoria dentro do catálogo                                                                 |                                                                                     |
| `varanda-catalog-category`         | Editor: título da categoria e linha divisória no catálogo                                                        |                                                                                     |
| `varanda-catalog-list`             | Editor: lista de opções dentro de uma categoria do catálogo                                                      |                                                                                     |
| `varanda-catalog-item`             | Editor: uma opção clicável do catálogo                                                                           | `data-active`                                                                       |
| `varanda-catalog-icon`             | Editor: selo com ícone de uma opção do catálogo ou do resumo do painel                                           | `data-has-image`                                                                    |
| `varanda-catalog-icon-image`       | Editor: imagem do Dashboard Icon ou do ícone do Serviço dentro desse selo                                        |                                                                                     |
| `varanda-catalog-item-text`        | Editor: coluna com nome e descrição de uma opção do catálogo                                                     |                                                                                     |
| `varanda-catalog-item-head`        | Editor: nome e selo de origem opcional de uma opção do catálogo                                                  |                                                                                     |
| `varanda-catalog-item-name`        | Editor: nome de uma opção do catálogo                                                                            |                                                                                     |
| `varanda-catalog-origin`           | Editor: selo de origem em uma Integração criada pelo Administrador ou importada, no catálogo                     |                                                                                     |
| `varanda-catalog-item-description` | Editor: descrição de uma linha ou resumo dos números de uma opção do catálogo                                    |                                                                                     |
| `varanda-deleted`                  | Editor: o que acabou de ser excluído, com o Desfazer                                                             |                                                                                     |
| `varanda-header-preview`           | Editor: o topo como a página vai mostrá-lo                                                                       |                                                                                     |
| `varanda-header-target`            | Editor: o que seleciona uma das peças                                                                            | `data-selected`                                                                     |
| `varanda-header-preview-hint`      | Editor: texto acima, dizendo que uma peça pode ser selecionada                                                   |                                                                                     |
| `varanda-city-names`               | Editor: cidades encontradas                                                                                      |                                                                                     |
| `varanda-icon-names`               | Editor: ícones encontrados na coleção                                                                            |                                                                                     |
| `varanda-sections`                 | Configurações: o menu e a seção aberta, um de cada vez em telas estreitas                                        |                                                                                     |
| `varanda-settings-group`           | Configurações: grupo semântico de campos dentro do painel de uma seção                                           |                                                                                     |
| `varanda-settings-heading`         | Configurações: título em maiúsculas de um grupo dentro do painel de uma seção                                    |                                                                                     |
| `varanda-settings-pair`            | Configurações: par simétrico de campos ou cartões em duas colunas                                                |                                                                                     |
| `varanda-settings-card`            | Configurações: subcartão para envio de mídia, intervalos de monitoramento ou ações de backup                     |                                                                                     |
| `varanda-settings-card-head`       | Configurações: linha com título e selo de escopo dentro de um cartão                                             |                                                                                     |
| `varanda-settings-card-title`      | Configurações: título de um cartão                                                                               |                                                                                     |
| `varanda-settings-scope`           | Configurações: selo que explica quando um intervalo roda                                                         |                                                                                     |
| `varanda-settings-badge`           | Configurações: selo ao lado do título de uma seção, indicando salvamento imediato                                |                                                                                     |
| `varanda-settings-presets`         | Configurações: botões de intervalos prontos dentro de um cartão de monitoramento                                 |                                                                                     |
| `varanda-settings-callout`         | Configurações: cartão destacado com a situação da conexão, em Acesso e edição                                    |                                                                                     |
| `varanda-settings-callout-body`    | Configurações: coluna de ícone e texto dentro desse cartão                                                       |                                                                                     |
| `varanda-settings-notice`          | Configurações: faixa que aponta as seções não salvas, em Exportar e importar                                     |                                                                                     |
| `varanda-settings-empty`           | Configurações: caixa tracejada de estado vazio dentro de uma seção                                               |                                                                                     |
| `varanda-settings-toolbar`         | Configurações: barra de busca e filtro por categoria acima das Integrações prontas                               |                                                                                     |
| `varanda-settings-filters`         | Configurações: botões de filtro por categoria dentro dessa barra                                                 |                                                                                     |
| `varanda-preview-bar`              | Configurações: faixa acima do formulário de Tema em telas estreitas, ou a prévia ao lado dele                    | `data-expanded`                                                                     |
| `varanda-preview-target`           | Configurações: parte da prévia de um Tema escolhida com um clique                                                | `data-surface`, `data-selected`                                                     |
| `varanda-preview-placeholder`      | Configurações: prévia de um fundo de imagem antes de escolher a imagem                                           |                                                                                     |
| `varanda-calculated-palette`       | Configurações: cores calculadas, somente leitura, e contraste do texto no editor de Tema                         |                                                                                     |
| `varanda-gradient-strip`           | Configurações: o degradê de um Tema como definido                                                                |                                                                                     |
| `varanda-gradient-angles`          | Configurações: botões dos ângulos comuns de um degradê                                                           |                                                                                     |
| `varanda-import-summary`           | Configurações: data da exportação e contagens na janela de importação, ou nome e origem na revisão de Integração |                                                                                     |
| `varanda-import-warnings`          | Configurações: avisos na janela de importação, ou nota de segurança na revisão de Integração                     |                                                                                     |

- `data-screen` é `page`, `editor`, `settings`, `login`, `setup` ou `loading`.
- `data-part` é `brand`, `shortcuts`, `search`, `clock`, `weather` ou `menu`, e `title` no lugar da busca no editor e nas Configurações. `data-background` é `panel` ou `band`, e não existe sem fundo. `data-stays-at-top` não existe quando o topo rola com a página.
- `data-columns` é a largura de um Bloco, de 3 a 12. `data-shown-as` é `banner` ou `tile` em um Serviço, e `meter`, `history`, `ring` ou `number` em um servidor e em cada número dele. Um número pode ter estilo próprio, então o que depende do estilo pertence a `.varanda-figure[data-shown-as="ring"]`, não ao servidor.
- `data-collapsed` marca um Bloco enquanto só o nome está à vista. O que fica abaixo do nome continua na página, mas escondido.
- `data-size` em um Serviço é `small`, `medium`, `large` ou `wide`. Um Mosaico não tem.
- `data-at` indica as larguras de um Banner em que algo é mostrado: `narrow`, `roomy` e `wide`, separadas por espaços. Sem ele, é mostrado em todas.
- `varanda-services` é uma grade, e cada Serviço tem o lugar calculado para o número de colunas que a Varanda usa. CSS que mude `grid-template-columns` ali precisa também definir `grid-area: auto` em `.varanda-service`.
- `data-layout` é `grid`, `list` ou `compact`: como um servidor dispõe os números. Em `list`, eles compartilham as colunas de `varanda-figures`.
- No editor, um Bloco ou Serviço tem `data-selected` enquanto o painel está aberto, e `data-incomplete` enquanto falta um nome ou um link válido. `data-side` é `left` ou `right`. `data-opens` marca um painel que abriu quando não havia nenhum, em vez de vir de outro.
- `data-surface` é `header`, `group`, `service` ou `server`. A parte cuja aparência está sendo editada tem `data-selected`. A vista em Mosaicos da prévia de um Tema também usa `varanda-service`, `varanda-service-icon`, `varanda-service-name`, `varanda-service-status`, `varanda-plate` e `varanda-group-background`, então uma regra para elas a alcança também.
- `data-has-background` marca um Grupo com fundo próprio, ou o ícone de um Serviço com o quadrado colorido atrás. `data-has-bare-name` marca um Grupo sem fundo atrás do nome.
- A aparência escolhida no editor para o topo, um Bloco ou um Serviço chega a `varanda-surface` como variáveis, então uma regra sua para essa classe, `varanda-header-part`, `varanda-server` ou `varanda-service` vence.
- `data-status` é `online`, `offline` ou `unknown`. Não existe quando o Serviço não é verificado.
- `data-has-dot` marca um Serviço cujo Status é mostrado como ponto.
- `data-kind` é `processor`, `memory`, `gpu`, `disk` ou `adapter`. Um `adapter` também tem `data-direction`, que é `received` ou `sent`. `data-is-almost-full` marca memória ou um disco a partir do uso escolhido para o servidor, 90% no início, e nunca aparece quando a marcação está desligada.
- `data-id` nunca muda, enquanto `data-name` acompanha o nome.
- O elemento `html` tem `data-width`, que é `normal`, `wide` ou `full`, `data-scheme`, que é `light` ou `dark`, e `data-theme`: `morning`, `afternoon-light`, `afternoon-dark`, `night`, ou o identificador de um Tema criado pelo Administrador.

## Componentes

As mesmas peças formam todas as telas, então mudar uma aqui muda em todo lugar.

| Classe                        | Componente                                                                  | Atributos                                     |
| ----------------------------- | --------------------------------------------------------------------------- | --------------------------------------------- |
| `varanda-button`              | Botão, ou um link com cara de botão                                         | `data-variant`, `data-shape`, `aria-disabled` |
| `varanda-field`               | Rótulo, controle, ajuda e erro                                              |                                               |
| `varanda-answer-picker`       | O que um valor escolhido em uma resposta vai preencher, acima das respostas |                                               |
| `varanda-integration-choices` | O que uma Integração mostra, no editor, cada item ao lado do valor do teste |                                               |
| `varanda-integration-form`    | Janela que cria ou edita uma Integração                                     |                                               |
| `varanda-definition-row`      | Uma rota, campo extra ou número dentro dela                                 | `data-dragged`                                |
| `varanda-integration-tester`  | Campos que testam a Integração, nunca salvos                                |                                               |
| `varanda-integration-reading` | Prévia ao vivo do Banner com o que o teste leu                              |                                               |
| `varanda-expression-feedback` | Resultado formatado ou erro, ao vivo, ao lado de um campo de expressão      | `data-state`                                  |
| `varanda-syntax-help`         | Referência recolhida de sintaxe JMESPath no editor de Integração            | `open`                                        |
| `varanda-label`               | O rótulo                                                                    |                                               |
| `varanda-input`               | O controle: texto, lista, cor, arquivo e assim por diante                   | `aria-invalid`                                |
| `varanda-color`               | Seletor de uma cor, o texto `#RRGGBB` e as amostras                         |                                               |
| `varanda-color-swatches`      | A fileira de cores a um toque                                               |                                               |
| `varanda-color-swatch`        | Uma delas                                                                   |                                               |
| `varanda-file`                | Botão de escolher arquivo, prévia e nome do arquivo escolhido               |                                               |
| `varanda-file-name`           | Nome do arquivo escolhido                                                   |                                               |
| `varanda-help`                | Texto que explica algo                                                      |                                               |
| `varanda-checkbox`            | Uma caixa de marcar com o rótulo                                            |                                               |
| `varanda-choice`              | Poucas opções lado a lado, das quais uma é escolhida                        |                                               |
| `varanda-choice-option`       | Uma delas                                                                   |                                               |
| `varanda-choice-mark`         | Ponto em uma opção que difere, como uma Aparência alterada                  |                                               |
| `varanda-surface-group`       | Preenchimento, Borda, ou Cantos e sombra de uma Aparência                   |                                               |
| `varanda-surface-actions`     | Aplicar, copiar e Desfazer nas Aparências de um Tema                        |                                               |
| `varanda-disclosure`          | Campos que ficam fechados até serem necessários                             | `open`                                        |
| `varanda-disclosure-label`    | O que os abre                                                               |                                               |
| `varanda-disclosure-content`  | Os campos                                                                   |                                               |
| `varanda-disclosure-mark`     | Ponto em um fechado que tem algo definido dentro                            |                                               |
| `varanda-tree`                | Itens aninhados para escolher, como os campos de uma resposta               |                                               |
| `varanda-tree-item`           | Um deles, com o que está abaixo                                             | `aria-expanded`                               |
| `varanda-tree-row`            | A própria linha                                                             |                                               |
| `varanda-tree-toggle`         | Seta que abre e fecha                                                       |                                               |
| `varanda-tree-name`           | Nome, valor e marca, juntos                                                 |                                               |
| `varanda-tree-label`          | O nome                                                                      |                                               |
| `varanda-tree-value`          | O valor                                                                     |                                               |
| `varanda-tree-mark`           | O que mais se sabe dele, como a lista escolhida                             |                                               |
| `varanda-panel`               | Superfície em volta de coisas relacionadas                                  | `hidden`, `data-wide`                         |
| `varanda-panel-head`          | Linha de título de um painel, com descrição e selo opcional                 |                                               |
| `varanda-panel-description`   | Subtítulo abaixo do título de um painel                                     |                                               |
| `varanda-plate`               | Pequena superfície atrás de um texto curto, como o nome de um Grupo         |                                               |
| `varanda-bar`                 | Faixa no topo, com a busca ou o título de uma tela                          |                                               |
| `varanda-bar-note`            | Situação e ação secundária dentro dessa faixa                               | `data-empty`                                  |
| `varanda-bar-tools`           | Ferramentas dentro dessa faixa, como no editor                              |                                               |
| `varanda-side-menu`           | Seções das Configurações: uma lista, ou um menu ao lado delas               |                                               |
| `varanda-side-menu-group`     | Um grupo de links com título no menu lateral                                |                                               |
| `varanda-side-menu-heading`   | Título de grupo dentro do menu lateral                                      |                                               |
| `varanda-side-menu-icon`      | Ícone inicial de um link do menu lateral                                    |                                               |
| `varanda-side-menu-label`     | Rótulo de um link do menu lateral                                           |                                               |
| `varanda-side-menu-arrow`     | Seta final de um link do menu lateral em tela estreita                      |                                               |
| `varanda-side-menu-mark`      | Ponto em uma seção com alterações não salvas                                |                                               |
| `varanda-tabs`                | Partes de um formulário, das quais uma é mostrada                           |                                               |
| `varanda-tab-list`            | A fileira dos nomes delas                                                   |                                               |
| `varanda-tab`                 | Um dos nomes                                                                | `aria-selected`                               |
| `varanda-tab-panel`           | Uma das partes                                                              | `hidden`                                      |
| `varanda-title`               | Título de uma tela, painel ou formulário                                    | `data-size`                                   |
| `varanda-columns`             | Coisas lado a lado, em menos colunas em lugares estreitos                   | `data-count`                                  |
| `varanda-actions`             | Botões lado a lado                                                          |                                               |
| `varanda-list`                | Lista de coisas com nome                                                    |                                               |
| `varanda-list-row`            | Uma delas                                                                   | `data-one-line`                               |
| `varanda-list-name`           | O nome dela                                                                 |                                               |
| `varanda-dialog`              | Janela acima da tela                                                        | `data-size`                                   |
| `varanda-dialog-heading`      | Título de uma janela, com as ferramentas ao lado                            |                                               |
| `varanda-dialog-tools`        | Ações sobre a janela toda, como Desfazer e Refazer                          |                                               |
| `varanda-dialog-body`         | Conteúdo rolável de uma janela com rodapé                                   |                                               |
| `varanda-dialog-footer`       | Ações mantidas no rodapé de uma janela                                      |                                               |
| `varanda-icon`                | Desenho de linha em um botão                                                |                                               |
| `varanda-error`               | Mensagem de erro                                                            |                                               |
| `varanda-loading`             | O que aparece durante a espera, depois de um instante                       |                                               |

- `data-variant` é `primary`, `secondary`, `danger`, `subtle-danger`, para uma exclusão que pode ser desfeita, ou `quiet`. `data-shape` é `normal`, `square` ou `round`.
- `data-size` é `small`, `large` ou `wide` em uma janela, e `small` ou `normal` em um título.
- `data-empty` marca um `varanda-bar-note` que ainda não tem nada a mostrar.
- `hidden` está em um painel de aba, ou em uma seção das Configurações, que não é a aberta. Está também no menu das Configurações enquanto uma seção ocupa o lugar dele. O link da seção aberta tem `aria-current="page"`.
- `aria-disabled` é `true` em um botão cuja ação está rodando, e não existe nos outros casos. Ele parece desativado, mas mantém o foco do teclado.
- `aria-invalid` é `true` em um controle com valor errado, e não existe nos outros casos.

```css
/* Cantos retos e painéis mais juntos, em todo lugar */
:root {
  --varanda-panel-radius: 0;
  --varanda-control-radius: 0;
  --varanda-gap: 0.75rem;
}

/* Ações principais em maiúsculas */
.varanda-button[data-variant="primary"] {
  text-transform: uppercase;
}
```

## Garantia de estabilidade

Estas variáveis, classes e atributos continuam compatíveis entre atualizações menores e de correção, então folhas de estilo e scripts próprios continuam funcionando quando você atualiza a Varanda. Só uma nova versão principal pode renomear ou remover um nome listado.
