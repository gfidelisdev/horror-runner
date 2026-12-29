# Sprint 9 — Environmental Overhaul / Ato I.1

## Intenção
A rua é um lugar reconhecível, não uma pista decorada com objetos soltos. Capítulo diurno, sem acrescentar monstros, mudanças de física ou efeitos de pavor. Gradual fechamento por uso do solo e arquitetura, culminando no funil da Sprint 5 e no muro sem saída.

## Implementação
- Quatro zonas por distância física (0–25% residencial, 25–50% comercial, 50–72% uso misto e >72% serviço). Lotes coerentes com casa, casa geminada, jardim, mercado, escritório, oficina e garagem; escala e paleta variam por lado e posição. Fachadas com profundidade, telhados, peitoris, caixilhos, cortinas, portões, jardins, calhas, portas, chaminés, vitrines, letreiros discretos e veículos estacionados. Placas originais genéricas.
- Paleta procedural original, com texturas de 256² e UV proporcional às dimensões físicas, bump/roughness, sinais de desgaste. Guias, sarjetas, pátios e calçadas seguem as amostras reais da geometria da pista; os pisos foram alterados apenas visualmente. Sombras de contato suaves agrupadas por segmento, oclusão sugerida por cores, não shadow maps caros. Céu diurno nublado procedural, cúpula única com gradiente e textura de nuvens pré-calculada, mantendo a cor de horizonte e progressão de névoa atuais. Luz diurna e arco de atmosfera existentes preservados.
- Lotes conservadores, com limite lateral e reserva do acesso das bifurcações. Lotes de curvas têm largura reduzida. Beco conserva as seções 3→2→1 e paredes contínuas; material novo, cobertura, volumes atrás das paredes, chaminés, equipamentos e muro final com reboco/alvenaria, molduras e grelha.
- Malhas estáticas agrupadas por material/segmento; frustum culling, recursos descartáveis sob o sistema existente. Paleta compartilhada protegida e criada sob demanda. Não há novos downloads, modelos externos, novas fontes de luz dinâmica ou pós-processamento. A escolha de lotes e detalhes tem PRNG próprio (não chama rnd/Math.random); a inicialização interna do Three.js ainda usa UUIDs aleatórios, portanto não se promete a mesma sequência procedural de semente entre versões.
- Escopo: apenas `ch1_alley` procedural. Outros capítulos, editor, mapas personalizados e free-roam mantêm seus renderizadores. O caminho de renderização anterior foi preservado como fixture de comparação automatizada; não há opção nova na interface.

## Validação
- Testes de escopo, progressão, determinismo e 600 layouts, mais toda a suíte anterior.
- Smoke do Pages: imagens antes/depois de quatro trechos com câmera/luz/personagem e pista idênticos; verificação de vértices reais abaixo da altura do personagem fora da área de circulação em 20 trechos, isolamento da cúpula de céu, orçamento de lotes/malhas e descarte de recursos. São fixtures de visualização, não uma partida integral.
- Continuidade do funil, colisões e matriz da Sprint 8, rigs, build e efeitos visuais de sprints anteriores continuam exigidos.
- Próxima iteração deverá calibrar arte, materiais, escala visual e FPS em dispositivos reais com o retorno do mantenedor. A Sprint 9 não substitui o design completo de todos os biomas nem introduz iluminação volumétrica ou real-time shadows.
