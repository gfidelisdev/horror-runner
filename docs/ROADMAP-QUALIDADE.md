# Horror Runner · Qualidade e consistência da campanha

Revisão de 02/01/2027 sobre [master 26af694](https://github.com/gfidelisdev/horror-runner/commit/26af6949bfaf5b23b9e15610308a0a5b09107bca). A versão jogada pelo avaliador ainda é desconhecida. Os relatos abaixo orientam a reprodução. As metas numéricas são propostas para validação, sem medições novas de hardware nesta revisão.

**Prioridade atual — Q08.** A Q01 foi pausada após a abertura da branch. A série Q preserva a numeração de [23–32](ROADMAP-22-32.md), [G01–G08](ROADMAP-GRAFICO.md) e do catálogo de personagens. Vincular resultados equivalentes às sprints existentes e evitar duas implementações do mesmo item.

| Ordem | Entrega | Prioridade | Estado |
|---|---|---|---|
| Q01 | Identificar a versão efetivamente publicada | P0 | Pausada |
| Q02 | Tornar Ctrl+I confiável na campanha inteira | P0 | Planejada |
| Q03 | Corrigir a velocidade da simulação em FPS baixo | P0 | Planejada |
| Q04 | Tornar a qualidade automática eficaz e acessível | P0 | Planejada |
| Q05 | Padronizar títulos, distâncias, HUD e escolhas | P1 | Planejada |
| Q06 | Validar progresso e destino de Continuar | P1 | Planejada |
| Q07 | Dar margem de aprendizado no voo | P1 | Planejada |
| Q08 | Recuperar contraste no corredor e no inferno | P1 | [PR #86](https://github.com/gfidelisdev/horror-runner/pull/86) em revisão |
| Q09 | Eliminar vazios involuntários nas pistas | P2 | Planejada |
| Q10 | Repetir a rodada no Pages e fechar regressões | P2 | Planejada |

## O que a rodada já resolveu ou ainda precisa demonstrar

- Manter “Vidro Fosco” no HUD e na pausa. A configuração de [act2_2_frost](../src/config.js) tem 2.200 m. Passar de 1.100 m não comprova o gatilho de conclusão. Validar os dois limites em Q05.
- Preservar causa e dica de absorção, retry direto e ausência de corrida sob a introdução. Verificar os vídeos separados do [PR #82](https://github.com/gfidelisdev/horror-runner/pull/82).
- Os 2–4 FPS são um relato de um navegador. Medir o ambiente antes de atribuir a causa à GPU, ao jogo ou à automação. Comparar de novo somente após Q01.
- O [PR #83](https://github.com/gfidelisdev/horror-runner/pull/83) estava aberto na revisão. Conferir o estado atual de C01, especialmente ao tocar no Antigo, no manifesto e nos testes. Não incorporar trabalho paralelo por conta própria.

## Q01 · Versão verificável em cada publicação

**Diagnóstico.** O texto de `#buildStamp` em [index.html](../index.html) é fixo em 2026-12-22. Isso explica a etiqueta antiga, sem demonstrar falha no deploy.

- No [build de Pages](../scripts/build-pages.cjs), gerar uma única identificação com data do build em UTC, SHA completo do checkout e prefixo de oito caracteres. Exibir `AAAA-MM-DD · abc12345` no menu e na pausa. Oferecer cópia do identificador. Usar um rótulo local explícito sem Git.
- Produzir `dist/build.json` com os mesmos dados e ID da execução. Na [publicação](../.github/workflows/deploy-pages.yml), conferir o SHA contra o artefato e versionar os recursos locais alterados sem quebrar consultas existentes, URLs externas ou a exclusão do editor.
- **Aceite.** Dois SHAs no mesmo dia geram etiquetas diferentes. Testar ausência de metadados localmente, cache frio e recarga normal sobre uma versão anterior. Depois do merge autorizado, comparar menu, pausa, JSON e SHA do deploy no Pages. Registrar separadamente validação do PR e verificação pública.

## Q02 · Imortalidade como ferramenta de teste

**Decisão proposta.** Ctrl+I ativa um modo de teste completo. Manter o Pavor no valor da ativação, sem ganhos, perdas, pisos ou absorção. Persistir o modo em retry, próxima fase e recarga até desligar. Ao desligar, retomar a regra normal do capítulo sem aplicar dano acumulado. Identificar a tentativa como assistida até o fim e separar recordes e progresso normal.

- [Fluxo](../src/game/flow.js) já salva `oldone-immortal`, limita o Pavor ao ativar e redefine o valor no reset. Investigar tecla repetida, foco, [atalho](../src/game/input.js), troca de capítulo e armazenamento indisponível. Expor o mesmo comando no painel de teste para telas sem teclado.
- Centralizar a proteção antes de iniciar cenas fatais. [finalMovement](../src/track/finale.js) hoje dispara a cena errada mesmo com o modo ativo. Redirecionar à via segura uma só vez em erro ou omissão. Garantir saída equivalente em Sirens, quedas, tempo esgotado, voo e capturas. Preservar quedas narrativas obrigatórias e finais de sucesso.
- **Aceite.** Reproduzir em 383–384 m com escolha errada e sem entrada. Completar a final inteira sem alternar a variável pelo teste. No voo registrar Pavor em 0, 190, 500 m, após colisão e após retry. Exercitar combate, pausa, transição e recarga. Confirmar HUD e estado real em cada ponto.
- Atualizar o contrato anterior de Sirens que permitia captura com IMORTAL. Manter provas de todas as derrotas com modo desligado e somar provas de sobrevivência com ele ligado. Não remover verificações de captura, causa, animação ou retry.

## Q03 · Tempo real e entradas em baixa frequência

O [loop](../src/main.js) corta o delta em 50 ms. A 4 FPS constantes, 250 ms reais viram 50 ms simulados por quadro. Essa conta explica o atraso, sem identificar a causa dos FPS baixos.

- Separar atualização e desenho. Usar acumulador com subpassos limitados, uma renderização por quadro e orçamento de recuperação medido. Consumir cada comando uma vez. Tratar a ordem temporal dos comandos nas bifurcações e impedir eventos duplicados. Reiniciar o relógio em pausa, aba oculta, vídeos e retomada.
- **Aceite.** Reproduzir a mesma corrida e entradas temporizadas a 60, 30, 15, 4 e 2 FPS simulados. Comparar distância, Pavor, colisões, saltos, timers e rotas em 30 s ativos. Meta de desvio de distância até 2% contra 60 FPS na reta controlada. Incluir travada longa e aba oculta sem teleporte. Medir custo e tempo descartado se o orçamento saturar.
- Uma janela de um segundo pode ter só dois quadros a 2 FPS. Medir quantos quadros exibem o aviso antes de resolver a escolha. Não avançar uma decisão inteira sem exibir a opção. Registrar separadamente fluidez, velocidade e possibilidade de reação.

## Q04 · Qualidade adaptativa e desempenho

[Configurações](../index.html) já oferece Alta, Automática e Baixa. O [controle adaptativo](../src/game/performance.js) começa em Alta no desktop e Automática em ponteiro amplo. Hoje reduz após 3 s abaixo de 28 FPS e recupera após 8 s a pelo menos 50 FPS.

- Tornar o seletor fácil de encontrar no menu e na pausa. Propor Automática para novos perfis, respeitar escolhas salvas e mostrar qualidade efetiva. Verificar se a resolução realmente muda em telas com razão de pixels 1.
- Medir gargalos antes de reduzir efeitos. Avaliar resolução interna, pós-processamento, sombras, partículas, distância de decoração e custo de animação. Considerar perfil mínimo se Baixa continuar insuficiente. Preservar ameaças, contraste, colisões e distância de leitura.
- **Aceite.** Comparar a mesma seed e câmera em todos os perfis no corredor, voo vermelho e final. Registrar navegador, GPU ou renderização por software, tamanho, FPS mediano, p95 de tempo de quadro, chamadas de desenho e memória. Demonstrar ganho no cenário limitado e ausência de oscilação durante 60 s. Testar troca manual, persistência e retorno do modo automático. Não prometer FPS de aparelho físico com base na CI.

## Q05 · Identidade da fase, HUD e legibilidade

- Usar **Final — O Retorno** como proposta de nome canônico em menu, abertura, HUD, pausa e desfecho. “Do lado de fora” pode permanecer como subtítulo narrativo. Remover “Fuga Final” como nome concorrente. Aplicar o mesmo princípio em inglês via [i18n](../src/i18n.js).
- Proposta de unidade única em metros, com agrupamento pelo idioma em todas as telas. Exemplos de cinco mil metros em PT-BR e EN-US são `5.000 m` e `5,000 m`. Testar 999, 1.000, 1.800, 2.200 e 5.000. Padronizar FPS e IMORTAL durante gameplay quando habilitados.
- Reproduzir a escolha antes do corte, identificar estado e instante em que o HUD some. Garantir texto com fundo de contraste, direção selecionada, teclado, controle e toque. Manter até o compromisso da escolha e ocultar na cutscene. Preservar a janela de 18 m, a surpresa e os cruzamentos livres.
- **Aceite.** Matriz por capítulo nos dois idiomas, retrato e paisagem. Em Vidro Fosco cruzar 1.100 m, 2.199 m e 2.200 m verificando uma única conclusão na meta. Na final distinguir a meta de 5.000 m dos gatilhos narrativos. Gravar aviso, último quadro jogável e primeiro da cena. Coordenar com a Sprint 24.

## Q06 · Continuar a história e saves

[getNextStoryChapter](../src/game/flow.js) escolhe o primeiro ID ausente de `STORY_ORDER` e volta ao primeiro quando todos estão completos. Com lacunas, o destino observado pode ser intencional. Não presumir perda de dados.

- **Política proposta.** Manter a ordem narrativa. Mostrar o destino e explicar a lacuna quando houver capítulos posteriores completos. Ao concluir tudo, oferecer “Rejogar história” sem apagar o save. Distinguir retomar checkpoint de iniciar capítulo pendente.
- **Aceite.** Testar perfil novo, sequência normal, capítulos fora de ordem, campanha completa, checkpoint, IDs antigos, clássico, modo assistido e armazenamento bloqueado. Comparar o botão com o destino efetivo após recarregar. Preservar IDs ambíguos sem inferir progresso. Ampliar [regressões](../tests/regression.test.cjs) sem apagar saves reais.

## Q07 · Aprendizado do voo

- Reproduzir o relato de 45% a 84% em cerca de 190 m em modo normal. Registrar Pavor por origem, dificuldade, impactos, névoa, criaturas e coleta. Comparar percurso limpo, um erro e erros repetidos. Excluir o modo assistido da calibração.
- Experimentar 25–30% iniciais e progressão suave nos primeiros 200 m. Em [flight-judgment](../src/track/flight-judgment.js), um impacto já impõe piso de 45–48,5% e o julgamento muda acima de 50%. Ajustar o conjunto, incluindo transição visual e recuperação, sem alterar outras fases.
- **Aceite.** Em dificuldade normal, um erro inicial comum não deve por si só forçar o inferno. Demonstrar recuperação e acesso aos dois destinos. Registrar curvas em 0, 100, 190, 200 e 500 m para várias seeds e repetir em outras dificuldades. Coordenar com a Sprint 28.

## Q08 · Corredor de Vidro Fosco e inferno do voo

- Comparar corredor e jardim com a mesma exposição. Localizar a contribuição de luzes, superfícies, névoa e pós-processamento. Corrigir o branco que apaga obstáculos sem escurecer o jardim. No inferno, separar nuvem e ameaça por silhueta, luminosidade e recorte, inclusive em escala de cinza.
- **Aceite.** Pares antes/depois nos mesmos pontos em Alta e Baixa, primeira e terceira pessoa, contraste alto e flashes reduzidos. Medir pixels saturados na área da pista e contraste local da ameaça contra o fundo. Registrar a primeira distância em que a ação correta é identificável. Verificar a leitura durante a tempestade e preservar desempenho.

### Evidências da Q08

Executar `node scripts/smoke-pages.cjs shutter` após o build. No artefato shutter, comparar os pares `q08-ward-*` e `q08-hell-*` da seed 808 a 30, 20 e 12 m. Alta usa preferências normais e Baixa combina alto contraste e flashes reduzidos. As duas câmeras incluem pares em cinza a 20 m. A referência recria as cores anteriores do corredor sem a travessa da maca e desativa o reflexo no voo.

Em `q08.json`, a área central de 288 × 135 pixels registra luminância de 0 a 255. `clipped` conta pixels ≥250, `bright` conta pixels ≥165 e `contrast` mede a diferença média absoluta de luminância nos pixels que mudam pelo menos 4 níveis ao ocultar o obstáculo. O relato de branco correspondeu a uma área clara extensa, sem saturação literal no recorte do corredor. A 30 m já se distinguem a barreira baixa e a parede suspensa. A 20 m as grades e o vão ficam mais claros. São amostras visuais em Chromium, sem ensaio de reação humana ou medição em GPU física.

## Q09 · Ritmo das faixas em Vidro Fosco e na final

- Medir tempo e metros entre decisões reais por trecho, incluindo desvio, salto, agachamento e bifurcação. Excluir introduções, cenas e pausas dramáticas planejadas. Mapear vazios por seed antes de inserir obstáculos. Começar com 30 seeds por fase e revisar intervalos acima de 6 s como candidatos.
- **Aceite.** Comparar mediana, p95 e maior intervalo sem decisão. Justificar respiros preservados. Provar ao menos uma sequência de ações viável em velocidade normal e sprint, com margem de reação e sem bloquear o acesso às escolhas. Não adicionar obstáculos à janela de decisão do Antigo. Revalidar em baixa qualidade e com áudio desligado. Coordenar com a Sprint 25 sem mudar a topologia.

## Q10 · Rodada de confirmação no Pages

Repetir o roteiro original com identificação confirmada, cache frio e quente. Incluir navegador do relato quando identificado, desktop e celular físico quando disponível. Separar dados reais de simulação. Marcar qualquer cobertura ausente como pendente.

| Roteiro | Evidência mínima |
|---|---|
| Menu, pausa, retry e Continuar | SHA, destino e ausência de corrida sob o intro |
| Vidro Fosco | Corredor, jardim, distâncias críticas e vitória única |
| Final | Escolha correta, errada e omissão, com e sem Ctrl+I, captura e manicômio |
| Voo | Curva de Pavor, céu vermelho, legibilidade e julgamento |
| Desempenho | Perfis, tempos de quadro e distância real contra simulada |

**Saída.** Publicar tabela de achados com versão, ambiente, seed, passos, esperado, observado, evidência e estado. Diferenciar aprovado, corrigido aguardando publicação, não reproduzido e pendente. Reabrir a Q correspondente se houver regressão.

## Continuidade entre chats

Cada Q parte da master atualizada, com branch e PR próprios. Conferir PRs concorrentes e registrar responsável, base e escopo no [handoff](ROADMAP-E-HANDOFF.md). Ao fechar cada Q, atualizar a tabela e o handoff com PR, SHA testado, CI, evidências, limitações, merge, versão publicada e próxima tarefa. Não marcar como publicado antes da confirmação. Não fazer merge sem autorização para a entrega.

Rodar `node --test tests/*.test.cjs`, `node scripts/validate-refined-meshes.cjs assets/pessoas --require-originals` e `node scripts/build-pages.cjs`. Incluir testes específicos, revisar artefatos da CI completa do SHA final e preservar verificações existentes.

### Prompt para iniciar Q01

> No GitHub gfidelisdev/horror-runner, implemente somente Q01 de docs/ROADMAP-QUALIDADE.md. Leia AGENTS.md e docs/ROADMAP-E-HANDOFF.md. Confirme a master atual e os PRs abertos, preserve o trabalho paralelo e abra uma branch própria. Gere no build do Pages a data UTC e o SHA curto visíveis no menu e na pausa, com SHA completo e ID da execução em build.json. Garanta que os recursos locais correspondam à versão publicada. Cubra dois commits no mesmo dia, cache, build local sem Git e exclusão do editor. Atualize o roadmap e o handoff, rode testes, modelos e build, abra PR e aguarde a CI do SHA final. Informe links, evidências e limitações. Deixe a confirmação no Pages pendente até o deploy autorizado. Não faça merge nem inicie Q02.
