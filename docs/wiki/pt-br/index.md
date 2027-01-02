# Guia do usuário da Varanda

A Varanda é uma página inicial auto-hospedada para o seu homelab: uma única página privada que organiza seus Serviços, lê números ao vivo deles e mostra o quanto seus Servidores estão ocupados, tudo configurado visualmente no navegador, sem arquivos de configuração para editar à mão.

## Conceitos principais

A Varanda usa um conjunto pequeno e consistente de nomes nas telas e nestes guias:

| Termo                | O que significa                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Administrador**    | Você: quem é dono da instalação, faz login e muda a Configuração.                                                                                                                                                                           |
| **Rede sem login**   | Uma rede que você escolhe, como o Wi-Fi de casa ou o Tailscale, onde ninguém precisa fazer login para ver a página.                                                                                                                         |
| **Senha de edição**  | O que libera a edição e as Configurações até a página ser fechada, em todo lugar. No começo é a senha do login.                                                                                                                             |
| **Página**           | A única página inicial da instalação, formada pelo **Cabeçalho** no topo e pelos **Blocos** em uma grade de 12 colunas abaixo.                                                                                                              |
| **Bloco**            | Tudo o que você posiciona, reordena e redimensiona na grade da Página: um **Grupo** de Serviços ou um **Servidor**.                                                                                                                         |
| **Serviço**          | Um link para algo que roda no seu homelab, mostrado como um **Mosaico** compacto ou um **Banner** maior, com **Verificação** opcional e enriquecido por uma **Integração**.                                                                 |
| **Integração**       | Uma definição somente de leitura que diz a um **Banner** de Serviço como mostrar até quatro números ao vivo e uma lista opcional (reproduções, downloads ou contêineres). A Varanda traz 16 prontas, e você pode criar ou importar as suas. |
| **Servidor**         | Uma máquina com o Glances cujo processador, memória, GPUs, discos, velocidade de rede e tempo ligado aparecem na Página.                                                                                                                    |
| **Tema e Aparência** | Um **Tema** define o fundo, o modo de cor e a paleta da instalação inteira. A **Aparência** controla o preenchimento, a opacidade, o desfoque, a borda, os cantos e a sombra do Cabeçalho, dos Grupos, dos Serviços ou dos Servidores.      |

## Guias

### Instalação e operação

- **[Instalação e primeira configuração](./getting-started.md)**: rode a Varanda com o Docker Compose, assuma a instalação com o Código de instalação, trabalhe offline, redefina uma senha esquecida e desfaça atualizações.
- **[Acesso, Senha de edição e proxies reversos](./access-and-proxies.md)**: escolha o que protege a edição, dispense o login na rede de casa ou no Tailscale (**Redes sem login**), configure HTTPS e publique com segurança pela Cloudflare e pelo Nginx Proxy Manager.
- **[Backups, exportação e importação](./backups.md)**: faça backup ou migre a instalação inteira em uma **Exportação** JSON, compartilhe **arquivos de tema** e **arquivos de integração** avulsos e lide com os limites de envio do proxy reverso.

### Montando a sua Página

- **[Editando a Página e os Blocos](./page-and-blocks.md)**: use o editor ao vivo, Desfazer/Refazer, o catálogo de Blocos em dois passos, a grade de 12 colunas, os Blocos recolhíveis e as opções de largura da Página.
- **[Serviços, ícones e verificação de status](./services-and-checks.md)**: escolha entre **Mosaicos** e **Banners** com tamanho, use ícones adaptáveis do Dashboard Icons ou envie os seus, configure a **Verificação** online/offline (texto ou indicador) e defina **Endereços de verificação** internos.
- **[Integrações de Serviço (prontas)](./integrations.md)**: conecte qualquer uma das 16 Integrações prontas (_Jellyfin, RomM, Seerr, Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, Cleanuparr, Maintainerr, Recyclarr, Pi-hole, Nginx Proxy Manager, Portainer, Beszel, TeamSpeak_), com as notas de autenticação de cada programa.
- **[Criando e compartilhando Integrações](./custom-integrations.md)**: conecte qualquer API JSON em `/settings/integrations` com testes ao vivo ou JSON colado, o seletor da árvore da resposta, expressões JMESPath, prévia do Banner e **arquivos de integração** compartilháveis.
- **[Monitorando Servidores (Glances)](./servers.md)**: rode o Glances 4 ou 5 com segurança, sem expor o socket do Docker, inclua discos extras, GPUs e adaptadores de rede do host e escolha barras, anéis, números ou histórico de 5 minutos.

### Aparência e personalização

- **[Cabeçalho, Tempo, Identidade, Temas e Aparência](./header-and-themes.md)**: arrume as peças do Cabeçalho (logo, Atalhos, busca, relógio, tempo do Open-Meteo), personalize a Identidade da instalação, programe Temas por horário e ajuste a Aparência.
- **[Referência de CSS e JavaScript personalizados](./customization.md)**: vá além dos Temas com folhas de estilo e scripts apoiados nas variáveis CSS `--varanda-*`, nas classes `varanda-*` e nos atributos `data-*`, que são estáveis.
