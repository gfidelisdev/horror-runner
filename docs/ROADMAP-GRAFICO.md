# Horror Runner · Roadmap gráfico G01–G08

**Próxima entrega proposta — G01, o beco de The Bullies.** Nenhuma sprint gráfica começou com a criação deste documento. O [plano 23–32](ROADMAP-22-32.md) segue independente. Consulte também o [guia de continuidade](ROADMAP-E-HANDOFF.md) e o [catálogo Meshy](MESHY-CHARACTER-CATALOG.md).

Base verificada em 01/01/2027, [master 2a95c77](https://github.com/gfidelisdev/horror-runner/commit/2a95c77edc2f935ef477f30c11fe413ce8ed2cc8). A [22.5](https://github.com/gfidelisdev/horror-runner/pull/67) já introduziu iluminação por ambiente, névoa baixa, feixes e vultos. [Sirens](https://github.com/gfidelisdev/horror-runner/pull/68) já inclui portão, viela, giroflex e interceptação. Use a master atual como referência de cada comparação.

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
