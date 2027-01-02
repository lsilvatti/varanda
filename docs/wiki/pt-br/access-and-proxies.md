# Acesso, Senha de edição e proxies reversos

Na Varanda, quem pode **ver** a página e quem pode **mudá-la** são duas perguntas separadas.

- **Ver** exige login, menos nas redes privadas que você listar como **Redes sem login**. O que vem da internet sempre pede login.
- **Mudar** qualquer coisa, e abrir as Configurações, pede a **Senha de edição** em todo lugar, mesmo que você tenha acabado de entrar ou esteja em uma Rede sem login.

## Senha de edição

Uma engrenagem fica no canto inferior direito da página. Aperte-a, digite a Senha de edição, e ela vira o menu, com **Editar página**, **Configurações** e **Sair**. A edição fica liberada até você fechar a aba ou apertar **Sair**, que traz a engrenagem bloqueada de volta e mantém a página à vista.

Em **Menu → Configurações → Acesso e edição** (`/settings/access`):

- **Trocar senha de edição**: no começo ela é a senha do login. Para escolher outra, digite a atual e a nova duas vezes. A troca bloqueia a edição nos outros navegadores. Na mesma janela dá para voltar a usar a senha do login.
- **Ocultar o botão de edição**: a engrenagem bloqueada fica invisível até o mouse passar por cima dela, ou o teclado chegar nela. Em telas de toque ela continua à vista. Isso só esconde o botão: quem protege é a senha.
- **Encerrar o login neste navegador**: também volta a pedir a senha para ver a página. Não aparece nas Redes sem login, onde não há login para encerrar.

Se você esquecer a Senha de edição, [redefina a senha](./getting-started.md#redefinindo-uma-senha-esquecida): a nova passa a valer para as duas coisas.

## O que uma Rede sem login permite

> [!WARNING]
> Todos em uma Rede sem login veem a página inteira sem senha. Isso inclui, para quem sabe onde procurar, os endereços dos seus Servidores e Serviços e o seu JavaScript personalizado. Liste só redes em que você confia em todas as pessoas e todos os aparelhos, e deixe de fora o Wi-Fi de visitas e o dos aparelhos inteligentes.

- Senhas e chaves já guardadas de Servidores e Integrações nunca são mostradas de novo, nem ali.
- Mudar qualquer coisa continua pedindo a Senha de edição.
- Fora dessas redes o login continua necessário, então guarde a senha dele.

### Atualizando de uma versão com visitantes somente leitura

Versões antigas escondiam esses detalhes privados de quem estava em uma Rede sem login. Como agora não escondem mais, **atualizar esvazia a lista de redes**, e todos precisam fazer login até você adicioná-las de novo. Os proxies confiáveis são mantidos. Arquivos exportados por essas versões também não trazem Redes sem login.

## Ligando o HTTPS

A Varanda fala HTTP simples na porta `3000`. Sempre que você acessar a Varanda por uma rede compartilhada ou pela internet, coloque um proxy reverso (como Nginx Proxy Manager, Caddy ou Traefik) na frente dela para fazer o HTTPS.

Garanta que o proxy repasse `X-Forwarded-Proto: https` (Nginx Proxy Manager, Caddy e Traefik fazem isso sozinhos), para a Varanda marcar os cookies de sessão do Administrador como `Secure`.

## Listando as Redes sem login

Abra **Menu → Configurações → Acesso e edição**. No topo da seção, um cartão ao vivo mostra o endereço exato em que a Varanda vê você agora, explica se essa conexão precisa de login e oferece um botão para liberar a rede atual com um clique.

| Rede                                      | Faixa CIDR típica a adicionar                                               |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| **Rede de casa**                          | Em geral `192.168.1.0/24` (use a sub-rede que o seu roteador atribui)       |
| **Tailscale**                             | `100.64.0.0/10` para toda a tailnet, ou o IP de cada aparelho (`100.x.y.z`) |
| **VPN no roteador (WireGuard / OpenVPN)** | A sub-rede privada de clientes configurada no servidor VPN                  |

Lembre de apertar **Salvar** na barra do topo depois de adicionar redes ou proxies. Só faixas privadas IPv4 e IPv6 são aceitas: a Varanda recusa faixas públicas da internet, para uma instalação nunca ser aberta para a internet inteira por engano.

### Nomes locais e domínios públicos

Ao se conectar **direto** à Varanda (sem um proxy reverso listado), abra-a pelo endereço IP, por um nome de uma palavra só, sem pontos (como `http://varanda:3000`), ou por um domínio local terminado em `.local`, `.lan`, `.home`, `.internal`, `.home.arpa` ou `.ts.net`.

Acessos diretos com qualquer outro domínio público sempre exigem login. Isso impede que um site externo aponte um registro DNS para o IP da sua rede de casa e leia a sua Varanda pelo seu navegador.

### NAT do gateway do Docker ("escondido pelo gateway")

Se o cartão avisar que o seu endereço é o do **gateway**, que esconde quem está atrás dele, o Docker está reescrevendo o IP dos clientes para o endereço do gateway da rede de contêineres:

- Isso é normal ao abrir `http://localhost:3000` na própria máquina que roda o Docker. Teste de outro celular ou computador da rede.
- Se acontecer também em outros aparelhos (comum no Docker Desktop para macOS/Windows ou no Docker rootless), o Docker está escondendo quem conecta, então a Varanda, por segurança, exige login de todos.

## Cloudflare + Nginx Proxy Manager + DNS local

Um arranjo comum de homelab expõe a Varanda à internet pela **Cloudflare** e pelo **Nginx Proxy Manager (NPM)** e ainda dispensa a senha em casa, no mesmo domínio:

1. **Acesso pela internet (funciona de imediato)**: aponte um registro DNS da Cloudflare para o Nginx Proxy Manager e um Proxy Host do NPM para a Varanda (`http://<varanda-host>:3000`). O tráfego que chega pela Cloudflare (ou pelo Tailscale Funnel) traz cabeçalhos de túnel que a Varanda sempre detecta, então **visitas pela Cloudflare sempre pedem a senha**, não importa o que esteja na lista de Redes sem login.
2. **Sem login em casa, com o mesmo domínio**:
   - Configure **split DNS** no seu servidor DNS local (como Pi-hole, AdGuard Home ou Unbound), para o domínio resolver direto para o **IP interno** do Nginx Proxy Manager quando você está em casa (sem passar pela Cloudflare).
   - Em **Configurações → Acesso e edição**, marque **Uso um proxy reverso** e adicione o IP do Nginx Proxy Manager em **Proxies confiáveis** (dê um IP fixo ao contêiner se ele compartilhar uma rede Docker com a Varanda), junto com a sub-rede de casa em **Redes sem login**.

> [!WARNING]
> - **Mantenha a porta `3000` fechada no roteador**: só o proxy reverso deve ser alcançável pela internet.
> - **Todo proxy dentro de uma Rede sem login precisa repassar `X-Forwarded-For`**: Nginx Proxy Manager, Caddy e Traefik enviam por padrão. Se você escrever à mão uma configuração de Nginx dentro de uma rede liberada sem `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, a Varanda vê todos como a própria máquina do Nginx, e todos que esse Nginx atende entram sem login.

## Mostrando a Varanda dentro de outro site

Os navegadores se recusam a mostrar a Varanda em um quadro (`<iframe>`) de outro site. Sem um login para protegê-la, um site assim poderia levar você a apertar botões que não está vendo.

## Limite de tentativas de login

Para robôs da internet não bloquearem o seu acesso em casa, a Varanda conta as tentativas falhas separadamente, para o login e para a Senha de edição:

- **Redes privadas**: 10 tentativas por minuto **por aparelho**.
- **Internet**: 10 tentativas por minuto, **compartilhadas por toda a internet**. Se alguém estiver chutando senhas pela Cloudflare, os logins pela internet podem parar por um minuto, enquanto as sessões abertas e os logins pela rede local ou pelo Tailscale continuam normais.
