# Pendências do modo solo

Estado: PR #90 (branch `modo-solo`). Fonte de verdade: `ROADMAP-SOLO.md`. Testes: `node --test scripts` (370 passam). Ao editar scripts, suba o `?v=` em `rpg/*.html` e a `VERSAO` do `service-worker.js`.

## O que podemos começar a desenvolver agora

Sugestão, por dependência e esforço:

1. ✅ **Feito – NPC/NHP nível 200+.** Liberar o gerador de NPC acima de 100, escalar atributos, perícias e recursos, e dar um retrato próprio de NHP. Reaproveita o `ficha-gerada.js` que já existe.
2. ✅ **Feito (parcial) – Geração automática de NPCs:** `gerarNpcAutomatico` e `soloCriarNpcAutomatico`; falta a tela de jogo chamá-los. Uma função que cria e salva a ficha sem botão, para a tela de jogo chamar depois. Já existe a base: `criarFichaNpc` e a gravação.
3. **Gerador de criaturas e imagens (grande, mas independente).** Todos os tipos, chefes e fases, com ficha no bestiário e retrato procedural.
4. ✅ **Feito (base) – Relógio e estado do mundo (`mundo-solo.js`, painel “Relógio e mundo”); faltam NPCs com vida própria, facções, sonhos e a tela de jogo chamar o relógio.** Dias, localidades vivas e NHPs agindo. Todo o mundo vivo depende disso, e é a parte que exige mais desenho.

Recomendação: começar por **1 e 2**: são rápidos, testáveis e destravam o resto. Depois, **4**, porque define como NHPs e localidades agem sozinhas.

## Decisões do dono a respeitar

- Início do personagem: no ano zero, alguns meses antes de o MONISTA-1 se criar (evento sentido no universo inteiro; criaturas paranormais atacam todas as cidades). Antes disso não há rituais; depois, os rituais passam a funcionar pela influência das NHPs. Feito com 120 dias provisórios (`diasAteMonista`); falta confirmar o prazo e a relação com `Calendario.md` (MONISTA-1 em 2998 U).
- Mundo dos sonhos: interação com possibilidades futuras, intenções dúbias de NPCs importantes e eventos do dia em que o personagem não esteve.

- Sem campanhas prontas: o mundo é vivo; NPCs, NHPs, criaturas, chefes e eventos são gerados e resolvidos sozinhos, sem intervenção do jogador.
- Durante o jogo só há botões de ação do personagem; fora do jogo, todo gerador tem botões.
- NHPs são NPCs de nível acima de 200, com vontades que por padrão afetam o universo inteiro.
- Localidades não geram ficha. Toda criatura pode ser gerada com imagem, inclusive chefes e fases.
- Fichas geradas são salvas como se o dono as tivesse criado; edições na ficha voltam ao solo (`origemSolo`, `estado.criados`, `solo.sincronizarCriados`).

## Ainda falta (mundo vivo)

- Feito: descansos, passos no mapa (~10 min) e combates (6 s por rodada, no máximo 10 min) passam horas; mortes afetam parentes, aliados e rivais; NPCs do mundo viram fichas pelo painel; sonhos ecoam intervenções e agentes; facções têm reputação (ajudar/prejudicar, 1 por período) e ruínas ganham descrição; rituais de NPCs bloqueados antes do MONISTA-1; ataque avassalador (só ~1/4 das maiores localidades sobrevive, nunca menos de 5; o mundo começa com 10 e mantém sempre ao menos 5 vivas; moradores das ruínas morrem ou fogem).
- Feito: botão “Explorar ruínas” abre a ruína como calabouço jogável no mapa (painel Calabouço: salas com névoa, resolver/enfrentar sala via combate, chaves e portas trancadas, chefe conclui e o loot vai ao chão; passos ~10 min) e gasta 4 h. Falta: criaturas do bestiário usam habilidades, não rituais, então não há bloqueio para elas; confirmar prazo de 120 dias e a relação com `Calendario.md`.

## Pendências menores

- Mapa ligado ao calabouço gerado e ao alcance de rituais.
- Teste sobre todas as fichas de `rpg/personagens` e `rpg/npcs`.
- Ganho de progressão no fim da sessão.
- Extrair o restante de `rolagem-dados.js`.
- Classes: as 8 que faltavam foram geradas por `scripts/gerador-classes.js`; falta revisar o equilíbrio e a ambientação delas.
