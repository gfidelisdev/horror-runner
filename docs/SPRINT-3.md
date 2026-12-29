# Sprint 3 — Otimização gráfica e carregamento dos assets

## Escopo

- O carregador de GLB enfileira apenas o pacote de prévia na tela inicial (11 dos 80 assets cadastrados). Ao iniciar uma fase, prioriza o protagonista, ameaças e modelos próprios dos cenários; no modo história, antecipa os modelos essenciais da próxima fase. A fila reutiliza carregamentos, limita a três slots ativos, retira tarefas ainda não iniciadas de fases abandonadas e segue adiante após falhas ou timeout. As solicitações já iniciadas não são canceladas pela troca de fase.
- Os modelos carregados continuam compartilhados em memória durante a sessão. As geometrias procedurais de contingência continuam disponíveis enquanto os GLBs não estiverem disponíveis. Elementos já presentes numa partida não são recriados à força; segmentos subsequentes podem usar os modelos recém-carregados. Editor, gerenciador e exportador local preservam capacidade de carregar o catálogo completo. Falhas de carregamento ficam registradas no console.
- O build público elimina o script duplicado de dados base64 (`assets-data.js`) e verifica que cada modelo cadastrado tem um arquivo não vazio no artefato. O script permanece no repositório e na execução local para compatibilidade.
- Auto qualidade mede duração real dos frames, sem o limite temporal da simulação. Após aproximadamente três segundos abaixo de 28 FPS, alterna para qualidade baixa; após aproximadamente oito segundos acima de 50 FPS, retorna à alta. As preferências manuais são respeitadas; pausa e aba oculta não acumulam tempo para troca. No perfil baixo, os dois render targets de composição do vórtice usam 65% de cada dimensão (aproximadamente 42% dos pixels, além da redução do DPR).
- `performanceStats()`, `assetLoadingStats()` e `trackResourceStats()` no console do navegador oferecem diagnóstico local sem telemetria: FPS, p50/p95, draw calls, triângulos, resolução, fila e recursos. Os dados da GPU são métricas do Three.js, não consumo em bytes.
- Act II.0 — queda livre: removida a janela de imunidade de 2,9 segundos após o impacto. Cada obstáculo distinto pode atingir imediatamente, mesmo durante a inversão de controles ou o movimento de recuperação. O mesmo obstáculo só pontua uma vez; a inversão de 2,2 s reinicia em cada impacto, assim como os efeitos sonoros e visuais (respeitando as configurações de acessibilidade). O dread continua limitado a 95% e a queda permanece não letal. O restante das fases mantém sua regra de invulnerabilidade. A detecção usa a travessia da faixa vertical de contato; recursos transitórios da queda e das memórias são liberados quando deixam de ser necessários.

## Validação

`node --test tests/*.test.cjs` cobre a fila, pacotes, falhas, qualidade gráfica, colisões consecutivas e as regressões anteriores. O workflow verifica o build completo com os assets reais e abre Chromium para testar a inicialização, o pacote inicial, as dimensões dos render targets, o checkpoint, as tentativas e a queda livre.

## Playtest recomendado antes do merge

1. Abrir o jogo com cache frio, conferir as requisições GLB e a ausência de `assets-data.js` em Network.
2. Começar níveis diferentes logo após abrir o jogo; confirmar que os modelos continuam aparecendo ao longo da partida e que o retorno ao menu funciona.
3. Em Act II.0, atingir dois obstáculos em menos de 2,9 segundos: ambos devem gerar impacto e reiniciar a inversão, sem morte; conferir a transição à água e as memórias.
4. Em qualidade Baixa, Alta e Automática, conferir o vórtice, a HUD e a transição de qualidade. Usar `performanceStats()` para comparar a mesma cena e resolução em dispositivos reais.
5. Conferir a exportação no ambiente local. O teste de Pages não executa as ferramentas de gerenciamento local.

## Limites

Não há estimativa de ganho percentual de FPS sem medições comparáveis em hardware real. Timeout libera o slot lógico, mas uma requisição de Three.js que já começou pode ainda estar em trânsito. A fila não implementa evicção de modelos da cache; evita carregar tudo antes de ser necessário, mas uma sessão que percorre a campanha pode acumular os modelos utilizados.
