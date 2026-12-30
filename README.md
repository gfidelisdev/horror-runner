# The Old One Hunts — Horror Runner

Jogo 3D de terror psicológico para navegador, com corrida em faixas, campanha narrativa, cenários procedurais e modos especiais de movimento. O nome do repositório é **horror-runner**; o título exibido no jogo é **The Old One Hunts**.

[**Jogar no navegador**](https://gfidelisdev.github.io/horror-runner/) · [Repositório](https://github.com/gfidelisdev/horror-runner) · [GitHub Actions](https://github.com/gfidelisdev/horror-runner/actions) · [Guia para IAs e artistas 3D](AI_INSTRUCTIONS.md)

## Visão do projeto

O jogo acompanha um protagonista em diferentes momentos da vida, passando de ambientes urbanos aparentemente comuns a pesadelos institucionais e manifestações sobrenaturais. O terror deve surgir da atmosfera, da perseguição, da vulnerabilidade e da transformação progressiva dos ambientes. A narrativa trabalha com percepção pouco confiável, sem pretensão de representar clinicamente condições de saúde mental.

O projeto começou como um endless runner e evoluiu para uma campanha de percursos definidos por distância, com corridas avulsas, cenas narrativas, editor de fases e modos de queda livre, natação, voo e movimentação livre.

### Recursos presentes

- Campanha em quatro atos no menu atual e seleção independente de cenários clássicos.
- Pistas procedurais com bifurcações, curvas, obstáculos, marcos ambientais e transições entre biomas.
- Pavor, itens de recuperação, perseguições, arrancadas de curta duração e modificadores narrativos.
- Câmera em primeira/terceira pessoa, teclado, controles por gestos de toque e gamepad.
- Interface em português brasileiro e inglês; configurações de qualidade gráfica, sensibilidade, áudio e conforto sensorial.
- Modelos GLB com animações esqueléticas, carregamento seletivo dos assets e alternativas quando disponíveis.
- Editor local de níveis 3D, gerenciamento/exportação de mapas e testes automatizados de regressão e renderização.

## Jogar

A versão pública está disponível em [GitHub Pages](https://gfidelisdev.github.io/horror-runner/). É necessário um navegador moderno com WebGL e conexão para baixar os scripts externos e recursos. Em aparelhos modestos, experimente a qualidade gráfica mais baixa ou automática. Use a opção **Como jogar** para conhecer os controles e iniciar o tutorial.

| Ação (modo corrida) | Teclado | Toque / controle |
| --- | --- | --- |
| Trocar de faixa | ← / → ou A / D | Gestos horizontais / direcional ou analógico |
| Pular | ↑, W ou Espaço | Gesto para cima / A |
| Deslizar | ↓ ou S | Gesto para baixo / B |
| Escolher bifurcação | Q / E ou Del / PgDn | Botões de bifurcação / LB / RB |
| Arrancada (quando disponível) | Shift | Botão Arrancada / LT ou L3 |
| Alternar câmera | V | Botão de câmera |
| Silenciar | M | Botão de som |
| Pausar | Esc | Menu de pausa / Start |

Modos especiais têm suas próprias regras: queda livre e natação usam WASD/setas; na água, segure W, ↑, Espaço ou toque para subir. No voo, use WASD/setas ou arraste no toque. O modo livre alternativo de Sirenes tem controles 3D próprios. Consulte as indicações de cada fase; não presuma que todos os comandos da corrida funcionem nos modos especiais.

## Campanha e seleção de fases

A tabela reflete as entradas de campanha do menu e os IDs do catálogo atual em [src/config.js](src/config.js), não versões anteriores da história. Distâncias são metas configuradas, não tempos estimados nem garantia de que todos os percursos especiais se comportem como corrida linear.

| Ato | Fase | ID | Meta |
| --- | --- | --- | --- |
| I — A Queda | Os Valentões | `ch1_alley` | 1,8 km |
| I | Rumo à Escola | `ch2_to_school` | 2 km |
| I | Sirenes | `ch3_police_escape` | 3 km |
| II — Pesadelos Medicados | Queda Livre | `act2_0_freefall` | Modo especial (config. 2,4 km) |
| II | Sedação Pesada | `act2_1_jacob` | 2,2 km |
| II | Vidro Fosco | `act2_2_shutter` | 2,2 km |
| II | Caminhada nas Nuvens | `act2_3_clouds` | 2 km |
| II | Rachaduras | `act2_4_cracks` | 2,5 km |
| III — O Retorno | O Chamado | `act3_1_calling` | 3 km |
| III | Do Pântano ao Hospício | `act3_2_swamp_escape` | 3,2 km |
| IV — Fuga do Hospício e Final | Hospício I | `ward` | 3 km |
| IV | Ala Distorcida | `twisted` | 3,5 km |
| IV | Pátio | `courtyard` | 4 km |
| IV | Final — Ermo Sem Fim | `act4_finale` | 5 km |

**Cenários clássicos:** Ermo (`woods`), Os Valentões, Rumo à Escola, Sirenes, Vidro Fosco, O Chamado, Hospício I, Ala Distorcida e Pátio. São corridas avulsas acessíveis pelo menu, distintas do fluxo de campanha. Há ainda o modo extra de fuga livre (`ch3_police_escape_freeroam`) e ferramentas/fases personalizadas no ambiente local. Nem toda entrada do catálogo representa uma fase exclusiva: algumas são reutilizadas em diferentes menus.

O documento [STORY_AND_DESIGN.md](docs/STORY_AND_DESIGN.md) e os arquivos de sprint preservam a evolução criativa. Podem conter conceitos ou nomes históricos; para verificar a implementação efetiva, consulte o menu, a localização, o catálogo e os testes atuais.

## Executar localmente

### Pré-requisitos

- Git.
- Node.js 20 (mesma versão da CI atual) e npm para ferramentas opcionais de teste.
- Navegador moderno com aceleração gráfica/WebGL.
- Blender ou outra ferramenta de modelagem apenas para trabalho com assets.

```sh
git clone https://github.com/gfidelisdev/horror-runner.git
cd horror-runner
node server.js
```

| Endereço padrão | Uso |
| --- | --- |
| http://localhost:8080/ | Jogo |
| http://localhost:8080/level-editor | Editor 3D |
| http://localhost:8080/manage-levels | Gerenciamento/exportação de fases |

A porta pode ser alterada por meio da variável de ambiente `PORT` (ex.: `PORT=8081 node server.js` em shell POSIX). Não há etapa obrigatória de npm install para iniciar o servidor ou executar os testes unitários; o runtime do jogo usa scripts Three.js r128, GLTFLoader, DRACOLoader e SkeletonUtils carregados pelo manifesto HTML. Não abra diretamente via `file://`, pois o carregamento de recursos pode falhar.

O servidor local é uma ferramenta de desenvolvimento: expõe operações de gravação, upload e remoção de mapas sem autenticação. Não o publique na internet nem em rede não confiável sem proteger essas rotas e restringir a escuta. A publicação estática do Pages não inclui as APIs Node nem o editor.

### Versão estática (GitHub Pages)

```sh
node scripts/build-pages.cjs
```

O resultado é criado em `dist/` e inclui HTML, estilos, scripts e assets do jogo, com recursos exclusivos de desenvolvimento removidos. O script valida o catálogo de modelos e o manifesto de scripts. A pasta de saída é recriada a cada build; não edite nela. O workflow [deploy-pages.yml](.github/workflows/deploy-pages.yml) publica a versão estática ao receber push nas branches principais configuradas; branches de trabalho não devem publicar deliberadamente sem aprovação.

## Arquitetura e organização

JavaScript clássico, sem bundler obrigatório. O navegador inicia [index.html](index.html); o manifesto `game-script-manifest` define a ordem de carregamento, e [src/bootstrap.js](src/bootstrap.js) carrega os scripts sequencialmente, apresenta falhas e libera o menu após inicialização. Alterar essa ordem ou introduzir variáveis globais exige atenção às dependências existentes.

| Caminho | Responsabilidade |
| --- | --- |
| [index.html](index.html), [styles/main.css](styles/main.css) | Shell, HUD, menus, diálogos e apresentação |
| [src/config.js](src/config.js) | Catálogo `ASSET_DEFS`, níveis `LVC`, faixas, biomas e parâmetros |
| [src/state.js](src/state.js), [src/textures.js](src/textures.js) | Estado compartilhado, cena, materiais e texturas |
| [src/assets.js](src/assets.js), [src/model-loader.js](src/model-loader.js) | Catálogo, streaming, clonagem de GLB, normalização e caminho complementar baseado em manifesto |
| [src/game/animation.js](src/game/animation.js) | Contrato e controlador de animação de atores, clips e poses |
| [src/entities.js](src/entities.js) | Jogador, perseguidores, obstáculos, integração de modelos e cenas de conclusão |
| [src/track.js](src/track.js), [src/track/](src/track/) | Grafo de pistas, geometria, geração de segmentos, biomas, marcos e arte específica dos atos |
| [src/scenery.js](src/scenery.js) | Fábricas de decoração dos biomas |
| [src/main.js](src/main.js), [src/game/](src/game/) | Loop, fluxo de corrida, inputs, pacing, terror, recursos e qualidade |
| [src/freefall.js](src/freefall.js), [src/flight.js](src/flight.js) | Modos especiais de queda/natação e voo |
| [src/ending.js](src/ending.js), [src/cutscenes.js](src/cutscenes.js) | Cenas narrativas e finais |
| [src/i18n.js](src/i18n.js), [src/audio.js](src/audio.js) | Traduções e áudio procedural |
| [server.js](server.js), [server/](server/) | Servidor HTTP local, APIs e persistência JSON de edição |
| [level-editor.html](level-editor.html), [src/editor.js](src/editor.js), [manage-levels.html](manage-levels.html), [src/exporter.js](src/exporter.js) | Ferramentas locais de criação/gerenciamento de fases |
| [assets/](assets/) | Modelos 3D, texturas, vídeos, mapas e demais recursos |
| [scripts/](scripts/), [tests/](tests/) | Build estático, validação de GLB, regressões e fixtures de navegador |

Veja também [ARCHITECTURE.md](ARCHITECTURE.md) para um mapa técnico complementar e [AGENTS.md](AGENTS.md) para a orientação de navegação via Trail.

### Invariantes importantes para desenvolvimento

- O movimento, colisões, hitboxes, distâncias, progressão e regras da corrida pertencem à simulação; a malha visual não redefine esses valores.
- A arte procedural deve manter a pista e as bifurcações livres, respeitar as transições e não introduzir colisores somente por decoração.
- Efeitos visuais e sonoros devem respeitar configurações de conforto e legibilidade dos obstáculos.
- Cada ator animado deve possuir seu próprio estado de animação; movimentos procedurais não podem acumular rotações sobre poses anteriores.
- Respeite a ordem de inicialização e as dependências entre scripts; preserve as alternativas de carregamento e descarte de recursos.
- Diferencie fluxo de campanha, corridas clássicas, editor, mapas personalizados e modos especiais antes de alterar uma regra compartilhada.
- Mantenha PT-BR e EN-US coerentes nas alterações de interface.

## Assets e personagens

A direção visual atual favorece ambientes de terror atmosférico com materiais envelhecidos, iluminação coerente e formas reconhecíveis. **A prioridade artística apontada pelo mantenedor é reduzir a disparidade visual dos personagens em relação aos cenários**, sem perder personalidade, silhueta ou compatibilidade técnica.

Modelos ativos da campanha são catalogados em `ASSET_DEFS` (caminho, altura-alvo e largura máxima). O loader principal normaliza escala, centraliza o modelo e faz o alinhamento ao chão. As dimensões do catálogo são unidades de jogo, não alturas humanas reais de referência artística.

- `assets/pessoas/`: variantes do protagonista, agressores e arquivos originais/refinados.
- `assets/hospital-medic/`: equipe e figuras da instituição, além de props clínicos.
- `assets/monsters/`: entidades sobrenaturais.
- `assets/models/manifest.json`: mecanismo complementar baseado em papéis; não substitui automaticamente o catálogo principal.
- `blender/` e `fbx/`: arquivos de trabalho/importação versionados, consulte referências antes de mover arquivos.

Para gerar personagens com Tripo, Meshy ou ferramentas equivalentes, siga o [guia de IA e pipeline 3D](AI_INSTRUCTIONS.md), que contém briefings por família, prompts, restrições de rig e critérios de aceitação. O [guia GLB existente](assets/models/README.md) é uma referência complementar; verifique a implementação atual antes de adotar qualquer instrução antiga.

Não substitua arquivos originais de rig nem altere catálogos sem conferir os consumidores e os testes de equivalência. Não presuma licença de modelos ou imagens pela simples presença no GitHub; antes de publicar novos assets, registre origem, autor, licença e permissões aplicáveis. Se não houver comprovação de direitos, mantenha o material fora da versão pública.

## Testes e validação

Execute da raiz do repositório:

```sh
node --test tests/*.test.cjs
node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals
node scripts/build-pages.cjs
```

A validação dos quatro protagonistas refinados confere geometria, pesos, juntas, normais, UV de normal map, clips e equivalência com os rigs originais. Seu contrato específico não deve ser confundido com um orçamento universal de novos modelos.

Para smoke tests de navegador com as versões usadas pela CI atual:

```sh
npm install --no-save --no-package-lock playwright@1.51.1 three@0.128.0
npx playwright install chromium
node scripts/smoke-pages.cjs startup
node scripts/smoke-pages.cjs actors
node scripts/smoke-pages.cjs act-one
node scripts/smoke-pages.cjs classics
```

Em Linux, o workflow usa `npx playwright install --with-deps chromium` para instalar também dependências de sistema. Execute as suítes individualmente para isolar falhas; o workflow atual agrupa as suítes em sete jobs de navegador:

| Grupo | Suítes |
| --- | --- |
| Core | startup, alley, actors, calling, pacing |
| Cenários | urban, madhouse, wilderness |
| Ato I | act-one, classics |
| Arte do Hospício | madhouse-art |
| Arte de O Chamado | calling-art |
| Vidro Fosco | shutter |
| Pesadelos | dreams |

A CI também verifica os rigs e o build de Pages em um job separado. Evidências visuais são salvas em `artifacts/playtest/` nos testes correspondentes. Consulte [ci.yml](.github/workflows/ci.yml) para o procedimento exato; screenshots e métricas não substituem revisão humana da aparência, sobretudo em dispositivos móveis.

## Como contribuir

1. Consulte o escopo pedido, o README, [AGENTS.md](AGENTS.md) e [AI_INSTRUCTIONS.md](AI_INSTRUCTIONS.md).
2. Trabalhe em uma branch dedicada, criada a partir da versão principal adequada. Não faça alterações paralelas sem relação com a tarefa.
3. Modifique a fonte, não o build. Preserve assets originais, histórico, nomes de IDs e compatibilidade com os catálogos.
4. Faça os testes relevantes; compare antes/depois, especialmente quando o trabalho for visual.
5. Documente arquivos alterados, testes realmente executados, limitações, novas dependências e riscos. Não faça merge nem deploy sem autorização.

## Documentação adicional

- [Instruções para IA, Tripo, Meshy e integração de personagens](AI_INSTRUCTIONS.md)
- [Mapa técnico e Trail para agentes](AGENTS.md)
- [Arquitetura](ARCHITECTURE.md)
- [História e design (documento evolutivo)](docs/STORY_AND_DESIGN.md)
- [Pipeline de GLB](assets/models/README.md)
- [Sprint 6 — mecânica e animação](docs/SPRINT-6.md)
- [Sprint 11 — ambientes naturais](docs/SPRINT-11.md)
- [Sprint 12 — pesadelos](docs/SPRINT-12.md)

Projeto em desenvolvimento. Recursos, escopo de campanha e diretrizes artísticas podem mudar. Consulte o código, o histórico de commits e os testes como fonte de verdade para a versão em que estiver trabalhando.
