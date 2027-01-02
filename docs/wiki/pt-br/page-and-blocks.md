# Editando a Página e os Blocos

Você edita a Varanda na própria Página (**Menu → Editar página**), então sempre vê o layout, as cores e as proporções reais enquanto organiza seu homelab.

## Edição em rascunho e Desfazer / Refazer

Tudo o que você muda no editor acontece em um **rascunho**:

- Nada é enviado ao servidor até você apertar **Salvar** na barra do topo.
- **Cancelar** (ou voltar e confirmar) descarta as edições não salvas.
- Toda mudança (digitar em um campo, mover um Serviço, puxar a largura de um Bloco ou excluir um item) pode ser desfeita e refeita com os botões **Desfazer** e **Refazer** da barra do topo, ou com `Ctrl+Z` / `Ctrl+Shift+Z` (`Cmd+Z` / `Cmd+Shift+Z` no macOS).
- Excluir um Grupo, Serviço ou Servidor vale na hora, sem janela de confirmação, e mostra na parte de baixo da tela a barra **"Excluído: \<Nome\>"**, com o botão **Desfazer** já em foco.

> [!NOTE]
> Só é possível excluir um Grupo vazio, então você nunca perde Serviços sem querer ao remover um Grupo.

## Adicionando Blocos e Serviços (o catálogo)

Aperte **Adicionar bloco** abaixo da grade (ou **Adicionar serviço** dentro de um Grupo) para abrir o catálogo de dois passos da Varanda:

1. **Escolha o que adicionar**:
   - **Estrutura** (em _Adicionar bloco_): um **Grupo de serviços** para links, Mosaicos e Banners, ou um **Servidor (Glances)** para mostrar os números de uma máquina.
   - **Serviço simples** (em _Adicionar serviço_): um link com ícone e verificação opcional de status online.
   - **Integrações prontas e próprias**: com busca e separadas por categoria (_Mídia e jogos_, _Automação e downloads_, _Rede e infraestrutura_ e _Suas integrações_).
2. **Configure e teste**:
   - Escolher uma Integração já preenche o nome do Serviço e o ícone correspondente, deixa você escolher um Grupo existente (ou criar um novo ali mesmo) e apertar **Testar conexão** antes de adicioná-lo à Página.

Depois de adicionar, o **painel de edição** flutuante abre ao lado do item para você ajustar os detalhes, o estilo de exibição ou a [Aparência](./header-and-themes.md#aparência-e-herança-visual).

### Usando o painel de edição flutuante

- Clicar em um Serviço, no título de um Grupo ou de um Servidor, ou em uma peça do Cabeçalho abre os campos em um painel flutuante no lado oposto da tela, para o Bloco em edição continuar visível.
- Se o painel cobrir outro Bloco que você quer ver, aperte o botão **Mover o painel para a esquerda / direita** no topo do painel, clique no fundo vazio ou aperte `Escape` para fechar o painel sem perder nenhuma edição.
- Seções expansíveis fechadas mostram um pequeno ponto quando você personalizou alguma opção dentro delas.

## A grade de 12 colunas e a largura dos Blocos

Em monitores de computador (de uns `1200 px` de largura para cima), a Página é uma **grade de 12 colunas**:

- Cada **Grupo** e **Servidor** é um **Bloco** que ocupa de **3 colunas** (um quarto da página) a **12 colunas** (a página toda). Blocos novos começam com **4 colunas** (três Blocos por linha).
- Os Blocos preenchem cada linha da esquerda para a direita e passam para a linha seguinte quando falta espaço.
- Ao editar em uma tela larga, as guias das 12 colunas aparecem atrás da Página: puxe a **borda direita** de um Bloco para ajustar a largura, ou use o controle **Largura** no painel dele (com marcas em `1/4`, `1/3`, `1/2`, `2/3`, `3/4` e largura total).
- Em telas médias (tablets ou janelas estreitas), os Blocos passam a meia largura (ou largura total, para Blocos de 9 colunas ou mais). No celular, eles se empilham em uma coluna, na mesma ordem.

## Reordenando Blocos e Serviços

Todo item que pode ser reordenado aceita três formas de movimento, para o acesso visual, por teclado e só por ponteiro:

1. **Arraste** a alça de 6 pontos (`:::`) de um Bloco, Serviço ou linha de lista. Uma linha marca onde o item vai cair, sem deslocar outros Blocos sob o ponteiro enquanto você arrasta.
2. **Setas do teclado**: foque a alça de 6 pontos com `Tab` e use as setas.
3. **Botões de um clique**: use **Mover para antes** e **Mover para depois** no painel de um Grupo, Servidor ou Serviço (ou os botões de seta nas linhas do Cabeçalho e dos números). Mover um Serviço além do começo ou do fim do Grupo o leva para o Grupo vizinho.

## Blocos recolhíveis

Em Páginas com muitos Grupos ou Servidores, marque **Permitir recolher** no painel de um Bloco:

- Uma seta aparece na linha do título do Bloco na Página, e clicar em qualquer ponto do título fecha ou abre o Bloco (menos no link opcional do título de um Servidor).
- **Memória por navegador**: se um Bloco está recolhido é lembrado em cada navegador, nunca na Configuração do servidor, então pessoas da casa podem recolher seções nos próprios aparelhos sem afetar ninguém.
- **Alertas de offline continuam visíveis**: quando um Bloco recolhido contém um Serviço offline (ou um Servidor offline), o título mostra um aviso, para nenhum problema ficar escondido.
- **Busca e editor**: digitar na busca da Página expande temporariamente todos os Blocos, para os Serviços encontrados ficarem visíveis, e o editor sempre mantém os Blocos abertos.

## Largura da página

Na barra do topo do editor, **Largura da página** define o quanto a Varanda se expande em monitores grandes, na Página, no editor e nas Configurações:

- **Normal** (`1360 px`): padrão confortável para notebooks e monitores comuns.
- **Larga** (`1760 px`): mais respiro para painéis com várias colunas em telas 1440p/4K.
- **Tela cheia**: estica de ponta a ponta em telas ultrawide, alargando as 12 colunas e mantendo os Mosaicos compactos, para caberem mais por linha.
