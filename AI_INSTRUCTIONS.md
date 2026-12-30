# Instruções para IAs, direção de arte e pipeline de personagens 3D

**Projeto:** The Old One Hunts (horror-runner)  
**Objetivo prioritário:** aproximar visualmente os personagens e entidades dos ambientes já desenvolvidos, mantendo a identidade do jogo, a legibilidade em movimento e a compatibilidade com a simulação e as animações atuais.

Este documento é um briefing persistente para assistentes de programação, artistas, geradores 3D como Tripo/Meshy e revisores humanos. Ele não autoriza alterações por conta própria: o escopo da tarefa e as decisões do mantenedor prevalecem. As metas artísticas abaixo são propostas de trabalho e aceitação, não uma afirmação de que os modelos atuais já as satisfazem.

## 1. Comece aqui — contexto obrigatório

Para qualquer IA com acesso ao repositório:

1. Leia [README.md](README.md), [AGENTS.md](AGENTS.md) e este guia. Consulte [ARCHITECTURE.md](ARCHITECTURE.md) para entender os limites dos módulos.
2. Respeite as orientações de Trail em AGENTS.md: use `trail map`, `trail ask "<pergunta>" --source` e os spans indicados, quando o índice e a ferramenta estiverem disponíveis. Caso não estejam, registre essa limitação e examine os arquivos mínimos necessários; não invente resultados do índice.
3. Identifique a branch, commit de referência, capítulo afetado e modelo realmente carregado. Consulte `src/config.js` (ASSET_DEFS e LVC), o loader, os consumidores do asset e testes.
4. Separe intenção e implementação: [história/design](docs/STORY_AND_DESIGN.md), sprints e o [guia GLB](assets/models/README.md) incluem referências históricas; em caso de divergência, confirme o menu e o código vigente.
5. Proponha um plano pequeno com resultados verificáveis. Não refatore tudo, altere gameplay, mude a biblioteca gráfica, adicione dependências ou recrie a narrativa para resolver uma questão visual.
6. Trabalhe em branch dedicada; preserve arquivos originais e alterações de outras pessoas. Não publique, faça merge ou envie recursos privados para serviços externos sem autorização.

Este arquivo complementa AGENTS.md, não substitui suas instruções nem as do mantenedor. IAs de geração de modelos normalmente não leem o GitHub: forneça-lhes o briefing de arte, um prompt específico e as referências visuais autorizadas. Não envie código, credenciais ou o repositório inteiro a um gerador 3D.

## 2. Direção visual: o que precisa convergir

### Linguagem artística

O jogo combina arquitetura urbana degradada, ambientes institucionais, paisagens naturais sombrias e pesadelos de terror psicológico. A meta é **realismo estilizado contido**: anatomia e materiais críveis, detalhe suficiente para a distância de câmera, geometria otimizada, desgaste plausível e uma silhueta que funcione tanto à luz do dia quanto na penumbra. Não buscamos fotorealismo de cinema nem personagens caricatos.

- Humanidade antes de exotismo: proporções naturais, mãos e pés plausíveis, pescoço e ombros coerentes, rosto definido sem parecer plástico. Adolescentes devem ser reconhecíveis pela idade e proporções adequadas, sem sexualização.
- Roupas comuns com caimento convincente: tecidos foscos, costuras, dobras visíveis nos pontos de flexão, marcas sutis do uso e perda de cor. Evite roupa com aparência de brinquedo, armadura fantástica ou excesso de acessórios.
- Paleta: tons naturais e terrosos, cinzas frios, marrom, azul apagado, vermelho profundo em pequenos acentos e contrastes de luz/sombra. Preserve cores e padrões identificadores dos modelos existentes. Não aplique um filtro cinza uniforme a todos os materiais.
- O desgaste deve contar história, não esconder defeitos: pele e tecido possuem respostas diferentes à luz; sujeira localizada e variações de roughness são preferíveis a ruído exagerado, brilho molhado generalizado ou manchas pretas aleatórias.
- Em áreas de hospital, use linguagem visual clínica envelhecida, tecidos funcionais e sobriedade. A distorção sobrenatural é reservada às manifestações do pesadelo; evite sugerir que doença mental por si só torna alguém monstruoso.
- Entidades sobrenaturais admitem anatomia impossível, mas precisam de massas principais claras, tentáculos ou apêndices com hierarquia visual e coerência de materiais. Evite clichês adicionados sem relação com a silhueta original.
- Mantenha personagens identificáveis a distância e em corrida. Não escureça tudo a ponto de se fundirem com o cenário; o ambiente, não uma textura com luz embutida, deve determinar a iluminação.

### Referências por família de ambiente

| Ambiente | Harmonização desejada | Conferência |
| --- | --- | --- |
| Ato I — ruas, escola e aproximação da tempestade | Humanos plausíveis, roupas cotidianas, tecidos e pele compatíveis com pedra, asfalto e tijolo envelhecidos | Luz do dia e transição para noite; silhueta dos perseguidores |
| Ato II — instituição, costa e sonhos | Tons clínicos frios, roupa e pele naturais; distorção somente quando a narrativa pede | Névoa, iluminação forte/fraca, natação ou voo quando aplicável |
| Ato III — cidade, floresta e pântano | Mesmo protagonista adulto, maior contraste contra vegetação e estrada; entidade orgânica claramente legível | Luz neutra, chuva, mata, escuridão e transição de biomas |
| Ato IV — Hospício e Ermo | Continuidade visual do protagonista, figuras clínicas e ameaça sobrenatural com materiais coerentes | Corredores estreitos, pátio, névoa e planos de cena próximos |

Use capturas reais de uma versão identificada do jogo, incluindo a câmera de corrida e um close do modelo original. Elas são a referência primária; uma bela imagem gerada em estúdio não comprova compatibilidade dentro do jogo. As sprints [11](docs/SPRINT-11.md) e [12](docs/SPRINT-12.md) descrevem parte importante da arte dos ambientes.

### O que evitar em todos os modelos

- Cabeças enormes, membros muito finos, proporções de chibi, olhos de desenho animado ou super-heróis musculosos.
- Low poly caricato com faces triangulares grosseiras e grandes blocos de cor; low poly otimizado com superfícies suaves é aceitável.
- Pele excessivamente encerada, materiais plásticos, metal em roupa comum, brilho especular uniforme, iluminação/sombra pintada no albedo.
- Texturas com logotipos, texto ilegível, marcas, marcas-d'água ou emblemas sem autorização.
- Acessórios soltos sem rig, geometria duplicada, costuras abertas, mãos fundidas, dentes/tessituras faciais excessivos, pés sem sola ou objetos atravessando a malha.
- Copiar rosto de pessoa real, personagem protegido ou asset de outro jogo. Trabalhe com identidade original do projeto e referências autorizadas.

## 3. Inventário ativo e ordem de trabalho sugerida

O catálogo de verdade para os atores abaixo é [src/config.js](src/config.js), em ASSET_DEFS. Altura e largura são parâmetros de normalização no mundo do jogo, não uma especificação de altura humana para o gerador. Confirme novamente os valores no commit em que trabalhar.

| Prioridade sugerida | Chave | Arquivo ativo (sob assets/) | Altura-alvo / largura máx. |
| --- | --- | --- | --- |
| P1 | mc_boy | pessoas/main_char_boy_refined.glb | 2,28 / 1,30 |
| P1 | mc_adult | pessoas/main_char_refined.glb | 2,41 / 1,37 |
| P1 | mc_hat | pessoas/main_char_hat_refined.glb | 2,50 / 1,37 |
| P1 | mc_straitjacket | pessoas/main_char_straitjacket_refined.glb | 2,41 / 1,37 |
| P2 | delinquent_teen | pessoas/delinquent_teen_chain_rigged.glb | 2,41 / 1,43 |
| P2 | bully_malachai | pessoas/bully_malachai.glb | 2,58 / 1,93 |
| P3 | mad_doctor_v2 | hospital-medic/mad_psychiatrist_lowpoly_v2_rigged.glb | 2,73 / 1,76 |
| P3 | mad_doctor | hospital-medic/psychotic_psychiatrist_lowpoly.glb | 2,67 / 1,69 |
| P3 | mad_doctor_2 | hospital-medic/mad_psychiatrist_lowpoly.glb | 2,67 / 1,69 |
| P3 | mad_doctor_heavy | hospital-medic/heavy_psychotic_psychiatrist_lowpoly.glb | 2,80 / 1,89 |
| P3 | monster_nurse | hospital-medic/monster_nurse_rigged.glb | 2,60 / 1,63 |
| P3 | surgeon | hospital-medic/surgeon_rigged.glb | 2,67 / 1,69 |
| P4 | monster_stalker | monsters/monstro_lowpoly.glb | 2,70 / 1,98 |
| P4 | tentacle_head | monsters/tentacle_head_rigged.glb | 2,40 / 2,20 |
| P4 | old_one_vortex | monsters/monstro_vortex_rigged.glb | 14,50 / 11,50 |

**Ordem recomendada:** primeiro estabelecer uma referência comum para o protagonista e aprovar um piloto adulto ou adolescente, só então derivar as quatro variantes. O jogador aparece repetidamente e precisa apresentar continuidade de rosto, estrutura corporal, roupas e gestos entre os atos. Depois harmonizar os perseguidores humanos, a equipe institucional e, por último, as entidades. O mantenedor pode mudar essa ordem.

### Cuidados particulares

- `mc_boy`: adolescente, proporções de idade apropriadas; preserve os sinais reconhecíveis da versão atual (incluindo o tecido xadrez vermelho/azul-marinho usado como referência para as mangas procedurais na natação). Avalie idade, rosto, roupa, pernas e amplitude de movimento.
- `mc_adult`: o mesmo protagonista em fase adulta; maturidade na estrutura facial, postura e desgaste de roupas, sem transformar em outra pessoa. Use referências atuais para definir cabelo e vestuário.
- `mc_hat`: mesma identidade adulta com o chapéu existente; mantenha formato, cobertura e leitura do rosto. Confira câmera e interferência do chapéu.
- `mc_straitjacket`: mesma identidade adulta com a roupa de contenção já prevista no jogo, preservando a lógica das poses e cenas. Não modele membros fundidos ao tronco: confirme como o rig e as animações controlam a roupa.
- Agressores: distinguir os dois modelos pelo porte, silhueta e figurino existentes, sem exageros caricatos. Verifique animações de perseguição e cutscene. Não adicione acessórios sem confirmar sua função/correlação.
- Médicos, enfermeira e cirurgião: preserve papéis, roupas, proporções, silhuetas e diferenças entre variantes; mostre desgaste com cuidado. Não substitua todos pelo mesmo mesh recolorido.
- Entidades: compare membros, apêndices, silhueta, escala relativa e vínculo com efeitos existentes. Preserve rig não humano e pontos de ancoragem; não aplique automaticamente esqueleto humano ao Grande Antigo.

## 4. Briefing copiável para Tripo, Meshy ou outro gerador 3D

Use os prompts como ponto de partida. Os controles, planos, formatos disponíveis, qualidade de rig e licenças de saída variam por serviço e versão: confirme na ferramenta atual. Não presuma que gerar um mesh implica gerar um esqueleto ou animações válidas. Prefira imagem-para-3D com turnarounds originais autorizados quando precisar conservar identidade e vestuário. Se a ferramenta só aceitar texto, forneça uma descrição específica por modelo. Não gere quatro variantes independentes sem uma referência facial e corporal comum.

### Prompt mestre (inglês, para anexar ao briefing específico)

> Original full-body game character for The Old One Hunts, a grounded atmospheric psychological horror game. Realistic human proportions and restrained semi-realistic game art, plausible anatomy, natural facial structure, believable hands and feet, subtle fabric seams and folds, matte skin and worn clothing. Muted natural colors with readable silhouettes and restrained material variation, matching aged brick, stone, asphalt, forest and institutional environments. Single isolated character, neutral symmetric A-pose (or T-pose matching the target rig), arms clear of the torso, legs slightly separated, feet flat, no scene, no pedestal, no props unless explicitly requested. Neutral lighting reference; base color without baked cast shadows. Clean deformation-friendly surface, UV-ready, game-ready low-to-mid poly geometry, PBR-compatible base color, roughness and normal detail, suitable for skinning and embedded GLB export. Respect the supplied identity and clothing references; do not invent logos or change signature features.

### Variantes de prompt (combine somente a linha do papel escolhido com o prompt mestre)

| Papel | Adendo em inglês |
| --- | --- |
| Protagonista adolescente | Original teenage protagonist, age-appropriate realistic build, ordinary slightly worn everyday clothing; retain the supplied face, hairstyle and red/navy plaid sleeve reference. Vulnerable but grounded, not cartoonish or idealized. |
| Protagonista adulto | The same original protagonist several years older: preserve recognizable facial landmarks, hair identity and proportions adapted to adulthood; preserve the current outfit reference. Subtle signs of fatigue, natural expression. |
| Adulto de chapéu | Derive directly from the approved adult model, same face and body, retain the original hat silhouette and outfit shown in reference; hat must not hide the entire face. |
| Adulto com roupa de contenção | Derive from the approved adult model, retain facial identity and original institutional garment; worn matte cloth, separate deformable limbs and believable fabric tension. Neutral pose compatible with subsequent rigging. |
| Agressor humano | Ordinary believable teenage/young adult pursuer based on the supplied original model, distinct silhouette, plausible everyday worn clothing, natural anatomy, no invented insignia. Keep any accessories specified by the reference separate and riggable. |
| Médico | Original institutional medical figure, distinguish the supplied variant by body shape and facial features, aged matte coat or clinical clothing based on the reference, subtle cloth wear, grounded human anatomy. |
| Enfermeira / cirurgião | Original institutional staff figure, retain role-specific silhouette and supplied garments, aged functional textiles, believable anatomy. Add unnatural features only if present in the approved nightmare reference. |
| Entidade sobrenatural | Original non-human cosmic horror creature based on the supplied game mesh silhouette. Preserve limb/tentacle count and recognizable macro forms, coherent organic surface, restrained color variations; riggable appendages with deliberate joint regions, no background or pedestal. |

**Negative prompt (se suportado; caso contrário, converta em exclusões no prompt principal):**

> cartoon, chibi, oversized head, huge eyes, anime, toy plastic, glossy latex, superhero armor, exaggerated musculature, oversaturated colors, global black noise, baked lighting, baked shadows, painted highlights, logos, watermark, extra fingers, fused hands, merged legs, duplicate limbs, missing feet, broken topology, floating accessories, background, diorama, pedestal, copied franchise character.

### Pacote de referência para a IA de geração

- Identificador do papel e da branch/commit; não inclua informações privadas.
- De 3 a 4 vistas do modelo original (frente, costas, perfil, 3/4) quando disponíveis: pose neutra, iluminação consistente.
- Close de rosto, cabelo, mãos, roupa e padrões relevantes; escala relativa apenas como referência.
- Pelo menos uma captura do personagem dentro da fase e uma dos ambientes onde aparece.
- Se houver variante aprovada, use a mesma referência de identidade e materiais; prefira ferramentas que permitam editar a geometria existente.
- Defina antes de gerar a pose de repouso, esqueleto de destino, limite de geometria e material. Se houver limitações no serviço, peça uma malha de referência para retopologia manual, não uma substituição direta.

Gere poucas opções controladas: por exemplo, uma versão de referência fiel, uma levemente mais detalhada e uma alternativa de materiais. Compare em iluminação neutra e na cena real antes de encomendar as próximas.

## 5. Contrato técnico para GLB e animação

### Formato e orçamento propostos para novos personagens

| Aspecto | Alvo inicial / orientação |
| --- | --- |
| Formato | glTF 2.0 binário (.glb), texturas incorporadas; sem URLs externas de textura |
| Geometria humana | ~10–16 mil triângulos como primeiro alvo; teto inicial sugerido de 25 mil, sujeito a medição e aprovação |
| Texturas | Começar em 1024×1024 por conjunto; aumentar somente por ganho visual comprovado |
| Materiais | Poucos slots (preferir 1–3 por humano), PBR metallic/roughness; pele e tecido não metálicos |
| Arquivo | Alvo pragmático de 1–3 MB para humano, incluindo texturas/clips quando aplicável; exceções justificadas por métricas |
| Rig | Esqueleto apropriado ao papel; pesos normalizados, até 4 influências por vértice como alvo; bind pose e hierarquia documentadas |
| Orientação | Y para cima no glTF; verifique frente no jogo e pivô/apoio ao chão; não compense orientação com alteração na física |
| Movimento | Clipes sem deslocamento horizontal indevido do root, ciclos de locomoção naturais e transições suaves |
| Compatibilidade | Three.js r128, GLTFLoader/DRACOLoader existentes; valide qualquer extensão glTF antes de usar |

O orçamento acima é proposta, não limite implementado genericamente. Entidades grandes e modelos de close podem precisar de outro orçamento; medir custo no dispositivo. Evite texturas enormes para detalhe invisível. Normal maps são preferíveis a polígonos decorativos excessivos. O runtime atual possui DRACOLoader; não presuma suporte automático a Meshopt, KTX2 ou outras extensões sem habilitar e testar o decoder. Não altere a stack para acomodar uma exportação sem aprovação.

**Importante:** os atuais quatro arquivos `main_char*_refined.glb` têm um contrato próprio: [validate-refined-meshes.cjs](scripts/validate-refined-meshes.cjs) espera entre 10 e 16 mil triângulos, quatro vezes a malha original, preservação da hierarquia/transformações, joints, bind matrices, canais e keyframes, clips Walk/Idle e normal map de tecido. Um modelo gerado do zero normalmente não satisfará isso. Preserve os originais/derivados. Uma substituição de rig exige migração explícita e testes apropriados autorizados; nunca afrouxe o teste para fingir sucesso.

### Contrato dos loaders

1. `ASSET_DEFS` em [src/config.js](src/config.js) mapeia a chave para `[url, targetH, maxW]`.
2. `readCatalogAsset` em [src/assets.js](src/assets.js) carrega GLB, calcula bounds, aplica escala uniforme limitada por altura e largura/profundidade, centraliza X/Z e posiciona a base em Y=0. Um acessório gigante pode reduzir o personagem inteiro — revise a silhueta e bounds.
3. `cloneAsset` utiliza SkeletonUtils quando disponível e associa o controlador de animação quando solicitado pelo consumidor. Cada instância precisa de seu estado independente.
4. O plano de assets por nível e a fila de carregamento evitam baixar tudo indiscriminadamente. Preserve a estratégia e o refresh de entidades; não force pré-carregamento integral.
5. [src/model-loader.js](src/model-loader.js) e [assets/models/manifest.json](assets/models/manifest.json) são um caminho complementar. Verifique o consumidor do papel; alterar somente esse manifesto pode não trocar um modelo de campanha.
6. [scripts/build-pages.cjs](scripts/build-pages.cjs) valida a existência e o tamanho não nulo dos caminhos do catálogo; isso não verifica rostos, rig ou a qualidade visual.

### Animações e nomes

A fonte de verdade para estados e aliases é `ACTOR_CLIPS`, em [src/game/animation.js](src/game/animation.js). Exemplos de nomes que resolvem pelo contrato atual:

| Estado lógico | Nomes de exemplo | Uso |
| --- | --- | --- |
| idle | Idle, Breathing Idle | Parado |
| walk | Walk, Walking | Caminhada |
| run | Run, Running, Fast Run | Corrida |
| sprint | Sprint, Sprinting | Arrancada |
| jump | Jump, Running Jump | Salto |
| land | Land, Landing | Aterrissagem |
| slide | Slide, Crouch, Running Slide | Deslizar/abaixar |
| stumble | Stumble, Hit Reaction | Tropeço |
| death | Death, Dying | Cena de derrota |
| pursue | Pursue, Chase, Attack | Perseguição |
| capture | Capture, Grab, Lunge | Captura |

Nem todo ator precisa de todos os clips; confirme os estados realmente requisitados e overrides. Os estados jump, land, stumble, death e capture têm tratamento de execução única no controlador. Evite confundir nomes como Running Jump com Run. Para humanos, confirme compatibilidade com os nomes canônicos do esqueleto (Hips, Spine, Spine1, Spine2, Neck, Head, braços, antebraços, mãos, pernas, pés e ombros; prefixos compatíveis como mixamorig podem ser reconhecidos). Para criaturas, cheque clips e bones do rig original.

A simulação é dona do deslocamento no mundo. O mixer anima uma pose limpa; camadas procedurais complementam a pose sem acúmulo. Não faça root motion competir com a posição simulada. O controlador possui alternativas para clips ausentes, mas ausência de clip não é aprovação de qualidade. Verifique run, sprint, jump e land, slide, tropeço, derrota, pausa, retry, transição de câmera e cenas relevantes; para inimigos, pursue/capture ou clips próprios.

## 6. Pipeline de trabalho — geração até integração

1. **Inventário e baseline:** identifique a chave, arquivo, rig, material e clips usando o modelo efetivamente carregado. Capture screenshots antes em condições reproduzíveis (capítulo, distância, câmera, configuração gráfica, luz/seed quando disponível). Registre triângulos, materiais, texturas, tamanho e métricas de quadro.
2. **Briefing:** prepare turnarounds autorizados, defina identidade e silhueta, selecione apenas um papel piloto, copie os prompts relevantes e anote os parâmetros usados. Confirme condições de uso e licença de saída com o serviço.
3. **Geração:** use Tripo/Meshy para produzir candidatos, não para sobrescrever imediatamente o asset ativo. Guarde exportação original e arquivos de edição em área de trabalho; se o serviço não oferecer GLB/rig adequado, importe em Blender e converta após revisão.
4. **Inspeção no Blender ou ferramenta equivalente:** confira anatomia, superfície, normais, UV, materiais, artefatos, mãos e pés; remova fundo, pedestal, câmeras/luzes de estúdio e duplicatas desnecessárias. Use pose compatível, preserve rostos e texturas da referência.
5. **Retopologia / rig:** ajuste loops de deformação em ombros, cotovelos, quadris, joelhos e mãos; teste a malha em poses extremas. Preferencialmente transfira pesos ao rig aprovado ou faça retargeting validado. Não renomeie ossos, altere bind pose ou apague clips sem mapear consumidores. Se o rig não for compatível, trate como tarefa separada.
6. **Materiais:** compare sob luz frontal neutra, luz lateral e ambiente real. Corrija normal maps invertidos, saturação, roughness e metallic. Inspecione costuras e compressão. Não use albedo com sombra de estúdio para simular volume.
7. **Exportação:** exporte GLB com mesh, armature e clips pertinentes, texturas incorporadas, sem objetos inúteis. Antes de comprimir, mantenha uma cópia não destrutiva. Reimporte o GLB para confirmar dimensões, pose, nomes e texturas.
8. **Integração em branch:** use nome versionado (por exemplo, `assets/pessoas/main_char_adult_candidate_v01.glb`, apenas ilustrativo). Preserve arquivos existentes; altere somente o apontamento aprovado e consumidores indispensáveis. Não comite exportações gigantes, renders intermediários ou dependências de teste sem necessidade.
9. **Teste:** execute a regressão, valide assets e compare o antes/depois usando a mesma cena. Verifique carregamento progressivo, estado de animação, first-person, third-person, cutscenes, modos especiais e aparelhos modestos. Registre resultados reais e screenshots; não declare FPS ou ganho visual não medidos.
10. **Revisão humana:** entregue o resultado com dados, limitações e instrução de reversão. Integre outras variantes apenas após aprovação do piloto. Faça merge/deploy somente se autorizado.

### Diagnóstico rápido

| Sintoma | Checar antes de alterar lógica |
| --- | --- |
| Modelo minúsculo, flutuando ou enterrado | Bounds, objetos ocultos/soltos, pivô, escala, transformações e parâmetros targetH/maxW |
| De costas ou andando lateralmente | Orientação de origem, wrapper e yaw do consumidor; confira frontal/lateral antes de mexer em trajetória |
| T-pose durante corrida | Presença e nome dos clips, tracks, hierarquia e binding; controlador/refresh após carregar |
| Malha esticada ou explosiva | Weights, índices de joints, inverse bind matrices, transforms não finitos, retarget |
| Pé deslizando, salto duplo | Root motion, cadência do clip, retarget e camada procedural existente |
| Visual plástico ou escuro demais | Metallic/roughness, normal, albedo sem luz pintada, exposição real, contraste da silhueta |
| Quedas de FPS | Triângulos por instância, draw calls, texturas, materiais, custo de skinning/mixers e alocações; não reduza qualidade às cegas |
| Funciona localmente, falha no Pages | Caminhos relativos, capitalização exata, texturas embutidas, extensão e decoder disponíveis, build estático |

## 7. Verificação e critérios de aceitação

A aprovação de arte requer comparação humana além dos testes de código.

### Comandos de referência (da raiz)

```sh
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
npm install --no-save --no-package-lock playwright@1.51.1 three@0.128.0
npx playwright install chromium
node scripts/smoke-pages.cjs startup
node scripts/smoke-pages.cjs actors
node scripts/smoke-pages.cjs act-one
node scripts/smoke-pages.cjs dreams
```

Execute também as suítes apropriadas ao capítulo: `alley`, `calling`, `madhouse`, `madhouse-art`, `calling-art`, `shutter`, `wilderness`, `urban`, `classics`, `pacing`. Veja as suítes e requisitos da [CI](.github/workflows/ci.yml), incluindo as dependências de sistema do Chromium. Não altere CI ou testes apenas para obter status verde.

### Checklist do asset

- [ ] Aprovação visual comparativa no jogo, não apenas no preview do gerador.
- [ ] Identidade, idade, roupas, cor e silhueta coerentes com referência e variantes.
- [ ] GLB abre corretamente e está no caminho utilizado pelo catálogo.
- [ ] Bounds previsíveis; pé/apoio ao chão; orientação correta; animável sem partes soltas.
- [ ] Vetores, normais, pesos, matrizes e animações válidos; sem deformações, clipping grave ou materiais faltantes.
- [ ] Clipes/poses conferidos para estados realmente usados; root motion não altera a simulação; instâncias independentes.
- [ ] Câmeras, pausas, retries, transições, fallback e cutscenes não quebrados.
- [ ] Recurso não entra na pista ou muda hitboxes, regras, pacing ou gatilhos apenas por mudança visual.
- [ ] Métricas antes/depois (triângulos, bytes, texturas, draw calls, tempo de quadro/FPS quando mensurável) registradas. Teste em qualidade baixa e alta/automática; sem prometer taxa de quadros em hardware não testado.
- [ ] Direitos e procedência comprovados; materiais originais preservados; integração reversível.
- [ ] Testes automatizados pertinentes e build executados, resultados registrados; qualquer teste não executado explicitamente informado.

### Entrega sugerida por candidato

```text
Papel / ASSET_DEFS:
Branch / commit de referência:
Modelo original e candidato:
Ferramenta, data, referência autorizada e prompt:
Licença / permissões / autor:
Pose, rig, joints e clips:
Triângulos / bytes / texturas / materiais:
Mudanças no código (se autorizadas):
Capturas antes/depois (cena, distância, luz, câmera, qualidade):
Testes executados e resultados:
Métricas medidas e hardware:
Problemas conhecidos / testes não realizados:
Como reverter:
Decisão pendente do mantenedor:
```

Para revisão por IA de código, informe também quais arquivos foram inspecionados, motivos de cada mudança, riscos aos módulos dependentes e qualquer suposição. Para IA de geração, entregue o GLB original, referências e descrição técnica; não declare que um modelo tem rig funcional sem inspeção.

## 8. Guardrails para colaboração

- Não remova scripts, checkpoints, cenas, testes, editor, traduções ou assets anteriores para simplificar uma tarefa.
- Não mude o nome de uma chave de asset, ID de capítulo, controles, valores de física, hitboxes ou sistema de progresso sem pedido explícito e análise de impacto.
- Não faça commits de segredos, tokens, cookies, renders desnecessários ou arquivos de origem de terceiros sem direito de distribuição. Não confunda repositório público com licença livre.
- Não altere a configuração de implantação por uma tarefa artística; o GitHub Pages é estático e não hospeda as APIs de edição.
- Não faça chamadas a Tripo/Meshy pagas, upload de referências privadas, download de assets proprietários ou publicação sem os consentimentos necessários.
- Mantenha arte original, escopo pequeno e alterações revisáveis; reporte claramente o que foi feito e o que continua aberto.

**Próximo passo recomendado:** selecionar um único protagonista piloto (mc_boy ou mc_adult, conforme decisão do mantenedor), capturar referência fiel dentro do jogo, produzir candidatos sob este briefing, aprovar a estética e somente após isso integrar/retargetar. O objetivo não é gerar a maior quantidade de modelos possível; é estabelecer consistência visual sem criar uma nova dívida técnica.
