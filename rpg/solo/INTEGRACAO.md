# Inventário de integração do modo solo

Cada funcionalidade da ficha e do repositório, o script responsável, o estado no solo e o teste que a cobre. Estados: **feito**, **parcial**, **falta**, **não se aplica** (com motivo). Regra: o solo reutiliza os scripts existentes; um script novo só entra com o motivo registrado aqui. Funcionalidade nova da ficha ou do repositório entra nesta tabela antes de ser dada como pronta.

| Funcionalidade | Script / arquivo | Estado no solo | Teste |
|---|---|---|---|
| Gatilho de Assimilação aos 5% de PD (qualquer causa: edição, ritual, dano) | `assimilacoes-ficha.js` (`limiarAtingido`) | feito: `interface-solo.js` compara a PD a cada redesenho e registra no diário | `solo.test.js` (cartas) e `assimilacoes-ficha.test.js` |
| Teste de Assimilação (dados 3D, pilha às cegas, escolha de cartas) | `assimilacoes-ficha.js` (`criar`, `rolarTeste`, `montarPilha`) | feito: o mesmo componente da ficha, com Emoção e Aptidão de `dataLados` | `assimilacoes-ficha.test.js` |
| Gaveta de cartas (adicionar, remover, níveis) e arte | `assimilacoes-catalogo.js`, `assimilacoes-arte.js` | feito: botão "Assimilações"; cartas ficam em `personagem.assimilacoes` e vão ao diário | `solo.test.js` |
| Cartas de Assimilação que mudam a Vida máxima | `assimilacoes-ficha.js` (`efeitos`) | feito: `solo.definirAssimilacoes` | `solo.test.js` |
| Cartas que dão bônus de perícia e dados (`efeitos`, `condicionais`) nos testes do solo | `assimilacoes-ficha.js` | falta | |
| Fichas locais e do repositório como personagem | `armazenamento-fichas.js`, `repositorio-fichas.js` | feito: lê e grava (`gravarFicha`), sem perder campos | `solo-preservacao.test.js` |
| Perícias, atributos, `dataLados`, penalidades de equipamento | `simulacao-combate.js`, `equipamento-solo.js`, `inventario-ficha.js` | feito | `solo.test.js`, `equipamento-solo.test.js` |
| Armas, rituais, habilidades, custo em PD, persistentes | `equipamentos-ficha.js`, `habilidades-ficha.js`, `progressao-classes.js` | parcial: falta `resistencia`, `duracao`, `propriedades`, `porcentagemRouboVida` | `equipamento-solo.test.js` |
| Armaduras, colete, mochila, bolsos, peso e volume | `inventario-ficha.js`, `equipamentos-ficha.js` | feito (leitura e uso); mover itens na grade falta | `inventario-ficha.test.js` |
| Chão e saque | `chao-ficha.js` | falta | |
| Críticos, vantagem/desvantagem, dados guardados, Furtividade guardada | `rolagem-pura.js`, `rolagem-dados.js`, `ajuste-dados.js`, `furtividade-guardados.js` | feito: sorteio, rótulos e total do teste em `rolagem-pura.js` (ficha, criatura e solo); falta separar a coleta de bônus de `jogar` | `rolagem-pura.test.js`, `simulacao-combate.test.js` |
| Bestiário completo e ficha de criatura | `bestiario.js`, `criatura-ficha.js` | parcial: os geradores usam nome e nível | `solo.test.js` |
| Combate do solo (grade, turnos, fases de chefe) | `combate-solo.js`, `interface-combate-solo.js` | feito | `combate-solo.test.js` |
| Cena de combate (ferramenta do mestre, fora do solo) | `cena-combate.js`, `interface-cena-combate.js` | não se aplica: ferramenta do mestre fora do solo | `cena-combate.test.js` |
| Ficha de Vampiro: Idade das Trevas | `vampiro-regras.js`, `vampiro-ficha.js` | não se aplica: sistema independente, sem integração com o modo solo | `vampiro-regras.test.js`, `vampiro-ficha.test.js` |
| Criação de ficha | `assistente-ficha.js`, `assistente-ficha-dados.js`, `menu-ficha.js` | feito (o assistente roda na página da ficha, por isso `assistente-ficha-dados.js` não está no solo.html; não se aplica carregá-lo): "Criar personagem (assistente)" abre o assistente e volta com a ficha nova escolhida | `solo-preservacao.test.js` |
| Progressão (nível, redistribuição) | `progressao-ficha.js`, `visualizacao-progressao.js` | falta | |
| Localizações e cenários | `localizacoes.js` | falta | |
| Sincronização com o GitHub | `sincronizacao-fichas.js`, `interface-sincronizacao.js`, `marcador-github.js`, `validacao-ficha-solo.js` | feito: mesmos botões e diálogo de conflito da ficha no painel Personagem; `importacao-github.js` fica só no menu (não se aplica) | `solo-preservacao.test.js` |
| Regras e ajuda | `ajuda-caracteristicas.js`, `rpg/regras/*.md` | falta | |
| Offline e tela cheia | `offline.js`, `tela-cheia.js`, `service-worker.js` | feito (cache atualizado a cada arquivo novo) | `service-worker.test.js` |
- Gravação na ficha (seção J, parcial): `solo.aplicarNaFicha` + `armazenamentoFichas.salvar`; fichas do repositório viram cópia local `remoto:`. Sem script novo.
- Consumo de itens: `solo.aplicarNaFicha` desconta `usados` do `inventario`; a interface zera `usados` com `descontarUsados` após gravar.
- Empilhamento automático: `inventarioFicha.receberDoChao`/`transferir` somam itens empilháveis iguais (vale para a ficha jogável e o solo).
- Chão no solo: `chaoFicha` (`adicionar`, `reservar`, `retirarLote`) e `inventarioFicha.receberDoChao` na interface; `loot-catalogo.json` traz `recurso` aceito pelo chão.
- Mochila, colete, bolsos e equipamentos: `criarInterfaceInventario` e `criarInterfaceEquipamentos` (a mesma interface da ficha jogável) em `solo.html`; alterações gravadas pelo `gravarFicha`.
- Loot de calabouço e ruínas: `geradores-solo` sorteia itens do `loot-catalogo.json` (`recurso`) e o botão "Enviar loot ao chão" os publica.
- Pergaminhos de ritual: `inventarioFicha` (`usarPergaminho`, `aprenderPergaminho`, `analisarPergaminho`, custos) e botões em `interface-inventario.js` (ficha jogável e solo); o catálogo do mestre publica rituais como pergaminhos. Usar custa o PD do ritual; aprender, 10×, reduzido pela rolagem de Mente + Inspecionar e salvo no pergaminho.
- Sanidade: falha na análise de pergaminho (< 12) rola 1d12 por PD de custo do ritual (`sanidadeAnalise`); no solo, a 0 PD o painel "Sem sanidade" sorteia ações e testa Disciplina + Mente/Emoção para voltar com 1 PD (`solo.perderDeterminacao`, `semControle`, `recuperarControle`).
| Calabouço jogável e mapa exportável | `calabouco-solo.js`, `interface-calabouco-solo.js` | feito | `solo.test.js` |
| Catálogo do mestre (fora do solo: o solo não usa catálogo próprio) | `catalogo-mestre.js`, `gerar-loot-catalogo.js` | não se aplica: o solo só lê `loot-catalogo.json` | `solo.test.js` |
| Downtime por personagem | `downtime-solo.js`, `downtime-sistema.js`, `downtime-dados.js` | feito | `downtime-sistema.test.js` |
| Calendário de downtime | `calendario-downtime.js` | feito | `consequencias-solo.test.js` |
| Sessão completa (diário, mundo e downtime num arquivo) | `sessao-solo.js` | feito | `sessao-solo.test.js` |
| Cartão do personagem (retrato, fundo e barras) | `cartao-personagem.js` | feito | `cartao-personagem.test.js` |
| Troca de opções de lista só quando mudam (evita fechar a lista aberta) | `opcoes-select.js` | feito | `opcoes-select.test.js` |
| Tela única: pontos gerados por cena, marcadores, cartões, histórico e confirmações | `tela-unica.js` | feito | `tela-unica.test.js` |
| Fichas geradas (NPC, NHP, criatura) e classes (`gerador-classes.js` é ferramenta de linha de comando: não se aplica no navegador) | `ficha-gerada.js`, `gerador-criaturas.js`, `gerador-classes.js`, `geradores-solo.js`, `retrato-procedural.js` | feito | `solo.test.js` |
| Mundo vivo | `mundo-solo.js` | feito | `solo.test.js` |
| Itens em combate e propriedades de armas | `itens-combate.js`, `propriedades-equipamento.js` | feito | `solo.test.js` |
| Habilidades persistentes em combate (ativar, manter a cada turno) | `persistentes-combate.js` | feito | `persistentes-combate.test.js`, `interface-cena-combate.test.js` |
| IA por criatura, NPC e personagem editada na gaveta esquerda da ficha (ações liberadas e melhor distância do alvo); a cena e o solo só leem | `gaveta-ia.js` | não se aplica (o solo só lê o campo `ia` da ficha) | `gaveta-ia.test.js`, `combate-solo.test.js`, `interface-cena-combate.test.js` |
| Retrato, fundo e popups de símbolos | `retrato-ficha.js`, `fundo-ficha.js`, `simbolos-popups.js` | parcial: usados só para validar e sincronizar; o cartão do personagem não os mostra | `solo-preservacao.test.js` |
| Estado, diário e regras do solo | `solo.js` | feito | `solo.test.js`, `solo-preservacao.test.js` |
| Versão em papel dos geradores | `gerar-papel-geradores.js` | não se aplica: ferramenta de linha de comando que gera `GERADORES-PAPEL.md` | `gerar-papel-geradores.test.js` |
| Descrições de atributos e perícias; documentos de regras | `descricoes-caracteristicas.js`, `ajuda-caracteristicas.js`, `rpg/regras/*.md` | feito: texto da perícia escolhida e painel Regras que lê os `.md` (`ajuda-caracteristicas.js` é só da ficha: não se aplica) | `integracao-cobertura.test.js` |
