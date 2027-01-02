# Criando e compartilhando Integrações

Se você roda um programa que não está entre as [16 Integrações prontas](./integrations.md), ou quer outros números em um Banner pronto, pode criar, duplicar, testar e compartilhar Integrações direto no navegador, em **Menu → Configurações → Integrações** (`/settings/integrations`).

Uma Integração na Varanda é puro dado em JSON, nunca código de plugin executável: ela descreve como a chave é enviada, até cinco rotas `GET` somente de leitura e expressões [JMESPath](https://jmespath.org) que escolhem até quatro números e uma lista opcional nas respostas JSON.

> [!NOTE]
> Ações em **Configurações → Integrações** (_criar_, _editar_, _duplicar_, _importar_ e _excluir_) são salvas na hora: não é preciso apertar o botão **Salvar** do topo. Uma Integração usada por um ou mais Serviços não pode ser excluída até eles mudarem para outra Integração ou para _Nenhuma_.

## Começando do zero ou duplicando uma pronta

- **Duplicar uma pronta**: encontre a Integração na lista **Prontas** e aperte **Duplicar**. A Varanda cria uma cópia editável em **Suas integrações** (mantendo os rótulos em inglês e português até você editá-los).
  - _Atenção_: Pi-hole e Nginx Proxy Manager usam logins com sessão internos, que definições próprias não conseguem acionar, então duplicar uma delas redefine a autenticação para **Sem chave**.
- **Criar do zero**: aperte **Criar uma integração** para abrir o editor visual, com **Desfazer** e **Refazer** no topo da janela.

## 1. Configurando a conexão

Na aba **Conexão**:

- **Nome da integração**: o nome mostrado no catálogo de Blocos e no painel do Serviço.
- **Como a chave é enviada**:
  - **Cabeçalho**: nome do cabeçalho (como `X-Api-Key` ou `Authorization`) e um valor que contenha `{key}` uma vez (como `{key}` ou `Bearer {key}`). Cabeçalhos que disfarçam requisições (como `Host`, `Cookie`, `Forwarded` ou `X-Real-IP`) são recusados.
  - **No endereço**: nome do parâmetro de consulta (como `apikey`).
  - **Sem chave**: para endpoints de leitura que não exigem autenticação.
  - _(A chave em si nunca é guardada na definição da Integração: cada Serviço informa a sua na Página.)_
- **Campos extras** _(até 3, opcionais)_: parâmetros que mudam de um Serviço para outro, como o ID de um ambiente ou servidor. Dê ao campo um identificador (por exemplo `serverId`), um rótulo, uma ajuda opcional e um valor padrão opcional, e use `{serverId}` no caminho de qualquer rota.
- **Rotas** _(1 a 5)_: cada uma tem um identificador curto (como `stats` ou `queue`, usado no começo das expressões) e um caminho `GET` relativo que começa com `/` (como `/api/v1/status`) e precisa responder em JSON.

## 2. Testando ao vivo ou com JSON colado

Ao lado das abas fica o painel **Teste**. Nada do que você digita nele (endereço, chave, campos extras de teste ou JSON colado) é salvo com a Integração, e a Varanda nunca usa as chaves dos seus Serviços em testes de rascunho.

Escolha em **As respostas vêm de**:

- **Um serviço**: informe um endereço de teste acessível e uma chave temporária, e aperte **Testar conexão** para buscar respostas JSON reais.
- **JSON colado**: cole respostas de exemplo direto. Útil para criar uma Integração offline ou a partir da documentação da API, sem tocar em um servidor ligado.

## 3. Escolhendo números e listas na árvore da resposta

Com as respostas de teste carregadas, a Varanda mostra cada resposta JSON como uma **árvore da resposta** acessível por teclado, com avaliação ao vivo:

- **Clique (ou aperte `Enter`/`Espaço`) em um valor simples** da árvore para adicioná-lo como um novo número, com a unidade sugerida automaticamente, ou selecione antes um campo de expressão para preenchê-lo.
- **Clique em uma lista (array)** da árvore para escolher entre **Contar os itens** (um número `length(...)`) ou **Usar como lista** (depois, abra um item dela para escolher o **Título**, o **Detalhe** opcional e a barra de **Progresso** opcional de cada linha).
- **Retorno ao vivo e prévia do Banner**: enquanto você digita ou reordena os números (`Número`, `Porcentagem, de 0 a 100`, `Porcentagem, de 0 a 1`, `Bytes`, `Bytes por segundo`, `Duração, em segundos` ou `Texto`), a Varanda reavalia as expressões com as respostas do teste, mostra ao lado de cada campo o valor formatado ou uma explicação simples e atualiza a **Prévia do banner** na própria janela.
- **Ajuda com a sintaxe**: abra **Sintaxe das expressões** nas abas _Números_ ou _Lista_ para ver exemplos de JMESPath prontos para adaptar (_Acesso a campo_, _Contar itens_, _Filtrar itens_, _Somar valores_ e _Combinar rotas_), escritos com os nomes das rotas do seu rascunho.

> [!IMPORTANT]
> Se você editar uma Integração já usada por Serviços e mudar **as rotas** ou **como a chave é enviada**, a Varanda avisa antes de salvar e esquece as chaves guardadas nesses Serviços, porque elas foram autorizadas só para as rotas anteriores. Editar nomes, números ou expressões de lista mantém todas as chaves.

## Compartilhando e importando arquivos de integração

Toda Integração em **Suas integrações** tem um botão **Exportar**, que baixa um **arquivo de integração** `.json` portátil (de até `128 KB`).

- **Seguro de compartilhar**: o arquivo guarda só a definição (nome, onde a chave vai, campos extras, rotas, números e lista). Os endereços dos seus Serviços, as chaves de API e os valores dos campos extras nunca entram nele. Antes de publicar, confira se você não escreveu nada privado em um valor padrão, em parâmetros de consulta ou em um rótulo.
- **Revisão de segurança obrigatória na importação**: **Importar arquivo de integração**, em `/settings/integrations`, nunca executa nem salva nada em silêncio. Abre uma janela de revisão com o nome (numerado automaticamente se já existir), para onde a chave será enviada, cada campo extra, **o caminho de todas as rotas `GET`, sem recolher**, o resumo dos números e da lista e uma área expansível com as expressões JMESPath.
- **Por que ler as rotas**: a Varanda só envia requisições `GET` e isola as expressões, mas nenhuma verificação automática garante que um programa de terceiros mal projetado nunca execute uma ação em um endereço `GET`. Confira se cada rota é um endpoint de status, somente de leitura, antes de clicar em **Importar integração**.

> [!TIP]
> Fez uma boa Integração para um programa auto-hospedado popular? Exporte o arquivo e proponha-a como Integração pronta pelo modelo de issue **Ready-made Integration** no repositório da Varanda no GitHub!
