# Guia do modo solo

Jogue sozinho com um personagem da ficha, um caderno (ou documento) e dados. Você é jogador e mestre: o jogo cria a surpresa por meio de **perguntas ao oráculo**, **tabelas** e **testes da ficha**. Não roteirize o final: faça perguntas, role e reaja ao resultado, principalmente quando ele atrapalhar seus planos.

> Rascunho inicial. Os números do oráculo são sugestões para playtest. Os testes usam as regras já existentes em `rpg/regras/`.

## 1. Preparação

1. Escolha ou crie um personagem na ficha jogável.
2. Escolha o cenário: uma localização da Lore (`Lore/AbyaYala.md`) ou uma imagem de `Localizações`.
3. Defina um **objetivo** em uma frase (ex.: “descobrir quem está contaminando as raízes de Yekïti'báçu”). É um ponto de partida, não um final.
4. Anote o **Fator de Caos** inicial: **5** (de 1 a 9).
5. Abra o diário com a primeira cena (seção 6).

## 2. Ciclo de jogo

1. **Cena:** descreva onde você está e o que quer fazer.
2. **Perguntas:** quando não souber algo sobre o mundo, pergunte ao oráculo.
3. **Ação:** se houver risco, faça um teste da ficha (seção 4) ou, havendo combate, gere um encontro e use o painel **Combate** do solo (a Cena de combate é para mestres com outros jogadores).
4. **Consequência:** narre o resultado, dê a ele o peso que os dados indicarem.
5. **Diário:** registre o essencial e passe para a próxima cena.

## 3. Oráculo sim/não

Formule a pergunta de modo que “sim” ou “não” seja uma resposta possível. Escolha a **chance** de “sim” e role **1d20** para a resposta e **1d6** para a nuance.

| Chance de “sim” | Sim se o d20 for |
| --- | --- |
| Quase impossível | 4 ou menos |
| Improvável | 8 ou menos |
| 50/50 | 10 ou menos |
| Provável | 12 ou menos |
| Quase certo | 16 ou menos |

**Nuance (d6):**

| d6 | Nuance |
| --- | --- |
| 1–2 | **“e…”**: a resposta é ainda mais intensa |
| 3–4 | Resposta simples |
| 5–6 | **“mas…”**: a resposta traz uma complicação |

Exemplos de resposta: “sim, e…”, “não, mas…”. A nuance é um gancho para a história: use-a, não a ignore.

**Dica:** escolha a chance pelo que é razoável no mundo, não pelo que você deseja que aconteça.

## 4. Testes do personagem

Use as perícias e os atributos da ficha e as regras de `rpg/regras/dano, combate e testes.md` (críticos, pools de dados e dano). Quando o resultado for incerto:

- Se você não souber a dificuldade, pergunte ao oráculo: **“é fácil?”**, **“é difícil?”**.
- Sucesso apertado: o personagem consegue, mas algo complica (use um “mas…” do oráculo).
- Falha: descreva o custo; não repita o teste sem uma mudança na situação.

## 5. Caos e cenas

O **Fator de Caos** mede o quanto a história está fora do seu controle.

- **No início de cada cena**, role **1d10**. Se o resultado for **menor ou igual** ao Fator de Caos, a cena foi afetada:
  - resultado **ímpar**: a cena é **alterada**; mude um elemento importante;
  - resultado **par**: a cena é **interrompida** por um novo evento.
- **No fim de cada cena:** se o personagem perdeu o controle, **+1** ao caos; se manteve o controle, **−1**. O Fator fica entre 1 e 9.

## 6. Diário

Anote, a cada cena:

```md
### Cena N — título
- Objetivo do personagem:
- Perguntas e respostas do oráculo:
- Testes e resultados:
- O que aconteceu:
- Sentimento do personagem:
- Fator de Caos (fim da cena):
```

Mantenha também listas curtas: **fios da trama** (objetivos em aberto), **NPCs** e **locais**.

## 7. Ligação com a Lore

Estas ideias seguem a Lore; adapte livremente.

- **Assimilações:** o único gatilho é a sanidade baixa: quando a Determinação (PD) cai de mais de 5% para no máximo 5% do máximo, faz-se o teste de Assimilação e escolhe-se uma carta de `rpg/assimilacoes/`. O fungo de Abya Yala pode ser usado como tratamento para as inoportunas.
- **NHPs:** criaturas paranormais não humanas vêm de NHPs; pergunte ao oráculo qual NHP está por trás de uma ameaça. NPCs e personagens humanos escolhem a quem servir e podem ser violentos, dóceis ou misteriosos.
- **Nova localização, NPC ou criatura:** registre no diário e, se a história ficar importante, adicione à Lore ou ao bestiário.

## 8. Dicas

- Se uma decisão deixa a história mais divertida, ela está correta.
- Deixe a aleatoriedade liderar e abrace o inconveniente.
- Uma cena por sessão já conta; jogue em pequenos trechos.
- Escrever dá peso ao mundo; registre sempre.

## 9. Tabelas aleatórias

As tabelas ficam em `rpg/solo/tabelas/` (JSON; o campo `dado` indica o dado a rolar): `eventos`, `locais`, `reviravoltas` e `ganchos` (todas d20) e `npcs` (d20 por coluna: papel, atitude e segredo). Também há `clima`, `tesouros`, `perigos`, `rumores`, `sonhos`, `comportamento-criaturas` (para combate sem mestre), `nhps` (natureza, desejo e servos), `nomes` e `assimilacao-gatilhos` (gatilho e manifestação). Todas são d20. Use **eventos** quando uma cena for alterada ou interrompida, e **reviravoltas** quando o oráculo responder “mas…”.

Tabelas de ambientação da Lore, todas d12 (uma coluna por rolagem): `salas` (colunas por tema: estação, ruína da antiga Terra, selva, sonho), `armadilhas`, `enigmas`, `chefes`, `inimigos`, `ruinas`, `mundo-sonhos`, `localidades`, `facoes`, `faccoes-detalhes`, `missoes`, `viagem`, `campanha` e `criaturas-extras`. No site, a página do modo solo tem **Geradores** que combinam essas tabelas: calabouço (com mapa sem texto), ruínas, mundo dos sonhos, localidade, facção, NHP, criatura, NPC, missão, viagem, encontro, loot, reviravolta e campanha. A mesma semente repete o resultado e é possível travar partes ao gerar de novo.

## 10. Descanso e downtime

Sanidade é a Determinação (PD). O descanso recupera **PV e PD** (mínimo 1 de cada, se faltar) e custa tempo e risco:

| Tipo | Quando | PV e PD | Tempo | Custo |
| --- | --- | --- | --- | --- |
| Curto | respiro sem perigo imediato | 10 % do máximo | 1 h | teste de caos |
| Longo | noite em lugar defensável | 50 % do máximo | 8 h | teste de caos; encerra habilidades mantidas |
| Completo (downtime) | lugar seguro, com cuidados | 100 % do máximo | 1 dia | sem teste de caos; encerra habilidades mantidas |

- **Teste de caos:** role 1d10 contra o Fator de Caos. Resultado par e dentro do Fator: descanso **interrompido** (recupera só metade; narre um evento da tabela de eventos). Ímpar: o local mudou, ajuste a cena.
- Com 0 PD, qualquer descanso devolve PD e, portanto, o controle.
- O site registra o descanso no diário e soma as horas ao tempo de jogo.

## 11. Tela única e próximos passos

A página `rpg/solo.html` é uma tela única de jogo:

- **Palco:** o mapa hexagonal (ou o calabouço, ou o combate) fica sempre à vista. Cada cena gera marcadores: ⚔️ inimigo, 👤 NPC, 🎁 loot, ⚠️ perigo, 🔮 círculo de ritual e 🎒 itens do chão. Toque num marcador para ver o cartão de ações (enfrentar, falar, buscar loot, investigar, ir até lá).
- **Topo:** aventura, cena, Fator de Caos, relógio do mundo, Oráculo, Diário e o menu **Mestre** (configurações, geradores, tokens, exportações e regras).
- **Lateral "Agora":** últimas ocorrências e os botões Encerrar turno, Finalizar cena e Oráculo rápido (no celular é uma gaveta).
- **Dock do personagem:** retrato, PV, PD (que também é a Sanidade), Mover, Atacar, Rituais, Mochila, Assimilações, Descansar, Testar perícia e o resumo de defesa.
- **Automático:** mundo, relógio, iniciativa, turnos de criaturas e NPCs, geração dos marcadores e salvamento local. O jogo pede confirmação ao gastar PD, usar item, descansar muito, encerrar a sessão ou escrever no repositório.
- **Tutorial:** na primeira partida aparecem sete dicas curtas (cena, mapa, marcadores, dock, topo, Mestre e salvamento). Toque em ❓ no topo para rever.
- **Escolher personagem:** em ⚙ Mestre › Personagem os personagens e NPCs aparecem como cartões com retrato; cada ficha aparece uma só vez.
- **Gravação:** o jogo grava a ficha só no navegador, e só quando algo mudou nela. O envio ao GitHub acontece apenas quando você usa os botões de sincronização.
- Os NPCs do mapa andam um hexágono vizinho por vez.

Pendências: `PENDENCIAS-SOLO.md` e `ROADMAP-SOLO.md`.

## 12. Propriedades de arma e características de armadura

Regras sugeridas para playtest, aplicadas pelo solo e pela cena de combate (`scripts/propriedades-equipamento.js`). Para mudar um valor, edite a tabela desse arquivo. Propriedades sem efeito numérico ficam por conta da narração.

### Armas

| Propriedade | Efeito |
|---|---|
| Leve | +1 na iniciativa. |
| Pesada | −1 no teste e +2 de dano. |
| Duas mãos | +2 de dano; ocupa as duas mãos. |
| Versátil | +1 de dano (empunhadura ajustada à situação). |
| Alcance | +1 casa de alcance. |
| Arremesso | pode ser arremessada a até 3 casas; a arma cai no chão do alvo. |
| Rápida | +2 na iniciativa. |
| Precisa | +2 no teste de ataque. |
| Brutal | +3 de dano e −1 no teste. |
| Não letal | nunca reduz o alvo a menos de 1 PV. |
| Quebra-armadura | ignora 2 pontos da armadura do alvo. |
| Mágica | +1 no teste de ataque; conta como dano mágico. |
| Canalizadora | +1 de dano; serve de foco para rituais. |
| Área | atinge também quem está ao redor do alvo: o mestre/jogador rola o dano para cada um. |
| Recarga | depois de atacar, gaste o próximo turno recarregando. |
| Sokar | propriedade especial: aplique o efeito descrito na própria arma. |
| Vampírica | cura o portador com a porcentagem do dano causado (`porcentagemRouboVida`). |

Outras regras: o bônus de dano soma ao dano base (e dobra no crítico); o de teste soma ao teste de ataque; o de iniciativa usa o maior bônus entre as armas da ficha.

### Armaduras

| Característica | Efeito |
|---|---|
| Leve | peça leve: sem efeito extra além da categoria. |
| Reforçada | +1 de redução de dano. |
| Flexível | +1 em Acrobacia e Atletismo. |
| Silenciosa | +1 em Furtividade. |
| Camuflada | +1 em Furtividade. |
| Oculta | +1 em Furtividade; não aparece à primeira vista. |
| Impermeável | ignora chuva, lama e água: sem penalidades de clima molhado. |
| Isolante | protege de choques e de temperaturas extremas por contato. |
| Resistente a fogo | imune a em chamas. |
| Resistente a frio | imune a lento. |
| Resistente a veneno | imune a envenenado. |
| Resistente a maldições | imune a amedrontado. |
| Mágica | +1 de redução de dano. |
| Absorvente | +1 de redução de dano. |
| Regenerativa | regenera PV a cada turno (condição regenerando). |

A grafia antiga "Resistência a frio" vale como "Resistente a frio". Só peças equipadas contam; bônus de redução entram na Defesa.

## Downtime jogável e testes

- **Downtime:** no painel de descanso, escolha de 1 a 30 dias e jogue um dia por clique. Cada dia é um descanso completo (1 dia) seguido de um teste de caos: pode trazer uma oportunidade ou um ataque ao personagem ou ao local, que abre um combate.
- **Fim de sessão:** registra o resumo e sobe 1 nível se a sessão teve 5 cenas ou mais.
- **Rolagens:** todo teste combina um atributo e uma perícia do personagem; não há dados avulsos.

## Downtime (catálogo, NPCs e missões)

Painel "Downtime" em `solo.html`, por personagem, com estoque de recursos separado do inventário (sem dinheiro).

- `rpg/downtime/categorias.json`: categorias, complexidades (tempo, dificuldade, etapas), unidades, recursos, interações com NPCs.
- `rpg/downtime/acoes.json`: catálogo de ações; novas ações e categorias entram só editando o JSON.
- `rpg/downtime/eventos.json`: complicações, ganchos e modelos de missão.
- `rpg/downtime/estado/<id>.json`: estado do personagem (também salvo no navegador; aba Dados exporta, importa e salva no repositório).

Ações livres podem ser criadas na hora e salvas no catálogo. Projetos longos têm etapas, pausa e retomada; NPCs podem executar tarefas em paralelo ou ajudar. Toda rolagem usa atributo + perícia da ficha. Quando a tela única de jogo for criada, o painel será movido de lugar.

Integração com o mundo: cada dia que fecha no downtime faz um teste de caos (oportunidade vira missão no quadro; ataque ao personagem ou ao local abre combate) e avança o relógio do mundo. Na aba NPCs dá para recrutar pessoas do mundo vivo (se morrerem lá, ficam ausentes). As ações "Colher rumores", "Dormir e sonhar" e "Apoiar/Sabotar facção" usam o mundo (a facção é a escolhida no painel do mundo). "Estudar e preparar um ritual" exige que o MONISTA-1 já tenha se criado (`exige.ritual` no JSON). Para salvar em outro ramo do GitHub, defina `downtime-ramo` no localStorage.

## Personagem, fichas e calabouço (atualização)

- **Criar personagem**: o botão do painel Personagem abre o assistente de criação; ao voltar, a ficha nova já é o personagem do solo.
- **Sincronizar com o GitHub**: os botões do painel Personagem usam o mesmo caminho da ficha (token, diálogo de conflito, backups). Fichas do repositório viram cópia local ao gravar.
- **Mapa do calabouço**: as salas visitadas ficam marcadas e o botão "Exportar mapa (PNG)" salva a imagem do que você já explorou.
- **Geradores no papel**: `rpg/solo/GERADORES-PAPEL.md` traz a receita de cada gerador e todas as tabelas numeradas, para rolar com dados de verdade (gerado por `node scripts/gerar-papel-geradores.js`).

## Morte, marcos e sessão completa

- **Marco:** registre-o com **Registrar marco** (usa a nota); concluir um calabouço ou vencer um chefe registra um sozinho. Com 5 cenas ou 2 marcos, **Fim de sessão** sobe 1 nível.
- **Fim de sessão** também faz o descanso entre sessões (1 a 30 dias, cada dia é um descanso completo) e passa o tempo no mundo.
- **Registrar morte:** zera a vida, sobe o Caos e entra no histórico do mundo; NPCs próximos reagem e os sonhos passam a mostrar a lápide.
- **Calendário** do downtime: aba com prazos de missões, tarefas e manutenção de ração.
- **Exportar/Importar sessão completa:** um só arquivo com diário, mundo e downtime. Aventuras de exemplo em `rpg/solo/aventuras/`.

## Tela narrativa

A tela principal do modo solo começa **narrativa**: mostra a cena, o objetivo e o que acabou de acontecer. Ela muda para a **exploração** (mapa ou calabouço) com o botão “Explorar” (ou “Mover” na barra de baixo) e para o **combate** quando ele começa. “Finalizar cena” volta à narrativa.

## Reações, persistentes e dano de sanidade
- **Reação a ataques:** quando uma criatura ou NPC inimigo ataca o personagem com um teste, abre-se uma janela para Defender (metade do dano), Esquivar (evita) ou Contra-atacar (evita e revida). A reação é um teste contra o do atacante. Cada reação no mesmo round tira um passo dos dados (de 2 em 2, até d2; a quantidade de dados não muda). O contador zera quando volta a vez do personagem.
- **Habilidades persistentes:** ativá-las na folha da mochila/defesa cobra o custo em PD e soma seus bônus (armadura, perícia, atributo, dano e cura) às rolagens e ao combate.
- **Dano de sanidade:** habilidades de criaturas aceitam `detalhes.danoSanidade` (dados, ex.: `"1d6"`) e `detalhes.bonusDanoSanidade`. O dano tira PD do personagem (a resistência reduz à metade) e vale junto ou separado do dano de PV.
- **Chão:** itens já retirados e ainda não guardados têm o botão "Descartar recuperação", que os devolve ao chão.
