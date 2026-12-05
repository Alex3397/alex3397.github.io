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
- [x] Permitir alterar ou remover o fundo de cada ficha. A imagem fica salva neste navegador e incluída na exportação JSON; não é enviada ao repositório.
- [x] Animar vida e sanidade em 50%, 25% e zero, acumulando os efeitos anteriores; sanidade 1 ativa falhas e zero intensifica os tremores e acelera os efeitos. Movimento reduzido desativa as animações.
- [x] Melhorar a física dos dados. Fazer eles baterem na tela e ficarem espalhados em locais aleatórios. Criar esquemas de cores para os dados, com mais personalidade, tipo os dados de baldurs gate 3. (Rebotes visuais simulados; confirmar no tablet.)
- [x] Quando o usuário for usar uma habilidade ele deve poder segurar ela para usar em conjunto com outros dados e gastar os pontos de sanidade automáticamente quando os dados são lançados.
- [x] Quando segurar a classe por 1 segundo deve abrir um popup com a progressão da classe do usuário, a subclasse também vai ter o mesmo comportamento. Os jogadores devem só conseguir ver a progressão que já alcançaram, o mestre deve ver a progressão completa. (Ocultação apenas visual, sem autenticação.)
- [x] Quando um usuário tocar nos textos das perícias e atributos deve aparecer uma caixa (Não um popup) com a descrição e com detalhes de como a perícia e atributo podem ser utilizados para fazer os testes e ser utilizada durante o jogo.

## Novas Ideias
- [ ] Fazer backgrounds temáticos com base na afinidade do personagem.
- [ ] Concluir o salvamento automático das fichas neste repositório, com autenticação e resolução de conflitos.

  **O que já foi feito:**
  - A leitura de personagens, NPCs, equipamentos e habilidades foi alterada de `Alex3397/LancerLore` para `Alex3397/alex3397.github.io`, na branch `master`.
  - As pastas utilizadas são `rpg/personagens`, `rpg/npcs` e `rpg/equipamentos`. O cache offline foi adaptado para esses dados e avisa quando eles ainda não foram publicados.
  - As alterações das fichas continuam sendo salvas no navegador, em IndexedDB. A exportação de retratos em base64 gera um caminho para PNG, sem remover a imagem salva localmente.
  - Os testes automatizados passaram: 47 testes na última verificação.

  **O que falta:**
  - Publicar neste repositório as alterações de código e as pastas de dados, que ainda estão locais. Até então, o site publicado não consegue buscar os novos arquivos.
  - Implementar a gravação automática no GitHub. A opção escolhida foi informar um token individual no site a cada sessão, sem armazená-lo permanentemente nem incluí-lo no código.
  - Detectar alterações concorrentes e, em caso de conflito, perguntar qual versão manter, preservando ambas até a escolha. Evitar sobrescrever alterações remotas sem confirmação.
  - Manter as edições locais quando não houver conexão ou a gravação falhar, informar o problema e permitir sincronizá-las depois.
  - Revisar os JSONs de fichas já existentes, que ainda contêm retratos em base64, e garantir que os PNGs correspondentes estejam publicados antes de substituir essas imagens por caminhos.
  - Testar a gravação autenticada, conflitos entre dispositivos, recuperação após falha e o fluxo completo da ficha jogável offline. As fichas publicadas neste repositório serão públicas.