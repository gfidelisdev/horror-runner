# Horror Runner · Guia de continuidade das Sprints 13 a 22

Este arquivo serve para retomar o projeto em outra conversa com ChatGPT, Gemini ou outra ferramenta. Leia primeiro o estado no GitHub. As referências abaixo registram o ponto de partida da Sprint 14.

## Onde o trabalho parou

- Repositório [gfidelisdev/horror-runner](https://github.com/gfidelisdev/horror-runner). A branch principal é `master`. O jogo roda no navegador com JavaScript, Three.js r128 e Web Audio. Oferece campanha, partidas clássicas e modos especiais. Preserve teclado, controle, toque, câmeras em primeira e terceira pessoa, idiomas pt-BR e en-US e opções de conforto.
- **Sprint 13 concluída.** O [PR #52](https://github.com/gfidelisdev/horror-runner/pull/52) passou na CI e foi integrado com autorização do responsável. A base verificada foi [0f91df3](https://github.com/gfidelisdev/horror-runner/commit/0f91df33c3b9368ca141c39310e298ad28d90394). As partidas têm seed, fluxos aleatórios separados, diagnóstico F9 e exportação JSON. Veja [como reproduzir um encontro](sprint-13-reproducible-runs.md). A importação recria o início do teste. Os comandos registrados são referência para repetição manual.
- **Sprint 14 em revisão.** A implementação e este guia estão em [feat/sprint-14-horror-director](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-14-horror-director). Consulte [o PR dessa branch](https://github.com/gfidelisdev/horror-runner/pulls?q=is%3Apr+head%3Afeat%2Fsprint-14-horror-director) e os checks do último commit. Esta entrega não autoriza merge automático. A autorização para o PR #52 valia apenas para ele.
- As Sprints 15 a 22 são propostas futuras, sujeitas à prioridade do responsável. Não execute todas de uma vez.

## Como retomar em outro chat

1. Anexe este arquivo e dê acesso ao repositório ou envie o código da branch correta. Leia `AGENTS.md`. Se o Trail estiver disponível, comece com `trail map` e `trail ask "HorrorDirector RunSoundscape" --source`. Se faltar o índice ou a ferramenta, registre a limitação e confirme os símbolos no código atual.
2. Confira o SHA atual de `master`, o estado do PR da Sprint 14, a branch de origem, o SHA testado e os logs de **Game checks**. Um PR aberto pode já ter novas correções. Não replique a implementação nem presuma que o texto deste arquivo reflete o estado ao vivo.
3. Com o PR aberto, termine a revisão, corrija falhas do escopo na própria branch e apresente evidências. Se estiver fechado sem merge, confirme a decisão antes de recuperar o trabalho. Se estiver integrado, use a nova `master` para a próxima sprint autorizada.
4. Abra um PR independente por sprint. Evite misturar refatorações e mudanças de arte. Informe ao responsável os arquivos alterados, o que testar no jogo, resultados locais e remotos, links de evidências e riscos restantes. Aguarde autorização explícita para integrar, mesmo com tudo verde. Atualize este guia a cada entrega.

**Mensagem sugerida para iniciar a próxima conversa**

> Leia o guia ROADMAP-E-HANDOFF.md e confira o GitHub antes de editar. Mostre o estado real da Sprint 14 e o próximo passo. Preserve as decisões abaixo. Trabalhe apenas na sprint que eu autorizar, em branch separada, com testes, evidências e PR para master. Não faça merge por conta própria.

## Decisões que devem continuar valendo

- Preserve o comportamento aprovado de cada fase, seus tempos, transições, câmera, bifurcações, checkpoints, finais, salvamentos e controles. Na campanha, use a distância física da pista para eventos espaciais. Anéis podem aumentar a pontuação sem deslocar o personagem.
- **Mantenha a surpresa do Old One.** Nenhuma indicação visual ou sonora, direção da câmera, lado do som, pausa ou variação de cenário deve denunciar a via ocupada ou a proximidade de um encontro no Finale. Preserve as escolhas e o desfecho da hesitação. Não altere a ponte, a queda, a onda, a praia, o retorno à corrida ou o checkpoint durante mudanças de atmosfera.
- **Reserve a arte de Cracks para uma revisão específica.** Mantenha os recursos e a mixagem atuais. Voo, queda livre e exploração livre têm regras próprias.
- O diretor observa o jogador. Não altera dano, pânico, velocidade, hitboxes, geração de obstáculos ou janelas de reação. Nunca penalize dificuldade, sprint, colisão ou uso de acessibilidade com novos perigos.
- Isole sorteios de apresentação. Evite relógios externos para eventos de simulação. Confira pausa, troca de fase, morte, reinício, retorno ao menu e checkpoint. Preserve a legibilidade no celular e em baixa qualidade. Não grave progresso em testes F9.

## Sprint 14 · Horror Director 2.0

O diretor preserva as fases de calma, presságio, pressão, alívio e clímax e os textos bilíngues. Na história, em retas elegíveis, alterna dois eventos de quatro segundos. Em `shade` a luz difusa e o céu esfriam gradualmente enquanto a ambiência recua. Em `hush` a trilha e o ambiente baixam mais. Passos, alertas do perseguidor e falas em curso continuam audíveis. Reduzir movimento ou flashes desativa a nova alteração visual.

O primeiro evento aguarda pelo menos 10 s de simulação. Os seguintes têm intervalo mínimo sorteado de 17 a 24 s entre inícios. Um fluxo `director` separado escolhe o primeiro tipo e os intervalos. O diretor só recebe a passagem por um obstáculo já cruzado. Aguarda 1 s após a passagem, 2 s após o sprint e 3 s após a recuperação de um impacto. Adia eventos sob pânico alto, alívio, texto narrativo ou em trechos protegidos. A introdução de Calling, o funil do beco e a reta final de cada fase conservam sua prioridade. Finale e Cracks mantêm a apresentação anterior.

O checkpoint guarda os textos já exibidos e o último tipo de evento nas fases adaptativas. Ao retomar, efeitos transitórios recomeçam em repouso. Uma nova partida limpa o histórico. O painel F9 mostra fase, evento e descanso. O JSON inclui `snapshot.director` com os tempos de descanso e desde a passagem de obstáculo. A importação não aplica esses dados ao jogo.

### Validação prática

Em um checkout completo, use Node 20 como na CI. Instale as dependências de navegador em uma cópia de trabalho limpa.

```sh
node --test tests/horror-director.test.cjs tests/soundscape.test.cjs tests/reproducible-runs.test.cjs
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
npm install --no-save --no-package-lock playwright@1.51.1 three@0.128.0
npx playwright install --with-deps chromium
node scripts/smoke-pages.cjs alley
node scripts/smoke-pages.cjs finale
```

- Em F9, use História, `ch1_alley`, início de 220 m e seed 0. Corra sem sprint, observe a luz e confira o painel. A seed 2 começa pelo silêncio. As ações e o momento da passagem dos obstáculos alteram o instante exato. Repita com redução de flashes e de movimento, áudio mudo, pausa e reinício.
- Force uma colisão leve, faça um sprint em outra tentativa e verifique o descanso. Em fase com checkpoint, retome e confira os textos já vistos. Em Finale, compare sementes e escolhas sem pistas antecipadas. Confira também Cracks e os modos especiais.
- O teste `alley` usa uma página com toque, avança o diretor de modo controlado e salva `artifacts/playtest/director14-normal.png` e `director14-comfort.png`. Compare as imagens no artefato do grupo `core` em GitHub Actions. Verifique leitura da pista e ausência de flashes. O teste não substitui jogar em um telefone real.
- Sem os arquivos de `assets/`, compare as falhas com a mesma base e confira os checks remotos com o repositório completo. Uma suíte parcial não basta para declarar a CI verde.

## Mapa prático do código

| Área | Onde começar |
| --- | --- |
| Inicialização, ordem dos scripts, interface | `index.html`, `src/bootstrap.js`, `styles/main.css`, `src/i18n.js` |
| Fases, campanha, dano, checkpoints e reset | `src/config.js`, `src/state.js`, `src/game/flow.js` |
| Movimento, câmera, colisões e ambiente | `src/main.js`, `src/game/input.js`, `src/game/sprint.js`, `src/game/pacing.js` |
| Seeds, diagnóstico e reprodução | `src/game/runs.js`, `src/debug.js`, `tests/reproducible-runs.test.cjs` |
| Atmosfera e áudio | `src/game/horror.js`, `src/game/soundscape.js`, `src/audio.js` |
| Malha da pista, rotas e escolhas | `src/track.js`, `src/track/geometry.js`, `src/forks.js` |
| Finale | `src/track/finale.js`, `src/track/finale-scenes.js`, `src/track/finale-world.js`, `tests/finale-road.test.cjs` |
| Inimigos, personagem e animação | `src/entities.js`, `src/game/animation.js`, `src/model-loader.js` |
| Cenários e desempenho | `src/scenery.js`, `src/track/*-environment.js`, `src/track/*-art.js`, `src/game/performance.js`, `src/game/resources.js` |
| Verificações e capturas | `.github/workflows/ci.yml`, `tests/`, `scripts/smoke-pages.cjs` e suítes auxiliares |

## Próximas sprints propostas

| Sprint | Escopo sugerido | Evidência de conclusão |
| --- | --- | --- |
| 15 · Comportamento dos inimigos | Diferenciar observação, aproximação, ação e recuo por inimigo. Começar com um tipo em uma fase. Respeitar os limites físicos de reação e rotas de fuga. | Repetir sementes em várias dificuldades e velocidades. Mostrar que toda sequência tem uma saída viável e que animação e colisão coincidem. |
| 16 · Old One e Finale | Desenvolver presença dinâmica e geração de encontros dentro dos limites da sequência aprovada. Isolar a decisão do lado ocupado de qualquer efeito perceptível antes da revelação. | Comparar os dois lados, hesitação, partida completa e retry da praia. Demonstrar ausência de pistas em câmera, som, luz e geometria. |
| 17 · Arquitetura impossível | Explorar repetições, inversões e perspectivas em Jacob e Twisted. Manter a pista física contínua, com alternativas para redução de movimento. | Capturas equivalentes em primeira e terceira pessoa, teste de navegação e verificação dos limites de colisão. |
| 18 · Personagem | Aprimorar apoio dos pés, peso, transições e reações a salto, esquiva, impacto e recuperação. Preservar os comandos e o tempo de contato aprovados. | Comparar movimentos em diferentes taxas de quadros e validar esqueletos, poses e volumes físicos. |
| 19 · Áudio espacial | Evoluir acústica por ambiente, distância, oclusão e silêncio adaptativo sobre o diretor. Preservar falas, alertas, volumes e sigilo do Finale. | Verificar estéreo, mono, mudo, pausa, troca de cena e carregamento tardio. Medir vozes simultâneas. |
| 20 · Memórias intrusivas | Integrar lembranças e fragmentos à narrativa com textos nos dois idiomas, limites de repetição e respeito a escolhas e saves. | Testar rotas, checkpoint e reinício. Nenhuma duplicação de recompensa ou sobreposição a instruções críticas. |
| 21 · Luz, vegetação e água | Refinar a resposta ambiental por bioma com variações graduais. Respeitar a leitura da pista e manter Cracks reservado. | Capturas antes e depois na mesma seed, posição e câmera, com custo de renderização em qualidade baixa e alta. |
| 22 · Otimização e celular | Medir carregamento, memória, descarte de recursos, estabilidade dos quadros, proporções de tela e ergonomia de toque. Corrigir gargalos medidos. | Comparar métricas em sessões longas, repetição de fases e aparelhos reais. Rodar o conjunto completo da CI e registrar limitações. |
