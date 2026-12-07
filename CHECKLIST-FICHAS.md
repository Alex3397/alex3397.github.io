# Checklist das fichas de RPG

Os requisitos detalhados estão em [Atualizações.md](./Atualizações.md#novas-ideias).

## Testes manuais

Antes de começar, exporte cópias das fichas. Para testar escrita no GitHub, use um token novo e revogue o token que foi exposto anteriormente; insira-o somente no campo protegido do site, nunca no chat. As operações de sincronização e de chão alteram o repositório público: use nomes de teste exclusivos e confira o destino antes de confirmar. Aguarde a publicação do site após o push e recarregue as páginas em todos os dispositivos.

### Catálogo

- [x] Em “Configurar acesso ao GitHub”, informar um token no campo do site e usar o botão de consultas; conferir que catálogo, chão e atualização offline funcionam. Sem token, as consultas continuam públicas. Não compartilhe o token.
- [x] Abrir o catálogo no computador e no celular; conferir a moldura, o fundo transparente e as imagens completas em formatos horizontais e verticais. Verificar se cada tipo aparece na seção correta e se habilidades sem imagem não mostram “Sem imagem”.
- [x] Buscar por nome e filtrar por tipo; verificar que os resultados correspondem ao filtro.
- [x] Abrir uma categoria e recarregar a página: somente a categoria aberta deve ser consultada e, na segunda abertura, os dados devem vir do banco local. Buscar por nome deve consultar também as categorias ainda não abertas.
- [x] Alterar um recurso no GitHub e usar “Atualizar catálogo”; verificar que as categorias já consultadas são atualizadas. Sem rede, verificar que categorias previamente carregadas continuam disponíveis e as demais mostram erro.
- [x] Tocar/clicar na imagem, descrição e área vazia de um cartão para abrir os detalhes; fechar pelo botão e pela tecla Esc. Conferir os dados exibidos.
- [x] Recolher e expandir categorias; buscar e filtrar sem perder o estado. Editar dados de um recurso de teste, publicar com confirmação e verificar o arquivo original no GitHub. Simular alteração concorrente e conferir que não é substituída.
- [x] Criar um recurso pelo cartão com “+”, preenchendo os campos do tipo e escolhendo uma imagem local. Verificar no GitHub o novo recurso e sua imagem; tentar criar outro com o mesmo nome sem substituir o existente.
- [x] No pop-up de detalhes, selecionar uma imagem local e salvar; verificar a imagem publicada e o recurso atualizado. Cancelar e simular uma falha de publicação.
- [x] Conferir que o fundo dos pop-ups se repete até o fim e que a barra de rolagem tem o estilo do catálogo, no computador e no celular.
- [ ] Abrir os detalhes de itens do chão pelo cartão do mestre, inclusive pelo teclado; conferir que os botões de disputa e remoção continuam independentes.
- [ ] Comparar os detalhes somente leitura dos itens no chão com os detalhes do catálogo, incluindo descrição e imagem.
- [x] Abrir um recurso antigo com preço, verificar que o campo não aparece e salvar; conferir que o JSON atualizado não contém preço.
- [x] Marcar e desmarcar um objeto pelo cartão e pelos detalhes; conferir o contador. A marcação não deve abrir o pop-up.
- [x] Conferir que habilidades e rituais podem ser consultados, mas não podem ser enviados ao chão.
- [x] Conferir que capacetes e pernas aparecem mesmo nas subpastas; rigs continuam em sua seção.
- [ ] Conferir nomes, imagens, peso e redução de dano dos capacetes e rigs atualizados; verificar que os percentuais de Tarkov são apenas informativos e que a capacidade da grade continua editável.

### Mochila, colete e armaduras

- [x] No computador e em um dispositivo de toque, configurar e equipar mochila e colete; abrir cada um pela imagem e pelo botão.
- [x] Adicionar itens, mover por clique/toque e arraste, girar, dividir uma pilha, consumir e remover. Testar colisão e falta de espaço sem perda de itens.
- [ ] Trocar a mochila por uma maior e depois tentar uma menor que não comporte os itens: a troca menor deve ser recusada.
- [x] Equipar peças de cabeça, tronco e pernas; conferir RD, bônus e penalidades. Guardar e equipar novamente uma arma e uma peça de armadura.
- [x] Testar colete com armadura embutida: ele deve ocupar o tronco, mas permitir cabeça e pernas. Conferir que apenas itens permitidos entram no colete.
- [ ] Testar rigs blindados leves e pesados nas rolagens e conferir os bônus e penalidades nos cartões da mochila e do rig.
- [ ] Conferir as imagens maiores e a grade ampliada no computador e no celular; arrastar itens com o pop-up rolado.
- [ ] Conferir a progressão de classe e subclasse nos níveis 60, 70, 80, 90 e 100.
- [ ] Conferir peso, penalidades de volume e seus efeitos nas rolagens; desequipar só a mochila e verificar que o colete continua funcionando.
- [ ] Buscar armas, armaduras, rituais, itens, mochilas e coletes no catálogo; trocar a seleção e conferir a prévia antes de adicionar.
- [ ] Conferir nos cartões os bônus de perícia e as penalidades das armaduras leves e pesadas.
- [x] Equipar um colete com armadura embutida e conferir que ele também aparece na seção de armaduras, sem duplicar a redução de dano.
- [x] Exportar, fechar e reabrir a ficha; importar a cópia e conferir contêineres, imagens, peças, quantidades e posições. Abrir também uma ficha antiga e verificar sua compatibilidade.

### Chão e sincronização real

- [x] No catálogo, selecionar e publicar objetos de teste no chão; confirmar no repositório que foram gravados.
- [x] Com duas fichas ou dispositivos, marcar o mesmo objeto, conferir as miniaturas e o aviso de disputa; confirmar que ninguém o recolhe antes da decisão do mestre e que somente o escolhido consegue recolhê-lo.
- [x] Marcar itens em momentos diferentes e conferir que o contador reinicia em 15 segundos; verificar o envio automático, o botão de envio imediato e o envio ao marcar todos os itens disponíveis.
- [x] Fechar a mochila durante a contagem e verificar que o envio continua; simular falha e conferir que as alterações podem ser reenviadas ou descartadas. Confirmar o aviso ao sair da página com marcações pendentes.
- [x] Marcar vários itens e testar “Pegar tudo”, a retirada individual, reinício dos 15 segundos, envio imediato e cancelamento. Verificar que itens sem espaço, impróprios ao colete ou disputados permanecem no chão e são informados.
- [x] Simular falha de rede ou de salvamento ao recolher; reenviar ou recuperar os itens reservados sem duplicá-los. Testar também com marcações ainda pendentes.
- [ ] Confirmar que itens recolhidos desaparecem da lista do chão da ficha, mas comprovantes ainda não recebidos continuam disponíveis para recuperação.
- [ ] Trocar o retrato de uma ficha sincronizada e sincronizar novamente; conferir a imagem e o caminho atualizados no GitHub. Exportar backup e conferir o aviso separado da sincronização.
- [x] Na escolha de habilidade do repositório, trocar a seleção rapidamente e verificar os detalhes, incluindo descrição e custo, antes de adicionar.
- [x] Consultar o chão na mochila e no colete; recolher um item permitido pelo botão e outro arrastando-o para uma posição livre. Conferir o ícone alternativo quando não houver retrato publicado.
- [x] Conferir os nomes dos itens sem imagem e a lista completa do chão no catálogo do mestre. Equipar diretamente mochila e colete do chão quando o respectivo contêiner ainda não estiver configurado; testar conflito no tronco e recuperação após falha local.
- [x] Remover um item disponível e depois todos os itens exibidos no chão do mestre; testar cancelamento, falta de token e itens marcados. Comprovantes de itens já recolhidos devem permanecer para recuperação.
- [x] Recolher item, arma e armadura com uma mochila equipada; confirmar posições e equipar a arma e a armadura. Recolher também mochila e colete: eles devem ocupar 2×2 células por padrão e não se equipar automaticamente.
- [x] Tentar recolher sem espaço e confirmar que o objeto continua disponível para recuperação. Reabrir a ficha e verificar que não é recebido duas vezes.
- [x] Sincronizar uma ficha de teste com arma, armadura, mochila, colete e itens guardados; conferir os JSONs nas pastas corretas e os dados da ficha no repositório. Alterar a arma e verificar sua atualização.
- [x] Em duas versões da mesma ficha, provocar um conflito e conferir as opções de comparação e preservação antes de escolher uma versão.

### Offline e avisos

- [ ] Com o site conectado, aguardar a preparação offline; desconectar e abrir as três fichas com retratos antigos, conferindo cada imagem. Reconectar e confirmar a atualização. Os catálogos ficam disponíveis offline somente após a respectiva categoria ter sido carregada neste navegador.
- [ ] Verificar erros e diálogos longos no computador e no celular: o aviso deve permanecer legível, com rolagem quando necessário, sem deformar o cartão.
- [ ] Fechar o aviso de preparação offline durante o progresso e verificar que ele não reaparece até uma nova sincronização ou erro.

## Concluído

- [x] Tornar discretos os avisos principais de erro da ficha, sem redimensionar o cartão.
- [x] Retirar o texto sobre segurar o título do pop-up de classe e subclasse, mantendo a interação.
- [x] Organizar imagens de NPCs, personagens, mochilas e rituais em `rpg/imagens`.
- [x] Atualizar referências, compatibilidade com caminhos antigos e sincronização de retratos com o GitHub.
- [x] Adicionar ao menu a área do mestre e um editor JSON para publicar itens, armas, armaduras, rituais, habilidades, mochilas e rigs, com confirmação de substituição.

## Avisos e sincronização

- [ ] Verificar a quebra do nome em telas de tamanhos próximos e após carregamento das fontes, sem alterar o texto salvo.
- [ ] Conferir nomes longos e progressão aberta em tamanhos variados: não deve haver barra dentro da moldura; o conteúdo excedente deve continuar acessível pela rolagem da página.
- [ ] Conferir a regra retroativa de duas perícias por nível: fichas com pontos excedentes devem solicitar redistribuição, sem alterar os valores automaticamente.

- [ ] Revisar todos os demais erros e diálogos para garantir que não desloquem nem deformem elementos e continuem legíveis. **Avisos dos diálogos e do chão agora têm espaço fixo, rolagem e foco por teclado; mensagens longas verificadas em largura móvel e desktop. Erro de espaço insuficiente no painel de equipamentos também verificado em largura móvel.**
- [ ] Confirmar a recuperação offline completa dos retratos antigos após a migração de caminhos. **Retratos são isolados por versão e o cache anterior é migrado na ativação; testes cobrem falha parcial e os caminhos antigo e migrado. As três fichas remotas com retrato legado foram encontradas na nova cópia offline; recuperação sem rede foi verificada anteriormente em uma delas.**

## Catálogo de itens

- [x] Exibir os recursos publicados no catálogo do mestre em seções por tipo, com cartões no estilo da ficha, imagens, busca e filtro. Habilidades sem imagem não mostram indicação de imagem ausente.
- [x] Permitir abrir os detalhes dos recursos e selecionar objetos físicos para publicação no chão. **Detalhes e publicação de armadura e colete verificados em largura móvel com GitHub simulado; recolhimento dos tipos físicos coberto por testes.**
- [x] Organizar os JSONs de capacetes e pernas em subpastas de armaduras, preservando a leitura de arquivos antigos na raiz e mantendo rigs separados. **Leitura online simulada e offline cobertas por testes.**
- [x] Criar os itens de cura, sobrevivência e sanidade listados em [Atualizações.md](./Atualizações.md#novas-ideias).
- [x] Criar os itens de munição, combate tático, ocultismo, investigação, exploração e utilidade listados no mesmo documento.
- [x] Integrar os itens, mochilas e coletes táticos publicados pelo mestre ao inventário da ficha. **Os itens precisam estar publicados para aparecer no catálogo remoto.**
- [x] Criar um modelo por imagem de capacete, proteção de pernas, mochila e colete tático. **99 modelos com atributos provisórios; JSONs e imagens precisam estar publicados.**
- [ ] Validar no GitHub real a publicação de armas, itens guardados e modelos de contêineres equipados durante a sincronização. **Coberta por testes simulados; contêineres desequipados não são publicados.**

## Mochila e rig

- [x] Definir e testar as regras básicas de posicionamento, colisão, rotação e carga do inventário. **Mochila e colete conectados à ficha.**
- [x] Adicionar espaço para configurar e abrir a mochila abaixo das armaduras.
- [x] Adicionar espaço para configurar e abrir o colete tático abaixo da mochila.
- [x] Exibir atalhos com imagens dos contêineres equipados junto ao retrato, mantendo também o acesso na seção de equipamentos.
- [x] Criar pop-ups com grades independentes, contador de espaço, peso, penalidades e alertas.
- [x] Adicionar itens com nome, imagem, descrição, peso, quantidade e dimensões; aplicar `1x1` e `1 kg` apenas aos campos ausentes em equipamentos antigos. **Adição de item com imagem e quantidade verificada com catálogo simulado; compatibilidade legada coberta por testes.**
- [x] Permitir posicionar, arrastar, girar e mover itens, com prévia de posições válidas e inválidas e suporte a toque. **Movimento por toque e arraste com prévias verificadas em navegador.**
- [x] Permitir consultar detalhes, usar ou consumir, dividir pilhas e remover itens. Os efeitos são aplicados manualmente pelo mestre. **Validados no navegador, incluindo divisão inválida.**
- [x] Permitir trocar o modelo da mochila apenas quando os itens existentes couberem. **Ampliação aceita e redução incompatível rejeitada no navegador.**
- [x] Transferir armas e armaduras entre o inventário e os slots ativos, verificando espaço ao desequipar.
- [x] Permitir equipar e desequipar mochila e colete independentemente; restringir o colete a munição, cura e utilidades táticas que caibam na grade e oferecer acesso rápido.
- [x] Aplicar a compatibilidade com armaduras: colete sem armadura embutida pode ser usado sobre uma armadura; colete blindado ocupa o tronco e permite peças de cabeça e pernas.
- [x] Somar os pesos dos contêineres equipados e seus conteúdos; reduzir um passo em Físico, Acrobacia, Atletismo, Furtividade, Luta, Vigor e Pontaria a cada 10 kg completos, até o mínimo de d2, sem alterar dados de dano.
- [x] Reduzir um passo em Furtividade, Luta, Acrobacia e Atletismo a cada cinco células ocupadas na mochila equipada; o colete não aplica penalidade de volume.
- [ ] Persistir contêineres, itens e posições no IndexedDB, na exportação JSON e na sincronização com o GitHub. **Mochila, colete, itens, posições, peças modulares e comprovantes verificados na exportação; publicação simulada também verificada. Validação real do GitHub pendente.**
- [ ] Validar os fluxos de inventário, compatibilidade com fichas antigas e uso em desktop e dispositivos de toque.

## Itens no chão

- [ ] Permitir ao mestre selecionar itens no catálogo e sincronizá-los com o GitHub na pasta `Chão`. **Publicação simulada verificada; o chão também aceita armas, armaduras, mochilas e coletes. Publicação real pendente.**
- [ ] Mostrar os itens do chão no pop-up da mochila e permitir aos jogadores marcar quais desejam pegar e colocá-los em suas mochilas. **Marcação, retirada, reabertura e recuperação após falha local verificadas no navegador com GitHub simulado; publicação real pendente.**
- [ ] Permitir que todos vejam as escolhas dos jogadores. **A disputa exige decisão do mestre; validar no navegador e no GitHub real após todos recarregarem as páginas.**
- [ ] Equipar mochila ou colete guardado, escolhendo os itens que ficam no novo contêiner e enviando o antigo vazio e os demais itens ao chão, com recuperação segura em caso de falha.

## Armadura modular

- [x] Definir e testar o cálculo das peças, com armaduras antigas e coletes blindados no tronco.
- [x] Implementar peças independentes para cabeça, tronco e pernas, com as propriedades, categorias e modificadores descritos em [Atualizações.md](./Atualizações.md#novas-ideias).
- [x] Somar a redução de dano das peças equipadas e integrá-las à carga e à transferência para a mochila.
- [ ] Validar integralmente os fluxos de armadura modular em dispositivos de toque, exportação e sincronização com o GitHub. **Troca entre slots e mochila verificada em largura móvel, com exportação; toque físico e sincronização real pendentes.**
