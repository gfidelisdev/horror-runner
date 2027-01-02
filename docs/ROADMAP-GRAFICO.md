# Horror Runner · Roadmap gráfico G01–G08

**Situação de 02/01/2027** — G01, G02, G03, G05 e G06 integradas. Consulte o PR da G08 abaixo para o resultado da revisão final. G04 e G07 são frentes paralelas. [Plano 23–32](ROADMAP-22-32.md) · [Continuidade](ROADMAP-E-HANDOFF.md) · [Catálogo Meshy](MESHY-CHARACTER-CATALOG.md).

Base verificada em 01/01/2027, [master 2a95c77](https://github.com/gfidelisdev/horror-runner/commit/2a95c77edc2f935ef477f30c11fe413ce8ed2cc8). A [22.5](https://github.com/gfidelisdev/horror-runner/pull/67) já introduziu iluminação por ambiente, névoa baixa, feixes e vultos. [Sirens](https://github.com/gfidelisdev/horror-runner/pull/68) já inclui portão, viela, giroflex e interceptação. Use a master atual como referência de cada comparação.

## G08 · Exposição e revisão da campanha · 02/01/2027 · [PR #76](https://github.com/gfidelisdev/horror-runner/pull/76)

ChatGPT · `feat/g08-campaign-review` · base `b4e73c0a6c4e26f98baf9ae5557ea98c9f79ac51` · implementação `fe69e45393a8345c174b1027639c2e3461ad4299`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/76/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

G06 integrada por [#75](https://github.com/gfidelisdev/horror-runner/pull/75), teste `6e061c3`, merge `b4e73c0`. [Estudo do policial A](https://github.com/gfidelisdev/horror-runner/actions/runs/53252916737/artifacts/18446224877). Na frente, 20 → 15 chamadas e 16.480 → 17.440 triângulos. O contador global de texturas passou de 26 para 38 durante o aquecimento. Os acessórios não têm mapas próprios. A CI final passou em Sirens e no áudio. Não foi possível isolar a causa das falhas intermitentes nas execuções anteriores.

**Intervenção** — No desenho de História, a referência de luz ambiente de cada paleta determina uma correção limitada. A proporção estreita ganha preenchimento gradual para separar roupa, paredes e objetos nas sombras. A correção independe da imagem do quadro anterior. A iluminação volta ao valor original mesmo em exceção. As tempestades das fases com paleta compartilhada recebem um único pulso de 400 ms, mantendo o relógio dos eventos e a redução de flashes. Nenhuma mudança de sinal de polícia, física, geração ou passes. Renderizadores próprios, Cracks e trabalho da G07 preservados. O manifesto atualiza as versões dos scripts de G05, G06 e G08 para invalidar o cache.

**Reprodução** — `node scripts/smoke-pages.cjs atmosphere`, grupo atmosphere. Seed 225. `g08-low.jpg` (390×844), `g08-high.jpg` (960×540), pares com A à esquerda e B à direita. A e B usam o mesmo instante, câmera e assets. A desliga apenas a compensação de exposição. Os relâmpagos são testados separadamente a 30/60/120 Hz. A campanha usa Frost no menu e inclui 15 capítulos. Shutter e Woods entram como duas referências adicionais. `g08-review.json` contém uma linha por comparação, valores de luminância em sRGB, extremos escuros e claros, chamadas, triângulos, texturas, p50/p95 de três amostras com leitura, arranque com abertura de navegador, HUD, recursos e sessão longa.

**Limites** — Build, quatro rigs e 257 testes locais. Sem CLI ou índice do Trail e sem Chromium local. CI em Chromium/SwiftShader. O retorno do segundo plano simula visibilitychange e usa o listener do jogo. A medição de 300 passos cobre atualização, com renderização amostral. Não equivale a FPS em aparelho real. Verificar em Android e iOS, incluindo brilho baixo, abas suspensas pelo sistema, aquecimento, cintilação residual em movimento e combinações de alertas do HUD.

**Resultados inspecionados** — [Folhas e JSON de fe69e45](https://github.com/gfidelisdev/horror-runner/actions/runs/53254629697/artifacts/18447694614). Conferi os dois painéis. A mata ainda é o trecho mais escuro. Em retrato no pântano, a fração abaixo de 12/255 caiu de 4,69% para 3,35% com 128 chamadas antes e depois. A claridade de School permanece acima de Sirens. O HUD passou nas sete proporções para os elementos ativos, com alvos de pelo menos 44 px. A sessão do pântano chegou a 511,94 m e atingiu 13 segmentos, com pausa e retomada. Nenhum render target de vórtice retido ao sair.

Na [matriz anterior](https://github.com/gfidelisdev/horror-runner/actions/runs/53254151360/artifacts/18448122580), as texturas subiram de 937 para 1.120 após repetir os oito capítulos. O descarte agora libera as texturas dos esqueletos privados clonados que ainda pertencem ao trecho removido, inclusive após carregamento tardio. Na repetição ficaram em 384 ao longo das 16 trocas. O teste reprova crescimento entre ciclos. O total absoluto inclui os capítulos aquecidos nas duas folhas e não é comparável ao total da Sprint 22.

O primeiro teste de captura perdeu o contexto do Chromium. A versão por capítulo concluiu a matriz. Para as falhas intermitentes fora da matriz, o teste de áudio mantém referências aos contextos nativos, o de ambientes usa navegador novo após o estresse e o de inicialização acompanha cada evento simulado de script em ordem. Todas as asserções foram preservadas. Conferir a execução final no PR.


| Capítulo · seed 225 | Modo | Luma A → B | Chamadas A/B | Triângulos A/B | Texturas A/B | p50 e p95 em ms A → B |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| ch1_alley · 288 m | low | 105.7 → 106.8 | 268/268 | 149014/149014 | 167/167 | 254.3 / 290.9 → 225.3 / 231.9 |
| ch2_to_school · 288 m | low | 135.8 → 136.6 | 131/131 | 38734/38734 | 180/180 | 184.1 / 197.5 → 154.4 / 160.4 |
| ch3_police_escape · 480 m | low | 82.3 → 84.0 | 143/143 | 64266/64266 | 223/223 | 199.0 / 230.4 → 173.4 / 176.0 |
| act2_0_freefall · 0 m | low | 133.7 → 133.7 | 49/49 | 40422/40422 | 240/240 | 118.6 / 210.7 → 110.4 / 127.5 |
| act2_1_jacob · 1250 m | low | 67.0 → 68.8 | 378/378 | 87228/87228 | 274/274 | 263.5 / 315.5 → 238.9 / 257.6 |
| act2_2_frost · 0 m | low | 114.9 → 114.9 | 87/87 | 60170/60170 | 276/276 | 102.6 / 114.1 → 52.3 / 55.5 |
| act2_3_clouds · 0 m | low | 155.2 → 155.2 | 197/197 | 164937/164937 | 252/252 | 230.8 / 315.8 → 182.2 / 193.9 |
| act2_4_cracks · 0 m | low | 151.8 → 151.8 | 209/209 | 40485/40485 | 256/256 | 205.8 / 218.9 → 158.3 / 172.3 |
| act3_1_calling · 1980 m | low | 39.2 → 41.1 | 132/132 | 72980/72980 | 293/293 | 262.0 / 336.7 → 228.0 / 235.4 |
| act3_2_swamp_escape · 312 m | low | 32.2 → 33.5 | 128/128 | 51378/51378 | 337/337 | 84.1 / 98.1 → 77.0 / 77.1 |
| act4_1_ward · 120 m | low | 125.8 → 128.1 | 149/149 | 37372/37372 | 360/360 | 128.2 / 165.6 → 121.4 / 121.8 |
| act4_2_twisted · 1560 m | low | 82.6 → 84.3 | 190/190 | 49316/49316 | 361/361 | 164.3 / 241.3 → 159.5 / 165.0 |
| act4_3_courtyard · 1440 m | low | 65.5 → 68.3 | 116/116 | 63630/63630 | 384/384 | 105.8 / 106.3 → 84.5 / 98.6 |
| act4_4_shore · 0 m | low | 98.5 → 98.5 | 274/274 | 125864/125864 | 416/416 | 100.6 / 118.4 → 101.0 / 105.1 |
| act4_finale · 0 m | low | 89.2 → 89.2 | 161/161 | 64849/64849 | 373/373 | 79.3 / 98.9 → 68.6 / 70.9 |
| act2_2_shutter · 1250 m | low | 93.4 → 94.6 | 318/318 | 63021/63021 | 428/428 | 236.4 / 252.9 → 192.8 / 197.5 |
| woods · 456 m | low | 41.3 → 44.6 | 135/135 | 63960/63960 | 379/379 | 138.5 / 144.4 → 84.9 / 88.1 |
| ch1_alley · 288 m | high | 107.6 → 105.7 | 258/258 | 150986/150986 | 378/378 | 344.4 / 431.8 → 336.1 / 337.8 |
| ch2_to_school · 288 m | high | 129.3 → 127.3 | 135/135 | 39862/39862 | 378/378 | 331.6 / 359.6 → 267.6 / 280.3 |
| ch3_police_escape · 480 m | high | 79.7 → 79.0 | 147/147 | 70136/70136 | 378/378 | 428.6 / 449.3 → 344.1 / 346.0 |
| act2_0_freefall · 0 m | high | 134.1 → 134.1 | 56/56 | 40436/40436 | 378/378 | 219.6 / 255.1 → 157.4 / 161.5 |
| act2_1_jacob · 1250 m | high | 76.0 → 77.0 | 379/379 | 87242/87242 | 410/410 | 318.1 / 359.3 → 293.9 / 301.8 |
| act2_2_frost · 0 m | high | 108.5 → 108.5 | 96/96 | 63302/63302 | 411/411 | 207.5 / 249.5 → 144.7 / 146.2 |
| act2_3_clouds · 0 m | high | 166.7 → 166.7 | 200/200 | 165560/165560 | 378/378 | 280.8 / 282.2 → 223.8 / 225.3 |
| act2_4_cracks · 0 m | high | 135.8 → 135.8 | 209/209 | 40485/40485 | 378/378 | 300.9 / 308.0 → 247.0 / 252.2 |
| act3_1_calling · 1980 m | high | 38.2 → 38.5 | 193/193 | 99392/99392 | 381/381 | 462.3 / 511.3 → 432.8 / 438.0 |
| act3_2_swamp_escape · 312 m | high | 36.1 → 36.6 | 185/185 | 67194/67194 | 383/383 | 267.7 / 315.2 → 248.1 / 257.4 |
| act4_1_ward · 120 m | high | 121.8 → 123.0 | 151/151 | 37396/37396 | 381/381 | 227.6 / 232.9 → 167.0 / 167.2 |
| act4_2_twisted · 1560 m | high | 75.4 → 76.3 | 191/191 | 49330/49330 | 381/381 | 269.0 / 277.5 → 221.7 / 226.6 |
| act4_3_courtyard · 1440 m | high | 68.0 → 69.3 | 163/163 | 84434/84434 | 402/402 | 322.7 / 331.0 → 236.2 / 236.9 |
| act4_4_shore · 0 m | high | 81.1 → 81.1 | 275/275 | 125888/125888 | 427/427 | 357.0 / 368.0 → 276.3 / 281.0 |
| act4_finale · 0 m | high | 75.4 → 75.4 | 161/161 | 64849/64849 | 383/383 | 257.2 / 281.1 → 198.8 / 201.3 |
| act2_2_shutter · 1250 m | high | 89.9 → 90.2 | 320/320 | 63059/63059 | 438/438 | 388.6 / 408.0 → 316.2 / 320.1 |
| woods · 456 m | high | 41.2 → 42.4 | 180/180 | 87550/87550 | 383/383 | 297.5 / 330.6 → 237.8 / 241.0 |


## G06 · H08, policial A de Sirens · 02/01/2027 · [PR #75](https://github.com/gfidelisdev/horror-runner/pull/75)

ChatGPT · `feat/g06-pursuer-study` · base `806f083769176f1c7f3f3ea0afa22698dd7f8680` · implementação `36b66072b703d1599e02ec3b97dc24a5a31c1990`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/75/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

G05 integrada na master por [#74](https://github.com/gfidelisdev/horror-runner/pull/74), teste `b442bd1`, merge `806f083`. [16 pares e custo](https://github.com/gfidelisdev/horror-runner/actions/runs/53251914120/artifacts/18446424987). Oito pares finais revistos em TP/alta e FP/baixa. Em retrato as laterais são menos visíveis.

**Origem e escala** — O H08 do catálogo Meshy recebe uma variante procedural no jogo. Mantém `assets/pessoas/main_char_refined.glb` (gerador horror-runner-turnaround-builder, 1.624.960 bytes, 15.960 triângulos) sem alterar arquivos ou redistribuir um GLB. Y para cima, frente +Z, origem central no solo. Normalização adulta de 2,41 m com teto horizontal de 1,37 m e multiplicador policial de 1,03. Conserva Idle/Walk/Run e correção dos apoios. Nenhum pacote externo. A licença de redistribuição do original não foi identificada. Confirmar direitos e aprovação antes de exportar ou substituir pelo futuro H08 Meshy.

**Leitura e custo** — Quepe com distintivo fictício, sobrancelhas e bigode, tecido azul-marinho com relevo, ombreiras, bolsos, rádio e cinto. Três malhas compartilhadas nos ossos Head, Spine2 e Hips substituem oito peças. São 1.480 triângulos de acessórios e 159.840 bytes de atributos compartilhados. Nenhuma textura extra. Policial B, funcionário, protagonista, contato, perseguição e captura permanecem independentes. Manter o agressor da 26 e o protagonista da 30 em suas próprias frentes.

**Reprodução** — `node scripts/smoke-pages.cjs response-assets` no grupo core. Comparar `g06-loading.jpg`, original e H08, vista frontal, lateral, costas, rosto e contatos a 13 m/s. `g06-cost.json` registra escala, posições dos pés, bytes, chamadas, triângulos e texturas por vista e p50/p95 de três amostras com leitura JPEG. A prova de movimento compara cinco ossos por 60 quadros. Fotos de estúdio e silhueta real de carregamento do perseguidor. 254 testes locais, quatro rigs e build. Trail e Chromium locais indisponíveis. Medição em dispositivo físico pendente.

Na primeira revisão, [vistas de estúdio](https://github.com/gfidelisdev/horror-runner/actions/runs/53252548497/artifacts/18447461162) mostraram uniforme escuro e acessórios claros demais. Ajustei a conversão de cor dos acessórios, a aproximação das ombreiras e dos bolsos ao tronco e o relevo das costeletas. Conferir a medição final no PR. A revisão inicial teve falha em Sirens. A asserção original inclui agora os dados do trecho para diagnóstico.

## G05 · Jacob e Shutter · 02/01/2027 · [PR #74](https://github.com/gfidelisdev/horror-runner/pull/74)

ChatGPT · `feat/g05-dream-slits` · base `673dda31e149698adb1101e2dc3d98caccadfd82` · implementação `63341749ff968a92e53f7450279533a011d5b881`. [CI e estado de integração](https://github.com/gfidelisdev/horror-runner/pull/74/checks) em revisão neste registro. Conferir o último SHA no PR após a atualização documental.

As retas comuns de História recebem duas caixas laterais de perspectiva forçada. As molduras convergem para horizontes opostos, com lâminas âmbar no hospital e verde-mar no litoral. Feixes atravessam três fendas e deixam reflexos quebrados junto às bordas. Um buffer de 136 triângulos em Jacob ou 160 em Shutter por reta elegível, uma chamada por conjunto visível, material compartilhado e nenhuma textura ou luz nova. Sem alterações no piso, câmera, obstáculos, Cracks ou sorteios de jogo. Reduzir movimento ou flashes oculta o conjunto, inclusive em pausa.

Reproduzir com `node scripts/smoke-pages.cjs dreams`. História, seed 62, partida em 1.250 m, quadros 19 e 39 da mesma reta. FP e TP em 390×844/baixa e 960×540/alta. Artefato dreams, pares `g05-*-before/after.jpg` e uma linha por comparação em `g05-cost.json` com distâncias, obstáculo, chamadas, triângulos, texturas e p50/p95 de três amostras aquecidas com leitura. Os 16 enquadramentos com a camada ativa foram inspecionados em 4622052. A revisão substitui os suportes finos por alvenaria em Shutter e encaixa as janelas no reboco de Jacob. Conferir no PR as imagens finais. Testa troca de conforto e descarte no retry. 253 testes locais, quatro rigs e build aprovados. Trail sem CLI/índice, leitura direta. Chromium local indisponível, aguardar CI e conferir cintilação em aparelho físico. G04/G07 pertencem ao trabalho paralelo.

## Direção artística

O jogador deve perceber a ameaça mesmo numa rua vazia. No Ato I, partir de lugares reconhecíveis e deixar sinais de abandono que façam sentido no espaço. Nos sonhos, alterar escala e perspectiva nas áreas onde o jogador não pisa. No hospital, repetir elementos familiares com pequenas diferenças. No Finale, preservar o silêncio visual antes de cada revelação.

O primeiro plano precisa mostrar o piso e o gesto do inimigo. No plano intermediário, usar luz e silhuetas para separar parede, objeto e caminho. Ao fundo, controlar o que a névoa esconde. Manter o horário de cada capítulo, inclusive a claridade de School antes de Sirens. Reservar vermelho e azul alternados para bloqueios reais. Evitar reflexos ou detalhes com aparência de coletável.

## G01 · Umidade e desgaste no beco

**Resultado jogável** — Em História, `ch1_alley`, o jogador reconhece onde a água escorre das fachadas, onde o asfalto foi remendado e onde os objetos encostam no chão. A passagem de uma área seca para uma úmida deve continuar visível em movimento e em tela pequena.

### Trabalho na ordem sugerida

1. Conferir PRs e branches de arte. Registrar SHA de base. Ler `AGENTS.md` e consultar o Trail. Na ausência da ferramenta ou índice, registrar a limitação e localizar o código diretamente. Partir de `feat/g01-alley-materials` criada da master atualizada. Se já existir trabalho de G01, conferir antes de duplicá-lo.
2. Fazer uma corrida de referência em F9, História, dificuldade normal, seed 225. Começar em 0 m, 288 m e 720 m. Escolher duas retas comuns e um trecho de controle próximo ao estreitamento final. Se o início cair em uma curva ou trecho especial, avançar e anotar o segmento e a posição física reais. Não usar a pontuação como coordenada.
3. Seguir o caminho real de [construção da pista](../src/track/meshes.js), [materiais urbanos e EnvironmentBatch](../src/track/environment.js) e [detalhes do Ato I](../src/track/act-one.js). Conferir a [luz atual](../src/game/night-light.js). Isolar a aplicação em retas urbanas comuns da campanha de The Bullies. Evitar mutação de materiais compartilhados com outras fases e com o modo clássico.
4. **Piso** — Criar remendos irregulares, juntas e pequenas áreas úmidas junto à sarjeta. Fazer a umidade alterar a resposta à luz quando a câmera se move. Preservar o centro da pista e evitar brilho uniforme. Variar extensão e desgaste sem costuras evidentes entre segmentos.
5. **Paredes** — Concentrar escorridos sob bordas, tubos e janelas existentes. Variar reboco exposto, musgo baixo e marcas de água junto à base. Distribuir áreas limpas entre as manchas. Verificar o alinhamento com as fachadas reais.
6. **Contato** — Ancorar visualmente caixas, soleiras e bases de muros com sombra suave ou oclusão incorporada ao material. Não criar obstáculos, pistas falsas ou geometria atravessando saídas. Preferir variações por vértice, máscaras reutilizadas ou materiais agrupados. Em baixa, preservar a leitura de desgaste e contato sem exigir reflexos caros.
7. Adicionar testes de isolamento, repetibilidade, descarte e custo. Estender [a suíte do Ato I](../scripts/act-one-smoke.cjs) com comparação controlada. Dar preferência a uma chave interna da suíte que permita desligar só a G01 e renderizar novamente sem avançar a simulação. Não publicar uma opção de depuração no menu.

### Aceite da G01

- Produzir ao menos oito pares antes/depois, duas retas × duas câmeras × duas qualidades. Usar a mesma posição, seed, iluminação, estado dos assets e instante. Incluir um par em tela estreita de 390 × 844 e outro em 960 × 540. Nomear `g01-<trecho>-<camera>-<qualidade>-before/after.jpg`. Anexar também o controle do estreitamento e uma sequência curta em movimento ou quadros sucessivos.
- Confirmar visualmente que o piso muda com a luz, que as manchas têm origem plausível e que os pés e objetos parecem apoiados. Comparar em velocidade normal e sprint. Reprovar cintilação, repetição óbvia, manchas flutuantes, perda de contraste de perigos ou reflexos que pareçam uma saída.
- Repetir com alto contraste, redução de movimento e redução de flashes. Verificar a campanha e os controles de regressão em Clássico, School e Sirens. Comparar o traçado, posição e tipo dos obstáculos e anéis com a mesma seed. Manter intocados colisões, tempos de reação, câmera, checkpoints, saves, áudio e narrativa.
- Medir chamadas de desenho, triângulos, texturas e tempos de quadro p50/p95 antes e depois. Aquecer o renderizador e repetir três vezes por condição. Metas iniciais propostas para o piloto, até 2 chamadas adicionais em baixa e 4 em alta por quadro, nenhuma passagem de tela cheia e investigar piora repetida de p95 acima de 5%. Documentar diferenças e a razão de qualquer revisão. Não apresentar SwiftShader como medida de FPS em telefone.
- Repetir cinco ciclos de iniciar, reiniciar e voltar ao menu. Verificar se os recursos estabilizam após aquecimento. Registrar indisponibilidade de hardware, assets ou navegador. Uma captura gerada e uma captura inspecionada são evidências diferentes.

## Próximas entregas propostas

| Sprint | O que o jogador verá | Prova de conclusão e limites |
| --- | --- | --- |
| G02 · School e Sirens | Pátio claro, tinta gasta, ferrugem nas dobradiças e luz de fim de tarde atravessando a grade. A viela abre para uma avenida de escala maior. | Comparar saída da escola, primeiro desvio e T com seed 225. Verificar os dois lados, captura e passagem reta. Nenhum reflexo vermelho/azul antes do aviso. Preservar a perseguição e o horário. |
| G03 · Hospital e pátio | Azulejos lascados, reflexos descontínuos, marcas de rodas e sombras sob macas. A luz clínica perde regularidade da ala normal à torcida. | Pares na ala, ala torcida e pátio. Conferir corredores nas duas câmeras, sem flashes novos nem interferência nas galerias da Sprint 17. |
| G04 · Woods, The Calling e pântano | Silhuetas em diferentes profundidades, raízes nas margens, folhas úmidas e água com variação de rugosidade. | Repetir seed 21 em Woods 456 m, Calling 1.980 m e fuga 312/2.160 m. Comparar com as medições de biomas. Manter o vento e a água da Sprint 21 e as bordas do #64. |
| G05 · Jacob e Shutter | Perspectivas incoerentes fora da pista, luz que atravessa frestas e superfícies com reflexos incompletos. | Mostrar a mesma reta em posições sucessivas e nas duas câmeras. Conferir conforto, continuidade do piso e visibilidade de obstáculos. Cracks permanece reservado. |
| G06 · Personagens e criaturas | Melhorar a leitura do rosto, tecido e silhueta do primeiro perseguidor escolhido no catálogo Meshy. Começar por um modelo e conferir a animação em corrida. | Comparar original, substituto e alternativa durante carregamento. Entregar vistas, poses de contato, escala, origem, licença, peso e custo. Não substituir os originais. Coordenar com 26 e 30. |
| G07 · Céu, oceano e Finale | Luz nas bordas das nuvens, espuma junto à ilha, materiais da ponte e contraste das criaturas na fita torcida. | Comparar voo, queda, água e fita em baixa e alta. Testar Finale com seed 13013 em 2.706 e 2.802 m. Preservar mergulho, praia, sigilo do Old One e colisões. Coordenar com 28 e 29. |
| G08 · Revisão da campanha | Uniformizar exposição entre capítulos, remover cintilação e corrigir detalhes que desapareçam no celular. | Montar folha comparativa por capítulo. Repetir a matriz da Sprint 22, incluindo sessão longa e retorno do segundo plano. Separar correções comprovadas de pendências em telefone. |

Os registros de entrega indicam quais propostas já foram implementadas. Para G07, separar os ambientes em PRs menores caso envolvam renderizadores independentes.

## Coordenação e validação

- Uma sprint por branch e PR. Conferir quem está editando manifestos, materiais, scripts de teste e documentação. G01 não assume a Sprint 23. Manter o histórico dos outros chats e integrar as seções novas ao resolver conflitos.
- Usar a seed em fluxo visual independente e a posição física do trecho. Não consumir sorteios de obstáculos, rotas ou reações. Respeitar o descarte em [resources.js](../src/game/resources.js). Não antecipar encontros por luz, som, câmera ou geometria.
- Com checkout completo, usar a versão de Node e as dependências de navegador da [CI](../.github/workflows/ci.yml). Para G01 executar os comandos abaixo e acompanhar a CI do último commit. Corrigir falhas do escopo. Se houver falha anterior, reproduzir na base e registrar a comparação.

~~~sh
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
node scripts/smoke-pages.cjs act-one
node scripts/smoke-pages.cjs alley
node scripts/smoke-pages.cjs classics
node scripts/smoke-pages.cjs urban
node scripts/smoke-pages.cjs response-assets
~~~

### Registro de cada entrega

Acrescentar uma seção aqui e um resumo em [ROADMAP-E-HANDOFF.md](ROADMAP-E-HANDOFF.md). Incluir data, responsável, sprint, branch, base, commit de implementação, PR, estado real da integração, mudanças visíveis, reprodução, evidências inspecionadas, CI, limitações e próxima decisão. Se a alteração documental disparar CI, acompanhar o novo SHA e informar o resultado no PR. Usar uma linha por comparação.

| Trecho e seed | Câmera, resolução, qualidade | Chamadas antes/depois | Triângulos antes/depois | Texturas antes/depois | p50/p95 ms antes/depois | Evidência |
| --- | --- | --- | --- | --- | --- | --- |

## Prompt para iniciar a G01

> No repositório gfidelisdev/horror-runner, implemente exclusivamente a Sprint G01 do arquivo docs/ROADMAP-GRAFICO.md. Se o documento ainda não estiver na master, leia-o na branch docs/roadmap-grafico e use a master atualizada como base do código. Confira AGENTS.md, o handoff e os PRs ativos antes de editar. Crie feat/g01-alley-materials se ainda não existir. Trabalhe o asfalto úmido e remendado, o desgaste das fachadas e as sombras de contato em The Bullies, preservando a jogabilidade e as demais fases. Execute a matriz de comparações e testes do documento, inspecione as imagens disponíveis e informe limitações reais. Atualize o roadmap gráfico e o handoff sem apagar registros paralelos. Se o PR documental estiver aberto, coordene a atualização do roadmap para evitar versões divergentes. Abra PR para master, acompanhe a CI e corrija falhas da entrega. Informe o link, o SHA testado, as evidências e o que falta avaliar. Não faça merge nem inicie a G02 ou a Sprint 23.

## Registro G01 · 01/01/2027 — implementação em revisão

- Responsável: ChatGPT. Branch `feat/g01-alley-materials`, base `61caf57d21d52db77d8acc589f4136b73af0cd71` (PR documental #69 já integrado). [PR #70](https://github.com/gfidelisdev/horror-runner/pull/70), implementação `ec62635e26304a7ec1cb819c551cca7b0b04b440`. Sem merge. G02–G08 e 23–32 fora do escopo.
- `AGENTS.md`, handoff, roadmap gráfico e catálogo Meshy consultados. Não havia PR ativo de implementação G01 na abertura. Trail/índice indisponíveis no ambiente de execução; navegação direta por código. Não houve troca para Astra.
- Somente retas comuns, três faixas, História `ch1_alley`: máscaras procedurais originais com remendos irregulares, juntas de piche, umidade assimétrica junto às sarjetas, variação de rugosidade e resposta à iluminação existente; período longitudinal de 113 m, coordenada física contínua. Sem downloads, assets externos ou mudanças de iluminação global.
- Escorridos vinculados aos tubos, peitoris e cornijas já modelados, reboco descascado, alvenaria exposta e limo próximo à base. Materiais clonados e compartilhados só pela G01; duas texturas RGBA mipmapped (256×1024 e 256×256, ~1,67 MiB teóricos com mipmaps). Contato integrado ao batch existente (soleiras, postes, caixas e mobiliário), sem novas luzes, passagem de tela cheia ou colisores.
- `scripts/alley-materials-smoke.cjs` na suíte `act-one`: reprodução em História, normal, seed 225, 0/288/720 m, câmeras reais, controle do estreitamento, conforto e sprint. Compara dados da pista, obstáculos e anéis antes e depois da construção; compara material a material com posição e simulação congeladas; verifica Clássico, School, Sirens, Cracks e cinco ciclos de retry/menu. Imagens e JSON de custo em `artifacts/playtest/g01-*` no artefato da CI `sprint12-dreamscapes-visuals-act-one`. Não há chave exposta no jogo.
- Testes locais: 247/247; validação dos quatro GLB refinados e build de Pages aprovados. O navegador local usa Chromium empacotado/SwiftShader, não telefone real; registrou erros de carregamento `ProgressEvent` em assets alheios à matriz. A CI com o Chromium previsto no projeto é a referência para regressões completas.
- Revisão visual inicial: capturas de 288 m em terceira pessoa/alta e 720 m em primeira pessoa/alta inspecionadas. Remendos e desgaste claramente distinguíveis sem mudar pista/fachadas; o brilho pontilhado da sarjeta e a repetição de emendas motivaram reduzir o brilho (rugosidade úmida de 0,26 para 0,38), ampliar a repetição para 113 m e simplificar o cálculo angular. A versão final incorpora também sombras sob caixas e soleiras. Pendente validação em dispositivos físicos, inclusive cintilação em movimento e limite de p95 em GPU real.

### Matriz local da implementação final (SwiftShader)

Capturas antes/depois do mesmo estado; 3 amostras alternadas e aquecidas, p95 = máximo das três; tempos incluem readback. A contagem de texturas é do renderer aquecido, que retém ambas as variantes. A G01 acrescenta apenas suas duas máscaras. As medições são de software e não traduzem FPS mobile.

| Trecho e seed | Câmera, resolução, qualidade | Chamadas antes/depois | Triângulos antes/depois | Texturas antes/depois | p50/p95 ms antes → depois | Evidência |
| --- | --- | ---: | ---: | ---: | --- | --- |
| arrival · 14.2 m · 225 | tp, 960×540, high | 189/189 | 133074/133092 | 180/180 | 158.3/164.1 → 175.5/181.3 | `g01-arrival-tp-high-before/after.jpg` |
| at288 · 302.3 m · 225 | tp, 390×844, low | 229/229 | 143592/143622 | 184/184 | 128.0/128.6 → 137.0/167.9 | `g01-at288-tp-low-before/after.jpg` |
| at288 · 302.3 m · 225 | tp, 960×540, high | 270/270 | 149034/149064 | 185/185 | 197.0/201.3 → 205.0/210.6 | `g01-at288-tp-high-before/after.jpg` |
| at288 · 302.3 m · 225 | fp, 390×844, low | 255/255 | 136928/136958 | 185/185 | 121.6/127.8 → 128.9/134.5 | `g01-at288-fp-low-before/after.jpg` |
| at288 · 302.3 m · 225 | fp, 960×540, high | 257/257 | 137444/137474 | 185/185 | 179.2/190.4 → 201.2/217.0 | `g01-at288-fp-high-before/after.jpg` |
| at720 · 734.4 m · 225 | tp, 390×844, low | 266/266 | 144128/144164 | 188/188 | 138.5/151.1 → 165.9/166.5 | `g01-at720-tp-low-before/after.jpg` |
| at720 · 734.4 m · 225 | tp, 960×540, high | 270/270 | 149136/149172 | 188/188 | 237.1/242.9 → 259.4/264.7 | `g01-at720-tp-high-before/after.jpg` |
| at720 · 734.4 m · 225 | fp, 390×844, low | 248/248 | 131316/131352 | 188/188 | 106.3/110.5 → 115.2/115.8 | `g01-at720-fp-low-before/after.jpg` |
| at720 · 734.4 m · 225 | fp, 960×540, high | 252/252 | 132336/132372 | 188/188 | 224.8/243.1 → 250.1/256.8 | `g01-at720-fp-high-before/after.jpg` |
| comfort · 734.4 m · 225 | fp, 390×844, low | 248/248 | 131316/131352 | 188/188 | 118.9/119.6 → 131.8/139.1 | `g01-comfort-fp-low-before/after.jpg` |
| funnel · 1728.7 m · 225 | fp, 960×540, high | 286/286 | 128363/128363 | 190/190 | 234.5/240.4 → 227.6/273.4 | `g01-funnel-fp-high-before/after.jpg` |

- 11 pares e 3 quadros de movimento gerados; matriz de assertivas G01 aprovada, inclusive seed/obstáculos/anéis, ausência de G01 nos controles, sprint real (14,35 → 27,77 → 28,55 m/s), ausência de alterações no progresso. Após os cinco ciclos: roots e recursos descartáveis em zero, geometrias 112/texturas 188 nos cinco menus.
- A revisão final inspecionou os pares desktop e retrato nos dois trechos; as máscaras permanecem perceptíveis em retrato. O trecho de controle não teve alteração de material ou triângulos. A execução local externa à matriz terminou com ProgressEvent (a suíte global não é considerada verde localmente).
- Custo: +0 chamadas em todos os pares, +18–36 triângulos nos trechos G01; sem alteração no estreitamento. O p95 em software variou até +30,6% (288 m/TP/baixa; p50 +7%), e +13,7% no controle sem qualquer G01 (p50 -2,9%). A revisão reduziu o brilho e substituiu pow por multiplicações, sem introduzir amostras adicionais além das duas máscaras. A piora de p95 não pode ser descartada: o controle aponta ruído de agendamento/readback e os materiais ainda têm custo de amostragem e escorridos. A aceitação de desempenho em GPU móvel física permanece pendente; não afirmar equivalência de FPS.
- CI: primeira execução em [Game checks](https://github.com/gfidelisdev/horror-runner/actions/runs/53224771164); a revisão documental dispara nova execução, cujo resultado será registrado no PR #70.

- Correção de infraestrutura de CI (sem alteração de áudio ou outras fases): a [CI da master base](https://github.com/gfidelisdev/horror-runner/actions/runs/53224047705/job/164821293745) e a primeira CI G01 falharam igualmente em `spatial-audio-smoke.cjs:6`, após o estresse de checkpoint/queda livre, com contexto Chromium destruído. O smoke startup agora abre um navegador independente para o teste espacial, mantendo todas as assertivas. Revalidar a última execução.

## Registro G02 · 01/01/2027 — School e Sirens

- Responsável: ChatGPT. Branch `feat/g02-school-sirens`, base `a29222307b98fb1b5b218d5925e159344038f06a`; G01 integrada em #70 (`4d97d01`), abertura lateral de Sirens integrada em #71. Nenhum PR concorrente aberto no início. Trail/índice indisponível, leitura direta de AGENTS, roadmap, handoff, catálogo Meshy e pontos de extensão. Implementação apenas visual, sem G03 ou Sprint 23.
- School (História): pátio mais claro, pavimento com juntas e desgaste, alvenaria e concreto manchados, pintura metálica oxidada. Texturas procedurais derivadas da paleta interna, sem adicionar samplers de fragmento ou luzes. Sombra direcional das grades calculada a partir dos próprios barrotes, seguindo a direção da luz existente, sem shadow map. O corredor e a entrada preservam o horário claro, geometria jogável e narrativa.
- Sirens (História): ferrugem e dobradiças na folha móvel original, sombra projetada que acompanha a abertura existente, sem mudar a animação nem o instante de entrega do controle. Pisos e fachadas envelhecidos, boca física do desvio e do T preenchida por asfalto; fachada ao fundo do primeiro T, atrás da calçada transversal, para se ler uma avenida e não sugerir uma saída reta inexistente. Nenhuma luz vermelha/azul nova, nenhum obstáculo, collider ou mudança de escolha, perseguição, aviso, câmera ou controle. A abertura no Clássico, a transição da mata, ponte, G01, Cracks e demais fases permanecem isoladas.
- Recursos: cinco texturas 256² compartilhadas (1,67 MiB teóricos com mipmaps), substituindo albedo/bump nos materiais existentes. Sem textura externa ou passe de tela cheia. Geometrias adicionais agrupadas e descartadas com o segmento; a chave de comparação é interna à suíte. Revisar GPU móvel real antes de afirmar equivalência de FPS.
- Validação: `node --test tests/*.test.cjs` (250/250), GLBs refinados contra originais e build de Pages aprovados localmente. `node scripts/smoke-pages.cjs school-sirens` reproduz a matriz G02, incorporada ao grupo act-one da CI, em navegador isolado após G01. Seed 225, dificuldade normal; antes/depois congelados em câmera/estado de jogo idênticos. Testa as duas câmeras, duas resoluções, portão e pátio, abertura, corredor, aviso e passagem pelo T, captura e escolha reta em desvio, conforto, isolamento, igualdade de traçado/obstáculos/anéis, progresso e cinco ciclos de descarte. Artefatos `g02-*-before/after.jpg` e `g02-cost.json` em `sprint12-dreamscapes-visuals-act-one`. A CI do último SHA e a decisão de merge serão registradas no PR.
- Próxima decisão: **G03 — Hospital e pátio**, somente após G02 integrada e CI aprovada. Partir da master atualizada; preservar G01/G02 e #71. Implementar azulejos lascados, reflexos descontínuos, marcas de rodas e sombras sob macas; diferenciar ala normal/torcida com iluminação clínica coerente, preservar galerias Sprint 17, colisões, conforto, narrativa e mobile. Comparar ala normal, torcida e pátio em ambas as câmeras; verificar baseline e desempenho/recursos. Não incluir Cracks nem G04.

- [PR #72](https://github.com/gfidelisdev/horror-runner/pull/72), implementação `38e8f8110a0a883ca20bf789b25069a2dda09116`. A integração está condicionada aos checks verdes do último SHA, conforme autorização do proprietário.

### Matriz local G02 (SwiftShader)

Mesma seed 225; p95 = maior de três amostras aquecidas incluindo readback. Contagem de texturas do renderer aquecido, que retém as duas variantes. Não representa FPS mobile.

| Trecho e distância | Câmera, resolução, qualidade | Chamadas | Triângulos | Texturas | p50/p95 ms antes → depois | Evidência |
| --- | --- | ---: | ---: | ---: | --- | --- |
| school-gate · 1931.6 m | fp, 390×844, low | 351/352 | 31384/31464 | 66/66 | 152.8/164.4 → 129.0/133.1 | `g02-school-gate-fp-low-before/after.jpg` |
| school-courtyard · 1956.7 m | fp, 390×844, low | 238/239 | 23144/23224 | 66/66 | 115.5/127.2 → 103.7/107.7 | `g02-school-courtyard-fp-low-before/after.jpg` |
| school-gate · 1931.6 m | tp, 960×540, high | 410/411 | 45768/45848 | 86/86 | 207.0/219.3 → 188.0/200.4 | `g02-school-gate-tp-high-before/after.jpg` |
| school-courtyard · 1956.7 m | tp, 960×540, high | 310/311 | 39926/40006 | 86/86 | 184.8/188.9 → 160.8/162.2 | `g02-school-courtyard-tp-high-before/after.jpg` |
| sirens-gate-closed · 12.0 m | tp, 960×540, high | 97/102 | 20835/21389 | 89/89 | 242.0/257.5 → 242.0/260.6 | `g02-sirens-gate-closed-tp-high-before/after.jpg` |
| sirens-gate-opening · 12.0 m | tp, 960×540, high | 97/102 | 20835/21389 | 89/89 | 283.3/283.6 → 289.2/294.2 | `g02-sirens-gate-opening-tp-high-before/after.jpg` |
| sirens-one-lane · 12.0 m | tp, 960×540, high | 97/101 | 20835/21269 | 89/89 | 203.0/213.3 → 205.7/206.2 | `g02-sirens-one-lane-tp-high-before/after.jpg` |
| sirens-two-lanes · 26.6 m | fp, 390×844, low | 67/71 | 6940/7374 | 89/89 | 113.9/119.1 → 104.8/105.4 | `g02-sirens-two-lanes-fp-low-before/after.jpg` |
| sirens-T-warning · 47.8 m | fp, 390×844, low | 63/67 | 4052/4486 | 92/92 | 67.1/74.5 → 76.9/78.3 | `g02-sirens-T-warning-fp-low-before/after.jpg` |
| sirens-sideexit · 500.0 m | tp, 960×540, high | 289/292 | 76639/76675 | 94/94 | 249.3/263.2 → 256.5/257.0 | `g02-sirens-sideexit-tp-high-before/after.jpg` |
| sirens-comfort · 12.0 m | fp, 390×844, low | 76/80 | 8440/8874 | 92/92 | 124.5/130.9 → 120.1/121.2 | `g02-sirens-comfort-fp-low-before/after.jpg` |

- Capturas do pátio, grade abrindo e T inspecionadas lado a lado: juntas da pavimentação, textura de ferrugem/fachada e fechamento visual do T distinguíveis. A iluminação alaranjada existente é preservada. Vegetação/modelagem de arquitetura existentes não foram substituídas; iluminação geral e assets Meshy continuam fora do escopo.
- A matriz local gerou os 11 pares, com +1–5 chamadas, p95 máximo relativo +5,1% (aviso do T), cinco menus com roots e recursos descartáveis zerados, 77 geometrias e 90 texturas estáveis, progresso inalterado. T livre, captura em saída lateral e escolha reta confirmados; as assertivas adicionais de T bloqueado e conforto da última revisão serão avaliadas pela CI. O Chromium local apresentou sete ProgressEvent fora da matriz no carregamento; portanto a execução global local não é considerada verde. A CI oficial é a referência, e o resultado final ficará no PR.

## Registro G03 · 01/01/2027 — Hospital e pátio

- Responsável: ChatGPT. Branch `feat/g03-hospital-materials`, base `8fc1e08cf8762bfbc66cf8f521c68f56bcc02ffa` (G02 integrada no #72; G01 e correções Sirens preservadas). Nenhum PR concorrente aberto no início. AGENTS, roadmap gráfico, handoff e catálogo Meshy consultados. Trail/índice indisponíveis, leitura direta; Astra não selecionado nesta sessão. Escopo: três capítulos hospitalares da campanha, não Cracks, clássicos, editor, G04–G08 ou 23–32.
- Ala normal: cerâmica com juntas irregulares, quinas lascadas, fissuras, escorridos e manchas de uso, marcas descontínuas de rodas junto às margens; reflexos estáticos mais localizados sob as luminárias duplas existentes. Ala torcida: os mesmos materiais envelhecidos, reflexos assimétricos com uma região apagada e deslocamentos graduais; nenhum flash, luz nova ou alteração da geometria da Sprint 17. Pátio: blocos alternados, variação de tonalidade fria, limo entre pedras, desgaste e fissuras; mantém a exposição noturna original.
- Sombras de contato suaves sob camas e demais móveis realmente instalados no chão, usando a posição/rotação do slot original e uma textura compartilhada de 64²; o carregamento assíncrono instala a sombra uma vez. Nenhum collider, operação de jogo ou troca de asset. Recursos: cinco mapas (dois 512², dois 256², um 256×512) e máscara 64², aproximadamente 4,02 MiB RGBA com mipmaps, compartilhados e criados sob demanda; substituem mapas existentes, sem novo sampler de fragmento nos materiais de piso/parede, sem render target/passe/luz adicionais.
- Testes locais: 252/252, validação dos quatro GLB refinados, build. Suíte `node scripts/smoke-pages.cjs hospital-materials`, também no grupo madhouse-art, em navegador isolado. Seed 225: ala 120 m, tratamento 2400 m, torcida 1560 m, pátio 1440 m em FP/baixa 390×844 e TP/alta 960×540; conforto e detalhe da cama. Compara dados de traçado, obstáculos, anéis, contagem da geometria das galerias, progresso, iluminação/câmera no mesmo quadro. Testa carregamento tardio, cinco ciclos de descarte, isolamento nos três clássicos, G01, G02 e Cracks. Artefato `sprint12-dreamscapes-visuals-madhouse-art`, arquivos `g03-*-before/after.jpg` e `g03-cost.json`.
- Revisão visual: nove pares da primeira implementação inspecionados (incluindo pátio em TP/alta); gesso e cerâmica distinguíveis, galerias preservadas. A revisão reforçou lascas/fissuras, desgaste irregular, manchas de umidade e pedras alternadas com paleta fria no pátio, evitando uma grade perfeitamente regular. Os números da versão final devem ser conferidos no artefato da CI. O Chromium local registrou ProgressEvent de carregamento preexistente; portanto não considerar o smoke global local verde. GPU móvel física pendente, inclusive cintilação em movimento e custo real. Merge condicionado ao último SHA verde, com resultado no PR.
- Encaminhamento: G04 e depois G07 autorizadas exclusivamente pelo usuário na execução agendada para 02/01/2027 02h05 BRT; somente começar G04 após G03 integrada e G07 após G04 integrada com CI verde. Preservar G01–G03; G05, G06, G08 e Sprints 23–32 não fazem parte desta sequência.

- [PR #73](https://github.com/gfidelisdev/horror-runner/pull/73), implementação `31341b04ee0ce1de20f96444ecb3bb7c52682a23`. [CI inicial](https://github.com/gfidelisdev/horror-runner/actions/runs/53227864890); a revisão documental dispara nova CI, conferir resultado do último SHA no PR.

### Matriz local final G03 (SwiftShader)

Seed 225, três amostras aquecidas alternadas com readback; p95 é o maior valor dessas três. A contagem de texturas é a do renderer aquecido que mantém ambas as variantes. A captura dedicada da cama foi acrescentada à suíte para a CI.

| Trecho e distância | Câmera, resolução, qualidade | Chamadas antes/depois | Triângulos antes/depois | Texturas antes/depois | p50/p95 ms antes → depois | Evidência |
| --- | --- | ---: | ---: | ---: | --- | --- |
| ward · 133.9 m | fp, 390×844, low | 39/39 | 10956/10956 | 33/33 | 52.6/56.1 → 56.7/56.9 | `g03-ward-fp-low-before/after.jpg` |
| ward · 136.3 m | tp, 960×540, high | 88/88 | 26832/26832 | 52/52 | 93.2/115.5 → 81.1/99.5 | `g03-ward-tp-high-before/after.jpg` |
| treatment · 2414.3 m | fp, 390×844, low | 158/158 | 22534/22534 | 55/55 | 75.7/78.7 → 77.8/79.3 | `g03-treatment-fp-low-before/after.jpg` |
| treatment · 2417.6 m | tp, 960×540, high | 179/179 | 37708/37708 | 56/56 | 119.0/127.8 → 121.6/138.8 | `g03-treatment-tp-high-before/after.jpg` |
| twisted · 1574.2 m | fp, 390×844, low | 177/177 | 35724/35724 | 58/58 | 102.4/108.9 → 98.0/115.0 | `g03-twisted-fp-low-before/after.jpg` |
| twisted · 1577.2 m | tp, 960×540, high | 191/191 | 49330/49330 | 58/58 | 136.1/138.3 → 134.2/134.3 | `g03-twisted-tp-high-before/after.jpg` |
| courtyard · 1454.2 m | fp, 390×844, low | 82/82 | 47130/47130 | 67/67 | 38.9/50.0 → 39.5/71.0 | `g03-courtyard-fp-low-before/after.jpg` |
| courtyard · 1457.1 m | tp, 960×540, high | 181/181 | 100316/100316 | 68/68 | 140.5/168.1 → 127.0/128.4 | `g03-courtyard-tp-high-before/after.jpg` |
| comfort · 1574.2 m | fp, 390×844, low | 173/173 | 29772/29772 | 68/68 | 72.1/73.6 → 70.3/71.8 | `g03-comfort-fp-low-before/after.jpg` |

- Os nove pares revisados foram gerados, com +0 chamadas nos enquadramentos locais; o close-up dedicado da cama na CI mede o custo da sombra visível. Foram inspecionados tratamento, torcida e pátio em TP/alta: manchas, quinas e juntas irregulares visíveis, piso mantém continuidade e paleta clínica/fria, galerias intactas. A medição de software apresentou p95 +42% no pátio FP/baixa (50,0→71,0 ms), mas na primeira revisão esse mesmo trecho mediu 63,8→49,8 ms; a versão final TP/alta do pátio caiu de 168,1→128,4 ms. Essa dispersão e a amostra curta não comprovam ganho nem equivalência de GPU móvel. Os mapas são fixos e sem novo sampler/passe; medir em aparelho físico antes de declarar desempenho equivalente. Cinco ciclos com roots/recursos descartáveis zerados, materiais 6/mapas 5 e 67 geometrias/66 texturas estáveis em menu, progresso inalterado. Carregamento tardio, isolamento e galerias aprovados na matriz local. Sete ProgressEvent fora da matriz impediram aprovação global local, por isso o último SHA depende da CI oficial.

## Registro G04 — 02/01/2027 — Woods, Calling e pântano

Branch `feat/g04-wet-woodland`, base `b4e73c0` (preserva as demais entregas na master). Trail sem CLI/índice neste ambiente; leitura direta.
- Graduação de profundidade das copas e brilho úmido discreto no mesmo shader de folhagem instanciada, sem novas texturas nem instâncias; rugosidade da água variável entre vento e margem, reutilizando as amostras existentes. Mantidos vento, espuma/LOD da Sprint 21, conforto, bordas e mistura contínua dos biomas.
- Até duas raízes laterais expostas por trecho, integradas ao lote de cascas, reservando 3 m de afastamento no ponto de origem, sem consumir RNG e sem novos obstáculos. Exclui junções, rural, Clássico, mapas personalizados, editor e outras fases.
- `node scripts/smoke-pages.cjs wilderness`: seed 21, Woods 456 m, Calling 1980 m, fuga 312/2160 m, alta e baixa, oito pares `g04-*` e custo `g04-cost.json`. Pares isolam os materiais (as raízes ficam presentes em ambos); o smoke também mede a geometria e descarte. 255 testes unitários, validação dos quatro rigs e build Pages locais aprovados; revisão visual e CI oficiais pendentes. Não é uma medição de FPS em GPU de celular.

## Registro G07 — 02/01/2027 — Céu, oceano e Finale

Branch `feat/g07-sky-ocean-finale`, base `92d41ce` (G04 integrada no PR #77 após 10/10 jobs do run 241; o smoke de áudio espacial passou na reexecução). Preserva G08 e demais mudanças já na master. Trail sem CLI/índice.
- Cloud Walk: luz de contorno no domo e nos bancos de nuvens usando a densidade e direção já existentes, com tom quente no céu e mais escuro na tormenta; sem novo mapa, pass ou flash.
- Queda livre: espuma irregular de avanço e recuo na plataforma rasa da ilha, utilizando amostras existentes e atenuação de distância; não se estende ao vórtice. Queda, aproximação, tempo, disparo a 42 m, natação, colisões e transição de cena intocados.
- Finale: materiais de madeira, pedra e ferragens da ponte com rugosidade, bump e cor ajustados nos lotes existentes; preenchimento emissivo suave somente nos stalkers/imps da fita, inclusive GLB carregado tarde. Variantes compartilhadas por material original e não alteram a fonte. Sem novo sinal do Old One, geometria adicional ou alteração no ataque.
- `node scripts/smoke-pages.cjs dreams` e `finale`: pares G07 em baixa/alta (390×844/960×540), nuvens claras/tormenta, queda como controle, espuma a 65 m da ilha, ponte transitável e fita em 2706/2802 m (seed 13013). Capturas e métricas de chamadas/triângulos no artefato/log; as comparações mantêm a mesma cena e desligam apenas o material novo. 259 testes locais e build/rigs aprovados; revisão das imagens e aprovação de CI no PR, teste físico mobile pendente.

- Revisão após CI 245: os 10 checks passaram e o custo das comparações foi idêntico; o enquadramento à altura dos olhos do nadador não apresentou alteração no thumbnail de 64×36. Reforço suave da espuma externa e vista diagnóstica elevada da plataforma rasa (sem alterar a câmera de gameplay), com teste visual obrigatório e queda como controle negativo. Nova CI necessária antes do merge.

## G06 · C01 — revisão específica Nhal'Veyr · 02/01/2027

Branch `feat/nhal-veyr-meshy-rig` a partir de `26af694`, após #82. Incorpora exclusivamente a malha Meshy fornecida pelo usuário e seu rig, preservando as revisões anteriores de personagens e do Finale. O catálogo Meshy contém origem, reprodução, clipes e limitações.

| Indicador do corpo isolado no Three r128 | Original | Novo |
| --- | ---: | ---: |
| Triângulos | 5.764 | 3.000 |
| Chamadas de desenho | 14 | 1 |
| Articulações | 75 | 64 |
| Arquivo GLB | 883.688 bytes | 1.542.172 bytes |

O GLB cresce em bytes devido ao rig, clipes e decodificação para compatibilidade; isso não comprova FPS em GPU física. As três poses em runtime são distintas, sem amostras inválidas. Comparações `nhal-legacy.jpg`, `nhal-new-rest.jpg`, `nhal-idle.jpg`, `nhal-pursue.jpg`, `nhal-capture.jpg` e métricas `nhal-metrics.json` geradas por `node scripts/smoke-pages.cjs nhal-veyr`, também incluído no smoke actors. O teste isolado do modelo passou; o Chromium local reportou ProgressEvent no check global de carregamento, a CI oficial é referência para aprovação. Teste físico mobile pendente.
