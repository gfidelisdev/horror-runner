# Sprint 5 — revisão do beco e da locomoção (r3)

- Beco final: fachadas de alvenaria, reboco, garagem, pedra, madeira e serviço, com alturas e larguras distintas, janelas, portas, persianas, remendos, tubulações e iluminação assimétrica. As fachadas acompanham a largura progressivamente menor e a decoração permanece fora das pistas. Os detalhes repetidos usam instâncias por material. O gerador visual é determinístico e independente do RNG do trajeto.
- Salto: salto atlético original para a frente, com joelho dianteiro liderando, perna traseira dobrada para trás no plano sagital, braços acompanhando o impulso e recuperação para a corrida. Interpolação cúbica contínua entre poses, sem abertura lateral da perna traseira. Não utiliza animações de outros jogos.
- Corrida curvada: mantém integralmente o ciclo original das pernas e os quadris; a cabeça e o tronco abaixam por flexão da coluna. Remove o IK que recalculava a posição do joelho e criava instabilidade. A altura visual vem da curvatura do tronco, não do deslocamento da pelve. Física, obstáculos e colisões inalterados.

## Validação
- Testes de regressão de continuidade das poses, anatomia sagital, distribuição determinística das fachadas.
- Smoke test do build real: verifica os quadris, joelhos e pés em 32 quadros de corrida curvada em cada personagem, preservação das orientações locais dos ossos, geometria do salto, retomada da corrida, progressão do beco e atmosfera.
- O workflow arquiva uma imagem do beco e uma prancha do protagonista em corrida, corrida curvada e quatro fases do salto. O artefato serve à revisão visual; não é uma publicação no Pages.
