# The Old One Hunts — Catálogo de personagens para Meshy

**Documento de produção de assets 3D · revisão 1 · 01/01/2027**

Repositório: [gfidelisdev/horror-runner](https://github.com/gfidelisdev/horror-runner). Inventário conferido no master `cee605f` (Sprint 14 integrada); a aranha atualizada é objeto do [PR #54, Sprint 15](https://github.com/gfidelisdev/horror-runner/pull/54). A Sprint 16 está reservada a outra frente. Este catálogo é uma especificação artística e técnica: não altera o runtime, as hitboxes ou a narrativa e não determina a substituição automática de assets já aprovados.

## 1. Como utilizar este documento

Trabalhe **um personagem de cada vez**. A descrição em português explica o papel e a direção artística. O campo **Prompt Meshy (EN)** é um pedido individual para o modelo. Se houver referência visual aprovada, forneça a imagem junto ao prompt; ela tem prioridade sobre detalhes novos sugeridos aqui. Os nomes de arquivos sugeridos são de trabalho, não substituições diretas.

1. Gere primeiro a malha em pose neutra (A-pose para humanos, pose natural aberta para criaturas), corpo inteiro, frente/costas/laterais verificáveis.
2. Aprove o personagem sem animação: aparência, proporção, roupa, silhueta, mãos, pés e materiais.
3. Solicite rig e skinning. Em seguida peça os clipes listados, um a um se necessário. Animar no Meshy quando compatível; para rigs não humanos e movimentos exclusivos, exporte a malha e finalize o rig/animação no Blender. Não presuma que o serviço autorigga tentáculos, serpentes ou asas corretamente.
4. Exporte uma versão GLB com malha, armature, materiais e clipes; guarde também FBX com skin e animações separadas para edição/retarget, quando disponível. Um clipe extra pode ser guardado separadamente até integração.
5. Envie os arquivos aprovados para a IA responsável pela integração. Não substitua os GLBs do repositório por arquivos brutos e não renomeie os ossos dos rigs aprovados sem verificar os scripts.
6. Atualize o status e os links de origem/licença de cada ficha. Autorize geração e uso somente de referências próprias ou licenciadas. Confira os termos vigentes do serviço antes de publicar os GLBs.

### Estética e requisitos em comum

- Horror psicológico/cósmico realista, proporções anatômicas convincentes, silhuetas expressivas, desgaste de tecido e materiais PBR; não cartoon, chibi, anime, voxel ou imitação de personagens protegidos.
- Malha de jogo low/mid-poly com topologia funcional; detalhe de textura em vez de excesso de geometria. Corpo inteiro, sem cenário, pedestal, texto, arma fundida à mão ou acessórios indevidamente unidos. Não bake sombras de iluminação de referência na textura.
- Humanos: meta sugerida de 12–25 mil triângulos (protagonista até 25 mil), inimigos comuns 8–18 mil, pequenos 3–8 mil, chefe complexo 25–45 mil após otimização e LODs. São metas de produção, não limites constatados do motor. Texturas 1024² por padrão, 2048² apenas para o chefe quando a revisão justificar; compactar e medir.
- Material PBR base color, normal e roughness; metalness somente nas peças adequadas. Preferir um atlas e poucos materiais. Sem iluminação emissiva descontrolada. Variantes podem reutilizar material/rig.
- Convenção glTF: Y para cima; repouso com pés em Y=0 e origem no chão, centrada; frente consistente e anotada. O jogo normaliza dimensões e usa rotações próprias. Trabalhe em metros. **Não altere altura, colisão ou orientação do runtime só para ajustar arte.**
- Root motion desligado (in-place), deslocamento é responsabilidade do jogo. Sem escorregar os pés. Em loops, primeiro e último quadros combinam. Em one-shots, preservar inicio/pose final clara.
- Humanos: ossos com equivalência a Hips, Spine, Spine1, Spine2, Neck, Head, Left/RightShoulder, Arm, ForeArm, Hand, UpLeg, Leg, Foot; dedos, clavículas e olhos opcionais mas desejáveis. Se o rig usar prefixos, documentar mapeamento e validar o reconhecimento. Skinning sem deformações graves.
- Clipes a 30 fps como referência; cada clipe nomeado individualmente, sem timeline longa única. O controlador atual reconhece `Idle`, `Walk`, `Run`, `Sprint`, `Jump`, `Land`, `Slide`, `Stumble`, `Death`, `Pursue`, `Capture` e aliases. Malachai também depende de `Jump`, `Punch`, `Dying`. Outros clipes desta especificação são planejados; **não serão ativados automaticamente** sem integração no código.
- Regra de leitura: antecipação visual suficiente para o jogador, ataque e recuo distinguíveis; nenhum clipe deve deslocar sozinho a colisão, congelar controles ou denunciar a presença do Antigo antes da geometria permitir.
- Derive a paleta e os rostos dos modelos/concept arts aprovados. Quando o catálogo descreve proposta nova, valide com o responsável antes de gerar variantes em lote.

### Checklist por asset

- [ ] Referência aprovada (guardar imagem/ID)
- [ ] Malha e texturas aprovadas
- [ ] Rig e skinning aprovados
- [ ] Animações necessárias entregues
- [ ] GLB final + arquivos de edição, licença/documentação
- [ ] Teste no jogo em 1ª/3ª pessoa, iluminação real, toque e baixa qualidade
- [ ] Revisão do responsável e PR próprio de integração (sem merge automático)

## 2. Fila recomendada de produção

A = prioridade alta, lacuna relevante ou futuro próximo; B = refinamento de modelo já funcional; C = expansão opcional/variante. Os nomes de modelos em código foram conferidos em `src/config.js`, `src/entities.js` e no inventário de arquivos.

| ID | Personagem / variante | Estado observado | Prioridade |
|---|---|---|---|
| H01 | Protagonista adolescente | GLB refinado existente | B |
| H02 | Protagonista adulto, sem chapéu | GLB refinado existente | B |
| H03 | Protagonista adulto investigador, com chapéu | GLB refinado existente | B |
| H04 | Protagonista adulto com camisa de força | GLB refinado existente | B |
| H05 | Braços FP do adolescente / adulto | Procedural e poses específicas | A |
| H06 | Agressor adolescente comum | GLB com rig existente | B |
| H07 | Malachai | GLB + FBXs de animação existentes | B |
| H08 | Policial A | Humano reaproveitado com uniforme procedural | A |
| H09 | Policial B | Variação reaproveitada | A |
| H10 | Enfermeiro/funcionário de contenção | Humano reaproveitado com uniforme procedural | A |
| H11 | Psiquiatra magro | GLB existente | B |
| H12 | Psiquiatra alternativo | GLB existente | B |
| H13 | Psiquiatra principal V2 | GLB rigged existente | B |
| H14 | Psiquiatra corpulento | GLB existente | A (rig/revisão) |
| H15 | Enfermeira monstruosa | GLB rigged existente | B |
| H16 | Cirurgião/atendente clínico | GLB rigged existente | B |
| H17 | Médico tentacular | Modelo clínico + tentáculos procedurais | A |
| C01 | Nhal'Veyr, Grande Antigo | GLB rigged existente; revisão especializada | A |
| C02 | Cabeça tentacular independente | GLB rigged existente | B |
| C03 | Stalker, monstro perseguidor | GLB existente | A (rig/ataques) |
| C04 | Sombra clínica | Geometria procedural | A |
| C05 | Aranha do pântano | Procedural, comportamento Sprint 15 | A |
| C06 | Serpente anômala | Geometria procedural | B |
| C07 | Querubim | Procedural/sprite/arte de voo | A |
| C08 | Querubim mimético | Variação procedural | B |
| C09 | Imp alado | Procedural/sprite/arte de voo | A |
| C10 | Mão colossal de contenção | Geometria procedural | C |

**Ordem prática sugerida:** H08 → H10 → C04 → C05 → C03 → H17 → C01 → C07 → C09 → H05; depois os refinamentos. Se o usuário desejar começar pela criatura mais icônica, C01 pode vir primeiro, mas preserve a prancha aprovada e trate-o como produção independente. Não reprocessar todos os modelos humanos já refinados sem comparar.

## 3. Humanos — protagonista

### H01 · Adolescente (protagonista)
- Código: `mc_boy`; atual `assets/pessoas/main_char_boy_refined.glb`. Beco, escola, Sirens, sonhos, queda livre; também lembranças e cama hospitalar.
- Aparência proposta a partir da referência atual: rapaz de aproximadamente 15 anos, esguio, cabelo e feições coerentes com o adulto, roupa cotidiana escura de época contemporânea e camisa xadrez vermelho/azul-marinho usada nas cenas dos braços. Preserve roupa/rosto aprovados e proporção juvenil natural.
- Rig humano completo; clavículas, mãos/dedos e pescoço para olhar, câmera FP e hospital. Não incorporar acessórios irremovíveis.
- Clipes essenciais: `Idle` (respiração), `Walk`, `Run`, `Sprint` (passada forte), `Jump` (salto em corrida), `Land` (absorção nos joelhos), `Slide` (agachamento correndo, não escorregar), `Stumble`, `Death`. Especiais: `Freefall` (loop braços/pernas ajustando equilíbrio), `SwimFrontCrawl`, `SwimIdle`, `HospitalBedSupine`, `Struggle`, `Capture`.
- **Prompt Meshy (EN):** Create a realistic game-ready teenage male protagonist for a psychological horror game, around fifteen years old, slim natural proportions, recognizable face for an older variant, dark contemporary casual clothing and red/navy plaid shirt as in supplied reference. Maintain an ordinary, vulnerable appearance. Full body neutral A-pose, clean hands, rig-friendly topology, no props or environment. PBR textures, optimized humanoid mesh, separate clothing where useful.

### H02 · Adulto sem chapéu (mesma identidade)
- Código: `mc_adult`; `assets/pessoas/main_char_refined.glb`; The Calling, cenas de transição.
- Adulto marcado pelo tempo, olhar cansado, expressão reservada, roupas escuras de rua com jaqueta, calças e calçados de uso cotidiano. Mesma estrutura facial de H01 envelhecida naturalmente; não criar personagem diferente. Manter o aspecto aprovado, não forçar barba se a referência não possuir.
- Rig e dimensões compatíveis com H03. Clipes essenciais iguais a H01; adicionais `LookAround` (olhar discreto), `TurnLeft`, `TurnRight`, `WalkToRun`, `RunToWalk`, `Reach`, `PanicIdle`, `Fall`, `GetUp`.
- **Prompt Meshy (EN):** Realistic adult male psychological-horror protagonist, the grown-up identity of the supplied teenage face, subtle age progression, tired composed expression, worn dark everyday jacket, trousers and shoes, restrained realistic materials. Full body A-pose, natural human anatomy, optimized skinned humanoid, no hat, no weapon, no background.

### H03 · Adulto com chapéu, investigador
- Código: `mc_hat`; `assets/pessoas/main_char_hat_refined.glb`; fuga do pântano, Finale, Woods clássico.
- H02 em vestimenta de investigação/viagem escura, chapéu de aba claramente legível visto por trás. Use a referência já aprovada, mantendo cabelo, rosto, proporções e roupas coerentes. Chapéu separado, ancorável à Head; sem que capas ou abas ocultem toda a silhueta.
- Rig H02; clipes essenciais de locomoção, `BalanceLeft`, `BalanceRight` em curvas, `DuckRun`, `SwimFrontCrawl`, `Freefall`, `Tumble`, `WaterRecovery`, `GetUp`, `Capture`. Não bake inclinação contínua imposta pela estrada nas animações.
- **Prompt Meshy (EN):** Create the same adult investigator-like protagonist as the supplied reference, with a distinctive dark brimmed hat, worn practical dark clothes and realistic human anatomy. Preserve the established face, silhouette and costume; separate hat mesh attached to the head. Full body neutral A-pose, game-ready PBR character, no environment and no props.

### H04 · Adulto em camisa de força
- Código: `mc_straitjacket`; `assets/pessoas/main_char_straitjacket_refined.glb`; Madhouse, Twisted Wing, Courtyard, final hospitalar.
- Mesma identidade adulta, sem chapéu; camisa de contenção institucional clara, tecido pesado e desgastado, alças e costuras visíveis, pernas livres. Aparência vulnerável e desgastada sem recorrer a estereótipo de doença.
- Rig humano completo mesmo com braços contidos: não fundir braços ao tronco; deformações das alças devem acompanhar o corpo sem atravessar a malha.
- Clipes: `Idle`, `Walk`, `Run`, `Sprint`, `Jump` (compensar equilíbrio com tronco), `Land`, `Slide`, `Stumble`, `Death`, `Struggle`, `Capture`, `HospitalBedSupine`, `BedStruggle`, `GetUp`. Braços não balançam livremente nos clipes com contenção.
- **Prompt Meshy (EN):** Same adult protagonist from reference in a worn, off-white institutional straitjacket, restrained arms, visible heavy canvas seams and straps, free legs, realistic tired face. Keep arms anatomically riggable beneath clothing, full body neutral production pose suitable for a restraint-specific animation set. Subtle fabric wear, no gore, no scene.

### H05 · Braços FP (kit modular)
- Código: kit novo, complementar a H01/H03; `src/freefall.js` e cenas de água do Finale já possuem braços procedurais. Não substituir o corpo inteiro.
- Dois conjuntos compatíveis: adolescente, mangas xadrez vermelho/azul-marinho e pele correspondente; adulto, mangas escuras de H03. Braços direito/esquerdo espelháveis sem textura textual. Mãos anatômicas de cinco dedos, punhos e cotovelos com dobra limpa.
- Rig de ombro, braço, antebraço, mão e dedos; malha sem corte visível próximo aos punhos. Clipes: `SwimFrontCrawl` (alternância completa), `SwimUnderwater` (braçada), `SwimTread` (manutenção na superfície), `Reach`, `Brace`, `FreefallBalance`, `WaterRecovery`. Gerar ciclos com mãos visíveis naturalmente; câmera controla a posição.
- **Prompt Meshy (EN):** A matched pair of anatomically accurate first-person arms and hands for a realistic horror game, shoulder to fingertips, five fingers per hand, with the red/navy plaid sleeves of the supplied teenage protagonist. Clean elbows and cuffs, separate left/right meshes, articulated shoulder, elbow, wrist and fingers, no torso or environment. Create a dark-jacket adult variant matching reference as a separate job.

## 4. Humanos — agressores, polícia e clínica

### H06 · Agressor adolescente comum
- Código: `delinquent_teen`; `assets/pessoas/delinquent_teen_chain_rigged.glb`. Beco, escola e lembranças submersas. Não confundir com Malachai.
- Jovem de aparência cotidiana, roupa de rua gasta (jaqueta, jeans, tênis), postura intimidante; expressão humana, não sobrenatural. Crie duas variações de rosto/roupa apenas após aprovar base. A corrente, se mantida por fidelidade à referência, deve ser um acessório separado, sem controlar locomoção.
- Clipes: `Idle` (postura desafiadora), `Walk`, `Run`, `Pursue`, `Taunt`, `Jump`, `Land`, `Lunge`, `Stumble`, `Dying`, `FloatStill` (memória aquática).
- **Prompt Meshy (EN):** Realistic teenage street bully, ordinary human face with a tense intimidating posture, worn casual street clothes and sneakers, distinct from the protagonist, matching supplied concept. Natural anatomy, full body A-pose, humanoid rig-ready, PBR, any chain accessory separate from hands, no environment.

### H07 · Malachai (agressor principal)
- Código: `bully_malachai`; `assets/pessoas/bully_malachai.glb`, FBXs em `fbx/bully-malachai/`. **Preservar o design de referência antes de refinar.**
- Mais robusto e ameaçador que H06, silhueta marcante, proporção humana realista, rosto reconhecível e roupa própria, não tornar um monstro. Pernas e ombros aptos para ações enérgicas.
- Clipes **obrigatórios com nomes existentes:** `Jump` (entrada lateral/impulso em pose natural), `Punch` (antecipação e recuperação, sem deslocar root), `Dying` (queda e repouso). Acrescentar `Idle`, `Run`, `Land`, `Stumble`, `Taunt`.
- **Prompt Meshy (EN):** Malachai, a physically imposing but realistic human teenage antagonist, preserve the supplied original reference exactly in identity, costume and silhouette. Broad shoulders, expressive athletic pose capacity, grounded proportions. Full body neutral A-pose with clean hands and articulated limbs, low-poly game-ready PBR, no background.

### H08 · Policial A
- Código atual: `makeResponseStaff('police',0)` e `mkPatrolCop`; hoje reaproveitam o protagonista adulto recolorido. Sugestão novo asset `assets/pessoas/police_officer_a_rigged.glb`.
- Adulto de porte médio/atlético, uniforme azul-marinho genérico, calça reta, botas escuras, boné de pala, distintivo fictício, rádio e cinto separados. Nunca copiar emblema policial real. Silhueta e rosto claramente distintos do protagonista.
- Clipes: `Idle`, `Patrol`/ `Walk`, `Run`, `Sprint`, `TurnLeft`, `TurnRight`, `Reach`, `Capture`, `Hold`, `Stumble`, `Recover`. Lanterna como acessório opcional separado para patrulha.
- **Prompt Meshy (EN):** Realistic generic fictional police officer for a nighttime psychological horror chase, adult athletic-average build, dark navy uniform, peaked cap, fictional badge, radio and utility belt, black shoes. Distinct face, no real department logos, no weapon required, separable accessories, full body A-pose, riggable PBR game character.

### H09 · Policial B
- Código: `makeResponseStaff('police',1)`. Novo `police_officer_b_rigged.glb`.
- Mesmo uniforme fictício de H08, rosto e tom de pele distintos, mais alto e corpulento mas ágil. Compartilhar rig e conjunto de clipes de H08; conferir que alcance visual é compatível com a colisão.
- **Prompt Meshy (EN):** A second fictional police officer, visibly distinct adult face and slightly heavier build, matching the exact generic navy uniform and equipment of reference officer A. Realistic proportions, no real insignia, neutral A-pose, reusable compatible humanoid rig, separate accessories, PBR.

### H10 · Funcionário de contenção (orderly)
- Código atual: `makeResponseStaff('orderly')`; novo `hospital_orderly_rigged.glb`. Portões da Madhouse e captura.
- Enfermeiro/auxiliar adulto robusto, uniforme institucional verde-pálido ou cinza-claro, sapatos funcionais, mãos descobertas, rosto humano cansado e neutro. Sem ostentação; o horror vem da ação e percepção do protagonista.
- Clipes: `Idle`, `Walk`, `Run`, `Reach`, `Capture` (ambos braços à frente), `Hold` (loop), `Escort`, `BedAssist`, `Release`, `Recover`. Compatível com animações coordenadas de H04.
- **Prompt Meshy (EN):** Realistic adult hospital orderly, sturdy average build, worn pale grey-green institutional uniform, simple practical shoes, neutral fatigued human face, exposed hands, generic fictional ID badge. Unsettling through restraint and posture, not monstrous. Full body A-pose, rig-ready realistic PBR mesh, no background.

### H11 · Psiquiatra magro
- Código: `mad_doctor`; `assets/hospital-medic/psychotic_psychiatrist_lowpoly.glb`.
- Homem adulto maduro, alto e esguio, jaleco branco envelhecido, camisa e gravata discretas, rosto anguloso, mãos longas, postura severa. **Proposta visual**, seguir o concept aprovado caso diferente.
- Clipes: `Idle`, `Walk` (assimétrico discreto), `Run`, `LookAround`, `Lunge`, `Capture`, `Stumble`, `Recover`, `BedLean`, `GestureClinical`, `Hold`. Rig completo, dedos e cotovelos funcionais; jaleco deve dobrar nos quadris.
- **Prompt Meshy (EN):** Tall slender older psychiatrist for a surreal institutional horror game, angular human face, worn off-white lab coat over restrained shirt and tie, slightly unsettling posture, realistic anatomy and fabric, no exaggerated cartoon or graphic injuries. Full body neutral A-pose, clean humanoid rig topology, PBR textures, no environment.

### H12 · Psiquiatra alternativo
- Código: `mad_doctor_2`; `assets/hospital-medic/mad_psychiatrist_lowpoly.glb`.
- Adulto de estatura média, rosto e cabelo diferentes de H11, jaleco com bolsos, uniforme escuro por baixo, expressão clínica ambígua. Sem repetir a mesma cara com nova cor.
- Clipes: pacote H11, mais `Observe` (olhar lateral), `StepAside` (uma passada), `DoorwayLurk` (pose de observação). Reutilizar rig humano comum.
- **Prompt Meshy (EN):** Distinct middle-aged fictional psychiatrist, average build, original realistic face and hairstyle, slightly rumpled white coat with pockets over darker clinical clothes, restrained expression and subtle eerie presence. Keep realistic human proportions and neutral A-pose, PBR game mesh, reusable humanoid skeleton.

### H13 · Psiquiatra principal V2
- Código: `mad_doctor_v2`; `assets/hospital-medic/mad_psychiatrist_lowpoly_v2_rigged.glb`; recorrente em obstáculos e cama. Preserve o modelo existente até aprovar comparação.
- Figura clínica de presença marcante; manter identidade original, rosto expressivo, paleta institucional, desgaste moderado, mãos legíveis em curta distância.
- Clipes: `Idle`, `Walk`, `Run`, `Lunge`, `Capture`, `Hold`, `BedLean`, `GestureClinical`, `HeadTilt`, `Stumble`, `Recover`. Poses faciais opcionais (olhar, piscar, expressão neutra), sem necessidade de lip-sync inicial.
- **Prompt Meshy (EN):** Refine the exact supplied lead psychiatrist V2 character, preserving his recognizable face, costume and body proportions. Realistic sinister clinical presence, worn lab-coat materials, readable hands and eyes, clean low-poly topology around joints, full body A-pose, compatible humanoid rig, no scene.

### H14 · Psiquiatra corpulento
- Código: `mad_doctor_heavy`; `assets/hospital-medic/heavy_psychotic_psychiatrist_lowpoly.glb`. Priorizar um rig com barriga e jaleco sem deformação.
- Adulto largo, pesado e imponente, jaleco aberto, panos de peso crível, rosto severo e expressão contida. Movimento pesado com passos firmes, mas sem mudar velocidade real do jogo.
- Clipes: `Idle`, `Walk` pesado, `Run` pesado, `Lunge`, `Reach`, `Capture`, `Hold`, `Stumble`, `Recover`, `BedLean`. Se o rig for comum, ajustar skinning/retarget para evitar braços atravessando o abdômen.
- **Prompt Meshy (EN):** Realistic heavy-built fictional psychiatrist, large torso, imposing shoulders, worn open medical lab coat over dark clinical clothes, grounded anatomy and believable heavy fabric, neutral severe expression. Full body A-pose, robust rig-friendly topology around shoulders and waist, PBR game asset, no props.

### H15 · Enfermeira monstruosa
- Código: `monster_nurse`; `assets/hospital-medic/monster_nurse_rigged.glb`; Madhouse e captura final.
- Silhueta humana feminina inquietante, uniforme hospitalar antigo, touca discreta, tecido gasto. Distorção corporal sutil, rosto ambíguo, braços alcançando; tentáculos da variação final podem ser módulo separado para não criar uma criatura diferente das cenas clínicas.
- Clipes: `Idle`, `Walk` irregular, `Run`, `HeadTilt`, `Lunge`, `Capture`, `Hold`, `Recoil`, `BedAssist`, `TentacleReach` (se houver módulo). Rig humano e, opcional, cadeias separadas para tentáculos.
- **Prompt Meshy (EN):** Uncanny fictional hospital nurse creature for psychological horror, realistic feminine adult proportions, old pale clinical uniform and modest nurse cap, worn fabric, subtly distorted expression and posture, no explicit injury. Readable arms and hands, full body A-pose, humanoid rig-ready PBR. Optional separate restrained dark organic appendage module, not fused with the limbs.

### H16 · Cirurgião/atendente clínico
- Código: `surgeon`; `assets/hospital-medic/surgeon_rigged.glb`, usado também como atendente em algumas cenas.
- Uniforme cirúrgico verde-azulado desbotado, touca e máscara opcionais separáveis, luvas, postura clínica fria e controlada; aparência humana. A máscara não deve apagar a diversidade facial.
- Clipes: `Idle`, `Walk` (já usado), `Run`, `Reach`, `Lunge`, `Capture`, `BedAssist`, `BedLean`, `GestureClinical`, `Recover`.
- **Prompt Meshy (EN):** Realistic adult fictional hospital surgical attendant, worn muted teal-green scrubs, optional separate cap and surgical mask, gloved hands, human anatomy, disquieting calm expression. Full body A-pose, riggable PBR game-ready mesh, no instruments fused into hands, no environment.

### H17 · Médico tentacular (variante modular)
- Código: `mkStaff(...,'tentdoc')`, atualmente junta um médico e quatro tentáculos procedurais. Reutilizar H13 ou H11 como host; novo módulo `doctor_tentacles_rigged.glb`.
- Quatro apêndices orgânicos escuros surgindo do dorso, assimétricos mas legíveis; tecido abre caminho sem excesso de detalhes. Preserve a contagem de quatro na referência do runtime; não confundir com Nhal'Veyr.
- Rig humano + quatro cadeias de 5–7 ossos independentes, base dorsal, pontas controláveis. Clipes: `Idle` (ondulação mínima), `Walk`, `Run`, `TentacleUnfurl`, `Lunge`, `TentacleReach`, `Capture`, `Recoil`, `TentacleFold`. Deslocamento real sempre comandado pelo jogo.
- **Prompt Meshy (EN):** Original realistic institutional horror doctor matching the supplied main psychiatrist, with exactly four distinct dark organic tentacles emerging from the back, each flexible, tapering and separate from normal arms. Full body and full tentacles visible, neutral A-pose with tentacles arranged apart for clean topology. No other limbs. PBR, separate rig-ready tentacle module if possible.

## 5. Criaturas

### C01 · Nhal'Veyr — O Grande Antigo
- Código: `old_one_vortex`; `assets/monsters/monstro_vortex_rigged.glb`; o atual usa bone exatamente `Portal` para o vórtice procedural. Não substituir esta integração por uma textura estática. Papel: The Calling, pântano, Finale, aparições e queda livre.
- **Aplicar a prancha aprovada:** entidade colossal de horror cósmico; massa inferior de tentáculos gelatinosos que sustentam o corpo; torso escuro esquelético/orgânico; cabeça é um vórtice roxo profundo (nenhum rosto central convencional); exatamente quatro braços serpenteantes com quatro cabeças humanoides nas extremidades (raiva, alegria perturbadora, desespero e apatia); olhos e bocas dentadas espalhados ao longo dos braços. Não adicionar membros, cabeças ou tentáculos superiores além do conceito aprovado. Tentáculos inferiores mantêm a silhueta original.
- A medida de cerca de 4 m é referência conceitual; o catálogo runtime hoje normaliza o asset para 14,5 unidades de altura, portanto escala de gameplay será calibrada separadamente. Não modificar colisões, câmera ou alcance. Portal e âncora no lugar preciso da cabeça.
- Materiais: pele escura úmida em variações violeta/cinza, rugosidade controlada, olhos e bocas legíveis, vórtice como mesh/âncora destacável sem emissivo bake. Evitar efeitos de partículas permanentes no modelo.
- Rig personalizado: Root/Body, eixo de torso, `Portal` (âncora isolada e escalável sem deformar corpo), quatro cadeias Arm01…Arm04 com 6–10 segmentos independentes cada, quatro Head01…Head04 com mandíbula/rotação independentes, cadeias nos tentáculos inferiores. Se possível controles de olhos simples. Entregar também arquivo Blender para rig complexo.
- Essenciais: `Idle` (presença e ondulação discreta, loop), `Pursue` (avanço corporal in-place), `Observe` (imóvel, quatro cabeças acompanham), `Reveal` (sem teleporte, postura já existente), `TentacleReach` (braços separados), `Capture` (ação única compatível com cutscene), `Recoil` (recolhimento), `Absorb` (pose/gesto de absorção abstrata). Extras: `HeadEmotions` (poses faciais distintas), `LowerTentacleLocomotion`, `Dormant`. Não bake câmera, mudança de cores, pista ou previsão de lado ocupado.
- **Prompt Meshy (EN):** faithfully reconstruct the supplied orthographic reference of Nhal'Veyr, an original colossal cosmic-horror entity. Lower body consists of gelatinous supporting tentacles; skeletal dark organic torso; central head is a purple vortex opening, never a normal face. Exactly four serpentine arms, each terminating in exactly one humanoid head embodying anger, joy, despair and apathy, respectively. Eyes and toothed mouths along the four arms. Preserve exactly the approved silhouettes, four arms, four emotional heads and lower tentacles; no extra heads or upper limbs. Full-body neutral spread reference pose, clean separate vortex anchor named Portal, watertight organic mesh and riggable separate appendages, dark desaturated PBR, no environmental effects or background.

### C02 · Cabeça tentacular
- Código: `tentacle_head`; `assets/monsters/tentacle_head_rigged.glb`, usada como componente alternativo do Antigo e aparições.
- Cabeça humanoide deformada no final de apêndice cônico/serpenteante, olhos anômalos, boca dentada, pele úmida escura; **usar a referência original da família do Antigo**. Sem criar Nhal'Veyr inteiro. Variantes emocionais opcionais após base.
- Rig: raiz do apêndice, 5–8 bones segmentados, Neck, Head, Jaw, olhos opcionais. Clipes: `Idle`, `Sway`, `Look`, `Reach`, `BitePose` (mandíbula sem deslocamento), `Recoil`, `Retract`.
- **Prompt Meshy (EN):** Original eldritch serpentine appendage ending in one uncanny humanoid head, matching the supplied Old One arm/head reference, tapered dark gelatinous organic material, disturbing asymmetry and readable eyes and mouth, isolated full tentacle from base to head, curved neutral pose, rig-friendly segmented mesh, no other body or scene.

### C03 · Stalker
- Código: `monster_stalker`; `assets/monsters/monstro_lowpoly.glb`; florestas, sonhos e Finale. Não é o Antigo.
- Criatura humanoide de pernas e braços longos, proporção deformada porém articulável, pele escura/pálida contrastando com olhos, torso estreito e postura encurvada. Silhueta reconhecível de longe; identidade do GLB atual precede detalhes novos.
- Rig humanoide ajustado, coluna, clavículas, dedos/garras, cabeça e mandíbula. Clipes: `Idle` (respiração), `Observe`, `Creep`/ `Walk`, `Pursue`/ `Run`, `Leap`/ `Jump`, `Land`, `Lunge`, `Feint`, `Recoil`, `Recover`. Clipes de ataque com preparação legível; root motion desligado.
- **Prompt Meshy (EN):** Original lurking humanoid horror creature matching supplied stalker concept, unnaturally long but articulated limbs, hunched narrow torso, dark desaturated organic skin with readable eyes, unsettling realistic anatomy. Strong silhouette from a distance, clean neutral pose, game-ready riggable PBR mesh, no extra limbs or environment.

### C04 · Sombra clínica (Ward Shadow)
- Código: `wardShadowGroup` em `src/entities.js`; modelo procedural de tronco alongado escuro, cabeça pálida e braços estendidos. Jacob, Shutter e sonhos.
- Aparição alta, quase humana, contorno de vestimenta clínica escura, braços desproporcionalmente longos, cabeça/máscara pálida sem expressão definida. Deve parecer ambígua, não caricata. Evitar brilho intenso: translucidez e névoa são do motor.
- Rig humanoide alongado com mãos e cabeça; pano opcional com 2–3 bones. Clipes: `Idle` (quase imóvel), `GlidePose` (pose sem deslocamento), `Pursue`, `Reach`, `HeadTilt`, `Recoil`, `DissolvePose` (efeito de dissolução feito pelo motor).
- **Prompt Meshy (EN):** Tall faceless clinical nightmare apparition, elongated dark coat-like silhouette, long reaching humanoid arms, pale unreadable mask-like head, muted black-grey fabric and subtle organic deformation. Realistic horror aesthetic, neutral A-pose, articulated humanoid skeleton, opaque PBR materials suitable for engine-controlled fade, no fog baked in.

### C05 · Aranha do pântano
- Código `mkSpider`; novo comportamento de III.2 em `src/game/swamp-spider.js` ([PR #54](https://github.com/gfidelisdev/horror-runner/pull/54)). Malha original procedural; integração futura.
- Aranha gigante de oito patas, abdômen e cefalotórax separados, articulações reconhecíveis, carapaça escura úmida, olhos agrupados, presas claras legíveis na neblina. Silhueta compacta em relação à faixa, sem asas ou membros extras. Fio de seda fica separado e é controlado pela engine.
- Rig: 8 cadeias de patas (coxa, fêmur, tíbia, ponta); cabeça/corpo, abdômen e par de quelíceras. Pose aberta de referência, pés coerentes. Clipes: `Observe` (pendurada, olhos/cabeça acompanham), `Lower` (patas ajustam na descida), `Strike` (abre patas e baixa presas), `Withdraw` (recolhe e sobe em pose), `Recoil`, `IdleHanging`, `Crawl` (loop para futuro).
- Importante: na Sprint 15 a ameaça decide uma vez e permanece na mesma faixa, a abertura vertical deve coincidir com a passagem agachada; a animação não altera a física do jogo. Não bake deslocamento vertical da teia nem animação de sumiço.
- **Prompt Meshy (EN):** Create a menacing realistic giant swamp spider for a 3D psychological horror runner. Exactly eight anatomically articulated legs, distinct cephalothorax and abdomen, wet charcoal chitin, clearly readable pale fangs and clustered small eyes. Compact silhouette with legs capable of folding close and opening for a strike; rig-ready neutral spread pose. Dark PBR game-ready mesh, no web or scenery, no added limbs.

### C06 · Serpente anômala
- Código `mkSnake`; geometria procedural segmentada. Versão normal e versão de duas cabeças opcional (o runtime tem variação com segunda cabeça).
- Serpente baixa de pântano, corpo sinuoso, escamas escuras oliva/cinza, cabeça reconhecível; variação anômala com cabeça extra na extremidade oposta, somente como job separado. Manter silhueta baixa e escorregadia.
- Rig 12–18 bones de corpo + cabeça/mandíbula; segunda cadeia/mandíbula independente na variante. Clipes: `IdleCoil`, `Slither` (loop in-place), `CrossPath` (sem translação root), `HeadRaise`, `Lunge`, `Recoil`.
- **Prompt Meshy (EN):** Realistic dark swamp serpent with low slender body, wet muted olive-charcoal scales, clear head silhouette, smooth elongated mesh optimized for a segmented spine rig. Neutral gently curved pose, PBR, no environment. For a separate variant only: a second uncanny head at the opposite end, not multiple extra heads.

### C07 · Querubim
- Código `mkCherub`/arte voo; Clouds (paraíso) e manifestações aéreas. Estética surreal angelical, não cômica.
- Ser pequeno suspenso, túnica pálida, halo discreto separado, duas asas emplumadas com silhueta larga e expressão estranhamente serena. Preferir aparência de estátua/espírito etéreo estilizado com anatomia convincente; sem nudez.
- Rig humanoide pequeno, 2 asas (ombro, meio, ponta), pescoço, cabeça, halo separado. Clipes: `Hover`, `WingFlap`, `Glide`, `HeadTrack`, `Turn`, `Startle`. Asa esqueleto independente do corpo.
- **Prompt Meshy (EN):** Uncanny ethereal cherub for a surreal dream flight sequence, modest pale robe over a small statue-like figure, calm unreadable expression, separate subtle halo, exactly two detailed feathered wings. Realistic sculptural anatomy, full body with wings unfolded for rigging, PBR, no background, no nudity, no cartoon styling.

### C08 · Querubim mimético
- Código: variante de `mkCherub`; asas escuras reveladas em transformação. Base C07 com geometria de asas membranosas e material, não um alerta sempre visível.
- Mesmo corpo, rosto e pose inicial de C07, sem diferença perceptível antes da manifestação; variante escura com duas asas membranosas e expressão sutilmente inquietante. Rig compatível.
- Clipes: todos C07, mais `MimicReveal` (mudança de postura e abrir asas), `MimicHover`, `MimicLunge`, `Recoil`. A troca de geometria/material deve ser comandada pelo motor.
- **Prompt Meshy (EN):** Create the uncanny mimic variant of the supplied cherub while retaining exactly the base face, robe, body and silhouette in its dormant form. Supply a separate pair of dark membranous wings, matching wing attachment points and skeleton of the feathered wings, for an engine-controlled reveal. Neutral pose, PBR, no scene.

### C09 · Imp alado
- Código `mkImp`; Clouds e Finale. Diferente de querubim.
- Criatura pequena e perturbadora, corpo orgânico compactamente humanoide, pele vermelho-escuro/carvão, dois chifres e duas asas membranosas, olhos legíveis, mãos com garras discretas. Deve ser ameaçadora sem parecer mascote.
- Rig humanoide reduzido, duas asas com 3–5 bones, mandíbula/olhos. Clipes: `Hover`, `WingFlap` (normal), `WingFlapFast` (perseguição), `Glide`, `Dive`, `Lunge`, `Recoil`, `Turn`. Sem root motion, conservar caixa de colisão e deslocamento atuais.
- **Prompt Meshy (EN):** Original small flying imp creature for a surreal psychological horror game, compact distorted humanoid body, dark reddish charcoal skin, two small horns, exactly two membranous bat-like wings, readable unsettling eyes and subtle claws. Realistic organic materials, neutral rigging pose with wings spread, optimized game PBR mesh, not cute, no scene.

### C10 · Mão colossal de contenção
- Código `mkOrderlyHand`, obstáculo procedural; opcional na evolução das fases de pesadelo. É asset isolado, não personagem inteiro.
- Mão e antebraço gigantes, pele pálida/cinza, manga clínica no punho, cinco dedos anatômicos com juntas visíveis, pose neutra aberta. O efeito de escala é controlado pelo jogo.
- Rig dedos (3 falanges), polegar, punho e antebraço. Clipes: `IdleOpen`, `Reach`, `Close`, `GrabPose`, `Release`, `Withdraw`.
- **Prompt Meshy (EN):** A giant uncanny realistic human hand and partial forearm, five anatomically correct articulated fingers, pale desaturated skin, worn clinical sleeve at wrist, open neutral pose, isolated game-ready mesh with rig-friendly finger topology, PBR, no entire character or background.

## 6. Animações — convenções e integração

| Grupo | Loop sugerido | One-shot sugerido |
|---|---|---|
| Locomoção | Idle, Walk, Run, Sprint, Slide/DuckRun | WalkToRun, RunToWalk, Jump, Land, Stumble, GetUp, Death |
| Ação do inimigo | Observe, Pursue, Patrol, Hover, Crawl | Lunge, Capture, Punch, Recoil, Release, Recover |
| Horror/creaturas | Sway, WardShadowIdle, WingFlap, Slither | Reveal, MimicReveal, TentacleReach, Withdraw |
| Água / queda | SwimFrontCrawl, SwimUnderwater, SwimIdle, Freefall | Tumble, Brace, WaterRecovery |
| Hospital | Hold, BedStruggle (quando em loop) | BedLean, BedAssist, Struggle, Capture, Release |

Os loops de corrida devem ter passada anatômica, joelho flexionado, balanço dos braços coerente e trajetórias limpas; evitar pernas rígidas ou personagem deslizando. Para crouch-run, use corrida efetivamente agachada, não uma pose de escorregar. Jump/land devem ter antecipação, trajetória em pose relativa e absorção; a engine controla altura real. Para ataques, manter antecipação, compromisso, ação, recuperação; não inserir mudança de alvo em clipe. Nunca usar uma animação de morrer como fallback para tropeçar.

**Sugestão de entregáveis:** `H08_police_a_v01.glb`, `H08_police_a_rig.fbx`, `H08_police_a_Run.fbx` etc.; pasta de referências, capturas front/side/back, arquivo `clips.md` enumerando nome, FPS, duração, loop/one-shot, origem/licença. Não enviar arquivos de modelos protegidos de terceiros sem autorização.

Pontos de integração:

- **Catálogo ativo:** `src/config.js` (`ASSET_DEFS`), `src/assets.js` (carregamento/clone/animação), `src/entities.js` (personagens e obstáculos), `src/game/animation.js` (contrato de clipes, aliases e skeleton).
- **Cenas:** `src/freefall.js`, `src/flight.js`, `src/ending.js`, `src/track/finale*.js`. Manifesto alternativo de modelos em `assets/models/manifest.json` não substitui automaticamente o catálogo ativo.
- **Verificação:** `node scripts/inspect-rigs.cjs` (consultar uso do script); `node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals`; `node --test tests/*.test.cjs`; `node scripts/build-pages.cjs` e smoke browser correspondente. Conferir o clipe após exportação e antes de sobrescrever um recurso. Para GLB, inspeção extra em Blender ou glTF validator.
- **Escala:** `ASSET_DEFS` contém valores de altura/largura de normalização; não são alturas humanas realistas de referência. Não reproduzir valores como metros anatômicos.
- **Compatibilidade:** prevenir arte carregada tardiamente causando pop-in ou alteração de colisão. O Meshy pode entregar rig ou clipes diferentes do nome esperado; mapear aliases/retarget numa branch de integração, não editar a semântica de gameplay.
- **Roadmap:** [ROADMAP-E-HANDOFF.md](ROADMAP-E-HANDOFF.md). Este documento não altera as responsabilidades das Sprints 15 e 16. A aplicação dos modelos deve ocorrer em trabalhos independentes, com teste comparativo e autorização para integrar.

## 7. Controle de produção

| ID | Geração | Rig | Animação | GLB aprovado | Integração/PR |
|---|---|---|---|---|---|
| H01 | A definir | — | — | — | — |
| H02 | A definir | — | — | — | — |
| H03 | A definir | — | — | — | — |
| H04 | A definir | — | — | — | — |
| H05 | A definir | — | — | — | — |
| H06 | A definir | — | — | — | — |
| H07 | A definir | — | — | — | — |
| H08 | A definir | — | — | — | — |
| H09 | A definir | — | — | — | — |
| H10 | A definir | — | — | — | — |
| H11 | A definir | — | — | — | — |
| H12 | A definir | — | — | — | — |
| H13 | A definir | — | — | — | — |
| H14 | A definir | — | — | — | — |
| H15 | A definir | — | — | — | — |
| H16 | A definir | — | — | — | — |
| H17 | A definir | — | — | — | — |
| C01 | A definir | — | — | — | — |
| C02 | A definir | — | — | — | — |
| C03 | A definir | — | — | — | — |
| C04 | A definir | — | — | — | — |
| C05 | A definir | — | — | — | — |
| C06 | A definir | — | — | — | — |
| C07 | A definir | — | — | — | — |
| C08 | A definir | — | — | — | — |
| C09 | A definir | — | — | — | — |
| C10 | A definir | — | — | — | — |

**Notas de atualização:** registrar aqui os assets gerados um a um, seus arquivos de origem, movimentos disponíveis, lacunas e PRs de integração. As aparências não verificáveis a partir do código são propostas de direção artística; a referência aprovada pelo usuário prevalece. Não foram inspecionadas visualmente todas as malhas binárias nem verificados seus clipes internos para criar este catálogo.

### C01 · Integração da malha Meshy — 02/01/2027
- Origem fornecida pelo autor do jogo: `assets/monsters/Meshy_AI_Nhal_Veyr_o_Devorador_das_Quatro_Faces_20270102_texture_remesh_tri_leve.glb`; mantida sem alterações. Licença: asset fornecido pelo proprietário do projeto, termos de geração Meshy não verificados independentemente.
- Substituto ativo: `assets/monsters/nhal_veyr_meshy_rigged.glb`; o antigo `monstro_vortex_rigged.glb` permanece como fallback automático em erro/timeout de carregamento. Mesmo identificador `old_one_vortex` e âncora isolada `Portal`, sem alterar colisões, progressão ou física.
- Malha triangular de 3.000 faces, um material PBR, três mapas 512×512; 64 joints com até quatro influências normalizadas por vértice. Quatro cadeias de braços com cabeças/mandíbulas, oito cadeias inferiores, torso e âncora de vórtice sem pesos. Clipes in-place: Idle, Pursue, Capture (ligados ao controlador existente); Observe, TentacleReach, Recoil (disponíveis para uso futuro). Sem IK, morphs faciais ou controle individual de olhos; pesos por distância ajustados ao remesh e não a uma topologia de animação facial.
- A altura em repouso é 9,66 unidades, aproximando a altura efetiva do antigo limitada pela largura; a nova silhueta é mais estreita (7,58 unidades). O FBX/BLEND não é necessário para importar o rig GLB no Blender. O original e o script de geração são preservados.
- Reprodução opcional em ambiente com Node e Python/NumPy: instalar (`npm install --no-save --no-package-lock @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer@1.3.0 sharp@0.35.6`), executar `node scripts/decode-nhal-veyr.mjs assets/monsters/Meshy_AI_Nhal_Veyr_o_Devorador_das_Quatro_Faces_20270102_texture_remesh_tri_leve.glb /tmp/nhal-decoded.glb` e `python scripts/rig-nhal-veyr.py /tmp/nhal-decoded.glb assets/monsters/nhal_veyr_meshy_rigged.glb`. A descompactação elimina dependência de Meshopt/WebP; mapa normal exportado em PNG e demais em JPEG qualidade 94; UVs e número de faces preservados.
