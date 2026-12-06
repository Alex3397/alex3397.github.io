# Atualizações a serem feitas

## Correções
- [ ] Confirmar no tablet a correção do fundo dourado nos pop-ups de seleção e importação. Eles usam a mesma decoração corrigida do painel de rolagem. (Continua com problema) (Talvez o problema seja um tablet velho pra caralho)
- [ ] Confirmar no tablet a correção do fundo dourado no painel de rolagem, inclusive ao jogar d2. A camada decorativa foi reestruturada e testada em navegador de desktop. (Continua com problema)
- [x] Ajustar as proporções da ficha de criação de personagem no celular (971 x 390): a ficha com quatro habilidades cabe sem rolagem, inclusive com a progressão aberta. Validado no navegador com emulação de toque; confirmar no aparelho.
- [x] Converter a imagem em base64 só pra enviar para o storage local, nos jsons o retrato deve ser uma url da foto. *
- [x] Baixar todos os dados do repositório para ficarem salvos localmente. Tentar transformar o site em um aplicativo de navegador para ver se dá pra usar completamente offline. *
- [x] Remover os campos editáveis do cartão jogável, exceto Vida e Determinação atuais; manter os equipamentos editáveis e exibir o retrato sem input. *
- [x] Arrumar as proporções da ficha de criação de personagem no celular (971 x 390) e tablet (1300 x 700) para ficar com as mesmas proporções da ficha jogável. O cartão editável tem rolagem própria para manter os controles acessíveis. *
- [x] Corrigir a busca dos detalhes de habilidades quando o acesso direto ou a listagem do GitHub falhar; testar também a alternativa pela API e o resumo local.
- [x] Remover esse texto: "Toque em um dado para jogar. Mantenha pressionado para selecionar vários."

## Tweaks
- [x] Poder dar zoom na ficha de personagem.
- [x] Colocar armas, rituais e armaduras na horizontal, reduzir a quantidade de coisa na tela, colocar imagem da armadura, ritual e arma. Deixar bonito igual a parte do personagem. Tirar as informações de json da ficha.
- [x] Os detalhes das armas, rituais e armaduras ocupam um espaço desnecessáriamente grande, tem que reduzir o tamanho, talvez deixar o enquadramento parecido com os popups das habilidades seja o ideal.
- [x] Colocar sigilos "voando" (sem animação) e três símbolos de rituais no fundo das seções de armas, rituais e armaduras. Os detalhes agora usam o fundo padrão dos demais pop-ups.
- [x] Mudar o background da ficha principal do personagem para uma coisa mais agressiva.
- [x] Mudar a moldura da ficha principal para usar os símbolos de letras ao invés do svg do currículo.

## Features
- [x] Usar as cores dos arquétipos de classe e subclasse no fundo, na moldura, nos rituais, no nome, nos destaques de habilidades e na aura do retrato. Valores ocultos de NPCs não revelam suas cores até serem exibidos.
- [x] Colorir os sigilos da moldura conforme a classe e a subclasse; arquétipos iguais usam uma cor de contraste nos sigilos da subclasse.
- [x] Aplicar essas cores também aos sigilos do fundo, inclusive com imagem personalizada.
- [x] Alternar individualmente as cores dos sigilos pequenos do fundo.
- [x] Aplicar diretamente um valor de dano ou cura à vida ou à sanidade pelo mesmo diálogo usado para rolar dados.
- [x] Permitir alterar ou remover o fundo de cada ficha. A imagem fica salva neste navegador e incluída no JSON exportado ou sincronizado.
- [x] Animar vida e sanidade em 50%, 25% e zero, acumulando os efeitos anteriores; sanidade 1 ativa falhas e zero intensifica os tremores e acelera os efeitos. Movimento reduzido desativa as animações.
- [x] Melhorar a física dos dados. Fazer eles baterem na tela e ficarem espalhados em locais aleatórios. Criar esquemas de cores para os dados, com mais personalidade, tipo os dados de baldurs gate 3. (Rebotes visuais simulados; confirmar no tablet.)
- [x] Quando o usuário for usar uma habilidade ele deve poder segurar ela para usar em conjunto com outros dados e gastar os pontos de sanidade automáticamente quando os dados são lançados.
- [x] Quando segurar a classe por 1 segundo deve abrir um popup com a progressão da classe do usuário, a subclasse também vai ter o mesmo comportamento. Os jogadores devem só conseguir ver a progressão que já alcançaram, o mestre deve ver a progressão completa. (Ocultação apenas visual, sem autenticação.)
- [x] Quando um usuário tocar nos textos das perícias e atributos deve aparecer uma caixa (Não um popup) com a descrição e com detalhes de como a perícia e atributo podem ser utilizados para fazer os testes e ser utilizada durante o jogo.
- [x] Backgrounds temáticos com base na afinidade do personagem.
- [x] Concluir o salvamento automático das fichas neste repositório, com autenticação e resolução de conflitos.

  **O que já foi feito:**
  - A leitura de personagens, NPCs, equipamentos e habilidades foi alterada de `Alex3397/LancerLore` para `Alex3397/alex3397.github.io`, na branch `master`.
  - As pastas utilizadas são `rpg/personagens`, `rpg/npcs` e `rpg/equipamentos`. O cache offline foi adaptado para esses dados e avisa quando eles ainda não foram publicados.
  - As alterações das fichas continuam sendo salvas no navegador, em IndexedDB. A exportação de retratos em base64 gera um caminho para PNG, sem remover a imagem salva localmente.
  - A sincronização opcional usa um token individual mantido em `sessionStorage`, compara a versão remota e preserva as duas versões em caso de conflito. A primeira publicação de uma ficha nova exige confirmação.
  - Retratos incorporados são enviados como PNG com nome baseado no conteúdo antes de publicar o JSON. Fundos e imagens de equipamentos permanecem incorporados no JSON enviado. As cópias locais não são substituídas.
  - Foram simulados o envio autenticado, conflitos, alterações durante o envio, falha e recuperação de conexão. O cache offline também guarda retratos referenciados pelo JSON.
  - Os PNGs locais de Briar e Lev correspondem aos retratos incorporados; o de Thrain é diferente. Nenhum JSON existente foi substituído por um caminho.
  - Após a publicação autorizada, testar a gravação com um token real e verificar o fluxo entre dispositivos. Os testes realizados até agora usam respostas simuladas do GitHub.

  **Como usar a sincronização:**
  - Para criar uma ficha de NPC, revele o modo mestre com `Ctrl + Shift + F` no menu (ou segure o título no celular) e escolha **Criar NPC**. O rascunho é separado do rascunho de personagem, e a ficha criada fica na lista de NPCs deste navegador.
  - Abra as ações da ficha (segure o nome por um segundo ou use `Ctrl + Shift + F`) e escolha **Conectar GitHub**. Use um token próprio com acesso de leitura e escrita de conteúdo ao repositório.
  - A sincronização é ativada na ficha aberta. Para ativá-la em outra ficha, abra-a e escolha **Sincronizar agora**. O rascunho de criação só pode ser sincronizado depois de virar uma ficha. NPCs novos são publicados em `rpg/npcs` após confirmação.
  - Ao reconectar com uma ficha aberta, o site tenta novamente as fichas com sincronização ativa. Não há envio em segundo plano com todas as abas fechadas. Use **Sincronizar agora** para tentar novamente após uma falha.
  - Um conflito informa se falta uma referência anterior, se o arquivo remoto mudou ou se foi removido. Mostra os campos diferentes abaixo dos dados JSON e permite publicar a versão local, guardar a versão remota como outra ficha, importar os dados do GitHub sobre a ficha local ou decidir depois. A importação guarda a ficha anterior nos backups de progressão; se outra aba estiver aberta, exporte as alterações dela e recarregue antes de voltar a salvar. As diferenças são entre as versões atuais, não necessariamente as alterações feitas no GitHub; uma imagem incorporada e um caminho podem representar a mesma imagem. **Desativar sincronização da ficha** preserva os dados; **Desconectar GitHub** remove o token da sessão.
  - **Deletar personagem** remove a ficha, seus backups e dados de sincronização deste navegador. Uma versão no GitHub não é apagada e continua disponível no menu.
  - O navegador precisa oferecer Web Locks em um contexto seguro (HTTPS ou localhost). Todos com permissão de escrita no repositório podem alterá-lo; as fichas e imagens enviadas serão públicas. O navegador pode restaurar a sessão após reiniciar: desconecte o GitHub ao terminar, especialmente em aparelho compartilhado.
  - Evite editar a mesma ficha em duas abas do mesmo navegador: o armazenamento local é compartilhado e a última gravação local prevalece. A detecção de conflito compara alterações já enviadas ao GitHub.
  - Para desfazer uma evolução, abra a progressão e escolha **Diminuir nível**. A ficha anterior fica disponível para download como backup e os pontos excedentes devem ser reduzidos manualmente. A redução local não é automaticamente desfeita pelo nível do repositório ao reabrir a ficha.

  **Ficar atento às atualizações:**
  - Publicar as alterações de código para disponibilizar a sincronização no site. Os dados existentes em `rpg/personagens`, `rpg/npcs`, `rpg/equipamentos` e `rpg/imagensPersonagens` já estão na branch pública `master`.
  - Não publicar as alterações locais de código nem novas versões das fichas sem uma decisão posterior.
  - Se houver conversão manual dos JSONs antigos, publicar e verificar primeiro os retratos corretos; o PNG atual de Thrain não corresponde ao retrato incorporado.

## Novas Ideias
- [ ] **Sistema de Mochila e Inventário em Grid**
  - **Conceito Geral:** Adicionar um slot de mochila na seção de equipamentos ("Armas, rituais e armaduras"). A mochila funciona como um contêiner visual com imagem própria, nome, descrição e capacidade máxima definida em grade (linhas × colunas).
  - **Abertura e Interface (Grid):**
    - Ao clicar na imagem ou no card da mochila, abre-se um modal/pop-up (seguindo o estilo visual dos pop-ups de habilidades e detalhes de equipamentos, com o fundo padrão e sigilos).
    - Dentro do pop-up, é exibido um **grid interativo** onde cada célula representa 1 unidade de espaço.
    - Exibir um contador de capacidade (ex.: `Espaço ocupado: 12/20`) e, opcionalmente, alerta visual caso o personagem ultrapasse o limite ou carregue itens pesados.
  - **Propriedades dos Itens:**
    - Cada item adicionado à mochila possui **nome**, **imagem/ícone**, **descrição/efeito**, **quantidade** (para itens empilháveis, como poções ou munições) e **dimensões em células** (ex.: `1x1` para um anel ou frasco, `1x2` para uma adaga ou pergaminho, `2x2` para um kit de primeiros socorros, `1x3` para uma espada curta).
    - Permitir **rotacionar o item** (ex.: alternar entre `1x3` e `3x1`) antes ou durante o posicionamento no grid para facilitar a organização.
  - **Interação e Usabilidade (Desktop e Mobile/Tablet):**
    - **Arrastar e soltar (Drag & Drop)** para mover itens entre células do grid, com pré-visualização em destaque (verde quando a posição é válida, vermelho quando há colisão com outro item ou borda).
    - **Suporte a toque (Touch):** Como o sistema já possui suporte e ajustes específicos para celular e tablet, permitir também selecionar um item com um toque e tocar na célula de destino para posicioná-lo (evitando depender apenas de arrastar em telas pequenas).
    - **Menu de ações ao tocar/clicar no item:** Visualizar detalhes, usar/consumir item (reduzindo a quantidade ou removendo do grid), dividir pilha, girar ou remover da mochila.
  - **Integração com a Ficha e Persistência:**
    - Salvar a estrutura da mochila e as coordenadas (`x`, `y`, `largura`, `altura`, `rotacao`) de cada item no **IndexedDB** e incluir esses dados no **JSON exportado e na sincronização com o GitHub**.
    - Suportar imagens personalizadas ou ícones padrão para mochilas e itens (mantendo o padrão de armazenamento local e exportação do projeto).
    - Permitir trocar o modelo da mochila (ex.: *Bolsa de Couro 4x4*, *Mochila de Explorador 5x6*), validando se os itens atuais cabem no novo tamanho antes de confirmar a troca.
