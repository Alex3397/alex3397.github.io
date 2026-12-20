# Roadmap: modo solo

Objetivo: poder jogar o sistema sozinho, com a Lore principal como pano de fundo. Os números e as regras do modo solo são rascunhos para playtest.

## Fase 0 – Decisões
- [x] Estilo: narrativo com oráculo, com combate pela Cena de combate existente.
- [x] Ciclo de jogo: cena → pergunta ao oráculo → ação/teste → consequência → diário (`GUIA-SOLO.md`).

## Fase 1 – Jogável no papel (MVP, sem código)
- [x] `GUIA-SOLO.md`: oráculo sim/não (d20 + d6), Fator de Caos, diário.
- [x] Tabelas aleatórias em JSON (eventos, locais, NPCs, reviravoltas, ganchos, clima, tesouros, perigos, rumores, sonhos, NHPs, nomes etc.) em `rpg/solo/tabelas/`; primeira versão, para ampliar.
- [ ] Playtest com uma aventura curta de 3 a 5 cenas e ajuste dos números do oráculo.

## Fase 2 – Ferramentas no site
- [x] Página `rpg/solo.html` (primeira versão); com ficha integrada (PV, PD e testes de perícia); falta o dado 3D de `dado.html`.
- [x] Botões do oráculo e rolagem nas tabelas, com histórico.
- [x] Diário de sessão salvo no navegador, exportável e importável em JSON ou Markdown.
- [x] Rastreadores: fios da trama, NPCs, locais e Fator de Caos.

## Fase 3 – Combate e exploração solo
- [ ] Combate sem mestre: tabela de comportamento das criaturas no bestiário.
- [ ] Criaturas geradas por nível a partir do bestiário.
- [ ] Exploração por tabelas de local e evento; `localizacoes.html` como cenário.
- [ ] Loot a partir do catálogo.

## Fase 3.5 – Geradores
Geradores combinam tabelas para criar conteúdo pronto; cada um deve ter versão em papel (no guia) e botão no site.
- [x] Gerador de calabouço/masmorra com mapa em SVG sem texto (ícones por tipo de sala, portas trancadas e chaves sempre alcançáveis): número de salas, forma (linear, ramificada, circular), tema (estação, ruína da antiga Terra, selva, sonho), chefe e saída.
- [x] Gerador de ruínas e estações recuperadas (antiga Terra, cofres Massif) com andares e perigos.
- [x] Gerador de mundo de sonhos: camadas, símbolos e guardiões.
- [x] Gerador de localidade: assentamento, facção dominante, problema, NPCs e tradição.
- [x] Gerador de NHP e servos: natureza, desejo, cultos e criaturas derivadas.
- [x] Gerador de criatura paranormal: base do bestiário, nível, mutação, culto e marca.
- [x] Gerador de NPC: nome, papel, atitude, segredo e a qual NHP serve.
- [x] Gerador de missão/contrato: cliente, objetivo, complicação, recompensa e prazo.
- [x] Gerador de viagem/expedição: rota, clima, encontros, perigos e pontos de descanso.
- [x] Gerador de encontro balanceado por nível, com comportamento das criaturas.
- [x] Gerador de tesouro e loot a partir do catálogo (`rpg/solo/loot-catalogo.json`, gerado por `scripts/gerar-loot-catalogo.js`).
- [x] Gerador de nomes e de reviravoltas ligadas às pontas soltas do diário.
- [x] Gerador de campanha: premissa, ameaça central e três atos.
- [x] Opções: semente numérica, travar partes do resultado, salvar no diário e exportar em Markdown.
- [x] Novas tabelas de apoio d12 com ambientação da Lore: ruínas, mundo dos sonhos, localidades, facções, missões, viagem, campanha, criaturas extras (e salas, armadilhas, enigmas, chefes e inimigos reescritas).
- [ ] Versão em papel de cada gerador no guia (rolar as colunas das tabelas d12).
- [ ] Mapa do calabouço: marcar salas visitadas e exportar a imagem.

## Fase 3.6 – Integração total com os sistemas da ficha e do repositório
Objetivo: o modo solo deve usar a lógica que já existe nos scripts da ficha e nas demais páginas, sem reimplementar regras. Antes de cada item, inventariar o script correspondente e reaproveitar a função existente (ou extraí-la para um módulo comum usado pela ficha e pelo solo).
- [ ] Inventário de integração: tabela (neste arquivo ou em `rpg/solo/INTEGRACAO.md`) com cada funcionalidade da ficha e das páginas do repositório, o script responsável, o estado no solo (feito, parcial, falta) e o teste que a cobre. A fase só termina com tudo "feito" ou com o motivo registrado.
- [ ] Criação de personagem pelo solo: usar o assistente de criação da ficha (`assistente-ficha*.js`, `fundo-ficha.js`, `retrato-ficha.js`, `metadados-ficha.js`) e abrir direto a ficha jogável; escolher, importar e sincronizar fichas (`armazenamento-fichas.js`, `repositorio-fichas.js`, `sincronizacao-fichas.js`, `importacao-github.js`).
- [ ] Ficha jogável dentro do solo: atributos, perícias, PV, PD, sanidade, defesa, deslocamento, condições e progressão de nível/classe (`progressao-ficha.js`, `progressao-classes.js`, `visualizacao-progressao.js`) usando as mesmas fórmulas da ficha; qualquer alteração no solo reflete na ficha e vice-versa.
- [ ] Assimilação: usar o sistema da ficha (`assimilacoes-ficha.js`, `assimilacoes-catalogo.js`, `rpg/assimilacoes/`), incluindo o gatilho de chegar a 5% de sanidade, as manifestações e as evoluções; registrar o gatilho e o resultado no diário, e ligar com a tabela `assimilacao-gatilhos`.
- [ ] Habilidades, rituais e classes: usar `habilidades-ficha.js` e a progressão para listar o que o personagem tem em cada nível, com custo, alcance, duração e efeitos aplicados automaticamente.
- [ ] Equipamentos e inventário: usar `equipamentos-ficha.js`, `inventario-ficha.js`, `interface-inventario.js` e `chao-ficha.js` (carga, volume, mochilas, rigs, itens no chão, equipar/guardar), incluindo `furtividade-guardados.js`; o loot dos geradores entra no inventário real da ficha.
- [ ] Catálogo completo: todo item, arma, armadura, ritual, mochila, rig e habilidade de `rpg/equipamentos/` disponível ao solo (loja, loot, recompensas), sempre lido do catálogo do repositório (`catalogo-mestre.js`) para novas entradas aparecerem sem mexer no solo.
- [ ] Criaturas: usar o bestiário (`bestiario.js`, `criatura-ficha.js`, `criatura-rolagem.js`, `rpg/bestiario/`) para encontros, NHPs e servos, com fichas completas, ataques, resistências e rolagens; criar e editar criaturas pelo solo (`criatura-editar.html`).
- [ ] Combate: usar `cena-combate.js`, `interface-cena-combate.js` e `simulacao-combate.js` para iniciativa, turnos, ações, dano e condições, com as criaturas controladas pelas tabelas de comportamento do solo; resultado volta para a ficha e para o diário.
- [ ] Mundo: usar `localizacoes.js`, `rpg/cenas/`, `rpg/npcs/` e `rpg/personagens/` para locais, cenas, NPCs e personagens do jogador; o que for gerado (localidades, NPCs, ruínas) pode ser salvo ali e reutilizado.
- [ ] Dados: usar o dado 3D e as rolagens da ficha (`dado.js`, `dado-3d.js`, `rolagem-dados.js`, `ajuste-dados.js`) em todo teste do solo, com os mesmos modificadores, vantagem e arredondamentos.
- [ ] Regras e ajuda: consultar `rpg/regras/` e `ajuda-caracteristicas.js` e `simbolos-popups.js` dentro do solo (descrição ao tocar num termo), sem duplicar texto.
- [ ] Offline, tela cheia e voltar: `offline.js`, `tela-cheia.js`, `voltar.js` e o service worker cobrindo todos os arquivos usados pelo solo.
- [ ] Testes de integração: cenários que percorrem criação → ficha jogável → ação/ritual → combate com criatura do bestiário → loot do catálogo → gatilho de assimilação aos 5% de sanidade → descanso, confirmando que ficha, diário e inventário continuam coerentes.
- [ ] Regra de manutenção: toda funcionalidade nova da ficha ou do repositório entra no inventário de integração e ganha item aqui antes de ser dada como pronta.

## Fase 4 – Campanha
- [ ] Persistência de campanha: mundo, NPCs, ficha e progressão.
- [ ] Missões, masmorras e ameaças prontas.
- [ ] Consequências de morte e descanso entre sessões.
- [ ] Exportar e importar campanha, funcionando offline.

## Fase 5 – Jogar o modo solo totalmente pelo site
Meta: uma sessão completa, do início ao fim, sem papel nem ferramentas externas.
- [ ] Fluxo de início: escolher personagem (ficha jogável), cenário e objetivo, e começar a campanha solo.
- [ ] Tela de jogo única: cena atual, oráculo, rolagem de testes da ficha, combate e diário na mesma página.
- [x] Testes integrados: rolar perícias e atributos do personagem com as regras de críticos, sem digitar resultados 
- [x] Ataques, armas, rituais e habilidades da ficha usáveis na página, com custo em PD, dano e cura.
- [x] Armaduras, defesa (RD), mochila, colete e bolsos: dano reduzido pela armadura, habilidades persistentes ativas e uso de itens.
- [x] Penalidades de peso, volume e armadura pesada, e bônus de armadura leve, aplicados nos testes e ações do solo.
- [x] Bônus de armadura das habilidades persistentes com a progressão de classe e nível.
- [ ] Combate solo embutido: criaturas agem sozinhas pela tabela de comportamento; PV e turnos atualizados na tela.
- [ ] Sistema de cenas: sorteio de caos, cena alterada ou interrompida e fim de cena com ajuste do Fator de Caos.
- [ ] Gatilhos de Assimilação por estresse, com sorteio e aplicação da carta na ficha.
- [ ] Geração de conteúdo: usar os geradores da Fase 3.5 (calabouço, localidade, NPC, criatura, missão etc.) dentro da tela de jogo.
- [ ] Salvamento automático da sessão, com retomada ao reabrir e funcionamento offline (como o resto do app).
- [ ] Exportar a história jogada (diário completo) em Markdown ou JSON.
- [ ] Fim de sessão: resumo, ganho de progressão e descanso.
- [ ] Interface para celular, para jogar em qualquer lugar.
- [ ] Playtest de uma campanha completa só pelo site.

## Fase 6 – Polimento
- [x] Testes em `scripts/solo.test.js` para o oráculo, o caos, as tabelas e o diário.
- [ ] Documentação no `README.md` e aventuras de exemplo.
- [ ] Balanceamento a partir dos playtests.

## Lore (em paralelo)
Ver `Lore/README.md`.
- [x] Assimilação, Ordem Paranormal + Lancer, calendário e União em Abya Yala.
- [ ] Pontos em aberto em `Lore/Calendario.md`.
- [ ] Entradas para localizações, NPCs e criaturas existentes.
- [ ] Cronologia depois do ano 4500 da União.
