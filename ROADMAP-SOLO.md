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
- [x] Gerador de calabouço/masmorra (página do solo; falta: portas trancadas e travar partes): número de salas, forma (linear, ramificada, circular), tipo de sala (combate, armadilha, enigma, tesouro, descanso, sonho), portas, chefe e saída; mapa em grade simples.
- [ ] Gerador de ruínas e estações recuperadas (antiga Terra, cofres Massif) com andares e perigos.
- [ ] Gerador de mundo de sonhos: camadas, símbolos e guardiões.
- [ ] Gerador de localidade: assentamento, facção dominante, problema, NPCs e rumores.
- [ ] Gerador de NHP e servos: natureza, desejo, cultos e criaturas derivadas.
- [ ] Gerador de criatura paranormal: base do bestiário, nível, origem (NHP), mutação e comportamento.
- [ ] Gerador de NPC completo: nome, papel, atitude, segredo, assimilação e a qual NHP serve.
- [ ] Gerador de missão/contrato: cliente (órgão da União, barônios, facção), objetivo, complicação, recompensa e prazo.
- [ ] Gerador de viagem/expedição: rota, clima, encontros, perigos e pontos de descanso.
- [ ] Gerador de encontro balanceado por nível, com comportamento das criaturas.
- [ ] Gerador de tesouro e loot a partir do catálogo.
- [ ] Gerador de nomes e de reviravoltas ligadas às pontas soltas do diário.
- [ ] Gerador de campanha: premissa, ameaça central, três atos e fios da trama.
- [ ] Opções (semente e salvar no diário feitos no calabouço; falta travar partes e exportar): semente numérica para repetir resultados, travar partes do resultado, salvar no diário e exportar.
- [ ] Novas tabelas de apoio: facções, missões, ruínas (feitas: salas, armadilhas, enigmas, chefes, inimigos).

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
