# Horror Runner · Roadmap gráfico G01–G08

**Próxima entrega proposta — G01, o beco de The Bullies.** Nenhuma sprint gráfica começou com a criação deste documento. O [plano 23–32](ROADMAP-22-32.md) segue independente. Consulte também o [guia de continuidade](ROADMAP-E-HANDOFF.md) e o [catálogo Meshy](MESHY-CHARACTER-CATALOG.md).

Base verificada em 01/01/2027, [master 2a95c77](https://github.com/gfidelisdev/horror-runner/commit/2a95c77edc2f935ef477f30c11fe413ce8ed2cc8). A [22.5](https://github.com/gfidelisdev/horror-runner/pull/67) já introduziu iluminação por ambiente, névoa baixa, feixes e vultos. [Sirens](https://github.com/gfidelisdev/horror-runner/pull/68) já inclui portão, viela, giroflex e interceptação. Use a master atual como referência de cada comparação.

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

G02 a G08 são propostas. Após o piloto, priorizar o que teve melhor resultado visual mensurável. Para G07, separar os ambientes em PRs menores caso envolvam renderizadores independentes.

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
