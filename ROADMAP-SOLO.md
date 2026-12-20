# Roadmap: modo solo

Objetivo: poder jogar o sistema sozinho, com a Lore principal como pano de fundo. Os números e as regras do modo solo são rascunhos para playtest.

## Fase 0 – Decisões
- [x] Estilo: narrativo com oráculo, com combate pela Cena de combate existente.
- [x] Ciclo de jogo: cena → pergunta ao oráculo → ação/teste → consequência → diário (`GUIA-SOLO.md`).

## Fase 1 – Jogável no papel (MVP, sem código)
- [x] `GUIA-SOLO.md`: oráculo sim/não (d20 + d6), Fator de Caos, diário.
- [x] Tabelas aleatórias em JSON (eventos, locais, NPCs, reviravoltas, ganchos) em `rpg/solo/tabelas/`; primeira versão, para ampliar.
- [ ] Playtest com uma aventura curta de 3 a 5 cenas e ajuste dos números do oráculo.

## Fase 2 – Ferramentas no site
- [ ] Página `rpg/solo.html`, reaproveitando `dado.html` e a ficha.
- [ ] Botões do oráculo e rolagem nas tabelas, com histórico.
- [ ] Diário de sessão salvo no navegador, exportável em JSON ou Markdown.
- [ ] Rastreadores: fios da trama, NPCs, locais e Fator de Caos.

## Fase 3 – Combate e exploração solo
- [ ] Combate sem mestre: tabela de comportamento das criaturas no bestiário.
- [ ] Criaturas geradas por nível a partir do bestiário.
- [ ] Exploração por tabelas de local e evento; `localizacoes.html` como cenário.
- [ ] Loot a partir do catálogo.

## Fase 4 – Campanha
- [ ] Persistência de campanha: mundo, NPCs, ficha e progressão.
- [ ] Missões, masmorras e ameaças prontas.
- [ ] Consequências de morte e descanso entre sessões.
- [ ] Exportar e importar campanha, funcionando offline.

## Fase 5 – Jogar o modo solo totalmente pelo site
Meta: uma sessão completa, do início ao fim, sem papel nem ferramentas externas.
- [ ] Fluxo de início: escolher personagem (ficha jogável), cenário e objetivo, e começar a campanha solo.
- [ ] Tela de jogo única: cena atual, oráculo, rolagem de testes da ficha, combate e diário na mesma página.
- [ ] Testes integrados: rolar perícias e atributos do personagem com as regras de críticos e dano, sem digitar resultados.
- [ ] Combate solo embutido: criaturas agem sozinhas pela tabela de comportamento; PV e turnos atualizados na tela.
- [ ] Sistema de cenas: sorteio de caos, cena alterada ou interrompida e fim de cena com ajuste do Fator de Caos.
- [ ] Gatilhos de Assimilação por estresse, com sorteio e aplicação da carta na ficha.
- [ ] Geração de conteúdo: NPCs, locais, criaturas e eventos a partir das tabelas e da Lore.
- [ ] Salvamento automático da sessão, com retomada ao reabrir e funcionamento offline (como o resto do app).
- [ ] Exportar a história jogada (diário completo) em Markdown ou JSON.
- [ ] Fim de sessão: resumo, ganho de progressão e descanso.
- [ ] Interface para celular, para jogar em qualquer lugar.
- [ ] Playtest de uma campanha completa só pelo site.

## Fase 6 – Polimento
- [ ] Testes em `scripts/*.test.js` para o oráculo e as tabelas.
- [ ] Documentação no `README.md` e aventuras de exemplo.
- [ ] Balanceamento a partir dos playtests.

## Lore (em paralelo)
Ver `Lore/README.md`.
- [x] Assimilação, Ordem Paranormal + Lancer, calendário e União em Abya Yala.
- [ ] Pontos em aberto em `Lore/Calendario.md`.
- [ ] Entradas para localizações, NPCs e criaturas existentes.
- [ ] Cronologia depois do ano 4500 da União.
