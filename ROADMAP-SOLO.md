# Roadmap: modo solo

Objetivo: poder jogar o sistema sozinho, com a Lore principal como pano de fundo. Os números e as regras do modo solo são rascunhos para playtest.

## Registro de decisões e do que já foi feito
Decisões do dono do projeto (valem para o desenvolvimento):
- O único gatilho de Assimilação é a sanidade baixa (PD em 5% ou menos); oráculo, eventos e estresse narrativo não disparam o teste. As tabelas de gatilho são só ambientação.
- Os playtests ficam na Fase 6, por último.
- O modo downtime (Fase 5.5) é uma forma de jogo própria: sem combate obrigatório e com interações com NPCs.
- Regras de descanso, de propriedades de armas e de características de armaduras foram definidas por mim como rascunho para playtest (`GUIA-SOLO.md` §10 e §12); o dono ajusta ou acrescenta depois. Propriedades, características e condições são escolhidas em listas (catálogo do mestre e editor da ficha), sem texto livre.
- Sem campanhas pré-definidas: o mundo é vivo (Fase 4). Tudo o que o solo gera como ficha (NPCs, NHPs, criaturas…) é salvo como se o dono a tivesse criado e as edições na ficha voltam ao solo.
- Nenhuma intervenção do dono no que o solo gera: ele só decide e age com o próprio personagem e reage ao que acontece no mundo. Tudo (NPCs, NHPs, criaturas, chefes, localidades, eventos, consequências) é gerado e resolvido sozinho, sem pedir texto, escolha ou aprovação ao jogador.
- Dois modos de uso dos geradores: (1) fora do jogo (ferramentas), todo gerador tem botões para criar os seus recursos manualmente; (2) durante o jogo no modo solo, tudo é automático e os únicos botões são as ações do personagem (atacar, lançar ritual, mover, usar item, descansar etc.); nada de botões de gerador, de salvar ficha ou de enviar ao chão na tela de jogo.
- NHPs são NPCs de nível acima de 200 (mesma ficha de NPC). Por padrão, as vontades das NHPs podem afetar o universo inteiro.
- Localidades não geram ficha: ficam no estado do mundo (Fase 4).
- Todo tipo de criatura pode ser gerado, com imagem própria, inclusive chefes e suas fases.
- Ficha da Briar sem armadura e "Armaruda 1" removida do catálogo; fichas antigas trocam grafias velhas ("Resistência a frio") pelos nomes da lista ao carregar.

Feito até aqui: descanso (curto, longo, completo), fim de sessão, cenário e próxima cena, chão por local, rolagem pura compartilhada (`rolagem-pura.js`) com "Dados extras", Furtividade guardada e dados 3D, roubo de vida, propriedades e características com efeito no solo e na cena (`propriedades-equipamento.js`), condições passivas e imunidades por lista, duração dos efeitos mantidos por cena, seção 4 (armas, armaduras, rituais e habilidades), mapa de exploração hexagonal com círculos de ritual, seções J e K (tudo gravado na ficha, incluindo o botão "Subir de nível"; loot, recompensas de chefes e de missões no chão; testes de sequência, de loot e de mochila, colete e bolsos), gerador de ficha de NPC com retrato procedural (`ficha-gerada.js`, `retrato-procedural.js`) e sincronização ficha → solo das fichas criadas nele (`origemSolo`, `estado.criados`). 364 testes passam (`node --test scripts`).

Feito desde então: mundo vivo (NPCs, facções com reputação, sonhos, agentes das NHPs), relógio por descanso, mapa e combate, rituais (do jogador e de NPCs) bloqueados até o MONISTA-1. Falta fazer, em ordem sugerida (detalhes em `PENDENCIAS-SOLO.md`): (1) NPCs e NHPs de nível acima de 200 com retrato próprio; (2) criação automática de fichas, sem botão; (3) gerador de criaturas, chefes, fases e imagens; (4) relógio e estado do mundo (Fase 4); depois Fase 5.5 (downtime), Fase 5 (interface única de jogo, desenho ainda por definir) e Fase 6 (integração e playtests). Pendências menores: ligar o mapa ao calabouço gerado e ao alcance de rituais; teste sobre todas as fichas de `rpg/personagens` e `rpg/npcs`; ganho de progressão no fim da sessão; extrair o restante de `rolagem-dados.js`; sincronização solo → ficha para fichas geradas de criaturas.

## Fase 0 – Decisões
- [x] Estilo: narrativo com oráculo, com combate pela Cena de combate existente.
- [x] Ciclo de jogo: cena → pergunta ao oráculo → ação/teste → consequência → diário (`GUIA-SOLO.md`).

## Fase 1 – Jogável no papel (MVP, sem código)
- [x] `GUIA-SOLO.md`: oráculo sim/não (d20 + d6), Fator de Caos, diário.
- [x] Tabelas aleatórias em JSON (eventos, locais, NPCs, reviravoltas, ganchos, clima, tesouros, perigos, rumores, sonhos, NHPs, nomes etc.) em `rpg/solo/tabelas/`; primeira versão, para ampliar.

## Fase 2 – Ferramentas no site
- [x] Página `rpg/solo.html` (primeira versão); com ficha integrada (PV, PD e testes de perícia); falta o dado 3D de `dado.html`.
- [x] Botões do oráculo e rolagem nas tabelas, com histórico.
- [x] Diário de sessão salvo no navegador, exportável e importável em JSON ou Markdown.
- [x] Rastreadores: fios da trama, NPCs, locais e Fator de Caos.

## Fase 3 – Combate e exploração solo
- [x] Combate sem mestre: tabela de comportamento das criaturas (`comportamento-criaturas`), usada pelos geradores de criatura e encontro.
- [x] Criaturas geradas por nível a partir do bestiário.
- [x] Exploração por tabelas de local e evento; cenário escolhido entre as imagens de `localizacoes.html` e salvo na aventura.
- [x] Loot a partir do catálogo.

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
- [x] Versão em papel de cada gerador (`rpg/solo/GERADORES-PAPEL.md`, gerada das tabelas por `scripts/gerar-papel-geradores.js`, com teste de atualização).
- [x] Mapa do calabouço: salas visitadas marcadas (contador "N visitadas", `calaboucoSolo.mapaVisitado`) e botão "Exportar mapa (PNG)" (`interfaceCalaboucoSolo.desenharMapa`).

## Fase 3.6 – Integração total com os sistemas da ficha e do repositório
Objetivo: o modo solo deve usar a lógica que já existe nos scripts da ficha e nas demais páginas, sem reimplementar regras. Fontes de verdade das regras: `rpg/regras/` (criação de ficha, cálculos da ficha, dano/combate/testes, progressão de nível e de classe/subclasse). Regra de implementação: onde a lógica hoje está presa ao DOM da ficha (`rolagem-dados.js`, `assimilacoes-ficha.js`, `habilidades-ficha.js`, `interface-inventario.js`), extrair a parte pura para um módulo comum, usado pela ficha e pelo solo, com testes; nunca copiar a regra.

**Regra geral: usar os mesmos scripts que já existem no repositório (ficha, regras, catálogos, módulos `scripts/*.js`) e não criar scripts novos, a menos que seja realmente necessário.** Antes de criar qualquer arquivo, verificar se um script existente já faz o trabalho ou pode ser estendido/refatorado (por exemplo, extraindo a parte pura). Quando um script novo for inevitável, registrar o motivo em `rpg/solo/INTEGRACAO.md`.

Estado hoje (levantado nos scripts): o solo já usa `armazenamento-fichas`, `progressao-ficha`, `progressao-classes` (bônus de habilidades persistentes), `equipamentos-ficha`, `inventario-ficha` (peso, volume, armadura) e `simulacao-combate`. Ainda não usa: assimilação, aura, críticos/vantagem/dados guardados, furtividade guardada, chão, criação de ficha, sincronização, bestiário completo, cena de combate, localizações e ajuda.

### A. Inventário e controle
- [~] Inventário de integração em `rpg/solo/INTEGRACAO.md` (criado; atualizar a cada passo): cada funcionalidade da ficha e das páginas, o script/arquivo responsável, o estado no solo (feito, parcial, falta, não se aplica com motivo) e o teste que a cobre. A fase só termina com tudo "feito" ou "não se aplica" justificado.
- [x] (`integracao-cobertura.test.js`) Teste de cobertura: lista as funções exportadas dos módulos puros (`module.exports`) e falha se alguma não estiver no inventário ou não for usada pelo solo.
- [ ] Regra de manutenção: toda funcionalidade nova da ficha ou do repositório entra no inventário antes de ser dada como pronta.

### B. Personagem
- [x] Criação (feito: botão "Criar personagem (assistente)" abre `ficha-rpg-editavel.html?solo=1` com o assistente aberto; ao voltar, a ficha nova vira o personagem do solo): abrir o assistente de criação (`assistente-ficha.js` e `assistente-ficha-dados.js`: início, identidade, atributos, perícias, habilidades, armas e rituais, revisão, sorteios) a partir do solo e voltar direto para jogar; ou criar/importar na `menu-ficha.html` (`menu-ficha.js`).
- [~] Identidade visual da ficha (feito: cartão do personagem no solo com retrato, fundo e barras de Vida e Determinação, `cartao-personagem.js`; falta moldura de símbolos e popups): retrato, fundo, metadados, moldura de símbolos e popups de símbolos (`retrato-ficha.js`, `fundo-ficha.js`, `metadados-ficha.js`, `moldura-simbolos.js`, `simbolos-popups.js`) no cartão do personagem do solo.
- [x] Armazenamento e sincronização (feito: botões Conectar/Sincronizar do `criarInterfaceSincronizacao` no painel Personagem, com o mesmo diálogo de conflito da ficha e a validação `validacao-ficha-solo.js`; "Gravar ficha agora" força a gravação): fichas locais, backups, geração, importar/exportar, importar do repositório e sincronizar com o GitHub (`armazenamento-fichas.js`, `repositorio-fichas.js`, `importacao-github.js`, `sincronizacao-fichas.js`, `marcador-github.js`, `interface-sincronizacao.js`); alterações feitas no solo precisam passar pelo mesmo caminho de salvar/conflito da ficha.
- [ ] NPCs e modo mestre da ficha: NPCs de `rpg/npcs/` com valores ocultos/revelados (`ficha-npc-valores-ocultos`), usados como aliados e rivais no solo.
- [ ] Ficha jogável: atributos, perícias, passo dos dados, PV, PD (sanidade/determinação), defesa, deslocamento, aura e estados de vida e sanidade (`progressao-ficha.js`: `estadoRecurso`, `estadoSanidade`, `intensidadeAura`, `calcularRecursos`, `aplicarEfeitoRecurso`), com as mesmas fórmulas e mensagens.
- [ ] Progressão: subir/diminuir nível, redistribuir pontos, backups de progressão e visualização por classe e subclasse (`progressao-ficha.js`, `progressao-classes.js`, `visualizacao-progressao.js`, `rpg/progressao/`); o solo oferece subir de nível por marcos da campanha.
- [x] Classes sem arquivo em `rpg/progressao/` resolvidas: `scripts/gerador-classes.js` (progressão por tabela de graus e geração de classes/habilidades por tema) gerou atirador, lutador, ocultista, elementalista, ojubo, bardo, engenheiro e iyawo (`node scripts/gerar-classes-faltantes.js` não sobrescreve arquivos).

### C. Assimilação
- [x] Gatilho: usar `assimilacoes-ficha.js` (`limiarAtingido`: cruzar de mais de 5% para no máximo 5% da Determinação restante) sempre que a PD cair no solo, por qualquer causa (ritual, dano de sanidade, evento, tabela), respeitando NPC com valores ocultos.
- [x] Teste de Assimilação: rolar com a mesma regra (`rolarTeste`, `classificarDado`, `quantidadeDados`; baixa gera Inoportuna, média Evolutiva, alta Adaptativa), montar a pilha às cegas (`montarPilha`, metade dos dados, nunca todas) e escolher as cartas, com a interface de cartas da ficha reaproveitada.
- [~] Cartas e níveis (feito: gaveta, adicionar/remover, Vida máxima, diário; falta aplicar `efeitos` de perícia/dados e `condicionais` nos testes): catálogo e arte (`assimilacoes-catalogo.js`, `assimilacoes-arte.js`, `rpg/assimilacoes/`), adicionar, remover e subir nível; aplicar `efeitos` (bônus em perícias, dados e Vida) e `condicionais` (cartas ativadas na rolagem) em todos os testes do solo.
- [ ] Narrativa: registrar gatilho, cartas e efeitos no diário e usar a tabela `assimilacao-gatilhos` apenas como ambientação do que acontece quando a sanidade fica baixa. O único gatilho é a sanidade baixa (PD em 5% ou menos); oráculo, eventos e estresse narrativo não disparam o teste.

### D. Rolagens
- [ ] Mesmas regras de rolagem da ficha em toda ação do solo: quantidade e passo de dados por perícia, vantagem/desvantagem (`ajuste-dados.js`, limite de remoção), críticos que dobram dano (`calcularRolagem`, `identificarCriticos`, `calcularDano`), dano e cura de vida e de sanidade, dano de longo prazo, resistência/dificuldade e efeito de habilidade (`calcularEfeitoHabilidade`). Parcial: vantagem/desvantagem ("Dados extras") e Furtividade já vêm de `rolagem-pura.js`, usado também pela ficha; falta extrair o restante de `rolagem-dados.js`.
- [x] Dados guardados e Furtividade guardada (`furtividade-guardados.js`, limite de 6): guardar, gastar e somar o bônus furtivo nos ataques. Feito: painel "Dados extras e Furtividade" no solo, guardada na ficha e gasta nos ataques (inclusive no combate).
- [x] Dado 3D e animação (`dado-3d.js`, `dado.js`, `rolagem-dados.js`, `criatura-rolagem.js`) em todo teste, com opção de desligar para jogar rápido; resultado e detalhes vão para o diário. Feito: caixa "Animar dados 3D" no solo.
- [x] Extraído de `rolagem-dados.js` para `rolagem-pura.js` (`rolarGrupos`, `rotuloAjuste`, `totalTeste`, `textoTotalTeste`, com `aleatorio` injetável e testes) usado por ficha, criatura e `simulacao-combate.js`; falta separar a coleta de bônus (habilidades, armadura, assimilações) de `jogar`. Original: um módulo puro de rolagem usado pela ficha, pelo solo, pela cena de combate e pela criatura.

### E. Habilidades, rituais e equipamentos
- [ ] Habilidades: listar por classe e nível, custo (`custoBase`, `cobrarDeterminacao`), ativas e persistentes (`estaAtiva`, `listarAtivas`, `custoPersistente`), bônus de armadura (`bonusArmaduraAtivas`), detalhes e efeito por nível (`habilidades-ficha.js`, `progressao-classes.js`).
- [ ] Rituais: custo em PD, resistência, dano/cura em dados, bônus de armadura de rituais mantidos (`rituaisAtivos`, `bonusArmaduraRituais`), manter e encerrar ritual, com falha por PD insuficiente (mesma mensagem da ficha).
- [ ] Armas, armaduras, colete, mochila e bolsos: equipar, guardar, trocar, mover e girar itens na grade, limites de contêiner e carga (`inventario-ficha.js`, `equipamentos-ficha.js`, `interface-inventario.js`), penalidades de peso, volume e armadura pesada e bônus de armadura leve.
- [ ] Chão e saque: itens soltos do chão (`chao-ficha.js`, `rpg/Chão/itens.json`) com `receberDoChao`, `equiparDoChao`, `visivelNoChao`; o loot dos geradores cai no chão ou entra no inventário real, nunca só no diário.
- [ ] Catálogo completo: todo item, arma, armadura, ritual, habilidade, mochila e rig de `rpg/equipamentos/` disponível no solo (loja, loot, recompensas) via `catalogo-mestre.js`/`equipamentos-ficha.js` (`carregarCatalogo`), incluindo categorias, empilháveis, propriedades, penalidades e duração; o `loot-catalogo.json` deve sair do mesmo catálogo e ter teste de que está em dia (já existe).
- [ ] Catálogo do mestre: criar, editar e remover entradas pela `catalogo-mestre.html` e ver o efeito imediato no solo; o `README.md` de `rpg/equipamentos/` descreve o formato.

### F. Criaturas e combate
- [ ] Bestiário: criaturas completas de `rpg/bestiario/criaturas.json` (`bestiario.js`): atributos, perícias, ataques, habilidades, resistências, imagem e nível; encontros, NHPs e servos usam a ficha inteira, não só nome e nível.
- [ ] Ficha de criatura e edição (`criatura-ficha.js`, `criatura-editar.html`, `criatura.html`): criar ou ajustar uma criatura durante o jogo (mutação, culto e marca dos geradores) e salvar no bestiário.
- [ ] Criaturas chefes (feito: marcação `chefe` no bestiário e editor, opção “Com chefe” nos geradores de criatura/encontro e sala de chefe do calabouço; fases (fichas completas dentro do chefe, só visíveis nele; a seguinte entra quando a vida da anterior chega a zero) e recompensas do catálogo; recompensas já vão ao chão pelos geradores; a cena de combate (`cena-combate.js`) já troca de ficha, nome, imagem e vida ao zerar a vida de uma fase; o combate do solo também troca de fase): alterar o bestiário (`rpg/bestiario/criaturas.json`, `bestiario.js`, `criatura-ficha.js`, `criatura-editar.html`, `criatura.html`) para que, ao criar ou editar uma criatura, haja uma marcação que diga se ela pode ser chefe ou não. Os geradores de criatura e encontro só escolhem chefes entre as criaturas marcadas, e o solo usa a marcação para gerar encontros de chefe. Criaturas já existentes ficam como não chefe até serem marcadas. Regras de poder, fases e recompensas do chefe ainda serão definidas; não inventar canon da Lore.
- [x] Condições de combate (37, valores sugeridos para playtest; tabela `efeitosCondicao` em `combate-solo.js`): movimento (lento, imobilizado, derrubado, fatigado, exausto, emaranhado, agarrado, acelerado), perda de turno (atordoado, paralisado, inconsciente, petrificado), bloqueios (silenciado, desarmado, fascinado), alcance 1 (cego, derrubado), dado de medo d20 (amedrontado, apavorado), penalidade em testes e dano (enfraquecido, abalado, alquebrado, debilitado, enjoado, ofuscado, confuso, indefeso, doente), armadura (vulnerável, desprevenido, paralisado, inconsciente, protegido, petrificado), PV por turno (sangrando −2, em chamas −3, envenenado −2, doente −1, regenerando +2), confuso ataca alvo aleatório, surdo não pode ser convencido, e benefícios (inspirado, fortalecido). Podem ser aplicadas em si mesmo.
- [x] Itens em combate (`itens-combate.js`, valores sugeridos para playtest): itens dos recipientes equipados com efeito entram no seletor de ações como “Usar …” (pessoal, alcance 0), gastam uma unidade e podem curar por dados, remover condições e aplicar uma condição. Vale o campo `efeito` do item ({ cura, duracao, condicao, remove }, editável em Itens no catálogo do mestre; bloco vazio é descartado) ou, sem ele, a tabela por nome: Ataduras (1d6, tira sangrando), Caixa de Primeiros Socorros (2d6, tira sangrando e envenenado), Kit Médico Avançado (3d6, tira sangrando, envenenado, doente e enjoado), Analgésicos / Estimulante (inspirado por 3 rodadas, tira fatigado e abalado) e Calmante / Sedativo Leve (tira amedrontado, apavorado, abalado e confuso).
- [x] Cenário do combate (valores sugeridos para playtest): cada combate sorteia 3–5 paredes, 3–5 terrenos difíceis e 2–4 coberturas nas colunas centrais (`gerarObstaculos`). Cobertura (◈) não bloqueia visão nem movimento, e quem está nela ganha +2 de armadura contra golpes diretos (não vale contra efeitos contínuos nem contra alvo vulnerável). Parede não pode ser pisada nem atravessada e bloqueia a linha de visão de ataques e rituais; terreno difícil custa 2 de movimento. O movimento usa o menor caminho (Dijkstra), e criaturas e NPCs contornam as paredes e procuram uma casa com linha de visão.
- [x] Combate (recriado do zero): painel “Combate” em `solo.html` (`combate-solo.js`, `interface-combate-solo.js`). Rodadas por iniciativa (teste de Emoção e Aptidão) numa grade hexagonal 10×8; no turno, selecionar um hexágono e confirmar o movimento (até 6) ou a ação (1 por turno). O alcance vem do campo numérico `alcance` (0 a 100 casas; 0 = só em si) da arma, do ritual ou da habilidade; textos antigos ainda são lidos (Corpo a corpo = 1, Curto = 4, Médio = 8, Longo = 12; sugestões de playtest); ações sem alcance definido, incluindo o ataque genérico de bruxaria e de pontaria, ficam indisponíveis. Criaturas e NPCs (aliados ou inimigos) jogam sozinhos contra o oponente mais próximo; criaturas nunca hesitam, NPCs hesitam com 1 no d6 e o jogador pode convencê-los (Carisma + Emoção contra 12 + nível, −4 se hesitou) a se voltar contra os seus. Chefes trocam de fase ao zerar a vida; o PV volta à ficha e o resumo vai ao diário. A cena `cena-combate.html` segue como ferramenta do mestre. Efeitos automáticos: armas, rituais e habilidades têm dados de dano e de cura, duração em rodadas e resistência (atributo, perícia e dificuldade separados); o alvo rola a resistência sozinho (sucesso = metade do dano e sem efeito contínuo) e efeitos com duração agem no início do turno do alvo sem defesa (valores de playtest). Condições: lento (metade do movimento), imobilizado (sem movimento) e atordoado (perde o turno) entram quando o alvo falha na resistência (ou não há teste), duram `duração` rodadas e expiram ao fim do turno do alvo; a condição vem do campo `condicao` ou de palavras do efeito (valores de playtest). Também cego (alcance máximo 1), silenciado (sem habilidades e rituais) e desarmado (sem armas); o campo `condicao` tem seletor nos editores, no catálogo e no assistente. Amedrontado rola um dado de medo (d20): dados lançados com valor menor que o dele são invalidados (valem 0). Enfraquecido: −2 no dano. Derrubado: metade do movimento e alcance 1. Vulnerável: ignora a armadura. Sangrando (2 PV) e em chamas (3 PV), envenenado (2 PV) ferem no início do turno do alvo. Já existem 35 condições, obstáculos (parede, terreno difícil, cobertura), linha de visão (`linhaLivre`) e o alcance dos 11 rituais cadastrados (valores de playtest). Falta: alcance das 82 habilidades (as 48 com dano ou cura ficam indisponíveis no combate até ganharem `alcance`) e cenário de fundo.
- [ ] Cenários de combate: imagens de `rpg/imagens/cenarios` (`localizacoes.js`) como fundo, e cena salva em `rpg/cenas/`.

### G. Mundo, regras e plataforma
- [ ] Localizações: `localizacoes.html`/`localizacoes.js` para escolher o cenário da cena; locais, ruínas e localidades gerados podem ser salvos e reutilizados.
- [x] (feito: descrição da perícia no teste e painel Regras que lê `rpg/regras/*.md`) Regras e ajuda: abrir `rpg/regras/*.md` e as descrições de perícias e atributos (`ajuda-caracteristicas.js`) dentro do solo ao tocar num termo, sem duplicar texto.
- [ ] Plataforma: `offline.js`, `tela-cheia.js`, `voltar.js` e o service worker cobrindo todos os arquivos que o solo passar a usar (scripts, JSON, imagens e progressões).
- [ ] Acessibilidade e celular: as interfaces reaproveitadas da ficha (assimilação, inventário, combate) funcionam por toque e teclado na tela do solo.

### I. Campos e dados da ficha de personagem (`rpg/personagens/`, `rpg/npcs/`, `ficha-rpg-jogavel.html`)
Levantamento do formato real das fichas (`schemaVersion` 1) e do que o solo ainda não lê ou grava (conferido em `solo.js`, `equipamento-solo.js`, `interface-solo.js` e `simulacao-combate.js`). O solo deve ler, usar e gravar todos os campos abaixo, sem perder nenhum ao salvar a ficha.
- [x] (`solo-preservacao.test.js` passa todas as fichas reais por uma sessão do solo) Preservar a ficha inteira: ao salvar, o solo só altera o que mudou e mantém todo o restante (`schemaVersion`, `tipoFicha` de NPC, `origemRepositorio`, `retrato`, `fundo`, `dataLados`); teste que carrega todas as fichas de `rpg/personagens/` e `rpg/npcs/`, passa por uma sessão do solo e confirma que nenhum campo desconhecido foi perdido.
- [ ] `identificacao` (nome, nível, classe, subclasse), `atributos` (físico, mente, emoção) e `pericias` (as 20): usados em todos os testes, com `dataLados` (passo efetivo dos dados, já com penalidades) como fonte única do dado rolado, e com `recursos` (`vida-atual`, `vida-maxima`, `determinacao-atual`, `determinacao-maxima`, `defesa`).
- [ ] Defesa: `recursos.defesa`, `equipamentos.defesaSemArmadura`, `armaduraEquipada` e `armadurasEquipadas` (cabeça, tronco, pernas), calculadas pela regra "Defesa e armadura" de `rpg/regras/cálculos da ficha.md`; redução de dano (`reducaoDano`) por peça e do rig com `armaduraEmbutida`.
- [x] Armas: `pericia` (Luta, Pontaria, Bruxaria) que define o teste, `alcance`, `dano` (`dados` como "1d10 + 1d10", `tipo`, `bonus`), `propriedades` (Versátil, Canalizadora, Precisa, Rápida etc., hoje não usadas pelo solo), `porcentagemRouboVida` (cura parte do dano causado), `peso`, `largura` e `altura`. Feito: `Vampírica` + `porcentagemRouboVida` curam o portador no combate solo (`solo.rouboDeVida`) e as propriedades aparecem na descrição da ação. Regras definidas em `GUIA-SOLO.md` §12 (`propriedades-equipamento.js`): teste, dano, iniciativa, alcance, perfuração de armadura e não letal já valem no solo e na cena; Área, Recarga e Sokar ficam para a narração.
- [x] Armaduras: `slot`, `categoriaPeso` (leve, média, pesada), `bonusPericias`, `reducaoDano`, `caracteristicas`, `penalidades` e `equipada`; as `caracteristicas` hoje não são aplicadas. Feito: `caracteristicas` aplicam redução de dano, bônus de perícia, imunidades e regeneração (`GUIA-SOLO.md` §12); Impermeável, Isolante e Leve ficam para a narração. O catálogo do mestre e o editor de equipamentos da ficha escolhem propriedades e características numa lista com a regra de cada uma.
- [x] Rituais e habilidades: `custo`, `resistencia` (`teste` e `dificuldade`, ainda não usada pelo solo), `duracao` (instantâneo, próximo turno, cena…, hoje ignorada), `isDano`/`isCura`, `quantidadeDadosDano`/`Cura`, `tipoDados`/`tipoDadosCura`, `bonusDano`/`bonusCura`, `bonusArmadura`, `bonusPericia`, `bonusAtributo`, `efeito` e `persistente`; a duração controla até quando o efeito e o custo mantido valem. Nota: `resistencia` e `duracaoRodadas` já são usadas no combate solo (`combate-solo.js`); falta interpretar `duracao` em texto (cena, próximo turno) fora do combate.
- [ ] Inventário: `mochila`, `rig` e `bolsos` com `colunas`, `linhas`, `itens` (tipo, quantidade, posição x/y e `rotacao`), `categoriaPeso` e `penalidades`; `recebimentosChao` (ids de itens já recebidos do chão, para não duplicar saque); itens com `largura` e `altura` na grade.
- [ ] `furtividadeGuardados` (dados guardados, limite de 6) e `assimilacoes.cartas` (`id` e `niveis` desbloqueados) lidos e gravados pelo solo, ligados às seções C e D.
- [ ] Ficha jogável (`ficha-rpg-jogavel.html`): "Dano de longo prazo", "Valor de dano ou cura" e "Efeito recebido" (aplicar dano/cura de Vida e de PD), "Jogar selecionados" (rolar vários dados de uma vez), painel de rolagem com resultado, subir/diminuir nível e redistribuir, backup original e baixar backup, substituir ficha, exportar/importar ficha, importar do repositório, editar/deletar personagem e tela cheia; cada ação precisa de equivalente (ou link direto) no solo.
- [ ] Regras numéricas da ficha usadas sem cópia: 2 maiores dados de cada pool no dano base, bônus fixo de nível (cresce até +10 no nível 100), crítico por tipo de dado (d20: 20, 19 ou 18; d18: 18 ou 17; demais: máximo ou 1 abaixo) e quantidade de resultados iguais exigida por faixa de nível e dano dobrado (`rpg/regras/dano, combate e testes.md`, `progressão de nível.md`, `cálculos da ficha.md`).

### J. Tudo o que muda no solo fica salvo na ficha
- [x] (feito: PV, PD, `vida-maxima`, `assimilacoes` e habilidades persistentes já são gravados; consumo de itens da mochila, colete e bolsos também; posição dos itens, equipamentos e `recebimentosChao` já passam pela interface compartilhada de inventário; o botão "Subir de nível" (`solo.subirNivel`) ajusta PV e PD máximos pela fórmula da ficha, preserva o dano sofrido, registra no diário e grava o nível em `identificacao.nivel`; `furtividadeGuardados` já é gravado, e `determinacao-maxima` também) Gravar na ficha do personagem jogável ou do NPC tudo o que o solo alterar: PV e PD atuais, `vida-maxima` (cartas), nível e progressão, `assimilacoes.cartas`, `habilidades`/rituais ativos, `inventario` (mochila, rig, bolsos, posição e rotação dos itens), `equipamentos` (armas, rituais, armaduras, `armaduraEquipada` e `armadurasEquipadas`), `furtividadeGuardados` e `recebimentosChao`. Hoje o solo só lê a ficha e guarda os valores no estado da aventura.
- [x] Usar o mesmo caminho de salvar da ficha (`armazenamento-fichas.js`: `salvar`, backups, `substituirVersaoRemota`; `sincronizacao-fichas.js` para conflitos), sem gravar uma cópia paralela; fichas do repositório (`rpg/personagens/`, `rpg/npcs/`) viram ficha local antes de serem alteradas, com `origemRepositorio` preservada e aviso claro de que o arquivo do repositório não muda sozinho.
- [~] (feito: `aplicarNaFicha` preserva `schemaVersion`, `tipoFicha`, `origemRepositorio`, `retrato`, `fundo`, `furtividadeGuardados`, inventário e equipamentos, com teste; falta o teste sobre todas as fichas de `rpg/personagens/` e `rpg/npcs/`) Gravar só o que mudou e manter todos os outros campos (ver seção I); abrir a mesma ficha em `ficha-rpg-jogavel.html` (ou a de NPC) depois de jogar deve mostrar exatamente o estado do solo.
- [x] Teste: jogar uma sequência (dano, ritual, assimilação, equipar, saque), reler a ficha pelo `armazenamento-fichas.js` e comparar com o estado do solo; o diário registra o que foi gravado. (teste "sequência: dano, ritual, equipar e saque…" em `solo.test.js`)

### K. Mochila e loot no chão
- [x] Decisão: o solo usa o chão do repositório (`rpg/Chão/itens.json`, via `chao-ficha.js`). Itens empilháveis iguais pegos do chão (ou transferidos entre contêineres) somam automaticamente à pilha existente, na ficha jogável e no solo (`inventario-ficha.js`: `receberDoChao` e `transferir`).
- [x] A interface de mochila, colete, bolsos e equipamentos do solo é a mesma da ficha jogável (`interface-inventario.js` e `criarInterfaceEquipamentos`), e o que mudar nela é gravado na ficha.
- [x] (teste "personagem sem mochila equipa, troca e retira…" em `solo.test.js`) Todo personagem pode usar mochila, colete e bolsos no solo: equipar, trocar e retirar a mochila (`inventario.mochila`), guardar e tirar itens na grade com os limites de colunas, linhas, peso e volume (`inventario-ficha.js`, `interface-inventario.js`), mesmo sem ter começado com uma.
- [x] (feito: o gerador de loot envia itens ao chão do repositório e o painel "Chão do repositório" pega para a mochila com empilhamento; também envia os itens das salas de tesouro e de chefe do calabouço e dos andares das ruínas; equipar e soltar itens pelo diálogo do chão da mochila já existem; as recompensas de chefes do bestiário também viram itens do chão no encontro; combate usa "Deixar o loot do encontro no chão"; o gerador de missão também sorteia um item de recompensa que vai ao chão pelo mesmo botão) O loot encontrado (calabouço, tesouros, criaturas, recompensas) vai para o chão (`chao-ficha.js`, `rpg/Chão/itens.json`) e nunca direto para a mochila: cada item aparece no chão com nome, imagem e detalhes, e o jogador interage com ele (ver, pegar para a mochila, equipar, descartar), com `receberDoChao`, `equiparDoChao` e `recebimentosChao` para não duplicar.
- [x] O chão pertence ao local atual (campo "Local atual" da Aventura): cada item do chão fica marcado com o local onde foi visto pela primeira vez e só aparece nele, no painel do chão e no diálogo da mochila; mudar de local registra no diário o que ficou para trás e o que há no chão do novo local. O diário já registra o que foi pego e o loot deixado.
- [x] Teste: gerar loot, conferir que só existe no chão, pegar para a mochila respeitando os limites e conferir ficha, inventário e diário. (teste "loot gerado só chega à mochila ao ser pego do chão…")

### H. Testes de integração
- [ ] Cenário completo: criação → ficha jogável → ação e ritual → combate com criatura do bestiário → crítico → loot do catálogo no chão → equipar → PD cai a 5% → teste de Assimilação e carta → descanso, confirmando que ficha, diário, inventário e PD continuam coerentes.
- [x] (`paridade-rolagem.test.js`, com todas as fichas reais) Teste de paridade: a mesma rolagem (mesma semente) na ficha e no solo dá o mesmo resultado, para atributos, perícias, ataques, rituais, habilidades e armaduras.

## Fase 3.7 – Pergaminhos de ritual (modo solo e ficha)
Vale para o modo solo e para fora dele (ficha jogável, catálogo do mestre e chão). Reaproveitar `inventario-ficha.js`, `chao-ficha.js`, `interface-inventario.js` e `equipamentos-ficha.js`.
- [x] Lógica: tipo de item `pergaminho` (item com um `ritual` completo) aceito pelo chão e pelos contêineres; `usarPergaminho` e `aprenderPergaminho` (`inventario-ficha.js`) consomem o pergaminho; aprender recusa ritual já conhecido.
- [x] Rituais podem virar pergaminhos no chão: no catálogo do mestre (`catalogo-mestre.js`) publicar um ritual como pergaminho, e no solo/ficha largar no chão um pergaminho feito a partir de um ritual. O pergaminho pesa 0,1 kg e ocupa 1×1 (valor provisório).
- [x] Interface do inventário (`interface-inventario.js`): exibir o pergaminho com o nome do ritual e os botões "Usar" e "Aprender"; ambos gastam o pergaminho. Os dois funcionam na ficha jogável e no solo.
- [x] Usar: lança o ritual uma vez com as rolagens e regras da ficha (`simulacao-combate.js`/`rolagem-dados.js`), no solo com registro no diário. Custo em PD: o do ritual normal (`custoUsarPergaminho`).
- [x] Custo de aprender: 10 × o custo de uso do ritual (`custoAprenderPergaminho`, feito). O jogador pode analisar o ritual antes para reduzir esse custo conforme uma rolagem de Inspecionar, com os dados do atributo Mente e a perícia Inspecionar (reaproveitar `rolagem-dados.js`). Cada ponto do total tira 1 PD, sem ficar abaixo do custo de uso (feito na lógica). O novo custo fica salvo no pergaminho (`custoAprender`, `analisarPergaminho`); se o jogador não conseguir aprender, pode analisar de novo em outra oportunidade e reduzir ainda mais a partir do valor salvo.
- [x] Aprender: o ritual entra em `equipamentos.rituais` da ficha (jogável ou NPC) e é gravado; ritual já conhecido não consome o pergaminho.
- [x] Falha na análise (total de Inspecionar < 12) abala a sanidade: rola 1d12 por PD do custo de uso do ritual e subtrai de PD (`sanidadeAnalise`). Vale na ficha e no solo.
- [x] Solo: a 0 PD o personagem fica sem controle; o painel "Sem sanidade" sorteia uma ação da ficha e permite testar Mente ou Emoção com Disciplina (dificuldade fixa 14) para retomar o controle com 1 PD.
- [x] Geradores de loot do solo incluem pergaminhos dos rituais do catálogo (`loot-catalogo.json`).
- [ ] Testes de uso e de aprendizado de ponta a ponta (chão → mochila → ficha) e atualização de `rpg/solo/INTEGRACAO.md`.

## Fase 4 – Mundo vivo (em vez de campanhas prontas)
Decisão do dono (ponto de partida): ao criar o personagem e colocá-lo no ano zero, ele começa **alguns meses antes** dos eventos da Lore em que o MONISTA-1 se cria a si mesmo. Esse evento é sentido no universo inteiro e faz criaturas paranormais aparecerem para atacar todas as cidades existentes. **Antes da aparição do MONISTA-1 não se pode usar ritual**; só depois o jogador poderá usar rituais, por causa da influência das NHPs. (Implementado: `mundoSolo.diasAteMonista` = 120 dias, provisório; rituais da ficha e pergaminhos ficam bloqueados até o evento; as NHPs só agem depois dele. O `Calendario.md` da Lore data o MONISTA-1 em 2998 U; confirmar como o “ano zero” do solo se relaciona com essa data e quantos meses exatos.)
Decisão do dono: não haverá campanhas pré-definidas. O mundo e o universo são vivos e mudam com o tempo: cidades nascem, crescem e podem ser destruídas; NPCs são gerados com histórias e narrativas próprias; as NHPs têm vontade própria; o mundo dos sonhos e o resto do mundo também agem sozinhos.
- [ ] Persistência do mundo (feito: NPCs, facções e agentes das NHPs no mesmo arquivo; `mundo-solo.js` com relógio, localidades, NHPs agindo por período, intervenção, exportar/importar, e painel “Relógio e mundo” no solo; falta a ficha e a progressão no mesmo arquivo; duração do ano/estação é provisória): relógio do mundo (dias e estações), localidades, NPCs, NHPs, facções, mundo dos sonhos, ficha e progressão, tudo salvo e exportável/importável offline.
- [x] Gerador de facções (gerador `faccao` e tabela `faccoes-detalhes`; no mundo, facções crescem, disputam e tomam localidades ou se dissolvem).
- [ ] Cidades e localidades vivas (feito: população, recursos, estados, ruína e fundação por período, pesados pelo Caos; ruínas ganham descrição do gerador de ruínas; o MONISTA-1 destrói quase todas as localidades e só as maiores sobrevivem) (não geram ficha; vivem só no estado do mundo): cada uma tem população, recursos, estado (florescendo, estável, em crise, em ruínas) e muda a cada período por tabelas e pelo Fator de Caos; pode crescer, ser tomada, ser destruída e virar ruína (ligada ao gerador de ruínas); fundação de novas localidades.
- [ ] NPCs com vida própria (feito: viajam, mudam de papel, avançam objetivos, revelam segredos, deixam descendentes, envelhecem e morrem, com rumores para os importantes; falta relações que reajam a mortes e mudanças, e descendentes encontráveis como personagens): história de vida, objetivos, relações e segredos que avançam com o tempo (viajam, mudam de papel, envelhecem, morrem, deixam descendentes); suas ações entram no diário como rumores e consequências.
- [ ] NHPs com vontade própria (feito: plano que progride por período, rumores, efeito sobre o universo e intervenção `impedir`/`apoiar`; agentes NPC e criatura que adiantam o plano e geram rumores, e botões impedir/apoiar no painel; falta ligação com o mundo dos sonhos além das visões): cada uma é um NPC de nível acima de 200 (mesma ficha e mesmo gerador de NPC, com nível e poder à altura) e a vontade, por padrão, pode afetar o universo inteiro (não só uma localidade); tem planos e agentes (NPCs e criaturas) e age entre as cenas, sem intervenção do jogador; seus planos mudam localidades, facções e o mundo dos sonhos, e podem ser descobertos, impedidos ou apoiados.
- [ ] Mundo dos sonhos vivo (feito: “Dormir e sonhar” mostra visões dúbias de acontecimentos recentes sem o personagem, intenções de NPCs importantes e futuros possíveis, repetíveis por dia; falta o sonho mudar com o que as NHPs e o jogador fazem): serve como forma de interação com possibilidades futuras, intenções de NPCs importantes (dúbias e abertas a interpretação) e eventos que acabaram de acontecer sem o personagem presente. Camadas, habitantes e eventos que mudam com o tempo e com o que as NHPs e o jogador fazem.
- [ ] Linhas do tempo e consequências: o que o jogador faz altera o mundo (localidades, facções, NPCs, NHPs) e o mundo reage na sessão seguinte; missões, masmorras e ameaças nascem desse estado, não de roteiros prontos.
- [x] Consequências de morte e descanso entre sessões.
- [x] Exportar e importar o mundo, funcionando offline.

### Fichas geradas no modo solo
Tudo o que o solo gera como personagem do mundo vira uma ficha salva como se o dono a tivesse criado (mesmo armazenamento, aparece no menu de fichas, abre nos editores e pode ser sincronizada). A ficha guarda `origemSolo` (id, semente, tipo, atitude, segredo, ligação, marca, NHP), preservada pelos editores da ficha; o solo guarda só um resumo (`estado.criados`) e, quando a ficha é editada ou sincronizada, o solo atualiza nome, nível, PV e PD, os NPCs do diário e o personagem em jogo, e registra a mudança.
- [x] NPCs: o gerador de NPC cria a ficha completa (atributos e perícias dentro dos pontos do nível, PV e PD pela fórmula, papel como classe, escolhas de perícias pelo papel) e o botão "Salvar como ficha de NPC" a grava (`ficha-gerada.js`).
- [x] Gerador de imagem para NPCs: retrato procedural (SVG convertido em PNG) por semente, com marcas de Assimilação (chifres, folhas, olhos que brilham) (`retrato-procedural.js`); o mesmo número gera a mesma imagem.
- [x] Sincronização ficha → solo para as fichas criadas no solo (ao focar a página).
- [ ] Separar as duas formas de uso: o painel de geradores com botões continua como ferramenta fora do jogo; a tela de jogo (Fase 5) dispara os mesmos geradores sozinha e só mostra botões de ação do personagem. Isso vale para NPCs, NHPs, criaturas, chefes, loot, localidades e eventos.
- [ ] Geração automática e sem intervenção (feito: `fichaGerada.gerarNpcAutomatico` e `window.soloCriarNpcAutomatico` criam e salvam NPC/NHP sem botão; falta a tela de jogo chamá-los e fazer o mesmo para criaturas): o solo cria e salva sozinho as fichas de NPCs, NHPs e criaturas quando surgem no mundo (o botão manual atual é só provisório); o jogador só age e reage.
- [x] NHPs como NPCs de nível acima de 200 (nível até 1000, `origemSolo.tipo` = `nhp`, recursos escalam pelo bônus de nível, retrato com aura): o gerador de NPC aceita nível maior que 100 (hoje o limite é 100) e escala atributos, perícias e recursos; retrato próprio de NHP.
- [x] Criaturas: `scripts/gerador-criaturas.js` gera criaturas completas (8 tipos, nível 1–100, chefes com 2–3 fases) no formato do bestiário, com imagem SVG própria; o gerador "Criatura paranormal" mostra a ficha e o botão "Salvar no bestiário" (com token do GitHub; sem ele baixa o JSON). Falta a tela de jogo chamar o gerador e salvar sozinha.
- [ ] Chefes e fases: gerar chefes com todas as suas fases e recompensas, cada fase com ficha e imagem próprias.
- [ ] Localidades não geram ficha (ver Fase 4).
- [ ] (feito: imagem SVG de criaturas, chefes com aura e uma forma por fase) Gerador de imagem de criaturas (qualquer tipo, chefes e cada fase) e retratos mais variados (roupas, acessórios, espécies) para NPCs e NHPs.
- [ ] Sincronização solo → ficha para o que o solo muda nas fichas geradas (já vale para as fichas jogáveis e NPCs pelo `gravarFicha`).

## Fase 5 – Jogar o modo solo totalmente pelo site
Meta: uma sessão completa, do início ao fim, sem papel nem ferramentas externas.
- [ ] Fluxo de início: escolher personagem (ficha jogável), cenário e objetivo, e começar a campanha solo.
- [x] Tela de jogo única: cena atual, oráculo, rolagem de testes da ficha, combate e diário na mesma página.
- [x] Testes integrados: rolar perícias e atributos do personagem com as regras de críticos, sem digitar resultados 
- [x] Ataques, armas, rituais e habilidades da ficha usáveis na página, com custo em PD, dano e cura.
- [x] Armaduras, defesa (RD), mochila, colete e bolsos: dano reduzido pela armadura, habilidades persistentes ativas e uso de itens.
- [x] Penalidades de peso, volume e armadura pesada, e bônus de armadura leve, aplicados nos testes e ações do solo.
- [x] Bônus de armadura das habilidades persistentes com a progressão de classe e nível.
- [ ] Combate solo embutido: criaturas agem sozinhas pela tabela de comportamento; PV e turnos atualizados na tela.
- [x] Sistema de cenas: o fim de cena ajusta o Fator de Caos, sorteia o caos da cena nova e rola um evento se ela for alterada ou interrompida.
- [x] Gatilho de Assimilação somente por sanidade baixa (seção C), com sorteio e aplicação da carta na ficha.
- [ ] Geração de conteúdo: usar os geradores da Fase 3.5 (calabouço, localidade, NPC, criatura, missão etc.) dentro da tela de jogo.
- [ ] Salvamento automático da sessão, com retomada ao reabrir e funcionamento offline (como o resto do app).
- [x] Exportar a história jogada (diário completo) em Markdown ou JSON.
- [x] Mapa de exploração (grade hexagonal) com a posição do personagem; ritual lançado fora do combate (painel "Ataques, armas e poderes") desenha o círculo do ritual (imagem `rpg/imagens/rituais/otimizados`) no hexágono do personagem, registra no diário e apaga com o fim da cena quando a duração é de cena, combate, turno ou rodadas. `interface-mapa-solo.js` e `solo.js` (`moverNoMapa`, `desenharRitual`).
- [ ] Mapa: ligar o mapa ao calabouço gerado (sala atual) e usar o hexágono como alcance de rituais fora do combate.
- [x] Descanso curto, longo e completo no solo (regras na seção 10 do guia): PV e PD, tempo de jogo, interrupção pelo caos, registro no diário.
- [x] Fim de sessão: botão que registra o resumo no diário (cenas, testes, tempo, PV/PD e fios em aberto).
- [x] Ganho de progressão no fim da sessão (marcos da campanha).
- [ ] Interface para celular, para jogar em qualquer lugar.
- [ ] Na interface de jogo, os únicos botões são as ações do personagem; tudo o mais (gerar, salvar fichas, enviar loot ao chão, mudar de cena, registrar no diário) acontece automaticamente.
- [ ] Interface própria de jogo para o modo solo: uma interface dedicada ao jogo, em vez dos painéis de ferramentas atuais. O desenho ainda não foi pensado, então nada está definido (layout, fluxo e estilo); a ideia será desenvolvida antes de implementar, reaproveitando os scripts existentes.

## Fase 5.5 – Modo downtime
Jogo sem combate obrigatório: tempo entre aventuras, com interações com NPCs.
- [x] Downtime jogável dia a dia (descanso completo de 1 dia, teste de caos, ataques ao personagem ou ao local).
- [x] Calendário de downtime: prazos de missões e contrato.
- [ ] Atividades por dia: descansar, treinar, trabalhar, pesquisar, buscar rumores, reparar ou comprar equipamento, cuidar de ferimentos e de sanidade.
- [ ] Interações com NPCs: conversa guiada pelo oráculo, atitude e segredo (gerador de NPC), relacionamento (confiança) registrado nos rastreadores e consequências na história.
- [ ] Eventos de downtime por tabela (rumores, convites, conflitos, visitas), com Fator de Caos e ligação com a Lore e as facções da localidade.
- [ ] Custos e ganhos: dinheiro, tempo, itens e progressão por treino; sem combate a menos que um evento o exija.
- [ ] Tela e diário próprios para o downtime, e testes das regras.

## Fase 6 – Polimento
- [x] Testes em `scripts/solo.test.js` para o oráculo, o caos, as tabelas e o diário.
- [x] Documentação no `README.md` e aventuras de exemplo.
- [x] Playtest com uma aventura curta de 3 a 5 cenas e ajuste dos números do oráculo (automático, `playtest-solo.test.js`; números do oráculo conferidos).
- [ ] Playtest guiado cobrindo cada linha do inventário de integração e registro das lacunas encontradas.
- [ ] Playtest de uma campanha completa só pelo site.
- [ ] Balanceamento a partir dos playtests.

## Lore (em paralelo)
Ver `Lore/README.md`.
- [x] Assimilação, Ordem Paranormal + Lancer, calendário e União em Abya Yala.
- [x] Calendário do modo solo definido em `Lore/Calendario.md` (MONISTA-1 no dia 1 de 2998 U); [ ] demais pontos em aberto.
- [ ] Entradas para localizações, NPCs e criaturas existentes.
- [ ] Cronologia depois do ano 4500 da União.

### Armaduras com efeito
- Fora do combate, o painel de defesa do solo e o resumo da ficha mostram as passivas e imunidades, e o bônus de defesa das passivas (protegido) entra no dano recebido.
- Cada armadura tem `condicoesPassivas` (condições ativas durante todo o combate, ex.: protegido, regenerando) e `imunidades` (condições que ela impede). Editáveis na ficha e no catálogo do mestre; valem para jogador e NPCs com a peça equipada.
- Criaturas paranormais: o campo `paranormal` (caixa na edição da ficha de criatura, `bestiario.js` valida) é lido pelo modo solo; antes do MONISTA-1 os geradores de encontro/criatura ignoram criaturas paranormais. Os robôs gigantes (níveis 4 e 8) foram removidos do bestiário, que hoje só tem criaturas paranormais; o gerador de criaturas também cria criaturas comuns (fera, réptil, ave, inseto, saqueador), usadas nos encontros antes do evento; falta cadastrá-las no bestiário se quiser fichas fixas.

- [x] Downtime com catálogo JSON, ações livres, NPCs recrutados, interações, missões, projetos por etapas e complicações (painel em `solo.html`).
- [x] Downtime unificado: o painel antigo dia a dia saiu; cada dia que passa faz teste de caos (oportunidade vira missão, ataque abre combate).
- [x] Downtime ligado ao mundo vivo: recrutar NPCs do mundo (somem se morrem), colher rumores reais, sonhar, apoiar/sabotar facções e rituais bloqueados antes do MONISTA-1.
- [x] Mover o painel de downtime na tela única de jogo.

## Consequências, calendário e playtest

- [x] Morte do jogador e descanso entre sessões (`solo.registrarMorte`, `descansoEntreSessoes`); NPCs reagem a mortes (luto); sonhos mudam com o mundo (profundidade, intervenções, morte).
- [x] Chefes com recompensas do catálogo; marcos (calabouço, chefe) e nível por marcos no fim da sessão.
- [x] Calendário de downtime (`calendario-downtime.js`).
- [x] Testes de cenário completo e playtest automático (`playtest-solo.test.js`).
- [x] Aventuras de exemplo (`rpg/solo/aventuras/`) e seção no README.
- [x] Sessão completa: exportar/importar diário, mundo e downtime num arquivo (`sessao-solo.js`).
- [x] Cartão do personagem no solo (retrato, fundo, nível, classe e barras) e alcance dos rituais cadastrados.
