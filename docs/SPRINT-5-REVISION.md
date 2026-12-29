# Sprint 5 — revisão do playtest

## Animação
- Corrida abaixada: flexão em cadeia da coluna quase horizontal, pelve mais baixa e correção de cinemática inversa das pernas pelos alvos de pé do ciclo de caminhada/corrida. O ciclo não é congelado; o controle de animação conserva a fase.
- Salto baseado na sequência de corrida com barreiras: joelho líder sobe, pé líder se estende, perna traseira abre lateralmente com joelho flexionado e retorna à frente; tronco e braços acompanham e há recuperação para a passada.
- A mudança é visual; velocidade, gravidade e hitboxes não foram alteradas.

## Capítulo 1: beco
A distância do placar podia ganhar bônus de anéis. A condição de término usada pelo gerador permitia criar um `haven` genérico antes dos trechos temáticos. Nesta revisão, a distância física de geração e o estado do trecho anterior garantem a sequência de 3 → 2 → 1 faixa → parede final, mesmo após um bônus ou uma escolha tardia de rota. As duas paredes laterais e o piso estreitam de forma contínua entre as larguras; cabos, pilastras, tubulação e iluminação alta são cenografia fora da área de colisão.

O Ato I.1 agora passa de um dia aberto para um ambiente mais fechado, frio e nebuloso conforme o percurso físico se aproxima do beco. A iluminação difusa e a cor de fundo mudam de maneira gradual, com um acréscimo limitado à névoa. Não há flash, tremor ou nova penalidade; as opções de conforto atenuam a camada de apresentação. Nenhuma mudança foi feita nas demais rotas de geração.

## Personagens
Derivados das malhas GLB originais (mantidas no repositório), usando subdivisão com costuras e materiais preservados, suavização de volumes, interpolação de pesos de pele e normais, além de textura procedural de tecido e normal map.

| Modelo | Original (triângulos) | Refinado (triângulos) |
|---|---:|---:|
| Menino | 2.888 | 11.552 |
| Adulto | 3.404 | 13.616 |
| Chapéu | 3.664 | 14.656 |
| Camisa de força | 3.268 | 13.072 |
| Malachai (referência, inalterado) | 10.528 | 10.528 |

O rig de 43 juntas, os nomes e os valores das animações originais são mantidos. A nova versão tem mais curvatura e detalhes de superfície; o número de polígonos não faz dela uma escultura nova com a anatomia ou o realismo do Malachai. Os arquivos compactados somam aproximadamente 2,8 MiB; o carregamento seletivo continua funcionando.

Para regenerar um arquivo (Python com NumPy e Pillow):
```sh
python scripts/refine-player-meshes.py assets/pessoas/main_char_boy_rigged.glb assets/pessoas/main_char_boy_refined.glb
```

## Aceitação
- `node --test tests/*.test.cjs`: regressão, sequência do funil, progressão de atmosfera, poses e integridade dos novos GLBs.
- `node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals`: compara os esqueletos, matrizes de bind e todas as amostras de animação contra os originais.
- Smoke do Pages carrega a geometria real dos quatro modelos, mede abaixamento e movimento dos pés, abertura da perna traseira e extensão da perna líder; verifica paredes e iluminação do funil mesmo com distância de placar artificialmente alta.
- Playtest humano ainda necessário para avaliar a naturalidade do gesto e a aparência durante a corrida; não há mocap nem remodelagem anatômica total.
