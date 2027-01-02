# Monitorando Servidores (Glances)

Um Bloco de **Servidor** mostra em tempo real o processador, a memória, a GPU, os discos e a velocidade de rede, além de temperaturas e tempo ligado, de qualquer máquina que rode o [Glances](https://glances.readthedocs.io) (versão 4 ou 5) em modo servidor web. Ler os números pela API HTTP do Glances permite à Varanda observar qualquer máquina da rede sem privilégios no host nem acesso ao socket do Docker.

## Rodando o Glances em um Servidor

Em cada máquina que você quer monitorar, rode o Glances como servidor web (`-w`) na porta `61208`. Com o Docker Compose:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    ports:
      - "61208:61208"
    environment:
      GLANCES_OPT: -w
    volumes:
      - /:/rootfs:ro
```

Depois, abra a Varanda (**Menu → Editar página → Adicionar bloco → Servidor (Glances)**), digite `http://<ip-da-máquina>:61208` e aperte **Testar conexão**.

> [!WARNING]
> Muitos exemplos de Glances na internet montam `/var/run/docker.sock`. **Deixe o socket do Docker de fora**: a Varanda nunca lê listas de contêineres do Glances, e montar o socket dá controle de root sobre a máquina.

### Na mesma máquina da Varanda

Dentro do contêiner da Varanda, `localhost` é a própria Varanda. Quando o Glances roda na mesma máquina, informe o IP da máquina na rede local (por exemplo `http://192.168.1.10:61208`) ou, se os dois contêineres compartilham uma rede Docker, `http://glances:61208`.

## Dicas de hardware e rede

- **Discos extras e compartilhamentos de rede**: dentro de um contêiner, o Glances só enxerga os sistemas de arquivos montados nele. `/:/rootfs:ro` expõe o disco raiz e as unidades montadas antes de o contêiner subir. Monte outras unidades explicitamente (como `/mnt/films:/rootfs/mnt/films:ro`). O Glances esconde sistemas de arquivos de rede por padrão; libere-os em um `glances.conf` com `allow=nfs` em `[fs]`.
- **GPUs Intel e AMD**: lidas pelo kernel do Linux; passe `devices: ["/dev/dri:/dev/dri"]` ao contêiner do Glances quando necessário.
- **GPUs NVIDIA**: a imagem padrão do Glances, baseada em Alpine, não carrega a biblioteca de gerenciamento da NVIDIA. Use `image: nicolargo/glances:ubuntu-latest-full` junto com o [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html) e `gpus: all`. Métricas que a placa não informa são simplesmente omitidas.
- **Adaptadores de rede do host**: um contêiner em rede bridge só vê a própria interface virtual. Para monitorar os adaptadores físicos do servidor (velocidades `RX` e `TX`), troque `ports:` por `network_mode: host`. O Glances passa a escutar direto na porta `61208` do IP do host, e não em um nome de rede interna do Docker.

## Protegendo o Glances com senha

Sem autenticação, quem alcança a porta `61208` pode ler as métricas e a lista de processos da máquina. Mantenha sempre a porta `61208` fechada para a internet e considere ligar a senha do próprio Glances:

1. Gere o hash de senha do Glances (no Glances 5, rode `glances --set-password` e coloque o valor `password=` impresso em `[outputs]` no `glances.conf`).
2. No painel do Servidor na Varanda, abra **Autenticação do Glances**, informe o usuário (deixe vazio para o usuário padrão do Glances) e a senha, e clique em **Testar conexão**.

A Varanda guarda essa senha no banco privado para consultar o Glances, nunca a devolve ao navegador, a retira das [Exportações](./backups.md) e se recusa a enviar a senha guardada se você mudar o endereço do Glances.

## Estilos de exibição, disposições e histórico de 5 minutos

No painel do Servidor você define como os números aparecem:

- **Estilo de exibição** (do Bloco inteiro, ou trocado em cada item):
  - **Barra**: medidor horizontal de uso.
  - **Anel**: medidor circular em volta da porcentagem.
  - **Número**: só o valor, compacto.
  - **Histórico**: gráfico de colunas dos **últimos 5 minutos** (com mínimo e máximo). Discos mantêm sempre a barra, porque a ocupação quase não muda em cinco minutos, e velocidades de rede oferecem **Histórico** ou **Número**.
- **Como a consulta se adapta ao Histórico**: com _Barra_, _Anel_ ou _Número_, a Varanda consulta o Glances **só enquanto alguém está com a Página aberta** (uma vez a cada 5 segundos, compartilhada entre todos). Quando algum item do Servidor usa **Histórico**, a Varanda consulta esse Servidor a cada **8 segundos** em segundo plano, mesmo sem ninguém olhando, para os últimos 5 minutos estarem prontos quando você abrir a Página. Nada é gravado em disco, poupando o cartão SD.
- **Disposição**: **Grade** coloca os itens lado a lado; **Lista** alinha rótulos, barras e números, um por linha; **Compacta** aperta o espaçamento da Grade sem esconder dados.
- **Aviso de quase cheio**: memória e discos a partir de `90%` (ajustável de `50%` a `99%`, ou desligado por Servidor) mostram um ponto de exclamação e destacam a barra, sem pintar o Bloco inteiro de vermelho de offline.
- **Ordenar, renomear e ocultar**: reordene ou oculte Processador, Memória, GPU, Discos, Rede e Tempo ligado; personalize rótulos ou esconda modelos, temperaturas e quantidades em bytes; e renomeie ou oculte discos e adaptadores de rede descobertos após o teste de conexão.
- **Link opcional no título**: preencha o **Link** de um Servidor para o título abrir uma interface de gerenciamento, como Proxmox, TrueNAS ou Cockpit.

## Unidades de temperatura, tamanhos e velocidades

Em **Menu → Configurações → Página → Unidades**, duas escolhas valem para a instalação toda, nos números dos Servidores (e também no Tempo e nas Integrações):

- **Temperatura**: **Celsius** _(padrão)_ ou **Fahrenheit**.
- **Tamanhos e velocidades de dados**:
  - **Automático** _(padrão)_: conta memória em passos binários de `1024` (`GiB` / `MiB`) e discos e rede em passos decimais de `1000` (`GB` / `MB/s`).
  - **Decimal**: passos de `1000` em tudo (`MB`, `GB`).
  - **Binário**: passos de `1024` em tudo (`MiB`, `GiB`).
