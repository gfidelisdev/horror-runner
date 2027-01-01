# Sprint 13 · Reproduzir encontros

1. Ao encontrar um problema, pressione **F9** durante a partida ou na tela de derrota. O painel suspende a simulação. Em telas de toque, abra o jogo com `?debug=1` para acessar o botão de debug do menu.
2. Clique em **Exportar partida atual** e copie o JSON selecionado. Inclua a versão do jogo no relato. A caixa de diagnóstico separa metros físicos de pontuação e lista até seis obstáculos alcançáveis nos próximos 90 m. As medidas dão a posição lateral e a meia largura, limites verticais e meia profundidade. As letras x, y e z indicam os eixos locais da pista.
3. Na mesma versão e dificuldade, abra F9, cole o JSON e escolha **Iniciar do JSON**. O teste começa no ponto de partida registrado. Repita manualmente as ações no tempo ou nos metros indicados. **Esc** ou **Fechar** sai do painel. As prévias de cenas continuam abaixo do teste.
4. Para testar uma hipótese, escolha fase, início da pista, modo e uma seed inteira entre 0 e 4294967295. Use **Iniciar teste**. Uma nova seed muda o sorteio. Um retry do teste mantém a seed e o ponto inicial, salvo se você escolher o checkpoint ou recomeçar de zero. Para voltar ao jogo normal, saia para o menu e inicie uma partida.

## O que se repete

Cada reinício cria sequências separadas para rotas, cenário, obstáculos, inimigos, reações, arma, eventos e efeitos. O relógio dos inimigos acompanha a simulação. A seed não substitui Math.random no navegador. A seleção de câmera, imortalidade e acessibilidade permanece local. Testes não gravam progresso da história, recordes, tutorial nem fragmentos.

O campo `offset` é o início físico usado para construir a pista. Em trechos procedurais, o personagem começa 12 m dentro da primeira peça. O Final recua o início de perigos para a aproximação segura. Exploração livre e queda livre começam em zero. Os checkpoints internos continuam restaurando o estado da rota. O JSON de um checkpoint recria um teste naquela distância, sem restaurar escolhas, modificadores ou tempo restante de um save.

O JSON v1 contém parâmetros de início, observações e até 2.048 ações discretas do corredor, com milissegundos de simulação e metros físicos. Inclui tentativas de bifurcação, mudanças de faixa, pulos, agachamentos, disparos, corrida rápida e trocas de câmera. O campo `truncated` sinaliza o limite. Movimentos analógicos contínuos, digitação, dados de armazenamento e coordenadas de toque ficam de fora. A importação usa apenas parâmetros iniciais validados. As ações servem para diagnóstico manual. Carga de modelos, ritmo dos quadros, entradas e decisões do jogador podem produzir diferenças.

## Verificação

- `node --test tests/reproducible-runs.test.cjs`
- `node --test tests/*.test.cjs`
- Com o repositório completo, Three r128 e Chromium do Playwright, rode `node scripts/build-pages.cjs` e depois `node scripts/smoke-pages.cjs finale`. O teste abre uma página própria, confere o fluxo F9 e percorre o Final. Shutter continua em uma suíte independente.
