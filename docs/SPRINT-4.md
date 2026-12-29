# Sprint 4 — Animação dos personagens (vertical slice)

## Objetivo

Dar peso e continuidade às quatro formas rigadas do protagonista (boy, adult, hat, straitjacket) e ao perseguidor cósmico, priorizando a melhoria do salto. Não foram substituídos GLBs, rigs, texturas nem a física ou hitboxes do jogo.

## Contrato de animação

- Cada ator tem um único controlador e mixer, com aliases explícitos (idle, walk, run, sprint, jump, land, slide, stumble, death; pursue e capture para o perseguidor). Nomes de clips com namespaces são reconhecidos sem confundir Running Jump com Run. O manifest opcional usa a mesma implementação.
- A locomoção adapta a velocidade de reprodução à velocidade simulada; a troca entre clips usa crossfade curto, sem reiniciar a caminhada quando dois estados utilizam o mesmo clip. Ações de salto, impacto, aterrissagem e morte são one-shot quando o clip correspondente existe.
- As translações de raiz são neutralizadas numa cópia dos clips do protagonista (X/Z de Hips; XYZ dos ancestrais de raiz identificados), preservando a articulação vertical dos quadris e o cache original de clips. A posição do personagem continua controlada exclusivamente pela simulação.
- Antes de amostrar os clips, restaura-se a última pose limpa de todos os ossos. Assim, a camada procedural de salto, armamento e movimentos da entidade não se acumula nos ossos sem tracks. A pose de voo utiliza controle procedural exclusivo. A camisa de força mantém os braços restritos na pose procedural e utiliza o clip Struggle para tropeço/impacto, quando disponível. Entradas não finitas são neutralizadas e amostras inválidas de bones preservam a última pose limpa, com contador de diagnóstico.
- A animação procedural respeita altura e velocidade vertical: impulso assimétrico, recolhimento de pernas perto do ápice, extensão durante a descida e compressão na aterrissagem. Na ausência de um clip solicitado, o controlador segura um frame de pose de base, sem manter o ciclo de corrida no ar. Clips nativos continuam sendo utilizados quando reconhecidos; o salto nativo é ajustado para a duração aproximada da física atual.
- Se um GLB estiver indisponível, as geometrias de contingência continuam funcionando. Os mixers dos outros NPCs e das cenas próprias de queda livre e encerramento foram preservados.
- `actorAnimationStats()` no console permite verificar a forma ativa, estado, clip, disponibilidade de cada estado, número de ossos e ações em uso.

## Validação e playtest

O catálogo validado contém Idle/Walk nos quatro protagonistas, Struggle adicional na camisa de força e Idle no Old One; 43 juntas em cada protagonista e 75 na entidade. Não há clips nativos de salto. O teste automatizado inspeciona os cinco GLBs reais (header, JSON, skin, joints, canais de animação), exercita o controlador com as quatro formas em Chromium e mantém os testes das Sprints 1–3. O teste de lógica cobre aliases, root motion sem modificar o cache, isolamento de instâncias, transições, fallback e ausência de acúmulo de transformações.

Sugestão: jogar o Act I.1 em terceira pessoa e o Act IV.1, experimentar saltos com e sem movimento lateral, deslize seguido de salto, repetição da fase, voo e alternância de câmera; conferir o perseguidor antes e depois do salto. Comparar com a versão oficial. A qualidade visual da pose de cada rig e a sincronização dos pés precisam de avaliação humana em movimento.

## Próximas etapas

O contrato prepara a importação de novos FBX/GLB com clips específicos de jump_start/jump_air/jump_land, slide_enter/loop/exit e variantes laterais. Esta entrega não cria modelos ou clips novos em DCC, nem retarget completo entre esqueletos diferentes. Os clips encontrados no catálogo e os fallbacks são os que governam a aparência atual.
