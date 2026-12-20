## Modo solo (rascunho)

Esta PR inclui os commits da PR #89 (Lore) como base.

### O que mudou
- **Guia e roadmap:** `GUIA-SOLO.md` (ciclo de jogo, oráculo d20+d6, Fator de Caos, diário, ligação com a Lore) e `ROADMAP-SOLO.md` (fases 0–6).
- **Página `rpg/solo.html`:** oráculo, tabelas, dados avulsos, caos, diário (localStorage; exporta Markdown/JSON) e rastreadores, com cache offline.
- **Ficha integrada:** PV/PD, testes de perícia, ataques, armas, rituais, habilidades (inclusive persistentes por nível/classe), armaduras, mochila e colete, com penalidades de peso, volume e armadura pesada.
- **Fase 3.5 – Geradores (esta atualização):**
  - 13 tabelas novas ou reescritas em **d12**, com ambientação da Lore (Ayuki, Yekïti'báçu, cofres Massif, UNICOM, Barônios, NHPs, mundo dos sonhos etc.): salas (por tema), armadilhas, enigmas, chefes, inimigos, ruínas, mundo-sonhos, localidades, facções, missões, viagem, campanha e criaturas-extras.
  - **Geradores:** calabouço, ruínas, mundo dos sonhos, localidade, NHP, criatura, NPC, missão, viagem, encontro (por nível, usa o bestiário), loot (usa `rpg/solo/loot-catalogo.json`, gerado por `scripts/gerar-loot-catalogo.js`), reviravolta (usa as pontas soltas do diário) e campanha.
  - **Mapa do calabouço sem texto:** SVG com ícones por tipo de sala, cadeados e chaves; as chaves ficam sempre em salas alcançáveis (calabouço solucionável). Formas linear, ramificada e circular; temas estação, ruína, selva e sonho.
  - **Semente** (resultado repetível), **travar partes**, salvar no diário e exportar Markdown.
- **Testes:** 282 passam; as 2 falhas são pré-existentes (catálogo de itens), fora desta PR.

### Capturas
Mapa ramificada (tema selva, com portas trancadas e chaves):

![Mapa ramificado](https://github.com/user-attachments/assets/6c60cdf8-d8c5-4788-9ac3-a937066758dc)

Mapa circular (estação recuperada):

![Mapa circular](https://github.com/user-attachments/assets/0c167b5e-11a6-40fa-bc07-e8d342b0b0eb)

Mapa linear (mundo dos sonhos):

![Mapa linear](https://github.com/user-attachments/assets/325a2360-e1b2-4d2a-a84d-6a7303728dc7)

Resultados dos geradores (ruínas, sonhos, localidade, NHP, criatura, NPC, missão, viagem, encontro, loot, reviravolta e campanha):

![Geradores 1](https://github.com/user-attachments/assets/edf058fd-92a3-4ec5-b194-ec50a3a27831)

![Geradores 2](https://github.com/user-attachments/assets/e4f71a19-5876-488f-ad12-0b08c3042b93)

Página completa com um calabouço salvo no diário:

![Modo solo completo](https://github.com/user-attachments/assets/01c98d55-3c7a-457c-93e3-3f649f299f37)

### Pendências
Versão em papel dos geradores no guia, marcar salas visitadas no mapa, combate solo embutido e Fases 4–5. Valores do oráculo são sugestões para playtest.


## Fase 3.6 – Assimilação integrada ao solo
Ao cair a 5% da Determinação (ou menos), o solo usa o mesmo teste da ficha (`assimilacoes-ficha.js`): dados 3D de Emoção e Aptidão, pilha de cartas às cegas e escolha. As cartas ficam no personagem e vão ao diário; as que alteram a Vida máxima ajustam o PV. O inventário de integração está em `rpg/solo/INTEGRACAO.md`.

![Teste de Assimilação no solo](https://github.com/user-attachments/assets/6b17d140-cc60-43d5-8338-94fe3cd00d30)
![Cartas reveladas](https://github.com/user-attachments/assets/b1b8fc2d-4b49-4f68-b1fd-44fd1f728f89)

