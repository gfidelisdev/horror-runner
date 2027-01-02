# Horror Runner · Roadmap das Sprints 22 a 32

> **Atualização de continuidade** · Sprint 22 integrada em [#63](https://github.com/gfidelisdev/horror-runner/pull/63), bordas naturais em [#64](https://github.com/gfidelisdev/horror-runner/pull/64). A entrega extraordinária 22.5 segue para revisão independente sobre `e1c5e88`. A Sprint 23 continua disponível. O plano original e a sequência 23–32 permanecem abaixo.

**Próxima entrega proposta — Sprint 22, otimização e celular.** A meta do ciclo é manter a corrida fluida e dar ao jogador tempo para reconhecer o perigo, escolher uma rota e entender as consequências, mesmo em uma tela pequena.

A base deste plano é a [master em b8e5d42](https://github.com/gfidelisdev/horror-runner/commit/b8e5d42d75fe37520e30a758f1f7a7b32ee63158), com as [memórias da Sprint 20](https://github.com/gfidelisdev/horror-runner/pull/60) e os [biomas da Sprint 21](https://github.com/gfidelisdev/horror-runner/pull/61) integrados. A 22 mantém o escopo do [guia anterior](ROADMAP-E-HANDOFF.md). As Sprints 23 a 32 são propostas para priorização. Nenhuma está em execução por causa deste documento.

| Etapa | Resultado esperado | Decisão ao terminar |
| --- | --- | --- |
| 22–24 · Estabilidade | Abrir o jogo, correr e retomar a campanha no celular sem perder o controle. | Fixar o orçamento por aparelho e a matriz de regressão. |
| 25–27 · Perseguição | Distinguir saídas, ameaças e lugares pelo próprio cenário. | Avaliar um trecho jogável de cada mudança antes de expandir. |
| 28–29 · Sonhos | Ler profundidade no voo e manter orientação da queda à ilha. | Conferir conforto, contato físico e transição narrativa. |
| 30–32 · Continuidade | Reconhecer o protagonista, rever as pistas e concluir a campanha de ponta a ponta. | Registrar se a versão está pronta para avaliação de lançamento. |

## Sprint 22 · Otimização e celular

**Pergunta central** — Em qual aparelho, fase e ação o jogo perde fluidez ou deixa de responder? Medir a base antes de escolher o que alterar. Separar espera por rede, decodificação, montagem da cena e primeiro quadro controlável.

### Referência inicial

A [execução da Sprint 21](https://github.com/gfidelisdev/horror-runner/actions/runs/53189656523) produziu [oito pares de imagens e medições](https://github.com/gfidelisdev/horror-runner/actions/runs/53189656523/artifacts/18421981011). Com seed 21, alternar a resposta ambiental na mesma cena manteve chamadas de desenho, triângulos e instâncias de vegetação. Os números abaixo permitem repetir a comparação mesmo depois que o artefato expirar.

| Cenário em F9 | Posição | Alta · chamadas / triângulos | Baixa · chamadas / triângulos |
| --- | ---: | ---: | ---: |
| woods | 456 m | 63 / 57.954 | 59 / 57.204 |
| act3_1_calling | 1.980 m | 96 / 82.022 | 84 / 64.237 |
| act3_2_swamp_escape · pântano | 312 m | 61 / 48.872 | 56 / 41.204 |
| act3_2_swamp_escape · lavoura | 2.160 m | 77 / 37.167 | 61 / 31.454 |

O Chromium usou SwiftShader. A duração dos quadros variou. Ainda faltam medições de FPS, aquecimento e resposta ao toque em aparelhos físicos. Começar por The Calling, que concentrou mais chamadas nessa amostra, e usar o pântano como controle.

### Roteiro de execução

1. **Reproduzir.** Registrar commit, aparelho, sistema, navegador, resolução, orientação, escala efetiva, bateria e condições de rede. Usar um Android de entrada e um intermediário quando disponíveis. Repetir três vezes por condição, com cache frio e quente separados. Fixar câmera, seed e ações pelo [guia de reprodução](sprint-13-reproducible-runs.md).
2. **Medir uma sessão.** Comparar baixa e alta fixas nos quatro pontos. Depois jogar 15 minutos em automático, alternando corrida, pausa, retorno do segundo plano e troca de fase. Registrar p50 e p95 do tempo de quadro em ms, travadas acima de 100 ms, qualidade efetiva e mudanças de resolução. Comparar os primeiros e os últimos dois minutos de jogo ativo.
3. **Verificar descarte.** Repetir dez vezes o ciclo menu → fase → reinício → menu. Amostrar geometrias, texturas, objetos da pista, carregamentos pendentes e memória disponível após estabilizar. Distinguir cache reutilizável de crescimento contínuo. Registrar separadamente perdas de contexto WebGL e encerramentos da aba.
4. **Testar com os polegares.** Em telas estreitas e largas, testar toque curto, gesto diagonal, sprint combinado com esquiva, pausa, rotação e interrupção do toque. Conferir bordas seguras, HUD, comandos presos e retomada. Repetir no voo e na água com os controles próprios de cada modo.
5. **Corrigir o gargalo demonstrado.** Se a espera ocorrer antes da partida, localizar o recurso no carregador. Se surgir durante a corrida, comparar CPU, resolução e custo da cena. Se crescer após reinícios, seguir o ciclo de descarte. Alterar uma causa de cada vez e repetir a matriz afetada.

[Desempenho](../src/game/performance.js) resume até 120 quadros válidos. Para a sessão longa, guardar amostras ao longo do tempo e calcular percentis sobre os tempos individuais. Não tirar a média de percentis. Anotar pausas e lacunas em separado. O modo automático atual reduz a qualidade abaixo de 28 FPS por 3 s e recupera a partir de 50 FPS por 8 s. Preservar essa referência durante o diagnóstico. Consultar também [recursos](../src/game/resources.js), [assets](../src/assets.js) e [entrada](../src/game/input.js).

### Como decidir se melhorou

- Meta inicial proposta para baixa no aparelho de entrada de referência — sustentar 30 FPS com p95 de até 40 ms em jogo ativo. Calibrar com o primeiro levantamento e documentar qualquer revisão. Manter os dados brutos.
- Comparar a mediana das três execuções antes e depois. Exigir melhora reproduzível na métrica atacada, investigar piora acima de 5% nas demais e repetir quando a variação entre rodadas encobrir o ganho.
- Exigir controles liberados após interrupção, ausência de crescimento contínuo inexplicado nos dez ciclos e imagens equivalentes para visibilidade de obstáculos. Preservar velocidade, colisão, densidade de ameaças e tempos de reação.
- Anexar ao PR a tabela preenchida, capturas, teste de regressão da correção e resultado da CI completa. Sem acesso a hardware, registrar **validação física pendente** e manter aberta essa parte do aceite.

| Aparelho / build | Cena / perfil / cache | Até controle (s) | p50 / p95 (ms) | Travadas por min | Recursos, ciclos 1 e 10 | Toque / observações |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Base | A medir | — | — | — | — | — |
| Branch | Mesma condição | — | — | — | — | — |

## Sprint 22.5 · Luz, névoa e ataques na pista torcida

**Revisão visual** — A luz lateral quente recorta as fachadas do beco. O hospital alterna o verde clínico com o vermelho da ala torcida. Na mata, a luz esfria entre as copas, ganha reflexos esverdeados no pântano e volta ao âmbar na lavoura. O alcance da névoa existente e a lanterna do jogador permanecem iguais. Em alta, bancos de névoa, feixes entrecortados e uma figura ocasional fora da pista dão profundidade ao percurso. Em baixa, ficam a luz e as cores, sem planos transparentes extras.

**Revisão de jogabilidade** — Após a praia, o stalker se encolhe e salta. O imp sobe e mergulha. O modelo, a posição de colisão e a inclinação da fita acompanham o mesmo avanço. Os seis adversários conservam os pontos de encontro, com duas faixas livres. A primeira bifurcação, o segredo do Old One, a ponte que desaba, a praia e o checkpoint mantêm as regras anteriores.

**Aceite** — Comparar os oito pares do grupo `atmosphere` na CI e os dois ataques do grupo `finale`. Exigir pista e personagens legíveis, nenhuma indicação falsa de escolha na bifurcação, impacto em quem fica na faixa e saída segura ao mudar de faixa na preparação. Conferir primeira e terceira pessoa, toque, teclado, sprint, alto contraste e opções de conforto no [roteiro de continuidade](ROADMAP-E-HANDOFF.md). Medições em celular e avaliação artística dos pares ficam abertas para revisão.

**Próxima revisão de arte** — Após o teste em telefone, conferir se o contraste preserva a leitura dos materiais molhados em The Calling e se há espaço para sombras de contato nas fachadas. Vidro Fosco, a ilha, o voo e a queda usam renderização própria. Avaliar cada um separadamente. Cracks mantém a direção aprovada. A Sprint 23 segue dedicada à abertura e ao reinício.

## Sprint 23 · Primeira partida e reinício confiáveis

Usar os tempos da 22 para escolher a pior abertura entre o beco e Vidro Fosco. Priorizar pista, primeiro inimigo, animação e sinal de perigo. Adiar decoração distante quando houver disputa pelo carregamento. Ao sair da fase, impedir que uma resposta atrasada altere a nova cena.

**Aceite** — Gravar a primeira corrida com cache vazio e rede lenta. O primeiro perigo deve aparecer com silhueta e animação legíveis antes de exigir reação. Simular um GLB indisponível, reinício durante a carga e troca rápida de capítulo. Exigir alternativa visual coerente, sem bloqueio, duplicação ou descarte de recurso ainda em uso. Comparar o tempo até o controle com a 22. Pontos de entrada em [assets](../src/assets.js) e [modelos](../src/model-loader.js).

## Sprint 24 · Campanha, idioma e retomada

Conferir os quatro atos do menu contra [configuração](../src/config.js), [traduções](../src/i18n.js) e [fluxo](../src/game/flow.js). Usar Vidro Fosco como primeiro caso. Seguir o nome, a distância e o destino de Continuar da seleção até a vitória. Distinguir distância percorrida de progresso da campanha em rotas alternativas. Corrigir divergências reproduzidas.

**Aceite** — Uma tabela automatizada por capítulo cobre seleção, abertura, HUD, pausa, conclusão e próximo destino em português e inglês. Testar save anterior, jogo novo e retorno pelo checkpoint. Verificar textos longos, contraste e áreas de toque em tela estreita. Manter a ordem narrativa e os desbloqueios existentes.

## Sprint 25 · Escolher uma rota em Vidro Fosco

Trabalhar uma bifurcação do [hospital](../src/track/frost.js). Diferenciar a passagem pelo corredor e o acesso lateral pela escada com portas, sombras, corrimãos e som ambiente. Dar à passagem inferior uma vista do jardim e à superior uma vista da rotatória. Usar macas e mobiliário compatíveis com os volumes de colisão. Evitar linhas-guia pintadas no chão.

**Aceite** — Gravar os dois percursos até o reencontro, em primeira e terceira pessoa, com sprint e áudio mudo. Conferir se a escolha acontece antes do ponto sem retorno e se piso, colisão e câmera acompanham a altura. Medir distâncias e tempo disponível. Se o [grafo](../src/track/graph.js) exigir uma rota física nova, apresentar o traçado e o impacto na progressão para aprovação antes de alterar a topologia.

## Sprint 26 · A perseguição no beco

Dar personalidade a um único agressor de The Bullies. Ele acompanha o corredor com o olhar, firma o pé, projeta o ombro e perde o equilíbrio ao errar. Sincronizar a pose com a ameaça existente. Usar a aranha da Sprint 15 como referência de legibilidade, mantendo as duas identidades distintas.

**Aceite** — Repetir aproximação, desvio e impacto em três dificuldades e com sprint. Sobrepor volume físico e pose no quadro de contato. Conferir saída viável, leitura sem som e ausência de mudança tardia de faixa. Se a proposta envolver perseguição ativa ou dano novo, separar a decisão de balanceamento da animação. Ver [entidades](../src/entities.js) e [animação](../src/game/animation.js).

## Sprint 27 · Lugares que o jogador reconhece

Em [The Calling](../src/track/calling.js), criar uma sequência curta de marcos que anuncie a aproximação da água. Uma cerca íntegra reaparece torta e depois quase submersa. Uma luz distante some atrás da vegetação e reaparece refletida na margem. Variar a composição por seed com peças reutilizadas e manter a pista desobstruída.

**Aceite** — Comparar três seeds antes, durante e depois da transição. A mesma seed deve reproduzir os mesmos marcos. Verificar silhuetas em baixa, com movimento reduzido e sem áudio. Medir o trecho de 1.980 m contra a 22. Evitar novos sinais confundíveis com coletáveis ou saídas.

## Sprint 28 · Profundidade e julgamento em Caminhada nas Nuvens

Usar camadas de nuvens, luz nas bordas e paralaxe para antecipar o diâmetro dos túneis. Comparar a boca visível com a superfície física, inclusive nas curvas. Manter a nuvem de pílulas reconhecível com efeitos reduzidos. Fazer os sinais de céu e inferno evoluírem com o dread sem encobrir a abertura.

**Aceite** — Testar centro, quatro bordas e passagem tangencial em [voo](../src/flight.js). Capturar os [portões](../src/track/flight-judgment.js) a 49%, 50% e 51% de dread. Na regra atual os dois primeiros levam ao céu e o último ao inferno. Preservar a curva de dread e a duração dos efeitos. Documentar separadamente colisões novas que alterem a dificuldade.

## Sprint 29 · Da queda livre à cama do hospital

Usar a linha do horizonte, a espuma e um marco na ilha para orientar a saída da água. Mostrar a resposta ao toque contínuo com a esteira do nado. Conferir a passagem da [queda](../src/freefall.js) para a [água](../src/track/freefall-water.js) e para a [cena do hospital](../src/cutscenes.js), preservando o vídeo aprovado.

**Aceite** — Completar o trajeto com teclado e toque. Soltar, interromper e retomar o gesto, pausar junto à costa e repetir a chegada. Simular vídeo lento, indisponível e pulado. A transição deve ocorrer uma única vez, liberar a entrada e evitar áudio sobreposto. Comparar tempo até a ilha na mesma trajetória, sem recalibrar a velocidade.

## Sprint 30 · Continuidade visual do protagonista

Comparar quadros das cenas aprovadas com a silhueta em terceira pessoa, mãos em primeira pessoa e poses da Sprint 18. Atualizar o [catálogo de personagens](MESHY-CHARACTER-CATALOG.md) com referências por idade e figurino. Priorizar uma discrepância visível durante a corrida, como proporção do cabelo ou material da roupa. Revisar um modelo por vez.

**Aceite** — Entregar vistas de frente, perfil e costas, além de corrida, salto e queda sob a mesma luz. Conferir esqueleto, pés, mãos, sombras, tamanho transferido e custo em baixa. Registrar origem, licença e versão de qualquer asset novo. Preservar os originais e submeter a identidade visual à revisão antes de substituir modelos.

## Sprint 31 · O que ficou na memória

Propor uma consulta opcional aos fragmentos já encontrados, fora da corrida. Ordenar pelo capítulo de origem e usar os textos existentes nos dois idiomas. Para itens ausentes, ocultar nome, imagem e localização que antecipem revelações. Verificar o significado da coleção completa com a direção narrativa antes de criar texto adicional.

**Aceite** — Testar 0/8, coleção parcial e 8/8, inclusive em save anterior. Abrir e fechar a consulta não pode conceder fragmentos, disparar [memórias intrusivas](../src/game/memories.js), alterar escolhas ou revelar o final. Validar controles de toque e teclado. Preservar os limites de repetição da Sprint 20.

## Sprint 32 · Campanha completa e revisão para lançamento

Percorrer os quatro atos em uma instalação limpa e retomar uma campanha existente. Repetir em um aparelho da matriz da 22, incluindo sessão longa, rede interrompida, pausa durante transição e retorno do segundo plano. Comparar carregamento, estabilidade e uso de recursos com a primeira medição do ciclo.

**Aceite** — Registrar versão, plataformas, resultados por capítulo, evidências e defeitos com passos de reprodução. Bloquear a recomendação de lançamento se houver perda de save, travamento, rota impossível, comando preso, revelação antecipada ou regressão grave de desempenho. Entregar parecer e pendências. Publicação e merge dependem de decisão do responsável.

## Regras comuns e passagem entre sprints

- Trabalhar em uma sprint por vez, a partir da master atualizada, em branch e PR próprios, sem merge automático. A 23 depende das medições da 22. A 25 usa o mapa de progressão da 24. A 32 consolida as entregas aceitas. As demais podem mudar de prioridade conforme os testes.
- Manter Cracks com sua direção de arte e áudio reservada. No Finale, conferir os dois lados e a ausência do Old One, hesitação, ponte, queda, onda e retorno da praia em 2.340 m. Antes da revelação, nenhum detalhe de som, luz, geometria ou câmera pode denunciar o lado ocupado.
- Repetir mudanças perceptíveis em qualidade baixa e alta, com as opções de conforto e nas câmeras aplicáveis. Garantir que testes em F9 não gravem progresso. Conservar as regras específicas dos modos livres e de história.
- Executar os testes e o build abaixo, depois as suítes de navegador afetadas e a [CI completa](../.github/workflows/ci.yml) para mudanças no jogo. Se o navegador fechar, guardar o erro e a posição do teste, reproduzir isoladamente e repetir no mesmo commit. Registrar a primeira falha mesmo que a repetição passe.

```sh
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
# Com Chromium e dependências da CI instalados, para os biomas
node scripts/smoke-pages.cjs wilderness
```

### Registro a acrescentar após cada entrega

Acrescentar uma seção datada neste documento e manter as anteriores. Incluir sprint, base, branch, commit de implementação, PR, mudanças percebidas pelo jogador, reprodução com seed e posição, resultados locais e remotos, métricas antes/depois, limitações e próxima decisão. Distinguir proposta, PR em revisão e integração confirmada.

### Pedido pronto para iniciar a próxima etapa

> Implemente exclusivamente a Sprint 22 de docs/ROADMAP-22-32.md em branch independente da master atualizada. Meça primeiro, corrija os gargalos demonstrados e preserve a jogabilidade. Registre no documento as comparações, os testes e as limitações de hardware sem apagar entregas anteriores. Abra PR, acompanhe a CI e não faça merge.

## 01/01/2027 · Revisão de Sirens

A Sprint 22.5 foi integrada no PR #67. A [entrega independente de Sirens](https://github.com/gfidelisdev/horror-runner/pull/68) em `feat/sirens-school-escape` parte de `e007a67`. Confira o [roteiro de teste do portão, bloqueios e patrulhas](ROADMAP-E-HANDOFF.md#sirens--saída-lateral-e-cerco-policial--01012027). A próxima sprint regular continua sendo a 23.
