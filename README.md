# Lume • Windows x64

Ao selecionar uma série, escolha a temporada e o episódio antes de iniciar o player. O modo de tela cheia é ativado ao assistir. Inclui correções para links de episódios do Ninja2 HD, escolha de áudio, fila de downloads simultâneos, cópia local diária opcional e importação experimental de listas.

Para atualizar, encerre o Lume anterior e copie apenas a pasta plugins de confiança para a nova pasta. A aba Início exibe o catálogo. A Biblioteca reúne a lista pessoal e os títulos em andamento.

Extraia o ZIP em uma pasta nova com permissão de gravação e abra Lume.exe. Feche qualquer versão anterior antes de iniciar. O Java está incluído. Requer Edge ou Chrome. Não precisa de celular, ADB ou emulador.

No menu Extensões, confira o LietRepo e instale apenas os pacotes em que confia. O catálogo é consultado ao abrir o Lume e após instalar ou ativar uma extensão. Em + Fontes, veja quantos títulos cada provedor enviou, confira erros ou use Consultar fontes para tentar novamente. Cada extensão executa código com as permissões do usuário. Hashes fornecidos pelo próprio repositório verificam integridade, sem garantir segurança.

Esta é uma prévia. No teste local, as 12 extensões do índice do LietRepo registraram provedores na JVM. Isso não garante catálogo, links ou reprodução. Recursos Android, WebView, integrações de contas e alguns menus do CloudStream ainda não têm compatibilidade completa. Links que exigem sessão ou cabeçalhos específicos podem falhar. O executável não é assinado.

## Código e compilação

A ação .github/workflows/port.yml compila a biblioteca Kotlin original do CloudStream, o serviço Go e a interface do Lume. A conversão DEX usa dex-tools. A distribuição está em [Releases](https://github.com/davidmarques164/Lume/releases). O executável antigo da raiz não corresponde ao pacote.

## Versão anterior · Lume 0.4.1 para Windows x64

Extraia a pasta inteira e abra **Lume.exe**. A versão portátil usa o Edge ou o Chrome. O executável não é assinado. O serviço atende apenas em 127.0.0.1 nas portas 17642 a 17644 e encerra após cerca de dez minutos sem comunicação. Abrir index.html diretamente mantém o modo básico sem o serviço.

**Migração da 0.3.** Antes de substituir a versão antiga, abra Menu → Configurações → Exportar biblioteca. No novo aplicativo use Restaurar e ative o adaptador em Menu → Extensões. A mudança de endereço de arquivo para servidor local cria um armazenamento separado no navegador.

## Ninja2 HD

Cole o endereço HTTPS do repo.json em **+ Fontes → Adicionar**. O Lume segue pluginLists e reconhece RedeCanaisHDProvider. O adaptador Windows tenta sincronizar os títulos da página inicial. Em **Menu → Extensões** você pode sincronizar novamente, buscar, carregar filmes ou séries, desativar e remover. O catálogo local guarda até 1.500 entradas. Use fontes e conteúdo que você tem autorização para acessar.

O provedor pode pedir verificação ou recusar acesso. Nesse caso, abra o site no navegador e salve a página do catálogo com Ctrl+S. Em Extensões, use **Importar página HTML**. Outra opção é instalar o botão de envio no navegador.

1. No mesmo navegador e perfil do Lume, abra edge://extensions ou chrome://extensions.
2. Ative o modo de desenvolvedor, escolha Carregar sem compactação e selecione a pasta **navegador** deste pacote.
3. Com o Lume aberto e o adaptador ativo, acesse a listagem no site. Clique na extensão **Enviar catálogo ao Lume** e em **Enviar catálogo**. Ela envia título, ano, capa e endereço da página por ação do usuário. Nenhum cookie é exportado.

Ao selecionar **Ver detalhes**, o Lume tenta obter sinopse, temporadas e episódios. O botão **Assistir no Lume** aparece para vídeos diretos compatíveis publicados na página. Se o site usa um player incorporado ou requer uma sessão, selecione **Abrir no provedor**. Nesse caso, a tela cheia, o histórico e a troca de fontes dependem do site. O adaptador não executa binários Android. Outros arquivos .cs3 têm apenas os metadados listados.

## Downloads e episódios

Em **Opções**, use **Adicionar à fila** ou **Baixar episódios**. Escolha uma pasta e mantenha a janela aberta. Em **Menu → Downloads**, acompanhe o progresso ou cancele. A fila funciona para vídeos diretos com permissão CORS e acesso à pasta pelo navegador. Links HLS e players externos ficam fora da fila. O botão Baixar usa o navegador. A fila não é retomada após encerrar o programa.

Ative a reprodução automática do próximo episódio em Configurações para séries com links diretos. Para compilar, use Go 1.24 ou superior e execute `sh src/build.sh` na raiz. Consulte [testes](src/test.md) e [histórico](CHANGELOG.md).

## Teste em menos de um minuto

1. Clique em **Assistir** em Horizonte solar. A primeira fonte é inválida de propósito. A segunda reproduz um clipe abstrato silencioso de 12 segundos. A barra superior indica a troca.
2. Use Voltar para fechar o player. Selecione outra capa e use **Minha lista** para salvar o título. O histórico permite continuar a reprodução.
3. Em **+ Fontes**, escolha vídeos do computador, listas M3U ou arquivos JSON. Também é possível digitar título e URL direta. Oculte os exemplos quando desejar.

## Catálogo

Use um arquivo JSON por provedor, ou reúna todas as fontes no mesmo arquivo. Substitua os endereços ilustrativos por URLs de mídia autorizadas. Para séries, repita o mesmo id entre temporadas e episódios.

```json
[
 {"id":"serie-1","type":"TvSeries","title":"Minha série","year":2026,"season":1,"episode":1,"category":"Séries","source":"Servidor A","quality":"1080p","url":"https://example.org/a.mp4"},
 {"id":"serie-1","type":"TvSeries","title":"Minha série","year":2026,"season":1,"episode":1,"category":"Séries","source":"Servidor B","quality":"720p","url":"https://example.org/b.mp4"}
]
```

Tipos usuais incluem Movie, TvSeries, Anime e Documentary. Os campos poster (imagem HTTPS) e description são opcionais. A primeira categoria define a seção. A busca considera todas as categorias. O agrupamento usa tipo, id e edition. Sem id, usa título normalizado e ano. Dê IDs distintos a obras homônimas. Para traduções do mesmo título, use o mesmo id. Arquivos locais com o mesmo nome sem extensão são agrupados.

O player tenta a maior qualidade informada e muda de fonte após erro ou 12 segundos de espera. Tenta manter a posição quando a duração permite. É possível escolher uma fonte, anexar legenda WebVTT e usar o controle de tela cheia. Baixar usa o navegador para arquivos diretos. Alguns servidores abrem o vídeo em outra aba. A função não salva HLS.

## Limites e dados locais

- Favoritos, histórico e endereços importados ficam no armazenamento local do navegador, que pode variar conforme o caminho da pasta e o perfil. Arquivos do computador precisam ser selecionados novamente ao reabrir. Evite URLs com segredos. Remover fontes limpa os catálogos importados e mantém favoritos e histórico.
- Use catálogos confiáveis. As capas remotas são acessadas ao exibir a lista. Vídeos precisam de codecs compatíveis. HLS pode exigir autorização CORS no servidor. Importe listas de canais com URLs absolutas. Para playlists HLS de reprodução, use Link direto.
## Controles de reprodução

Assistir e Continuar solicitam tela cheia. Se o navegador bloquear, o vídeo ocupa a janela. Pressione F para alternar ou mova o mouse e use Tela cheia. Em Opções ficam as fontes, os episódios, as legendas e o download. Voltar retorna ao catálogo. As capas da demonstração são ilustrações originais. Os clipes experimentais permanecem os mesmos.

Mantenha o mesmo perfil do navegador nas próximas atualizações.

## Interface

![Interface da versão 0.2](docs/interface.png)

## Versões

A versão está no arquivo VERSION. O histórico das mudanças está em [CHANGELOG.md](CHANGELOG.md).
Os pacotes de distribuição ficam em [Releases](https://github.com/davidmarques164/Lume/releases).
