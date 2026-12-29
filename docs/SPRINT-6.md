# Sprint 6 — horror vertical slice, arrancadas e corrida curvada

## Mecânica de arrancada (runner em faixas)

- Teclado: pressione **Shift**; controle: **LT ou L3**; toque: botão **Arrancada**. RT continua reservado à arma quando seu capítulo a possui. Não é necessário manter o botão apertado.
- Duração máxima de 2,4s; acréscimo ao alvo de velocidade de 20%, limitado a +3,5 m/s; aceleração e desaceleração mantêm a interpolação existente.
- Aumenta o pavor existente em até 0,095/s, com recuperação natural de 0,03/s (além das outras fontes de recuperação). Uma arrancada completa em condições neutras acrescenta ~15,6 pontos percentuais líquidos de pavor. A contribuição da arrancada nunca reduz pavor nem causa morte sozinha (teto 94%). Não pode ser iniciada com pavor >=78%.
- Recuperação de 4,5s após terminar. Abaixar, sofrer penalidades de velocidade ou tropeçar, pausar e perder foco interrompem a arrancada. Apenas início em solo. Reset/checkpoint limpam o estado. Não interfere no salto em andamento, na velocidade de voo, na queda livre ou no sprint com fôlego do free-roam policial.
- Botão localizado PT/EN com indicação de aceleração, recuperação, indisponibilidade e pavor alto. O custo usa o pavor já existente, sem novo medidor. Ajustar duração, velocidade e risco após playtest.

## Corrida curvada

Tronco inclinado aproximadamente 65–73°, não horizontal. Pelve baixa moderadamente (8,5% do comprimento das pernas). Cada perna recebe uma correção apenas em torno do eixo lateral fixo no espaço do personagem, com solução geométrica sagital de joelho voltado para a frente; preserva a trajetória do tornozelo e a orientação do pé. Não há recomputação de eixo de flexão lateral a cada frame. Mantém a passada do clipe original, sem alterar física nem hitbox.

## Horror

A Sprint 5 antecipou o piloto de apresentação nos Atos I.1 e IV.1, além de fragmentos por ato. Nesta Sprint 6, o diretor também atua em II.2 (Shutter Island) e III.1 (The Calling): presságios localizados, transição gradual de ambiente em função da distância física e do pavor, pequeno ganho/diminuição de áudio conforme a fase, alteração sutil de iluminação e névoa. Preserva os 350m iniciais tranquilos de III.1 e seu ciclo de chuva/bioma; mantém efeitos de conforto e sem novo flash, inimigo ou som. Não modifica a dificuldade dos capítulos.

## Aceitação

- Testar Shift/toque/LT/L3, recuperação, pavor alto, pausa, colisão, reinício e modos especiais. Comparação de velocidade e pavor no loop real.
- Testar o crouch durante corrida normal e troca de pose: flexão moderada, joelho estável, pé seguindo passada; smoke mede quatro rigs reais e guarda prancha de poses.
- Conferir II.2/III.1 e conforto sensorial. Testes determinísticos de fase, recuperação e progressão física. A revisão da naturalidade da animação e do balanceamento continua dependente do playtest humano.
