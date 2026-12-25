# Lume para Windows · port experimental do CloudStream

Esta branch compila o módulo original [library do CloudStream](https://github.com/recloudstream/cloudstream/tree/d6bd1ff21d38d8d51acee0215f308f5f2fbf520a/library) na JVM e preserva a interface do Lume. A distribuição está em [pré-lançamentos](https://github.com/davidmarques164/Lume/releases). O Lume.exe solto da raiz do Git é o binário antigo. Use o ZIP compilado pela ação CloudStream Windows.

## Windows

Feche a versão anterior, extraia o ZIP em uma pasta nova e abra Lume.exe. Em **Fontes → Windows · JVM → Consultar fontes**, deixe a busca vazia para as categorias ou digite um título. Cada provedor aparece com idioma, extensão e resultado. Desmarque para desativar. Feche o painel e escolha Assistir. A interface agrupa por tipo, nome normalizado e ano quando disponível. Títulos homônimos sem ano podem coincidir. Os links são resolvidos por episódio. As opções de tela cheia e troca de fonte ficam em Configurações.

O build adapta a revisão [7c46889 do Ninja2 HD](https://github.com/davidmarques164/ninja2-hd/tree/7c46889d4e7895fdc273357970fdb23f678ba991) com checksum fixo. O Windows usa os extratores da biblioteca e ignora a opção dependente de WebView. Extensões JVM locais precisam ser JAR com manifest.json e pluginClassName que estende BasePlugin. Coloque somente código de confiança em plugins/ antes de consultar, pois roda com as permissões do usuário.

## Extensões Android .cs3

O aplicativo auxiliar é uma compilação de depuração separada do CloudStream original com uma ponte para ADB. Ele usa o carregador Android original. O modo exige um emulador ou aparelho Android autorizado com depuração USB e Android Platform Tools no PATH. Não substitua instalações que contenham dados importantes. Use um perfil de teste. Instale e abra o APK auxiliar, configure os repositórios e extensões de confiança no menu original do Android, aguarde o carregamento e mantenha o app aberto. Por exemplo, o repositório informado é https://raw.githubusercontent.com/davidmarques164/ninja2-hd/main/repo.json.

Com apenas um aparelho conectado, abra Conectar.cmd no Windows e escolha **Fontes → Android · extensões .cs3 → Consultar fontes**. Para encerrar a ponte, execute `adb forward --remove tcp:17649` e feche o auxiliar. O socket Android aceita apenas shell ou root. Outros programas locais podem usar o encaminhamento enquanto estiver ligado.

## Limites e reprodução do build

O gerenciador Android de extensões e seus menus permanecem no auxiliar. O painel Extensões antigo do Windows mantém seu adaptador próprio. Os dois modos de execução são selecionados separadamente. A versão consulta a primeira página por categoria ou busca. Vídeos com cabeçalhos especiais, sessão, restrições de origem ou DRM podem falhar. O player não transfere cookies ou cabeçalhos Android. Legendas locais continuam disponíveis. Não há garantia de funcionamento do site externo. Não há paridade de todos os menus e funções.

O arquivo .github/workflows/port.yml fixa as revisões e contém os comandos de compilação e testes para Windows e Android. A biblioteca e o app originais permanecem sob GPLv3. As adaptações estão em port/, android/, src/lume.go e cloudstream.js. O pacote experimental não substitui a versão estável.

---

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
