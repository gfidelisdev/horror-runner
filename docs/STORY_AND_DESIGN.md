# The Old One Hunts — Documento de História & Game Design

## 1. Visão Geral e Premissa
**The Old One Hunts** evolui de um endless runner de horror para uma **campanha narrativa linear em 5 Atos (9 Capítulos)** sobre trauma, vingança, internação, ocultismo e dissolução total da mente.

### Pilar Narrativo: O Narrador Não Confiável
Desde a internação no Ato II, o jogo mantém uma **ambiguidade deliberada**:
- Os maus-tratos no instituto (contenção violenta, sedação excessiva, corredores que se contorcem, médicos com rostos distorcidos) são **abusos reais** de uma instituição cruel, ou são uma **extrapolação paranoica** de procedimentos clínicos normais filtrada pela mente traumatizada do protagonista?
- Essa dúvida sustenta o terror psicológico até o Ato IV, quando o pacto ocultista rompe a fronteira entre delírio e realidade — e o preço cobrado torna o debate irrelevante.

---

## 2. Estrutura da Campanha (5 Atos · 9 Capítulos)

### Ato I — A Queda (Adolescência)
1. **Capítulo 1: Os Agressores (`alley` — Fuga Impotente)** *(Implementado)*
   - **Contexto:** O protagonista, ainda adolescente, foge **em plena luz do dia** (céu claro, sem tempestade) por becos, cercas e ruas do bairro perseguido por um grupo de agressores — mostrando que o perigo existe mesmo em um dia comum, não apenas ao cair da noite.
   - **Mecânica:** Runner de fuga clássico. O jogador corre em direção à saída ao final do percurso.
   - **Virada / Cutscene Final:** Mesmo cruzando a linha de chegada ("ponto seguro"), o beco termina em um muro sem saída. Passos cercam os dois lados. *Falsa vitória: ele não escapa.*

2. **Capítulo 2: A Vingança (`revenge` — Inversão: Caça)**
   - **Contexto:** Tomado pelo trauma e pela raiva, o protagonista retorna armado para acertar contas com os agressores.
   - **Mecânica:** **Inversão do runner.** Em vez de fugir de algo atrás, ele corre **atrás** dos agressores à frente. A barra de progresso mede a aproximação do alvo; obstáculos atrasam sua corrida; ao alcançar distância de tiro/alcance, realiza a vingança.
   - **Cutscene:** Momento seco, fragmentado por flashes e som abafado de batimento cardíaco — sem glorificação, apenas o peso irreversível do ato.

3. **Capítulo 3: Sirenes (`sirens` — Fuga da Cena)**
   - **Contexto:** Logo após a vingança, ele tenta fugir do local pelas ruas noturnas enquanto viaturas fecham o cerco.
   - **Mecânica:** Runner de alta velocidade com flashes alternados em vermelho e azul na neblina (evolução de `bgFlash`), bloqueios policiais e desvios de emergência.
   - **Cutscene Final:** Mesmo completando o trajeto, ele é interceptado e capturado pelas autoridades.

---

### Ato II — O Instituto (Anos Perdidos)
- **Cutscene de Internação:** Ainda adolescente, é internado compulsoriamente em uma instituição psiquiátrica. Montagem de passagem de anos: portas de ferro, dosagens, contenção.
- **Ambiguidade:** As vozes e gestos dos médicos alternam entre frases clínicas frias e ameaças distorcidas; flashes visuais sugerem tanto abuso físico quanto alucinação induzida por medicação.

4. **Capítulo 4: Pesadelos Medicados (`sedated` — Delírio Clínico)**
   - **Contexto:** Fases curtas e opressivas dentro dos pesadelos recorrentes enquanto está fortemente medicado.
   - **Mecânica:** Distorção sensorial — FOV oscilando, paleta ácida/lavada, obstáculos que mudam de forma ou somem perto do jogador, silhuetas dos agressores fundidas com jalecos médicos.

---

### Ato III — O Retorno & O Ocultismo (Vida Adulta) *(Implementado)*
- **Fase III.1 — O Chamado (`act3_1_calling` — 3.0 km):**
  - Começa como uma caminhada tranquila em uma rua da cidade em plena luz do dia, sem nenhum perigo nos primeiros `350 m`.
  - Aos poucos surgem obstáculos, a velocidade aumenta, o cenário muda para a floresta com chuva (`1.000 m`) e depois para um **pântano sombrio e noturno** (`2.000 m`), culminando no encontro com o **Grande Antigo** (`3.000 m`).
- **Fase III.2 — Fuga pelo Pântano até a Madhouse (`act3_2_swamp_escape` — 3.2 km):**
  - Ele foge do Grande Antigo pelo pântano noturno (`0–1.800 m`), que gradualmente se transforma em uma **estrada rural enevoada** (`1.800–3.200 m`), terminando às portas da Madhouse, onde é capturado por enfermeiros e médicos loucos.

---

### Ato IV — A Fuga da Madhouse & O Final Cíclico *(Implementado)*
- **Ala Interna → Twisted Wing → Courtyard** (`Madhouse I` → `Twisted Wing` → `Courtyard`)
- **Final: A Floresta Sem Fim (`act4_finale` — 5.0 km):**
  - A maior e mais difícil fase do jogo. Se perder, é consumido pelo Grande Antigo.
  - Se completar os `5 km`, o último quilômetro (`4.000–5.000 m`) volta à estrada rural enevoada e termina **novamente nos portões da Madhouse**.
  - **Final do Jogo (`ending_bed` + `game_ending`):** Cena final mostrando o protagonista preso a uma cama hospitalar em camisa de força sob tratamento de choque e médicos ao redor — não há mais mente para escapar. *Sofrimento sem fim.*

---

## 3. Arquitetura Modular do Projeto

Para suportar a expansão da campanha sem manter tudo em um único arquivo monolítico, o projeto é organizado em módulos claros sob `src/` e `styles/`:

- `index.html` — Shell HTML, HUD, overlay de campanha/seleção livre, container de cutscenes e carregamento ordenado dos scripts.
- `styles/main.css` — Estilos do HUD, vinheta, overlay de título, botões de campanha/capítulos e tela de cutscenes.
- `src/config.js` — Constantes globais (`LANES`, `TL`, `N_SUB`), catálogo `ASSET_DEFS` (incluindo os novos modelos `mad_doctor_2` e `mad_doctor_heavy`) e definições de níveis (`LVC`: Capítulo 1 + os 4 cenários clássicos existentes).
- `src/state.js` — Estado compartilhado (`HR`), inicialização do Three.js (`WebGLRenderer`, `Scene`, `PerspectiveCamera`, iluminação, materiais, geometrias compartilhadas), `weird()` e `applyLevel()`.
- `src/assets.js` — Carregamento de modelos GLB/DRACO (com fallback em `assets-data.js`) e helpers `cloneAsset` / `pickAsset`.
- `src/audio.js` — Síntese procedural via Web Audio API (`audio()`, `thump()`).
- `src/scenery.js` — Construtores de cenário por bioma: `alleyProp` (Cap. 1), `scenery` (Floresta), `ward` (Madhouse), `yardProp` (Courtyard).
- `src/track.js` — Geração procedural de segmentos (`makeSeg`, `buildSegMesh`, `nextSegType`, `spawnNextFrom`, `ensureTrackAhead`, `initTrack`).
- `src/entities.js` — Jogador (`P`), Perseguidor adaptativo (`D`: silhuetas de agressores no Cap. 1 vs. Entidade/Old One nos demais) e obstáculos (`mkBully`, `mkTrash`, `mkFence`, `mkStaff`, `mkRoot`, `mkStone`, `mkArch`, `mkBush`, `mkSpider`, `mkSnake`).
- `src/cutscenes.js` — Sistema leve de cutscenes narrativas (overlay tipográfico + efeitos de câmera/vinheta + callbacks de transição).
- `src/main.js` — Loop principal (`update`, `loop`), fluxo (`reset`, `start`, `hurt`, `die`, `win`), controles (teclado + touch) e ligação com a UI.
