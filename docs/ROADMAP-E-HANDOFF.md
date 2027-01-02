# Horror Runner · Guia de continuidade das Sprints 13 a 22

> **Frente gráfica G01–G08** · Consulte o [roadmap gráfico e o prompt da G01](ROADMAP-GRAFICO.md). A Sprint 22.5 e Sirens foram integradas pelos PRs #67 e #68. G01–G03, G05 e G06 estão na master. Consulte o PR da G08 para o último resultado. As Sprints 23–32 mantêm numeração independente. Os registros abaixo refletem cada revisão na época da entrega.

## G08 · Exposição e revisão da campanha · 02/01/2027 · [PR #76](https://github.com/gfidelisdev/horror-runner/pull/76)

ChatGPT · `feat/g08-campaign-review` · base `b4e73c0a6c4e26f98baf9ae5557ea98c9f79ac51` · implementação `fe69e45393a8345c174b1027639c2e3461ad4299`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/76/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

G05 e G06 integradas pelos PRs #74 e #75. A G08 equilibra a luz em telas estreitas e suaviza a tempestade. Reprodução e limitações no roadmap gráfico. Os dois painéis G08 e o JSON com dados da Sprint 22 ficam no grupo atmosphere. Conferir merge no PR e validar em telefone físico. G04 e G07 continuam sob coordenação do outro chat. Sem iniciar 23–32. A medição de fe69e45 estabilizou em 384 texturas ao longo de 16 trocas com a liberação de esqueletos privados. 257 testes locais e dois painéis revisados.

## G06 · H08, policial A de Sirens · 02/01/2027 · [PR #75](https://github.com/gfidelisdev/horror-runner/pull/75)

ChatGPT · `feat/g06-pursuer-study` · base `806f083769176f1c7f3f3ea0afa22698dd7f8680` · implementação `36b66072b703d1599e02ec3b97dc24a5a31c1990`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/75/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

G05 integrada pelo #74 em `806f083`. H08 usa o mesmo rig, com rosto, uniforme e equipamento próprios. Ver a ficha de custo e origem no roadmap e o artefato core. A licença para exportar o GLB segue pendente. 254 testes locais, rigs e build aprovados. Conferir CI e merge de G06 antes de G08. G07 permanece reservada ao outro chat.

## G05 · Jacob e Shutter · 02/01/2027 · [PR #74](https://github.com/gfidelisdev/horror-runner/pull/74)

ChatGPT · `feat/g05-dream-slits` · base `673dda31e149698adb1101e2dc3d98caccadfd82` · implementação `63341749ff968a92e53f7450279533a011d5b881`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/74/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

Poços de luz laterais e reflexos fragmentados nas retas dos dois sonhos. Consulte a matriz G05 do roadmap gráfico e os arquivos g05-* em dreams. 253 testes, rigs e build locais aprovados. Sem Chromium local ou telefone físico. Aguardar CI do último SHA e confirmar merge antes de G06. G04 e G07 ficam com o outro chat.

## Q08 · Contraste das ameaças · [PR #86](https://github.com/gfidelisdev/horror-runner/pull/86)

Prioridade alterada pelo usuário. Branch `fix/q08-frost-flight-contrast` sobre `cb4edff`, implementação inicial `d6e23c4`. A Q01 permanece pausada em `feat/q01-build-identity`. Sem alteração de Pavor, colisão ou topologia. Paleta dos corredores, travessas das macas e reflexo frio nos obstáculos do voo. [Protocolo e métricas](ROADMAP-QUALIDADE.md) no grupo shutter. 272 testes, modelos e build locais aprovados. Conferir [CI do último SHA](https://github.com/gfidelisdev/horror-runner/pull/86/checks) e estado do PR antes de retomar. Pendentes publicação e teste físico. Próxima tarefa sugerida após esta revisão — retomar Q01.

## Qualidade da campanha · revisão de 02/01/2027

[Roadmap Q01–Q10 e prompt inicial](ROADMAP-QUALIDADE.md) sobre `26af694`. Planejamento apenas. Começar por Q01 para identificar a versão publicada antes de reproduzir os relatos. Depois, validar Ctrl+I, tempo real e qualidade adaptativa. Coordenar com as Sprints 23–32 e a frente de personagens. Atualizar ambos os documentos a cada entrega.

## Finale · Nhal’Veyr nas bifurcações · 02/01/2027

Branch `fix/finale-continuous-nhal`, base `43846d4`. Em revisão, sem merge. Esta seção substitui a trajetória do #82. Mantém os vídeos separados, o rig C01 do #83 e a máscara de núcleo negro do #85.

- A entrada do capítulo exige `NhalVeyrMesh` e o osso `Portal`. O carregamento pode ultrapassar os 3,5 s usuais. Se só houver a malha legada após a tentativa, o jogo avisa e retorna ao menu para tentar de novo. Um ramal criado antes da decodificação recebe o Meshy sem corpo provisório.
- A janela de escolha continua em 18 m. O Antigo avança de 36 para 24 m no ramal e continua a 3,8 m/s após erro ou omissão. O mesmo esqueleto passa de `Pursue` para `Capture`. O portal respeita o relevo na aproximação e usa a composição protegida durante a absorção. Nas vias livres não há ameaça. O lado correto permite escapar. Na captura a câmera se aproxima da boca do ramal e não recua com o jogador. O halo dá lugar ao efeito de absorção ao longo de 0,64 s, sem mudar a âncora.
- Reproduzir com F9, História, Finale, seed 13013, início em 340 m. A suíte `node scripts/smoke-pages.cjs finale` força separadamente os dois lados e o cruzamento livre. Consultar no artefato `finale` da CI os arquivos `last-02-cold-first`, `last-02-left/right`, `last-02-decision`, `last-03-crossing/turn/pull/portal` e `last-03-escape`. Conferir o SHA e as verificações no PR antes da integração. Pendente revisão em celular físico.

## Finale · Arrancada do Antigo e vídeos finais (histórico do #82)

Branch `fix/finale-old-one-charge`, base `f31cbbf`. A janela de 18 m não mudou. Na via ocupada, o Antigo avança dos 50 m aos 18 m do ramal e freia antes da decisão. O movimento segue a distância percorrida e a curva do ramal. O modo de conforto preserva o deslocamento e suprime o balanço. Conferir `last-02-charge-*` e `last-02-fork` na suíte finale.

Ao alcançar o manicômio, reproduzir apenas `ending-manicomio.mp4`. Somente a absorção enfileira `absorbed.mp4` e `ending-message.mp4`. O teste de navegador verifica as filas, sem reproduzir os arquivos de vídeo.

## Sirens · Aproximação do bloqueio frontal

Após a integração do #80, branch `fix/sirens-incoming-cruisers` sobre `6888185`. Apenas o bloqueio da reta muda. As viaturas percorrem a continuação da via, freiam atravessadas 10 m após o centro da bifurcação e abrem as portas voltadas para Jacob. Dois agentes desembarcam e avançam até o cruzamento. Se o jogador seguir reto, os mesmos agentes completam a captura com a dupla de trás. O tempo para escolher a lateral continua em cerca de um segundo.

Em `response-assets`, verificar a seed 225 no offset 480 m com saída lateral. Comparar as imagens `sirens-forward-distant`, `sirens-forward`, `sirens-forward-doors`, `sirens-forward-exit`, `sirens-forward-arrival` e `sirens-forward-capture` no artefato core. A porta animada é uma peça adicional sobre a carroceria rígida. Aparelho físico pendente.

## Sirens · Rotas livres e emboscadas variáveis

[PR #80](https://github.com/gfidelisdev/horror-runner/pull/80) · branch `fix/sirens-variable-ambushes` · base `abed96f` · implementação inicial `67f3bd4`. Consulte os [checks finais](https://github.com/gfidelisdev/horror-runner/pull/80/checks) e o estado de integração no PR. Este registro atualiza as regras dos PRs #68 e #71.

- A abertura automática do [#71](https://github.com/gfidelisdev/horror-runner/pull/71) mantém a polícia no portão principal, a passagem lateral e o beco de uma e depois duas faixas. O primeiro T sinaliza uma rua perigosa. A próxima bifurcação em T fica livre. Cada T elegível posterior tem 42% de chance de emboscada, sempre com um T livre após cada T perigoso.
- Em saídas laterais, o sorteio independente da geração de obstáculos dá 52% de passagem livre, 20% de perigo lateral e 28% de bloqueio frontal. As mesmas condições de seed e posição reproduzem o sorteio. Em frente livre, seguir sem escolher continua sendo válido. Em frente bloqueada, virar pela lateral é a única fuga.
- No último segundo estimado pela velocidade real, o giroflex lateral alterna vermelho e azul sem carro estacionado. Na reta bloqueada, duas viaturas já fecham o caminho. Usar Q/E, LB/RB ou toque. Com redução de movimento ou flashes, a sinalização fica contínua.
- A rota errada dispara a captura na própria rua. As viaturas entram e freiam na curva ou permanecem na posição vista na reta. Dois agentes vêm do bloqueio e dois chegam por trás. A animação termina em game over por `pursuer_caught`, inclusive em modo imortal. Não há conclusão de capítulo. Reiniciar restaura a câmera e pula a abertura.
- Reprodução com `node scripts/smoke-pages.cjs response-assets` e `node scripts/smoke-pages.cjs school-sirens`. Seed 225, T inicial em 0 m. As provas forçam apenas o tipo de rua lateral a partir dos offsets 480 m (bloqueio frontal), 504 m (lateral) e 576 m (livre). No artefato core, procurar `sirens-06-T*`, `sirens-forward*`, `sirens-side*` e `sirens-blocked*`. Validação em aparelho físico pendente.

## Sprint 22.5 · Entrega extraordinária em revisão

Base [`e1c5e88`](https://github.com/gfidelisdev/horror-runner/commit/e1c5e88e2446c9c04264cc9e1d2368c428fae60c), após as integrações [#63](https://github.com/gfidelisdev/horror-runner/pull/63) e [#64](https://github.com/gfidelisdev/horror-runner/pull/64). A [branch de revisão](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-22-5-oppressive-horror) é independente do trabalho nos policiais de Sirens. Sem merge. A próxima etapa regular continua sendo a [Sprint 23](ROADMAP-22-32.md). Os registros anteriores são históricos.

### Como avaliar a atmosfera

- Com F9, História e seed 225, conferir `ch1_alley` em 288 m, `act4_1_ward` em 360 m, `act3_1_calling` em 1.980 m e `act3_2_swamp_escape` em 312 m. Repetir em 2.160 m na lavoura. Conferir as cores da pista, as bordas dos obstáculos e a leitura das entradas sem áudio. Testar em pé e em paisagem, nas duas câmeras.
- [Iluminação](../src/game/night-light.js) reaproveita as luzes da cena e restaura os valores ao fim de cada quadro. A cor acompanha a distância física e o clima do diretor. Em alta, um único lote de até 32 triângulos reúne névoa e feixes em retas comuns. A figura escura aparece apenas além das faixas e se dissolve à aproximação. O desenho usa uma textura gerada uma única vez e uma sequência independente dos sorteios da corrida.
- Em baixa, a camada transparente fica desligada. Reduzir movimento ou flashes retira as figuras, imobiliza a névoa e reduz a animação secundária dos inimigos. Alto contraste preserva a iluminação original. Mapas personalizados, clássico, exploração livre, Cracks, voo, queda livre, Vidro Fosco, ilha e iluminação do Finale ficam de fora.

### Como avaliar os ataques

- Em História, `act4_finale`, seed 13013, começar em 2.706 m para observar o salto no centro em 2.748 m. Repetir a partir de 2.802 m para o mergulho à direita em 2.844 m. Testar ficar na faixa, depois mudar para uma vizinha a 17 m do encontro, por tecla ou gesto. Repetir com sprint, redução de movimento e nas duas inversões. Verificar uma única reação por impacto e nenhum dano na faixa livre.
- [Ameaças](../src/track/finale-world.js) avançam 9 m e 10 m respectivamente, sem mudar de faixa. A preparação começa a 45 m do encontro, a investida a 18 m. Nos últimos 1,5 m a posição de contato já está fixada. [Colisão](../src/main.js) considera o deslocamento relativo no quadro. O stalker sem GLB conserva braços móveis e o mesmo ataque durante a carga. A sequência dos escombros, as bifurcações, a revelação, a queda em 2.304 m e o checkpoint em 2.340 m permanecem iguais.

### Verificação

Rodar `node --test tests/*.test.cjs`, `node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals` e `node scripts/build-pages.cjs`. Com as dependências de navegador da CI, rodar `node scripts/smoke-pages.cjs atmosphere` e `node scripts/smoke-pages.cjs finale`. Cada par `night225-*-before.jpg` e `night225-*-after.jpg` usa o mesmo quadro com a nova luz desligada e ligada. O log registra chamadas e triângulos. As imagens `last-225-*.jpg` registram preparação e ataque.

O ambiente local passou nos 240 testes, na validação das malhas e no build completo. Faltou o executável do Chromium para as capturas locais. Conferir os artefatos da CI e a leitura em celular antes do aceite. O Trail não estava instalado e o cache local não acompanhava a revisão.

> **Continuidade após a Sprint 21** · Consulte o [roadmap das Sprints 22 a 32](ROADMAP-22-32.md). A próxima etapa prevista é a otimização em celulares. Os registros abaixo preservam o estado de cada entrega na época da revisão.

Este arquivo serve para retomar o projeto em outra conversa com ChatGPT, Gemini ou outra ferramenta. Leia primeiro o estado no GitHub. As referências abaixo registram o ponto de partida da Sprint 14.

## Sprint 21 · Luz, vegetação e água

A [branch da Sprint 21](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-21-biomes) parte de `b656fcc`, com a [Sprint 19 integrada](https://github.com/gfidelisdev/horror-runner/pull/59). A [Sprint 20](https://github.com/gfidelisdev/horror-runner/pull/60) tem revisão independente. Não integrar a Sprint 21 sem autorização. Os registros anteriores continuam abaixo.

Na campanha, a mata ganha luz fria entre as copas, o pântano recebe reflexos verde-azulados e as lavouras ficam mais quentes. A luz e as rajadas usam a mistura de biomas da pista, calculada pela distância física. A chuva aparece gradualmente nos primeiros 120 m após o início previsto em The Calling e na fuga da polícia. A mata fechada de Woods perde luz aos poucos, sem mudança brusca aos 70% do percurso.

Os brotos inclinam as pontas com o vento. O mesmo vento modula a água, que ondula menos perto das margens. Uma medida por vértice acompanha a curva e a largura do canal em ambos os lados. A qualidade baixa dispensa a espuma fina. Reduzir movimento ou flashes congela a animação ambiental dos materiais naturais. Cracks, Finale, mapas personalizados, exploração livre e partidas clássicas ficam fora da nova resposta.

### Como verificar a Sprint 21

1. Em F9, escolha História e seed 21. Confira `woods` em 456 m, `act3_1_calling` em 1.980 m e `act3_2_swamp_escape` em 312 m e 2.160 m. Para ver as transições completas, comece antes de 1.840 m em Calling ou de 1.640 m na fuga do pântano. Compare as margens, a leitura da pista e as opções de conforto.
2. Execute `node --test tests/biome-response.test.cjs`. Com o build e o navegador preparados, rode `node scripts/smoke-pages.cjs wilderness`. O grupo `environments` publica oito pares `biome21-*-before.jpg` e `biome21-*-after.jpg` com a mesma câmera, geometria, seed e tempo. A referência desativa a nova resposta na mesma cena.
3. Consulte `biome21-cost.json` para posição, câmera, chamadas de desenho, triângulos, instâncias e mediana de três renderizações após aquecimento com leitura de um pixel. O teste exige contagens iguais em cada par. O tempo inclui sincronização com o renderizador por software da CI e não estima FPS em celular. A verificação em aparelho físico segue pendente.

## Sprint 19 · Áudio espacial

Base `40a1cd9` com as Sprints [16](https://github.com/gfidelisdev/horror-runner/pull/56), [17](https://github.com/gfidelisdev/horror-runner/pull/57) e [18](https://github.com/gfidelisdev/horror-runner/pull/58) integradas. A [branch da Sprint 19](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-19-spatial-audio) segue para revisão independente, sem merge. Os registros anteriores permanecem abaixo como histórico.

Os efeitos ambientais, como portas e galhos, ficam em posições fixas no mundo enquanto o corredor avança. A distância e a direção alteram o volume, o brilho e o lado do som. Corredores, becos e ruas têm uma reflexão curta. A oclusão é uma aproximação pela largura e orientação do corredor, sem testes contra as malhas. Mata, pântano e costa têm alcances diferentes, sem paredes artificiais. A posição vem do trecho atual, sem consultar caminhos futuros, inimigos ou obstáculos. O sorteio usa a seed da partida em um fluxo próprio.

O silêncio do diretor também abafa os efeitos ambientais em andamento. Falas, passos, sirenes e avisos do perseguidor mantêm a saída direta. A espacialização não entra no Finale, em Cracks, no voo, na queda livre ou na exploração livre. A saída mono conserva distância e filtragem. Os arquivos de áudio permanecem os mesmos.

### Como conferir a Sprint 19

1. Em F9, inicie História, `act2_1_jacob`, seed 19 e 1.250 m. Compare a passagem dos sons nas duas câmeras. Repita em `act3_1_calling` na transição entre rua, mata e pântano. Confira pausa, mudo, volumes separados e reinício. Use a ala normal para conferir falas em português e inglês.
2. O painel F9 e o JSON em `snapshot.audio` mostram efeitos ativos, quantos deles são espaciais e o pico de fontes do `RunSoundscape`. O pico inclui loops, inclusive os que estão terminando, e efeitos pontuais. Não inclui sintetizadores externos ou vídeos. Há sete vagas para efeitos pontuais. Os ambientais espaciais só começam com menos de cinco ocupadas.
3. Rode `node --test tests/soundscape.test.cjs` e, após o build, `node scripts/smoke-pages.cjs startup`. O artefato do grupo `core` inclui `spatial-audio19.json`. A suíte renderiza a mesma porta em mono e estéreo e mede o nível RMS em cada canal. Em Jacob, mede o pico do mixer, pausa e volta ao menu. O teste de carga máxima simula três loops e sete efeitos.
4. No Chromium 134 local, a porta teve RMS mono de 0,02058 perto e 0,00430 longe. A 10 m, passou de 0,01597 em linha reta para 0,00511 com oclusão. No mudo, a saída foi zero. A cena controlada de Jacob teve pico de quatro fontes. A escuta em aparelho físico continua pendente.

## Atualização de continuidade · Sprint 17

- **Sprint 15 integrada** pelo [PR #54](https://github.com/gfidelisdev/horror-runner/pull/54) em [cb658cf](https://github.com/gfidelisdev/horror-runner/commit/cb658cf50d98bc5cc167bcc4b47fc9d472e1b088). O [PR #55](https://github.com/gfidelisdev/horror-runner/pull/55) integrou o [catálogo de personagens e animações para Meshy](MESHY-CHARACTER-CATALOG.md) em `cb630c6`.
- **Sprint 16 em revisão no outro chat** pelo [PR #56](https://github.com/gfidelisdev/horror-runner/pull/56), dedicado ao Old One e ao Finale. Preserve a seção dele no fim do guia quando integrar os trabalhos.
- **Sprint 17 em revisão com Astra** na [branch independente](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-17-impossible-architecture), criada em `cb630c6`. Consulte o [PR e os checks da Sprint 17](https://github.com/gfidelisdev/horror-runner/pulls?q=is%3Apr+head%3Afeat%2Fsprint-17-impossible-architecture). Cada integração depende de autorização própria.
- **Sprints 18 a 22** seguem propostas na tabela abaixo. A próxima é a do personagem, sujeita à prioridade do responsável.

### Sprint 17 · Arquitetura impossível

Na campanha, `src/track/impossible-architecture.js` repete uma galeria de cinco patamares em perspectiva forçada acima da pista. Em Jacob, a segunda cópia se inverte a partir de 48% do percurso. Na Twisted Wing, duas galerias com pontos de fuga diferentes trocam de orientação entre as repetições. Cada par é fixo, construído com o trecho e descartado com ele. A posição física determina a composição sem consumir sorteios da partida.

Apenas retas comuns de pelo menos 24 m recebem o efeito, fora dos primeiros 48 m, dos últimos 72 m e da entrada das bifurcações. A pista, a câmera, a rotação original das fases, os comandos e as colisões permanecem iguais. Reduzir movimento ou flashes oculta as galerias também nos trechos já carregados.

### Como conferir a Sprint 17

1. No F9, use História, dificuldade normal e seed 62. Inicie `act2_1_jacob` em 1.250 m e `act4_2_twisted` em 1.980 m. Observe as galerias nas duas câmeras e compare com cada opção de conforto durante a pausa. Reinicie para repetir a sequência.
2. Nas duas fases, vá para a esquerda e cruze a primeira aranha em pé. Repita deslizando a cerca de 5 m dela. O primeiro contato deve causar dano e o segundo deve permitir a passagem. Compare com uma partida clássica, sem galerias.
3. Rode `node --test tests/impossible-architecture.test.cjs`. Com a preparação da Sprint 14, rode `node scripts/smoke-pages.cjs dreams`. Compare os pares `architecture17-*.png` no grupo `dreams` da CI. O teste usa 960 × 540 em qualidade alta e toque em 390 × 844 em qualidade baixa. Verifica continuidade, colisão, pausa, descarte, reinício e retorno ao menu. Confira também em telefone real.
4. Na cópia local sem os modelos e o áudio, os três testes novos e o cenário de navegador passaram com as malhas provisórias. A altura livre medida foi de 4,51 m em Jacob e 4,54 m na Twisted Wing. Confira os checks do PR para a execução com todos os recursos. O Trail e o índice local estavam indisponíveis nesta revisão.

## Atualização de continuidade · Sprints 14 a 16 (histórico)

- **Sprint 14 concluída.** O [PR #53](https://github.com/gfidelisdev/horror-runner/pull/53) passou nos checks e foi integrado em [cee605f](https://github.com/gfidelisdev/horror-runner/commit/cee605f8222e1c72f5839b2ef40dd4d13cfa1cdb) com autorização do responsável. O registro da revisão original permanece abaixo.
- **Sprint 15 em revisão, neste chat com Astra.** A [branch da aranha da campanha](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-15-enemy-behaviors) parte de `cee605f`. Confira o [PR da Sprint 15](https://github.com/gfidelisdev/horror-runner/pulls?q=is%3Apr+head%3Afeat%2Fsprint-15-enemy-behaviors) antes de editar. A mudança se limita à aranha de III.2, ao carregamento do módulo, ao gerador `mkSpider`, aos testes e a este guia. O diretor, as demais criaturas, Cracks, Old One e Finale ficam fora desta entrega.
- **Sprint 16 reservada ao outro chat do responsável.** Trabalhe em branch e PR independentes, a partir de `cee605f` ou da `master` mais recente. Concentre Old One e Finale em `src/track/finale*.js` e testes próprios. Evite alterar `mkSpider`, `src/game/swamp-spider.js` e a suíte de III.2. Se ambas as sprints precisarem do manifesto, do executor de testes ou deste guia, preserve as duas inclusões e registre a continuidade da Sprint 16 em nova seção. Confirme novamente os checks após resolver conflitos. Cada merge exige autorização específica.
- **Sprints 17 a 22 aguardam prioridade.** O roteiro completo continua na tabela abaixo.

## Onde o trabalho parou na abertura do PR da Sprint 14 (histórico)

- Repositório [gfidelisdev/horror-runner](https://github.com/gfidelisdev/horror-runner). A branch principal é `master`. O jogo roda no navegador com JavaScript, Three.js r128 e Web Audio. Oferece campanha, partidas clássicas e modos especiais. Preserve teclado, controle, toque, câmeras em primeira e terceira pessoa, idiomas pt-BR e en-US e opções de conforto.
- **Sprint 13 concluída.** O [PR #52](https://github.com/gfidelisdev/horror-runner/pull/52) passou na CI e foi integrado com autorização do responsável. A base verificada foi [0f91df3](https://github.com/gfidelisdev/horror-runner/commit/0f91df33c3b9368ca141c39310e298ad28d90394). As partidas têm seed, fluxos aleatórios separados, diagnóstico F9 e exportação JSON. Veja [como reproduzir um encontro](sprint-13-reproducible-runs.md). A importação recria o início do teste. Os comandos registrados são referência para repetição manual.
- **Sprint 14 em revisão.** A implementação e este guia estão em [feat/sprint-14-horror-director](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-14-horror-director). Consulte [o PR dessa branch](https://github.com/gfidelisdev/horror-runner/pulls?q=is%3Apr+head%3Afeat%2Fsprint-14-horror-director) e os checks do último commit. Esta entrega não autoriza merge automático. A autorização para o PR #52 valia apenas para ele.
- As Sprints 15 a 22 são propostas futuras, sujeitas à prioridade do responsável. Não execute todas de uma vez.

## Como retomar em outro chat

1. Anexe este arquivo e dê acesso ao repositório ou envie o código da branch correta. Leia `AGENTS.md`. Se o Trail estiver disponível, comece com `trail map` e `trail ask "HorrorDirector RunSoundscape" --source`. Se faltar o índice ou a ferramenta, registre a limitação e confirme os símbolos no código atual.
2. Confira o SHA atual de `master`, o estado do PR da sprint atribuída a este chat, a branch de origem, o SHA testado e os logs de **Game checks**. Um PR aberto pode já ter novas correções. Não replique a implementação nem presuma que o texto deste arquivo reflete o estado ao vivo.
3. Com o PR aberto, termine a revisão, corrija falhas do escopo na própria branch e apresente evidências. Se estiver fechado sem merge, confirme a decisão antes de recuperar o trabalho. Se estiver integrado, use a nova `master` para a próxima sprint autorizada.
4. Abra um PR independente por sprint. Evite misturar refatorações e mudanças de arte. Informe ao responsável os arquivos alterados, o que testar no jogo, resultados locais e remotos, links de evidências e riscos restantes. Aguarde autorização explícita para integrar, mesmo com tudo verde. Atualize este guia a cada entrega.

**Mensagem sugerida para iniciar a próxima conversa**

> Leia o guia ROADMAP-E-HANDOFF.md e confira o GitHub antes de editar. Mostre o estado real da sprint atribuída a este chat e o próximo passo. Preserve as decisões abaixo. Trabalhe apenas na sprint que eu autorizar, em branch separada, com testes, evidências e PR para master. Não faça merge por conta própria.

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

## Sprint 15 · Aranha de III.2

Na história, em `act3_2_swamp_escape`, a aranha acompanha o corredor com os olhos e começa a descer a 40 m. A 22 m verifica uma única vez se ele ocupa sua faixa. Se a faixa estiver livre ou o primeiro contato com a simulação ocorrer a menos de 36 m, ela recolhe as patas e sobe acima do salto. Se atacar, abre as patas e baixa as presas claras. O corpo termina a descida a 10 m e deixa 1 m de vão para deslizar. A aranha recua depois da passagem, mais depressa se houver contato.

A faixa e a profundidade de colisão continuam fixas. A animação e os limites verticais usam a mesma distância física. A passagem em pé pelas duas faixas vizinhas e o deslizamento pela faixa da aranha são rotas válidas. O gerador mantém os sorteios existentes. O estado pertence a cada obstáculo e desaparece ao reconstruir a pista. A redução de movimento desliga o acompanhamento dos olhos. As câmeras, a física, o dano e os comandos continuam os mesmos.

### Como reproduzir

1. No F9, escolha História, `act3_2_swamp_escape`, dificuldade normal, início de 500 m e seed 1. Sem sprint, vá para a direita e deslize sob a primeira trave. Continue na direita até a aranha.
2. Repita em pé e deslizando sob as presas para comparar o contato. Em outra tentativa, saia da direita antes da decisão e volte depois que ela começar a subir. Por fim, troque de faixa depois que ela iniciar o ataque. A aranha deve permanecer na direita.
3. Repita com toque, qualidade baixa, as duas câmeras, redução de movimento, pausa e reinício. Confira a retomada do checkpoint de 1.600 m. Em telefone real, confira também a visibilidade das presas e o tempo disponível para o gesto.
4. Execute `node --test tests/swamp-spider.test.cjs tests/runner-pacing.test.cjs`. Com o build completo e o navegador preparados como na Sprint 14, rode `node scripts/smoke-pages.cjs wilderness`. No grupo `environments` da CI, compare as capturas `spider15-approach.png`, `spider15-stand.png`, `spider15-slide.png` e `spider15-early.png`. A simulação usa toque em 390 × 844. Sem os modelos locais, a verificação visual usa as malhas provisórias do jogo.

## Sprint 18 · Personagem

Implementada em branch independente (`feat/sprint-18-character`) a partir de `master`, sem sobreposição com os inimigos convencionais, Old One/Finale (Sprint 16) ou arquitetura impossível (Sprint 17). A entrega se concentra em `src/game/animation.js`, na seção do protagonista de `src/entities.js`, nas transições de pose de `src/main.js`, na suíte `tests/character-kinematics.test.cjs`, no bloco `actors` de `scripts/smoke-pages.cjs` e neste guia.

- **Apoio dos pés e peso**: adicionados `computeFootGroundAdjust` e `groundPlayerFeet` para manter o pé mais baixo apoiado no solo durante locomoção rígida (`idle`, `walk`, `run`, `land`, `stumble`) e sprint, removendo o deslocamento vertical artificial (`runBob` / `stepLift`) quando há malha com esqueleto (mantendo o fallback primitivo). O agachamento (`duck`) preserva intacta a solução sagital `lowerRunningHips` / `sagittalDuckKnee`.
- **Transições independentes de taxa de quadros**: `actorDampFactor(rate, dt)` (`1 - exp(-rate * dt)`) substitui a interpolação linear dependente de FPS em `playerTurnKinematics`, `crouchBlend`, `P.scale.y`, `P.rotation.x` e na esquiva lateral, garantindo convergência consistente entre 20, 30, 60 e 120 FPS.
- **Pouso com absorção de peso**: `stepPlayerLandingState`, `playerLandingKinematics` e `applyPlayerLandingPose` medem a velocidade vertical de queda e aplicam compressão proporcional nos joelhos (mantendo os pés plantados), inclinação de tronco e contrapeso dos braços, com retorno elástico suave.
- **Esquiva lateral com acomodação**: `stepPlayerDodgeState` e `playerDodgePoseKinematics` amortecem a inclinação lateral e acrescentam um assentamento de peso (`settle`, `plantDropFrac`, `counterRoll`) na chegada à faixa alvo, permanecendo inertes em linha reta e sem apoio de solo no ar.
- **Impacto, cambaleio e recuperação contínua**: `ActorAnimationController` mantém a marcha ativa durante `stumble` (sem congelar em `Idle`) e `playerImpactKinematics` / `applyPlayerImpactPose` conduzem três fases contínuas (`recoil` → `stagger` → `recovery`) ligadas a `stumbleT` (`4.2 → 1.8 s`), sem trancos na transição de `3.1 s` e respeitando `reduceMotion`.
- **Contratos preservados**: comandos, hitboxes (`bot = py`, `top = py + (slide > 0 ? .75 : 1.9)`), tempos de invulnerabilidade (`inv = 1.5`), duração de `stumbleT = 4.2`, física de salto/deslizamento, câmeras em 1ª/3ª pessoa, idiomas e modos especiais continuam inalterados.

### Como reproduzir e validar

```sh
node --test tests/character-kinematics.test.cjs tests/actor-animation.test.cjs
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
node scripts/smoke-pages.cjs actors startup pacing
```

- Na campanha (por exemplo, `ch1_alley` em 3ª pessoa), teste corrida contínua, saltos altos e baixos, trocas rápidas de faixa (no chão e no ar), agachamento e colisão leve com obstáculo observando recuo, cambaleio e recuperação suave.
- Repita com `Reduzir movimento` ativo, em 1ª pessoa, pausa, reinício e retomada de checkpoint.
- A suíte `actors` valida os quatro esqueletos (`mc_boy`, `mc_adult`, `mc_hat`, `mc_straitjacket`), mede apoio dos pés (`runClearance < 0.045`), absorção de pouso (`landHipDrop > 0.025`), esquiva com assentamento, continuidade em `stumble`, convergência entre 20 FPS e 60 FPS (`fpsDiff < 0.045`) e gera `artifacts/playtest/character18-reactions.png` junto a `protagonist-poses.png` e `protagonist-sprint.png`.

## Sprint 16 · Old One e Finale

Implementação em [feat/sprint-16-old-one](https://github.com/gfidelisdev/horror-runner/tree/feat/sprint-16-old-one), sobre `cb630c6`, sem merge da Sprint 16. O registro anterior da Sprint 15 foi preservado conforme o [PR #54](https://github.com/gfidelisdev/horror-runner/pull/54) em `2fd8d6c`. A Sprint 15 já integra a base e o código da aranha permanece intacto.

- As sete bifurcações mantêm de três a cinco encontros. Os fluxos `finaleSide` e `finalePose` sorteiam lado e gesto sem deslocar curvas, giros ou buracos. Uma seed antiga pode ter outro lado ocupado. O checkpoint da praia guarda a escolha, o lado e o gesto.
- Todas as bifurcações recebem o mesmo modelo e portal ocultos, inclusive as vazias. Só ao abrir a escolha a 18 m o jogo posiciona e exibe o Old One. Ele se inclina ou se ergue e o portal se expande suavemente. A distância física controla o gesto, que termina no cruzamento. Reduzir movimento ou flashes desativa essa variação.
- A hesitação mantém a captura em via ocupada e a passagem em via vazia. Permanecem os tempos da ponte, queda, onda, praia e volta à corrida.

### Verificação da Sprint 16

1. Em F9, use História, `act4_finale`, seed 13013 e início em 340 m. Compare as câmeras, pause durante a escolha e repita com as opções de conforto. O primeiro Y fica em 384 m. O teste de navegador força separadamente via vazia e os dois lados nessa mesma curva.
2. Execute `node --test tests/finale-encounters.test.cjs tests/finale-road.test.cjs tests/reproducible-runs.test.cjs`. A suíte compara 64 seeds, o limite de 18 m e os gestos.
3. Após o build, execute `node scripts/smoke-pages.cjs finale`. Antes da revelação, o teste impede leituras do encontro e compara câmera, luz, neblina, geometria e sobreposição. O aviso sonoro deve tocar uma vez na abertura. Confira no artefato do grupo `finale` as imagens `last-02a-before-reveal.jpg`, `last-02-left.jpg` e `last-02-right.jpg`. A suíte também verifica hesitação, mudança de escolha, bifurcações consecutivas, percurso completo e retomada em 2.340 m.

## Sprint 20 · Memórias intrusivas

Implementada em branch independente (`feat/sprint-20-intrusive-memories`) a partir de `master`, sem sobreposição com inimigos convencionais (Sprint 15), Old One/Finale (Sprint 16), arquitetura impossível (Sprint 17), personagem (Sprint 18) ou áudio espacial (Sprint 19). A entrega concentra-se em `src/game/memories.js`, no endurecimento das recompensas em `src/forks.js`, na integração de ciclo de vida/HUD em `src/game/flow.js`, `src/main.js`, `src/i18n.js`, `index.html` e `styles/main.css`, na suíte `tests/intrusive-memories.test.cjs` e neste documento.

- **Integração narrativa bilíngue (`PT-BR` e `EN-US`)**: `IntrusiveMemoryDirector` em `src/game/memories.js` reúne ecos dos 8 fragmentos salvos em `oldone-fragments` (mais um eco de arquivo completo ao reunir `8/8`), memórias reativas às escolhas reais de rota (`routeMemory` de risco/fuga e perfis `dense_rings`, `fast_rush`, `clean_stalk`, `dark_mist`), déjà-vu de retorno para capítulos já concluídos em `oldone-progress` e lembranças intrusivas dedicadas aos 14 capítulos narrativos suportados (mantendo cenários clássicos, `act2_0_freefall` e `act2_3_clouds` neutros). A troca de idioma em `setLang` atualiza `#memoryCue` ao vivo.
- **Limites de repetição e tempo de simulação**: cada memória aparece no máximo uma vez por tentativa (`seen`), com teto de `4` memórias intrusivas espontâneas por capítulo (`MEMORY_MAX_PER_RUN`), atraso inicial mínimo (`10 s`, distância mínima de `140 m` ou `220 m` em `act3_1_calling`), intervalo mínimo entre disparos (`24 s`), histórico recente de sessão em memória (sem gravação extra em `localStorage`) para evitar repetições imediatas ao reiniciar, e congelamento integral na pausa (`paused`). Nenhum fluxo de `runRandom` de jogabilidade é consumido.
- **Sem duplicação de recompensas e respeito a saves/F9**: `src/forks.js` introduz `runAwardedFragments` e `queueFragmentReward`, deduplica recompensas pendentes em bifurcações sobrepostas, `updateForkStretch` e `captureForkCheckpoint`/`restoreForkCheckpoint` (descartando na retomada qualquer fragmento já salvo em `oldone-fragments`), mantém `debugRun` (F9) sem escrita em `localStorage` e limpa o histórico ao executar `resetSavedProgress()`.
- **Prioridade estrita sobre instruções críticas e sigilo do Finale**: `#memoryCue` substitui o antigo `setTimeout` sobre `#tutBanner` nas confirmações de fragmento e é bloqueado/preemptado imediatamente por `isCriticalInstructionActive` sempre que houver `#turnHint`, `#forkTouchZones`, tutorial ativo (`TUT.activeKey`/`#tutBanner`), `#horrorCue`, `frostNotice`, diálogos, cutscenes, pausa ou janelas de bifurcação/buraco/queda do Finale — sem ler lado ocupado nem quebrar o sigilo do Old One. Suporta `high-contrast`, `large-text`, `reduce-motion`, `reduce-flashes` e viewport móvel compacto.

### Como reproduzir e validar

```sh
node --test tests/intrusive-memories.test.cjs tests/horror-director.test.cjs tests/reproducible-runs.test.cjs
node --test tests/*.test.cjs
node scripts/build-pages.cjs
node scripts/smoke-pages.cjs startup
node scripts/smoke-pages.cjs finale
```

- Na campanha (por exemplo, `ch1_alley` ou `act4_1_ward`), corra por um trecho aberto observando a memória intrusiva em `#memoryCue`, alterne entre `PT-BR` e `EN-US`, pause/retome e confirme que a exibição desaparece imediatamente quando `#turnHint`, `#forkTouchZones`, tutorial ou `#horrorCue` estiverem ativos.
- Escolha uma bifurcação, alcance um checkpoint antes de concluir o trecho do fragmento, conclua a coleta do fragmento, morra e retome do checkpoint: a recompensa do fragmento não se duplica e as memórias já exibidas antes do checkpoint não se repetem.
- Reinicie o capítulo do zero e teste `Redefinir progresso` nas configurações confirmando que ecos de fragmentos salvos deixam de disparar após limpar o save, e que execuções diagnósticas (F9) nunca gravam fragmentos.

## Sprint 22 · Otimização e celular

Implementada em branch independente (`feat/sprint-22-optimization-mobile`) a partir de `master`, sem sobreposição com biomas/luz/vegetação/água (Sprint 21), inimigos convencionais (Sprint 15), Old One/Finale (Sprint 16), arquitetura impossível (Sprint 17), personagem (Sprint 18), áudio espacial (Sprint 19) ou memórias intrusivas (Sprint 20). A entrega concentra-se em `src/bootstrap.js`, `src/state.js`, `src/game/performance.js`, `src/game/flow.js`, `src/game/input.js`, `src/main.js`, `src/track/frost.js`, `src/freefall.js`, `styles/main.css`, `index.html`, `tests/optimization-mobile.test.cjs` e neste documento.

### Gargalos medidos e correções

- **Carregamento inicial (`src/bootstrap.js`)**: o manifesto de produção enfileirava ~60 scripts clássicos em cascata sequencial pura. `preloadScripts(manifest)` agora injeta `<link rel="preload" as="script">` para todas as entradas antes do loop sequencial, permitindo download em paralelo mantendo estritamente a ordem de execução.
- **Estabilidade em `act2_3_clouds` (`src/state.js`)**: em Chromium com JIT ativo, `act2_3_clouds` propagava `NaN` em `flyVx`/`flyVy` nos primeiros quadros e quebrava em `seg.sample`. Assim como `camB`/`spiralRoll`, `flyVx` e `flyVy` passaram a usar `var`, eliminando a falha em navegador real.
- **Descarte de render targets (`src/main.js`, `src/game/flow.js`, `src/track/frost.js`, `src/game/performance.js`)**: `_vortexRT` e `_monsterRT` (1280×720) permaneciam alocados ao sair para o menu. `releaseVortexPostTargets()` descarta render targets, geometria e `ShaderMaterial` em `exitToMenu()`, `renderFrostFrame()` atualiza `u.picture.value = _vortexRT.texture` a cada quadro e `performanceStats().vortexTargets` expõe o estado de alocação.
- **Alocações por quadro e escritas de DOM (`src/main.js`, `src/game/flow.js`)**: a atualização de câmera reutiliza vetores `THREE.Vector3` pré-alocados e `_hudCache` evita reescrever `textContent`/`style` no DOM quando o valor não mudou (zerado em `reset()` via `resetHudCache()`).
- **Proporções de tela, qualidade adaptativa e ciclo de vida móvel (`src/game/performance.js`, `src/game/input.js`, `src/main.js`, `src/freefall.js`)**:
  - `computeResponsiveBaseFov(aspect)` preserva `68°` em paisagem/quadrado e `84°` em 9:16, ampliando suavemente até `92°` em celulares muito estreitos (`390×844`, `360×800`) para recuperar campo de visão horizontal.
  - `defaultGraphicsQualityMode()` inicia em `'auto'` em dispositivos de toque (`pointer: coarse`) quando `oldone-gfx` não está salvo, mantendo `'high'` em desktop.
  - `resize()` utiliza `visualViewport`, sincroniza resolução com `syncGraphicsResolution()`, escuta `orientationchange` e `visualViewport.resize`, e `visibilitychange` pausa automaticamente a corrida ao ocultar a aba/app (limpando teclas, gesto de toque e sprint).
- **Ergonomia de toque e separação de HUD (`styles/main.css`)**: botões do HUD (`#vw`, `#muteHudBtn`, `#pauseHudBtn`) passam a ter alvo mínimo `44×44 px` em `pointer: coarse`, colunas do HUD se ajustam em larguras `<= 400 px` sem extravasar a borda direita e as zonas de `#horrorCue`, `#memoryCue`, `#turnHint`, `#forkTouchZones` e `#tutBanner` foram reposicionadas para eliminar sobreposições com `#hud` e `#runnerSprintBtn` tanto em retrato quanto em paisagem baixa (`max-height: 480px`).

### Comparativo medido (Playwright headless + SwiftShader)

| Métrica | Antes (baseline `master`) | Depois (Sprint 22) |
| --- | --- | --- |
| Boot até `gameReady` | `2577 ms` (0 erros, 0 404) | `2181 ms` (0 erros, 0 404) |
| `act2_3_clouds` em navegador real | Erro (`NaN` em `flyVx`/`flyVy` -> `seg.sample`) | Sem erro nos 2 ciclos completos |
| Troca repetida de 8 capítulos (2 ciclos, 16 transições) | Texturas em platô `123`, heap `56–137 MB` | Texturas em platô `101`, heap `34.8–90.8 MB`, `mixers: 1` |
| Sessão longa (`act3_2_swamp_escape`, 300 passos) | Segmentos limitados (`<= 14`), 1 pico de `120 ms` | Segmentos limitados (`<= 14`), quadros típicos `8–12 ms`, 1 pico de `112.6 ms` |
| Render targets após `exitToMenu()` | Alocados (`1280×720`) | Liberados (`allocated: false`, `null`) |
| Alvos de toque `#muteHudBtn` / `#pauseHudBtn` | `38.8×28 px` / `29.8×28 px` (`< 44 px`) | `>= 44×44 px` em todas as viewports de toque |
| Sobreposições/estouros em 7 proporções (`390×844`, `360×640`, `360×800`, `844×390`, `667×375`, `768×1024`, `2560×1080`) | Sobreposições em 5 de 7 viewports | `0` problemas nas 7 viewports |
| FOV horizontal em retrato estreito (`390×844` / `360×800`) | `~44–45°` (`vFov 84°`) | `49.9°` / `49.4°` (`vFov 90.4°` / `91.2°`) |

### Como reproduzir e validar

```sh
node --test tests/optimization-mobile.test.cjs tests/assets-performance.test.cjs
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
node scripts/smoke-pages.cjs startup
node scripts/smoke-pages.cjs dreams
node scripts/smoke-pages.cjs finale
```

### Limitações conhecidas

- As medições de navegador desta sprint foram executadas em Chromium headless com WebGL por software (`SwiftShader`), que amplifica tempos de compilação de shaders e picos pontuais de renderização (ex.: ~112 ms ao instanciar novos trechos do pântano) em comparação a GPUs móveis reais.
- Não houve execução direta em aparelhos físicos Android/iOS neste ambiente remoto; validação de ergonomia real de polegar, comportamento da barra de endereços móvel (`visualViewport`), aquecimento e throttling térmico em dispositivos físicos segue pendente para teste manual após o merge.



## Sirens · Saída lateral e cerco policial · 01/01/2027

A Sprint 22.5 foi integrada em [#67](https://github.com/gfidelisdev/horror-runner/pull/67). A revisão de Sirens parte de `e007a67` e inclui a orientação e as passadas de [#65](https://github.com/gfidelisdev/horror-runner/pull/65) e [#66](https://github.com/gfidelisdev/horror-runner/pull/66). [PR #68](https://github.com/gfidelisdev/horror-runner/pull/68), commit de implementação `7ede751`, em revisão. A Sprint 23 segue independente.

* Em História ou Clássico, iniciar Sirens do zero. A escola fica à esquerda. O corredor passa pelo portão lateral oxidado, entre muros, e chega à avenida. A abertura tem uma saída opcional e um T antes da geração livre. Exploração livre, editor, vídeos e Y da mata preservam suas regras.
* No F9, seed 225, testar a 0 m sem imortalidade. A viatura com luzes vermelha e azul surge quando falta cerca de um segundo, pela distância física até a decisão dividida pela velocidade atual. Mudanças de velocidade após o aviso alteram a duração. As luzes ficam estáveis com redução de flashes ou movimento. Repetir com sprint, nas duas câmeras e no celular.
* Na saída lateral, seguir sem comando mantém a corrida. Q/E, LB/RB ou a seta da saída selecionam a curva. Repetir o comando antes da decisão cancela a seleção lateral. No T, escolher o lado livre. Sem escolha, continua valendo a seleção automática da rota de risco, que pode coincidir com a patrulha. Virar para o bloqueio encerra a tentativa sem conceder o bônus da rota.
* O policial avança até 9 m, acompanha a posição lateral e fixa a direção nos últimos 11 m. O contato comum mantém a retenção e o aumento de pânico existentes. O teste de colisão inclui o avanço do policial no quadro.
* Verificar `node --test tests/*.test.cjs`, validação dos modelos, build de Pages e `node scripts/smoke-pages.cjs response-assets`. A execução local passou nos 245 testes, modelos e build. Chromium local indisponível. Conferir a CI do PR e as imagens `sirens-*.jpg` no grupo core. Revisão em aparelho físico pendente.

## G01 · The Bullies — umidade e desgaste · 01/01/2027

[PR #70](https://github.com/gfidelisdev/horror-runner/pull/70), branch `feat/g01-alley-materials`, base `61caf57`, implementação `ec62635`; sem merge. Entrega exclusiva da Sprint gráfica G01. Histórico das Sprints 1–22.5, Sirens e plano 23–32 preservados.

- Em História, F9, seed 225, dificuldade normal, testar início, 288 e 720 m nas duas câmeras, baixa/alta e com opções de conforto. Nas retas comuns de The Bullies, verificar juntas de remendos, sarjetas úmidas que respondem à luz, escorridos sob detalhes das fachadas, limo basal e contato dos objetos. Não há novos obstáculos ou alterações da pista. O estreitamento final, Clássico, School, Sirens e Cracks não usam os materiais G01.
- Reproduzir os oito pares e os três controles com `node scripts/smoke-pages.cjs act-one`; imagens `g01-*-before/after.jpg`, três quadros de movimento e `g01-cost.json` vão para o artefato da suíte act-one. Verificar também `alley`, `classics`, `urban` e `response-assets` na CI. Testes locais: 247/247, validação GLB e build aprovados.
- O [roadmap gráfico](ROADMAP-GRAFICO.md#registro-g01--01012027--implementação-em-revisão) contém os detalhes técnicos, medições e limitações. Conferir o estado da CI do último commit no PR #70 antes de integrar. SwiftShader não representa FPS de celular; teste físico pendente. Não começar G02 ou Sprint 23 sem decisão do usuário.

- CI: a falha de contexto Chromium do smoke de áudio espacial ocorria também na master base; o ajuste de infraestrutura isola o teste espacial em navegador novo, sem alterar a lógica de áudio ou quaisquer fases.

## G02 · School e Sirens — 01/01/2027

Base `a292223` (G01 #70 integrada, abertura Sirens #71 integrada), branch `feat/g02-school-sirens`. Apenas apresentação na campanha: pátio claro e pavimento deteriorado, ferrugem na grade e dobradiças, sombras projetadas conforme os barrotes; Sirens com bocas reais de desvio/T mais legíveis e fachada de fundo da avenida. Nenhuma alteração em controles, colisões, horário, duração da abertura, avisos, perseguição ou policiamento. Clássico, floresta/ponte, G01, Cracks e demais fases preservados.
- Reproduzir em História/F9, seed 225, dificuldade normal, School 1904 m até portão/pátio e Sirens 0 m e 480 m. Testar captura, passagem livre e reta, conforto e as duas câmeras. `node scripts/smoke-pages.cjs school-sirens`; também executado na CI act-one. Artefatos `g02-*`. Testes locais 250/250, GLB e build aprovados. O resultado final da CI/merge fica no PR; GPU mobile física pendente. Detalhes no [roadmap gráfico](ROADMAP-GRAFICO.md#registro-g02--01012027--school-e-sirens).
- Encaminhamento G03: partir da master **depois** do merge autorizado da G02. Hospital e pátio apenas; priorizar azulejos lascados, reflexos descontínuos, marcas de rodas e sombras sob macas, luz clínica normal versus torcida sem flashes novos. Preservar galerias Sprint 17 e performance mobile; não iniciar G04.

- [PR #72](https://github.com/gfidelisdev/horror-runner/pull/72), implementação `38e8f81`. Matriz de 11 pares gerada; +1–5 chamadas de desenho. T livre, captura e reta na bifurcação confirmados, descarte estável em cinco ciclos. A execução global local apresentou ProgressEvent de carregamento, por isso o merge depende do último check oficial verde. A matriz completa e as limitações estão no roadmap gráfico.

## G03 · Hospital e pátio — 01/01/2027

Base `8fc1e08` (G02 integrada #72), branch `feat/g03-hospital-materials`. Apenas arte nos capítulos História ala/ala torcida/pátio: azulejos lascados, escorridos, fissuras, marcas de rodas e reflexos descontínuos, sombras sob camas/móveis carregados e pátio com pedras alternadas/limo. Galerias Sprint 17, obstáculos, movimentação, colisões, luzes globais, cenas e saves preservados. Clássico, Cracks e demais fases não alterados.
- História/F9, normal, seed 225: ala 120 m, tratamento 2400 m, torcida 1560 m, pátio 1440 m, FP/baixa e TP/alta, conforto e detalhe da cama. `node scripts/smoke-pages.cjs hospital-materials` (também na CI madhouse-art); artefatos `g03-*`. 252/252 unitários, GLB e build locais aprovados. Chromium local com ProgressEvent de carregamento; aprovação oficial e decisão de merge registradas no PR. GPU mobile física pendente.
- Próxima entrega autorizada: G04 e, depois de CI verde e merge confirmado, G07, conforme automação de 02/01 às 02h05 BRT. Não iniciar outras sprints.

- [PR #73](https://github.com/gfidelisdev/horror-runner/pull/73), implementação `31341b0`. Nove pares locais revisados gerados, +0 chamadas nos enquadramentos medidos, descarte e carregamento tardio estáveis. A décima captura dedicada da cama está no smoke CI. Matriz e limitações de SwiftShader no roadmap gráfico. Conferir checks e merge no PR.

## G04 · Woods, The Calling e pântano — 02/01/2027

Branch `feat/g04-wet-woodland`, base `b4e73c0`. Folhagem com gradação de profundidade e umidade, rugosidade variável da água e até duas raízes decorativas por segmento, sem alterar gameplay, RNG, vento, conforto ou rotas. Sem novos materiais/instâncias de folhagem; raízes no lote de casca existente. Demais capítulos preservados.
- `node --test tests/*.test.cjs`: 255/255; quatro rigs e build Pages aprovados localmente. Smoke `wilderness` inclui pares G04, seed 21, baixa/alta, custo e descarte. CI e revisão visual a conferir no PR; teste físico mobile pendente.
- G07 somente após o merge de G04 com CI aprovada. Detalhes no roadmap gráfico.

## G07 · Céu, oceano e Finale — 02/01/2027

G04 integrada no PR #77 (10/10 checks; run 241). Branch `feat/g07-sky-ocean-finale` criada a partir de `92d41ce`. Luz nas bordas das nuvens, espuma da praia a distância, materiais da ponte e contraste das criaturas existentes da fita torcida. Sem novos obstáculos, alterações de controles, colisões ou revelação antecipada.
- 259/259 testes locais, validação dos quatro rigs e build Pages aprovados. Smokes `dreams`/`finale` geram pares G07 baixa/alta, comparando a ponte e a fita nas distâncias 2706/2802 m, seed 13013; antes/depois sem diferença de draw calls/triângulos. CI oficial a conferir no PR; GPU física pendente.

## C01 · Nhal'Veyr, substituição da malha e rig — 02/01/2027

Branch `feat/nhal-veyr-meshy-rig`, base `26af694` (#82 integrada). Novo GLB Meshy do usuário preservado em assets/monsters; derivado riggado ativo com 64 ossos, seis clipes, quatro braços independentes, oito raízes inferiores e Portal isolado. Idle/Pursue/Capture são acionados pelo controlador existente. Fallback para GLB antigo, sem alterar regras de avanço do Finale, perseguição, controles ou colisões. A nova malha é mais estreita, altura calibrada aproximadamente à anterior. 3.000 triângulos e uma chamada de desenho no corpo; teste físico mobile pendente.
- 270 testes unitários aprovados, inspeção GLB e build aprovados. Comparação do corpo no Three r128 confirmou 14 → 1 chamadas de desenho e 5.764 → 3.000 triângulos; Chromium local apresentou ProgressEvent global. Evidência `nhal-*` na CI core (actors). Consultar o PR para aprovação oficial. Não iniciar outra sprint nem integrar sem autorização.

## C01 · Núcleo negro do vórtice — 02/01/2027

Após a integração do rig no #83 (10/10 checks), branch `fix/nhal-veyr-vortex-core`, base `cb4edff`. O shader compartilhado por The Calling/Finale compõe a máscara negra do horizonte de eventos **depois** do corpo protegido, ocultando a abertura do pescoço. Centro opaco e borda suave baseados no tamanho projetado do Portal; o corpo restante continua amostrado sem deformação, e o efeito legado de perseguição mantém a composição anterior. Sem novas passagens, texturas ou alterações mecânicas. Smoke Calling exige pixels negros sobre o pescoço e preservação dos pixels do corpo fora da máscara. 270/270 testes unitários e build aprovados localmente; CI do PR para validação oficial.
- Validação do #85 confirmou o núcleo: 3.048/3.048 pixels negros, 40.584/40.584 pixels do corpo preservados fora da máscara; Finale aprovado. Duas execuções da CI perderam o contexto Chromium no teste de áudio espacial do startup. O smoke separa agora DSP offline e bridge de jogo em processos independentes, mantendo todas as assertivas de áudio; nenhuma alteração no código de áudio ou gameplay.
