# Pendências do modo solo

Estado: PR #90 (branch `modo-solo`). Fonte de verdade: `ROADMAP-SOLO.md`. Testes: `node --test scripts` (364 passam). Ao editar scripts, suba o `?v=` em `rpg/*.html` e a `VERSAO` do `service-worker.js`.

## O que podemos começar a desenvolver agora

Sugestão, por dependência e esforço:

1. **NPC/NHP nível 200+ (pequeno, pronto para começar).** Liberar o gerador de NPC acima de 100, escalar atributos, perícias e recursos, e dar um retrato próprio de NHP. Reaproveita o `ficha-gerada.js` que já existe.
2. **Geração automática de NPCs (médio).** Uma função que cria e salva a ficha sem botão, para a tela de jogo chamar depois. Já existe a base: `criarFichaNpc` e a gravação.
3. **Gerador de criaturas e imagens (grande, mas independente).** Todos os tipos, chefes e fases, com ficha no bestiário e retrato procedural.
4. **Relógio e estado do mundo (base da Fase 4).** Dias, localidades vivas e NHPs agindo. Todo o mundo vivo depende disso, e é a parte que exige mais desenho.

Recomendação: começar por **1 e 2**: são rápidos, testáveis e destravam o resto. Depois, **4**, porque define como NHPs e localidades agem sozinhas.

## Decisões do dono a respeitar

- Sem campanhas prontas: o mundo é vivo; NPCs, NHPs, criaturas, chefes e eventos são gerados e resolvidos sozinhos, sem intervenção do jogador.
- Durante o jogo só há botões de ação do personagem; fora do jogo, todo gerador tem botões.
- NHPs são NPCs de nível acima de 200, com vontades que por padrão afetam o universo inteiro.
- Localidades não geram ficha. Toda criatura pode ser gerada com imagem, inclusive chefes e fases.
- Fichas geradas são salvas como se o dono as tivesse criado; edições na ficha voltam ao solo (`origemSolo`, `estado.criados`, `solo.sincronizarCriados`).

## Pendências menores

- Mapa ligado ao calabouço gerado e ao alcance de rituais.
- Teste sobre todas as fichas de `rpg/personagens` e `rpg/npcs`.
- Ganho de progressão no fim da sessão.
- Extrair o restante de `rolagem-dados.js`.
- Classes sem arquivo em `rpg/progressao/` (8 erros 404).
