# Sprint 5 — Horror vertical slice + correção de animação

## Feedback de playtest
- O salto anterior mantinha uma pose muito estática. A nova sobreposição orienta coxa e canela no espaço do personagem, com perna dianteira e traseira distintas, escolhidas na impulsão, e transição para aterrissagem.
- Abaixar em movimento não utiliza mais o clipe parado. A passada continua com o mesmo clipe e fase; somente a cadeia da coluna/cabeça inclina para a frente.
- Nenhum ajuste de gravidade, colisão, duração do abaixar ou velocidade. Reutilizam-se os GLBs atuais, sem novo mocap/FBX.
- O smoke test avalia os quatro modelos reais: movimento dos joelhos enquanto abaixado, altura da cabeça, invariância da pose das pernas ao inclinar a coluna, separação das pernas no ápice e extensão do pé durante o voo.

## Direção de tensão
- Piloto nas fases ch1_alley (Ato I, beco) e act4_1_ward (Ato IV, ala).
- Diretor de apresentação com calma, presságio, pressão, alívio e clímax; limiar, tempo mínimo e interpolação evitam oscilações.
- Vinheta adicional limitada a 0,10 e ganho do áudio existente entre 0,85 e 1,12. Sem novo flash, tremor, música, inimigo ou barra. As configurações de redução de movimento/flashes desligam a vinheta adicional; o áudio obedece ao volume/mute existente. Mensagens breves de ambiente são localizadas e aparecem uma vez por tipo e tentativa. Pausa, menus e modos especiais não exibem mensagens.
- `horrorDirectorStats()` é diagnóstico local, sem envio de dados.

## Fragmentos
- A seleção segue os atos informados nas pistas; fragmento 5 pode vir dos atos II ou III.
- Recompensas de bifurcações sobrepostas são reservadas e preservadas no checkpoint, sem duplicar fragmentos ou reescrever saves anteriores.
- O modo clássico não oferece fragmentos exclusivos da campanha.

## Aceitação manual
1. Correr, pular repetidamente: joelho dianteiro e traseiro claramente distintos, perna estende antes do contato e passada se recupera.
2. Abaixar durante movimento: cabeça e tronco curvam para a frente, ambas as pernas continuam alternando; repetir com cada forma.
3. Testar Ato I.1 e IV.1 com presságio/pressão/alívio, pausar e retomar; repetir com redução de movimento/flashes e áudio mudo.
4. Encontrar fragmentos dos atos correspondentes, confirmar o inventário e testar checkpoint após bifurcações próximas.
5. Avaliação estética final depende de playtest humano; a CI mede geometria real do esqueleto, não a percepção de naturalidade.
