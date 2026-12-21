# Pendências do modo solo

Estado: PR #91 (branch `bookish-disco`). Fonte de verdade: `ROADMAP-SOLO.md`. Testes: `node --test scripts` (435 passam). Ao editar scripts, suba o `?v=` em `rpg/*.html` e a `VERSAO` do `service-worker.js`.

## O que podemos começar a desenvolver agora

Sugestão, por dependência e esforço:

1. ✅ **Feito – NPC/NHP nível 200+.** Liberar o gerador de NPC acima de 100, escalar atributos, perícias e recursos, e dar um retrato próprio de NHP. Reaproveita o `ficha-gerada.js` que já existe.
2. ✅ **Feito (parcial) – Geração automática de NPCs:** `gerarNpcAutomatico` e `soloCriarNpcAutomatico`; falta a tela de jogo chamá-los. Uma função que cria e salva a ficha sem botão, para a tela de jogo chamar depois. Já existe a base: `criarFichaNpc` e a gravação.
3. **Gerador de criaturas e imagens (feito):** `gerador-criaturas.js` (8 tipos, chefes e fases, imagem SVG). Falta a geração automática pela tela de jogo e retratos mais variados.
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
- Ligar `rolagemPura.rolar` (rolagem completa sem DOM) à ficha, no lugar do cálculo embutido em `rolagem-dados.js`.
- Classes: as 8 que faltavam foram geradas por `scripts/gerador-classes.js`; o equilíbrio por habilidade tem teste (`progressao-classes.test.js`); falta revisar só a ambientação delas.
- Criaturas paranormais: o campo `paranormal` (caixa na edição da ficha de criatura, `bestiario.js` valida) é lido pelo modo solo; antes do MONISTA-1 os geradores de encontro/criatura ignoram criaturas paranormais. Os robôs gigantes (níveis 4 e 8) foram removidos do bestiário, que hoje só tem criaturas paranormais; o gerador de criaturas também cria criaturas comuns (fera, réptil, ave, inseto, saqueador), usadas nos encontros antes do evento; falta cadastrá-las no bestiário se quiser fichas fixas.
- Feito: bestiário com 15 criaturas comuns fixas (`scripts/gerar-criaturas-comuns.js`); calendário da Lore com o MONISTA-1 no dia 1 de 2998 U (7898 DT) e `dataUniversal` no resumo do mundo; retratos com roupas, acessórios e espécies; "Encerrar sessão" sobe 1 nível após 5 cenas e o downtime é jogado dia a dia (descanso completo de 1 dia; eventos e ataques ao personagem ou ao local); sem dados avulsos: toda rolagem usa atributo + perícia; criaturas geradas são guardadas sozinhas (bestiário do GitHub com token; senão neste navegador).

## Pronto para a tela única (estado atual)

Tudo abaixo existe como módulo puro testado; a tela única só precisa chamar:

- Sessão: `solo.js` (`encerrarSessao`, `descansoEntreSessoes`, `registrarMarco`, `registrarMorte`), `sessao-solo.js` (exportar/importar diário, mundo e downtime).
- Mundo: `mundo-solo.js` (`passarHoras`, `sonhar`, `registrarMorteDoJogador`); UI em `interface-mundo-solo.js` (`passarHoras`, `registrarMorte`, `definirMundo`, `obterMundo`).
- Downtime: `downtime-sistema.js`, `calendario-downtime.js`, UI em `interface-downtime.js`.
- Geradores: `geradores-solo.js`, `gerador-criaturas.js` (chefes com recompensas), `gerar*Automatico` para criar sem botão.
- Combate e calabouço: `interface-combate-solo.js`, `calabouco-solo.js` (marco ao concluir).
- Rolagem: `rolagem-pura.js` (sem DOM).

O 404 de `rpg/downtime/estado/<id>.json` no console é esperado: sem estado salvo no repositório o downtime começa um estado novo.

## Ainda em aberto (sem a tela única)

- Playtest humano de campanha completa e balanceamento (ver `rpg/solo/PLAYTEST.md`).
- Alcance (`alcance`, 0–100 casas) das habilidades em `rpg/equipamentos/Habilidades`: as 48 com dano ou cura agora têm alcance (valores sugeridos para playtest: corpo a corpo 1, curta distância 4, tiros e arremessos 6 a 8, efeitos pessoais 0; coberto por `scripts/habilidades-alcance.test.js`). Os 11 rituais já tinham alcance. Condições (35), obstáculos e linha de visão já existem.
- Decisões de Lore que dependem do autor (não inventadas): cronologia depois de 4500 U (`Lore/Cronología.md`), ambientação das 8 classes geradas e entradas da Lore para localizações, NPCs e criaturas (ver lacunas em `Lore/README.md`).
- Cartão do personagem já mostra retrato, fundo e barras; falta moldura de símbolos e popups de símbolos. Teste de toque e teclado das interfaces reaproveitadas.

## Pendências levantadas após o PR #91

- [x] **Tela única do modo solo**: palco com mapa/calabouço/combate, barra superior, lateral de contexto e dock do personagem (ver "Tela única" abaixo para o que falta).
- [ ] Playtest humano de uma campanha completa e balanceamento (`rpg/solo/PLAYTEST.md`).
- [x] Alcance das 48 habilidades com dano ou cura em `rpg/equipamentos/Habilidades` (valores de playtest; ajustar depois de jogar).
- [ ] Mapa ligado ao alcance de rituais e cenário de fundo.
- [ ] Ligar `rolagemPura.rolar` à ficha, no lugar do cálculo embutido em `rolagem-dados.js`.
- [x] Teste sobre todas as fichas de `rpg/personagens` e `rpg/npcs` (`scripts/fichas-repositorio.test.js`: validação, ações resolvíveis e início de combate).
- [ ] Teste de toque e teclado das interfaces reaproveitadas.
- [ ] Cartão do personagem: moldura de símbolos e popups de símbolos.
- [ ] Confirmar com o dono o prazo de 120 dias até o MONISTA-1 e a relação com `Calendario.md`.
- [x] Criaturas do bestiário não têm rituais: nenhum bloqueio de ritual é necessário (decisão do dono).
- [ ] Decisões de Lore do autor: cronologia depois de 4500 U, ambientação das 8 classes geradas e entradas da Lore para localizações, NPCs e criaturas.
- [x] `GUIA-SOLO.md` §11 atualizado (o downtime e a tela única já existem).

## Tela única (acompanhamento)

- [x] Esqueleto: `rpg/solo.html` com topo, palco, lateral, dock, gavetas e menu Mestre; todos os IDs antigos preservados.
- [x] Pontos gerados por cena (inimigo, NPC, loot, perigo) como marcadores clicáveis com cartão de ações (`scripts/tela-unica.js`).
- [x] Confirmações (gastar PD, usar item, encerrar sessão, descanso longo/completo, escrever no repositório); o botão Desfazer foi removido, só a confirmação fica.
- [x] Mundo criado sozinho e relógio no topo; guia de primeira partida.
- [ ] Teste em aparelho de toque real e com leitor de tela (hoje só verificado no navegador, desktop e 390 px).
- [x] Testes da camada de interface (`scripts/interface-tela-unica.test.js`, jsdom como devDependency: `npm install` e `npm test`). Cobrem montagem, gavetas, aria-expanded e dock sem personagem; cobrem também tutorial e cartão do marcador com personagem; falta a confirmação (`pedir`) e as ações dos cartões.
- [x] Loot sem token do GitHub: comportamento definido; o jogo avisa que não há acesso ao chão e só anota o achado no diário.
- [x] Ritual e habilidade lançados a partir do dock em combate: todas têm alcance agora, então ficam disponíveis.

## Miniaturas e bordas do mapa (novas pendências)

- [x] Hexágonos de enfeite nas bordas do mapa e do combate (só decoração, sem clique), preenchendo os vãos laterais e as fileiras de cima e de baixo.
- [x] Miniaturas redondas: personagem no mapa e no combate; inimigos (arte do bestiário ou imagem gerada); NPCs (retrato gerado, o mesmo da ficha criada ao interagir).
- [x] A miniatura do inimigo e o combate usam o mesmo encontro (guardado por semente e nível), então a criatura não diverge.
- [x] Personagem ou NPC sem retrato na ficha usa um retrato procedural de reserva (estável pelo nome) na miniatura.
- [x] Miniaturas também aparecem no cartão do marcador e na lista de combatentes. O calabouço não tem criaturas visíveis nas salas, então não precisa delas.
- [ ] Conferir em aparelho real o contraste dos hexágonos de enfeite e o tamanho das miniaturas no celular.

## Ataques e munição no combate (decisão de design)
- [x] Não há mais "Ataque de Luta/Pontaria/Bruxaria" genéricos. Com arma equipada só existem as ações da arma; sem arma equipada (ou criatura sem ataque próprio) a ação é "Ataque desarmado" (Luta, corpo a corpo).
- [x] Arma de projétil ou de Pontaria exige munição (item de categoria `municao` em recipiente equipado); a munição é gasta por cena (1 unidade no primeiro tiro da cena; os demais tiros não gastam) e, sem ela, a arma fica indisponível ("sem munição").
- [x] O dano do ataque desarmado é só o dado da rolagem (decisão do dono), sem bônus de arma.
- [x] Arma com a propriedade "Recarga": depois de atacar, o próximo turno de quem atirou gasta a ação recarregando (o movimento continua livre); vale também para NPCs e aliados.

## Relógio do jogo na tela única

- [x] 1 segundo de jogo a cada segundo real, com a aba visível, personagem e mundo criados e fora de combate (`tiqueDoRelogio` em `interface-tela-unica.js`); o topo mostra HH:MM:SS.
- [x] Com o relógio rodando, cada NPC do mapa tem 10% de chance por segundo de ir para qualquer hexágono livre (`telaUnica.moverNpcs`); não anda com o cartão aberto, com confirmação aberta nem no calabouço.
- [ ] Ajustar a frequência e a distância do movimento dos NPCs depois do playtest; hoje o salto é para qualquer hexágono.
- [ ] Hoje o relógio grava o mundo (localStorage) a cada segundo; medir o custo em aparelhos fracos.

## Busca pelo jogador (Furtividade)

- [x] A cada turno (10 s de jogo, com o relógio rodando) cada inimigo e NPC do mapa rola 1 d6; se tirar exatamente o valor de um dado de Furtividade guardado, esse dado some (`telaUnica.procurarJogador`). Sem dados guardados não há busca. Ao perder o último dado, o jogador é encontrado: inimigo inicia o combate, NPC só avisa no diário.
- [ ] Decisão assumida (confirmar): "dado quadrado" = d6; o turno de 10 s foi definido pelo dono. Dados guardados com valor acima de 6 só caem se forem descartados; avaliar se a busca deve usar o mesmo dado de quem se esconde.
- [ ] "Esgueirar-se" do cartão ainda não conversa com a busca (a dificuldade não muda se o inimigo já está procurando).
