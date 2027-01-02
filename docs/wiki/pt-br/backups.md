# Backups, exportação e importação

A Varanda usa três tipos de arquivo JSON portátil, para você fazer backup da instalação inteira, ou compartilhar um único Tema ou Integração, sem nunca vazar senhas ou chaves de API.

| Tipo de arquivo                    | Onde exportar e importar                                                         | Tamanho máx. | Efeito ao importar                                    | Contém endereços privados ou JS próprio?                 | Contém senhas ou chaves? |
| ---------------------------------- | -------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------- | -------------------------------------------------------- | ------------------------ |
| **Exportação** _(backup completo)_ | **Configurações → Exportar e importar** (`/settings/export`)                     | `200 MB`     | **Substitui** a Configuração inteira de uma vez       | **Sim**: mantenha privado                                | **Não**                  |
| **Arquivo de tema**                | **Configurações → Tema** (`/settings/themes`, nos cartões dos seus Temas)        | `14 MB`      | **Adiciona** um Tema, sem mudar mais nada             | **Não** _(confira os metadados EXIF das fotos de fundo)_ | **Não**                  |
| **Arquivo de integração**          | **Configurações → Integrações** (`/settings/integrations`, nas suas Integrações) | `128 KB`     | **Adiciona** uma Integração após revisão de segurança | **Não** _(confira seus parâmetros e valores padrão)_     | **Não**                  |

## Backup e restauração de tudo (Exportação e Importação)

Abra **Menu → Configurações → Exportar e importar** (`/settings/export`).

> [!NOTE]
> Salve ou descarte antes as alterações pendentes nas Configurações: exportar e importar ficam desativados enquanto houver edições, para você nunca exportar dados velhos nem perder trabalho não salvo.

### Exportando um backup

Aperte **Exportar** para baixar um único arquivo `.json` com toda a sua Configuração:

- O layout da Página, o Cabeçalho, Grupos, Serviços, Servidores e Integrações próprias
- Todas as Configurações, Redes sem login e Proxies confiáveis
- Temas próprios, logos, favicons, ícones de Serviços e papéis de parede enviados (embutidos no arquivo, então restaurar não precisa de internet)
- CSS e JavaScript personalizados

> [!IMPORTANT]
> Mantenha os arquivos exportados privados: eles contêm os endereços internos dos seus Serviços e Servidores, a cidade do tempo e o seu JavaScript personalizado.

### Importando um backup

Aperte **Importar** e escolha um arquivo `.json` exportado para abrir a revisão antes de qualquer mudança:

1. **Resumo e avisos de segurança**: a janela mostra quando o arquivo foi exportado, quantos Grupos, Serviços, Servidores e Integrações próprias ele tem, e destaca se inclui **JavaScript personalizado** (que roda com privilégios de Administrador depois de importado: só importe Exportações que você mesmo criou ou em que confia totalmente).
2. **Rede de segurança em um clique**: aperte **Exportar a configuração atual antes** dentro da janela para guardar uma cópia do que você tem agora. Além disso, o servidor copia automaticamente o `varanda.db` para `/data/backups` antes de aplicar qualquer Importação (veja [Desfazendo uma atualização](./getting-started.md#desfazendo-uma-atualização)).
3. **Manter ou substituir as Redes sem login**: ao levar um backup de uma rede ou máquina para outra, deixe **Usar as redes do arquivo** desmarcado para manter as Redes sem login do destino. Quem está nessas redes vê a página sem login, então confira antes. Arquivos de versões com visitantes somente leitura (formato 9 ou anterior) não trazem Redes sem login.
4. **Digitando senhas e chaves de novo**: como as Exportações nunca guardam senhas do Glances, chaves de API nem logins de sessão das Integrações, e a Importação ainda apaga as credenciais guardadas (para nunca serem enviadas a um endereço alterado no arquivo), a janela lista cada Servidor e Serviço cuja senha ou chave você vai digitar de novo em **Menu → Editar página**. A **senha de login do Administrador** e a sessão atual não mudam.

### Compatibilidade entre versões

Versões mais novas da Varanda atualizam e importam sozinhas os arquivos criados por versões antigas. Uma versão antiga recusa arquivos de uma versão mais nova em vez de descartar configurações novas em silêncio: atualize a Varanda primeiro e depois importe.

## Compartilhando Temas (arquivos de tema)

Para compartilhar um Tema sem compartilhar a instalação:

- **Exportar**: em **Configurações → Tema**, na lista dos seus temas, aperte **Exportar** no cartão (para compartilhar um Tema pronto modificado, aperte **Duplicar** antes). O arquivo `.json` leva a paleta, a Aparência e a imagem de fundo do Tema (até `10 MB` a imagem / `14 MB` o arquivo), sem nenhum endereço, configuração ou ID interno. Se o papel de parede for uma foto pessoal, remova os metadados EXIF/GPS da câmera antes de publicar.
- **Importar**: aperte **Importar um tema** na instalação de destino. O novo Tema é salvo na hora, sem substituir os existentes nem mudar o Tema ativo.

## Compartilhando Integrações (arquivos de integração)

Em **Configurações → Integrações**, na lista **Suas integrações**, aperte **Exportar** em uma Integração, ou **Importar arquivo de integração** para revisar e adicionar uma compartilhada pela comunidade. Veja **[Criando e compartilhando Integrações](./custom-integrations.md#compartilhando-e-importando-arquivos-de-integração)** para os detalhes da revisão obrigatória das rotas.

## Limite de envio no proxy reverso

Exportações com papéis de parede em alta resolução podem chegar a vários megabytes (até `200 MB`, ou `14 MB` em um arquivo de tema). Alguns proxies reversos recusam envios grandes por padrão: o Nginx puro, por exemplo, usa `client_max_body_size` de `1 MB`.

Se a importação falhar pelo proxy, aumente o limite nele (por exemplo `client_max_body_size 200m;` no Nginx) ou abra a Varanda direto pelo IP local e a porta (`http://<ip-do-servidor>:3000/settings/export`) para fazer a Importação.
