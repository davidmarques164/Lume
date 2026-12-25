# Lume 0.3 • Windows x64

Versão experimental independente. Extraia o ZIP inteiro e abra **Lume.exe**. O inicializador usa Edge ou Chrome em janela própria. Também é possível abrir **index.html** diretamente no navegador. Mantenha os arquivos juntos. O executável não tem assinatura digital.

## Fontes e extensões

Cole um endereço HTTPS em **+ Fontes** e clique em **Adicionar**. Para cadastrar um manifesto sem extensão no endereço, use **Menu → Extensões → Adicionar repositório**. O Lume lê repo.json, consulta pluginLists e mostra nome, versão, idioma e tipos. Também aceita plugins.json diretamente. Use Atualizar para buscar versões novas.

A leitura dos metadados não instala nem executa extensões Android .cs3. Um repositório desse tipo não acrescenta filmes ao catálogo. Para reproduzir, use vídeos locais, endereços diretos ou catálogos compatíveis. Os servidores de listas remotas precisam permitir CORS.

Em **Biblioteca**, alterne entre favoritos e vídeos em andamento. **Menu → Configurações** permite escolher qualidade preferida entre as fontes informadas, velocidade, tela cheia, retomada, troca automática e backup local. **Downloads** registra solicitações ao navegador, sem confirmar o término da transferência.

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
- Este protótipo não executa extensões Android .cs3, não interpreta páginas de sites, não implementa DRM nem gerencia uma fila de downloads. A interface usa tecnologias web. O módulo Compose e o motor Android do CloudStream não estão incorporados.
- Testes de catálogo com Node.js em tests/catalog.js. Para recompilar o inicializador com ziglang 0.13.0 em Linux, execute bash Lume/src/build.sh a partir da pasta que contém Lume. Para regenerar os vídeos com FFmpeg, execute bash Lume/src/generate.sh no mesmo local.

## Controles de reprodução

Assistir e Continuar solicitam tela cheia. Se o navegador bloquear, o vídeo ocupa a janela. Pressione F para alternar ou mova o mouse e use Tela cheia. Em Opções ficam as fontes, os episódios, as legendas e o download. Voltar retorna ao catálogo. As capas da demonstração são ilustrações originais. Os clipes experimentais permanecem os mesmos.

Para atualizar, feche o Lume e extraia a pasta Lume sobre a anterior, mantendo o caminho de index.html e o mesmo perfil do navegador para preservar as preferências locais.

## Interface

![Interface da versão 0.2](docs/interface.png)

## Versões

A versão está no arquivo VERSION. O histórico das mudanças está em [CHANGELOG.md](CHANGELOG.md).
Os pacotes de distribuição ficam em [Releases](https://github.com/davidmarques164/Lume/releases).
