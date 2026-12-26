# Comparação com o CloudStream

Referência do núcleo e do cliente Android: recloudstream/cloudstream @ d6bd1ff21d38d8d51acee0215f308f5f2fbf520a.

A beta 4 abre temporadas e episódios antes da reprodução. As mudanças abaixo foram desenvolvidas depois do corte da beta 4.

## Testes locais

- Histórico por episódio. O teste troca de episódio, recarrega a interface e verifica as duas marcações de continuidade. Comparação com GeneratorPlayer.kt.
- Biblioteca. A ficha salva mantém metadados quando desaparece da consulta. Ao abrir, a busca pede novas referências ao núcleo. Uma obra ausente ou ambígua pode exigir seleção manual. Comparação com DataStoreHelper.kt.
- Prioridade de fonte. O teste local simula a falha da primeira fonte, depois prioriza a segunda e verifica que toca na primeira tentativa.
- A consulta de categorias considera hasNext e o identificador da seção. Comparação com HomeViewModel.kt.

Execute tests/series_ui.py com Playwright, Chromium e uma instalação local descartável do Lume na porta 17642, sem extensões. O teste instala a extensão de teste e a remove ao concluir.

## Pendências

- Validar em Windows a janela flutuante, as contas reais e os provedores externos. A disponibilidade de cada fonte varia.
- Revisar suporte a DASH e fontes que dependem de sessão e cabeçalhos específicos, comparando com CS3IPlayer.kt.
- Comparar configurações de contas, player, provedores, aparência e atualizações em app/src/main/res/xml/settings_*.xml. Faltam sincronização de progresso com serviços externos, busca avançada, diagnóstico de provedores e atualização automática de extensões.
- Atualizar índices relê a lista de versões. A instalação do código continua exigindo confirmação.
