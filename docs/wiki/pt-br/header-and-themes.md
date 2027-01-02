# Cabeçalho, Tempo, Identidade, Temas e Aparência

A identidade visual da Varanda vem do **cobogó**, o bloco vazado que deixa a brisa e a luz do sol entrarem nas varandas brasileiras, e dá a você controle total sobre a marca da instalação, o Cabeçalho, os Temas do dia e a Aparência dos elementos.

## Identidade da instalação e idioma

Abra **Menu → Configurações → Geral** (`/settings/general`) para personalizar como a instalação se apresenta na Página, na tela de login e nas abas do navegador:

- **Nome da instalação**: substitui _"Varanda"_ no Cabeçalho, na tela de login e no título da página (até 40 caracteres).
- **Idioma**: por padrão segue o idioma do navegador de cada visitante (**O mesmo do navegador**), ou fixa a instalação inteira, login incluído, em **English** ou **Português**.
- **Logo e Favicon**: envie imagens PNG, JPEG, WebP ou SVG (de até `10 MB`). Sem um Favicon separado, as abas do navegador usam o Logo. Sem um Logo, o símbolo da Varanda aparece nos dois, no padrão de cobogó do Tema atual.

## O Cabeçalho

Em **Menu → Editar página**, aperte **Cabeçalho** na barra do topo (ou clique em uma peça da prévia do Cabeçalho) para arrumar o topo da Página como parte do mesmo rascunho, com desfazer:

| Peça do cabeçalho  | Padrão  | O que faz                                                                                                                                                                                                                                                                                       |
| ------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Logo e nome**    | Visível | Mostra o Logo e o nome da instalação.                                                                                                                                                                                                                                                           |
| **Atalhos**        | Oculto  | Ícones compactos com link para os Serviços que você marcou como Atalhos, a um clique no topo, que continuam também nos Grupos. Atalhos offline ficam vermelhos, com um ponto de exclamação.                                                                                                     |
| **Busca**          | Visível | Filtra Serviços enquanto você digita (ignorando maiúsculas e acentos) e abre temporariamente os Blocos recolhidos. `Enter` abre o primeiro Serviço encontrado, ou busca na web com o buscador escolhido em **Configurações → Página** (_Google_, _DuckDuckGo_, _Bing_, _Brave_ ou _Startpage_). |
| **Relógio e data** | Oculto  | Hora e data locais (só a hora, compacta, no celular).                                                                                                                                                                                                                                           |
| **Tempo**          | Oculto  | Ícone, temperatura e, se quiser, o nome da cidade; ao clicar, abre a sensação térmica, a chance de chuva e a previsão de 5 dias com máxima e mínima.                                                                                                                                            |

- **Fixar no topo ao rolar**: mantém o Cabeçalho no lugar ao rolar Páginas longas (pode ser desligado na Página; o editor e as Configurações sempre mantêm a barra à vista, para o **Salvar** nunca ficar fora de alcance).
- **Fundo do cabeçalho**: já vem ligado nos Temas prontos, como um **Painel** opaco da largura do conteúdo, em que só a busca tem preenchimento próprio. Escolha **De ponta a ponta** para uma faixa que atravessa a janela, ou desligue para cada peça ficar sobre a própria Aparência, direto no papel de parede. Nos Temas criados por você, começa desligado. Uma Página salva por uma versão anterior mantém o Cabeçalho que tinha.

### Configurando o Tempo

1. No editor do Cabeçalho, mostre a peça **Tempo** e clique no botão de editar dela.
2. Busque sua cidade pelo nome e escolha a região e o país corretos.
3. Escolha se o nome da cidade aparece ao lado da temperatura (a unidade segue **Configurações → Página → Unidades**).

Os dados vêm do [Open-Meteo](https://open-meteo.com), sem chave de API. Só o contêiner da Varanda fala com o Open-Meteo (no máximo uma vez a cada 15 minutos, com a Página aberta), então o Open-Meteo nunca sabe quem está vendo a sua Página.

## Temas e programação por horário

Abra **Menu → Configurações → Tema** (`/settings/themes`) para escolher ou criar o visual da instalação.

### Temas prontos e troca automática ao longo do dia

A Varanda traz quatro Temas Cobogó:

- **Manhã** _(claro)_: parede cor de areia aberta para o céu, o mar e a praia.
- **Tarde clara** e **Tarde escura**: tons quentes de pôr do sol.
- **Noite** _(escuro)_: paleta profunda de luar.

Você pode usar um só Tema o dia todo, ou marcar **Mudar conforme o horário** para programar de **2 a 4 trocas automáticas** nas 24 horas (seguindo o relógio de quem vê, passando pela meia-noite sem problema). Aperte **Salvar** no topo das Configurações ao mudar o Tema ativo ou a programação.

### Criando Temas próprios

Abaixo do seletor de temas, aperte **Criar um tema** (ou **Duplicar** em qualquer cartão) para abrir o editor de Tema, com **Desfazer / Refazer** e prévia ao vivo de **Banners / Mosaicos**:

- **Aba Paleta**: escolha o modo **Claro** ou **Escuro**, a **Cor primária** e a **Cor de acento**, e confira a paleta de painel e texto calculada automaticamente, com **verificação de contraste WCAG AA**.
- **Aba Fundo**:
  - **Cobogó**: escolha o **Padrão** dos blocos (_Flor_, _Folhas_, _Arabela_, _Quatro pontas_, _Árabe_, _Catanella_, _Taco chinês_, _Trançado_, _Dezesseis furos_, _Munique_, _Florença_, _Berlim_, _Copenhague_, _Palm Springs_, _Orleans_, _Las Vegas_, _Arizona_ ou _California_) e personalize a cor da parede e, se quiser, as cores das aberturas superior, do meio e inferior.
  - **Cor lisa** ou **Degradê** (linear com ângulos comuns, ou radial, de 2 a 4 cores, com reordenar e inverter em um clique).
  - **Imagem**: envie um papel de parede de até `10 MB`, escolha o preenchimento (_Preencher_, _Conter_, _Esticar_, _Repetir_ ou _Centralizar_) e, se quiser, ligue **Escurecer a imagem** (uma camada de cor com até `80%` de opacidade, para o texto continuar legível sobre fotos cheias de detalhes) e o **Desfoque do fundo** (`0–40 px`).
- **Aba Aparência**: estilize **Cabeçalho**, **Grupos**, **Serviços** e **Servidores** separadamente, com os atalhos **Aplicar a todas as partes** e **Copiar de…**.

> [!NOTE]
> Criar, importar, editar ou excluir um Tema seu é salvo na hora. Ao criar um Tema novo, **Salvar e usar agora** salva e ativa em um clique.

Para compartilhar um Tema próprio com outra instalação sem expor Serviços nem configurações, aperte **Exportar** no cartão dele e baixe um **arquivo de tema** (veja **[Backups, exportação e importação](./backups.md)**).

## Aparência e herança visual

Toda **Aparência** combina três conjuntos de controles:

1. **Preenchimento**: cor (_Painel_, _Primária_, _Acento_ ou qualquer cor hexadecimal `#RRGGBB`), **Opacidade** (`0–100%`) e **Desfoque atrás** (`0–100%`, mostrado quando a opacidade é menor que `100%`).
2. **Borda**: largura (`0–8 px`), estilo (_Sólida_, _Tracejada_, _Pontilhada_), cor e opacidade da borda.
3. **Cantos e sombra**: cantos arredondados (`0–40 px`, onde `40 px` deixa as pontas dos Banners em formato de pílula) e sombra (_Nenhuma_, _Leve_, _Média_, _Forte_ ou _Brilho_ colorido).

A Aparência é herdada do geral para o específico:

- O **Tema** ativo define a base para **Cabeçalho**, **Grupos**, **Serviços** e **Servidores**.
- No editor da Página, um **Grupo** pode ganhar um fundo atrás de toda a área, ligar ou desligar o fundo atrás do nome e personalizar a **Aparência dos serviços** de todos os Serviços dentro dele.
- Cada **Serviço**, **Servidor** ou **peça do Cabeçalho** pode trocar qualquer propriedade da própria Aparência, e apertar **Voltar ao padrão** quando você quiser que volte a seguir o pai.
- A cor do texto se ajusta sozinha para continuar legível sobre superfícies translúcidas, e um Serviço **offline** troca temporariamente o preenchimento pelo vermelho de alerta de alto contraste da Varanda, para as quedas sempre se destacarem.
