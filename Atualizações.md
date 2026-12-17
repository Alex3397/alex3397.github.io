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
- [x] Assistente de preenchimento da ficha editável (botão "Assistente" no cabeçalho): passo a passo com explicações de cada campo, sorteio de personagem completo, criação de habilidades com custo/risco sugeridos, criação de armas e rituais (com sugestões do catálogo quando há mais de 50 itens), ícones "?" ao lado dos campos e destaque dos campos pendentes. Tudo offline, sem IA externa. Cada campo dos detalhes de habilidades, armas e rituais pode ser escolhido à mão (com "?" explicativo) ou sorteado individualmente, e armas/rituais podem ser criados em branco. Classe e subclasse sugeridas são sempre uma única palavra (um ofício), e os "?" ficam sempre à direita do campo. Código em `scripts/assistente-ficha-dados.js` (regras e textos) e `scripts/assistente-ficha.js` (interface).
- [x] Poder dar zoom na ficha de personagem.
- [x] Colocar armas, rituais e armaduras na horizontal, reduzir a quantidade de coisa na tela, colocar imagem da armadura, ritual e arma. Deixar bonito igual a parte do personagem. Tirar as informações de json da ficha.
- [x] Os detalhes das armas, rituais e armaduras ocupam um espaço desnecessáriamente grande, tem que reduzir o tamanho, talvez deixar o enquadramento parecido com os popups das habilidades seja o ideal.
- [x] Colocar sigilos "voando" (sem animação) e três símbolos de rituais no fundo das seções de armas, rituais e armaduras. Os detalhes agora usam o fundo padrão dos demais pop-ups.
- [x] Mudar o background da ficha principal do personagem para uma coisa mais agressiva.
- [x] Mudar a moldura da ficha principal para usar os símbolos de letras ao invés do svg do currículo.

## Features
- [x] Adicionar bolsos de roupas com grade de 2 × 2 células, independentes da mochila. Os itens dos bolsos contam para peso equipado, mas não para o volume da mochila.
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
  - A sincronização opcional usa um token individual salvo no `localStorage` do dispositivo até ser trocado ou desconectado, compara a versão remota e preserva as duas versões em caso de conflito. A primeira publicação de uma ficha nova exige confirmação.
  - Retratos incorporados são enviados como PNG com nome baseado no conteúdo antes de publicar o JSON. Fundos e imagens de equipamentos permanecem incorporados no JSON enviado. As cópias locais não são substituídas.
  - Foram simulados o envio autenticado, conflitos, alterações durante o envio, falha e recuperação de conexão. O cache offline também guarda retratos referenciados pelo JSON.
  - Os PNGs locais de Briar e Lev correspondem aos retratos incorporados; o de Thrain é diferente. Nenhum JSON existente foi substituído por um caminho.
  - Após a publicação autorizada, testar a gravação com um token real e verificar o fluxo entre dispositivos. Os testes realizados até agora usam respostas simuladas do GitHub.

  **Como usar a sincronização:**
  - Para criar uma ficha de NPC, revele o modo mestre com `Ctrl + Shift + F` no menu (ou segure o título no celular) e escolha **Criar NPC**. O rascunho é separado do rascunho de personagem, e a ficha criada fica na lista de NPCs deste navegador.
  - Abra as ações da ficha (segure o nome por um segundo ou use `Ctrl + Shift + F`) e escolha **Conectar GitHub**. Use um token próprio com acesso de leitura e escrita de conteúdo ao repositório.
  - A sincronização é ativada na ficha aberta. Para ativá-la em outra ficha, abra-a e escolha **Sincronizar agora**. O rascunho de criação só pode ser sincronizado depois de virar uma ficha. NPCs novos são publicados em `rpg/npcs` após confirmação.
  - Ao reconectar com uma ficha aberta, o site tenta novamente as fichas com sincronização ativa. Não há envio em segundo plano com todas as abas fechadas. Use **Sincronizar agora** para tentar novamente após uma falha.
  - Um conflito informa se falta uma referência anterior, se o arquivo remoto mudou ou se foi removido. Mostra os campos diferentes abaixo dos dados JSON e permite publicar a versão local, guardar a versão remota como outra ficha, importar os dados do GitHub sobre a ficha local ou decidir depois. A importação guarda a ficha anterior nos backups de progressão; se outra aba estiver aberta, exporte as alterações dela e recarregue antes de voltar a salvar. As diferenças são entre as versões atuais, não necessariamente as alterações feitas no GitHub; uma imagem incorporada e um caminho podem representar a mesma imagem. **Desativar sincronização da ficha** preserva os dados; **Desconectar GitHub** remove o token salvo no dispositivo.
  - **Deletar personagem** remove a ficha, seus backups e dados de sincronização deste navegador. Uma versão no GitHub não é apagada e continua disponível no menu.
  - O navegador precisa oferecer Web Locks em um contexto seguro (HTTPS ou localhost). Todos com permissão de escrita no repositório podem alterá-lo; as fichas e imagens enviadas serão públicas. O navegador pode restaurar a sessão após reiniciar: desconecte o GitHub ao terminar, especialmente em aparelho compartilhado.
  - Evite editar a mesma ficha em duas abas do mesmo navegador: o armazenamento local é compartilhado e a última gravação local prevalece. A detecção de conflito compara alterações já enviadas ao GitHub.
  - Para desfazer uma evolução, abra a progressão e escolha **Diminuir nível**. A ficha anterior fica disponível para download como backup e os pontos excedentes devem ser reduzidos manualmente. A redução local não é automaticamente desfeita pelo nível do repositório ao reabrir a ficha.

  **Ficar atento às atualizações:**
  - Publicar as alterações de código para disponibilizar a sincronização no site. Os dados existentes em `rpg/personagens`, `rpg/npcs`, `rpg/equipamentos` e `rpg/imagensPersonagens` já estão na branch pública `master`.
  - Não publicar as alterações locais de código nem novas versões das fichas sem uma decisão posterior.
  - Se houver conversão manual dos JSONs antigos, publicar e verificar primeiro os retratos corretos; o PNG atual de Thrain não corresponde ao retrato incorporado.

## Novas Ideias
- [ ] **Catálogo de Itens Gerais e Utilitários (para `rpg/equipamentos/Itens`)**
  - **Categorias sugeridas:** `consumivel`, `municao`, `ritualistico` e `ferramenta`.
  - **Cura, Sobrevivência e Sanidade:**
    - **Ataduras** (`1x1` | `0,2 kg`): Estanca sangramento e recupera uma pequena quantidade de Vida.
    - **Caixa de Primeiros Socorros** (`1x2` | `1,5 kg`): Cura moderada de Vida e estabiliza aliados caídos.
    - **Kit Médico Avançado** (`2x2` ou `2x3` | `3,5 kg`): Tratamento completo para ferimentos graves e condições críticas.
    - **Analgésicos / Estimulante** (`1x1` | `0,1 kg`): Ignora penalidades de ferimento por algumas rodadas ou concede Vida temporária.
    - **Calmante / Sedativo Leve** (`1x1` | `0,1 kg`): Recupera pontos de Determinação/Sanidade ou reduz efeitos de pânico.
    - **Ração de Emergência e Cantil** (`1x2` | `1,2 kg`): Necessário para descansos longos e recuperação entre cenas.
  - **Munição e Combate Tático:**
    - **Munições (Caixa/Cartucho)** (`1x1` | `0,5 kg`): Recarrega armas de fogo (empilhável).
    - **Granada de Fumaça / Clarão** (`1x1` | `0,4 kg`): Cria cobertura visual para fuga, furtividade ou desorienta inimigos.
    - **Granada de Fragmentação / Incendiária** (`1x1` | `0,5 kg`): Dano explosivo em área.
    - **Pedra de Amolar / Kit de Manutenção** (`1x2` | `0,8 kg`): Repara armas danificadas ou garante bônus temporário de dano.
    - **Placa de Reforço Balístico / Couro** (`2x2` | `2,5 kg`): Repara pontos de proteção da armadura durante uma pausa.
  - **Ocultismo, Rituais e Investigação:**
    - **Componentes de Ritual** (`1x1` | `0,3 kg`): Ingredientes consumíveis que reduzem o custo de Sanidade ou potencializam rituais.
    - **Pergaminho / Grimório Selado** (`1x2` | `1,0 kg`): Permite conjurar um ritual específico sem tê-lo aprendido ou serve como pista.
    - **Amuleto / Relíquia Protetora** (`1x1` | `0,2 kg`): Concede resistência contra efeitos paranormais ou perda de Sanidade.
    - **Giz Ritualístico / Sal Grosso** (`1x1` | `0,5 kg`): Usado para traçar círculos de proteção ou barreiras contra entidades.
    - **Diário de Campo / Lupa de Investigação** (`1x2` | `0,6 kg`): Concede vantagem ou bônus em testes de investigação e análise de pistas.
  - **Exploração, Utilidade e Furtividade:**
    - **Molho de Chaves / Gazua (Lockpick)** (`1x1` | `0,2 kg`): Abre fechaduras trancadas sem fazer barulho.
    - **Lanterna Tática / Lampião** (`1x2` | `0,7 kg`): Ilumina ambientes escuros, anulando penalidades de visão.
    - **Corda com Gancho (15m)** (`2x2` | `3,0 kg`): Essencial para escaladas, travessias e resgates.
    - **Pé de Cabra / Alicate de Corte** (`1x3` | `2,2 kg`): Força portas, grades e correntes (também serve como arma improvisada).
    - **Rádio Comunicador / Sinalizador** (`1x2` | `0,5 kg`): Comunicação à distância com o grupo ou pedido de resgate.
    - **Binóculo / Luneta** (`1x2` | `0,8 kg`): Reconhecimento de área à distância sem se expor.

- [ ] **Sistema de Mochila e Inventário em Grid**
  - **Conceito Geral:** Adicionar um slot de mochila / rig na seção de equipamentos ("Armas, rituais e armaduras"). A mochila funciona como um contêiner visual com imagem própria, nome, descrição e capacidade máxima definida em grade (linhas × colunas).
  
  - **Abertura e Interface (Grid):**
    - Ao clicar na imagem ou no card da mochila, abre-se um modal/pop-up (seguindo o estilo visual dos pop-ups de habilidades e detalhes de equipamentos, com o fundo padrão e sigilos).
    - Dentro do pop-up, é exibido um **grid interativo** onde cada célula representa 1 unidade de espaço.
    - Exibir um contador de capacidade e carga (ex.: `Espaço: 12/20 | Peso: 14,5 kg (-1 passo físico)`) com alerta visual caso o personagem atinja uma faixa de penalidade ou tente guardar algo sem espaço disponível.

  - **Propriedades dos Itens:**
    - Cada item adicionado à mochila possui **nome**, **imagem**, **descrição/efeito**, **peso (em kg)**,**quantidade** (para itens empilháveis, como ataduras ou munições) e **dimensões em células** (ex.: `1x1` para um anel ou frasco, `1x2` para uma adaga ou pergaminho, `2x2` para um kit de primeiros socorros, `1x3` para uma espada curta).
    - Permitir **rotacionar o item** (ex.: alternar entre `1x3` e `3x1`) antes ou durante o posicionamento no grid para facilitar a organização.
  
  - **Tamanho Universal para Todos os Itens (Incluindo Armas e Armaduras):**
    - Todos os objetos físicos do sistema — consumíveis, ferramentas, **armas** e **armaduras** — passam a ter uma propriedade obrigatória de **tamanho em células** (`largura × altura`), enquanto rituais permanecem vinculados apenas ao personagem por não serem objetos físicos.
    Todos os items
    - **Exemplos de dimensões:**
      - `1x1`: Ataduras, munições, molho de chaves, componentes de ritual.
      - `1x2`: Adagas, pistolas, caixa de primeiro socorros.
      - `1x3` ou `1x4`: Espadas, rifles, lanças.
      - `2x2` ou `2x3`: Escudos, armaduras leves/médias, kits médicos avançados.
      - `3x3`: Armaduras pesadas ou equipamentos volumosos.
    - **Equipado vs. Guardado na Mochila:** Armas e armaduras guardadas dentro do grid da mochila ocupam o espaço correspondente ao seu tamanho e **não** ficam ativas nos slots rápidos da ficha. Ao equipar uma arma ou armadura da mochila, ela sai do grid e vai para a barra de equipamentos ativos; ao desequipar, ela retorna para a mochila (exigindo espaço livre no grid para ser guardada).
    - **Ação no Menu do Item:** Adicionar a opção **Equipar / Desequipar** no menu de ações dos itens para alternar armas e armaduras entre a mochila e os slots ativos.
  
  - **Peso, Volume e Penalidades da Mochila:**
    - **Peso dos Itens e Cálculo Total:** Todo item físico possui uma propriedade obrigatória de **peso (em kg)**, além do próprio peso base da mochila. O pop-up deve calcular e exibir em tempo real o peso total carregado (ex.: `Peso total: 14,5 kg`) e a penalidade ativa no momento.
    - **Penalidade por Peso (Dados Físicos):** A cada **10 kg** completos carregados na mochila equipada, o **passo de todos os dados físicos** do personagem é reduzido em **1 passo** (ex.: de `d10` para `d8`, de `d8` para `d6`).
    - **Penalidade por Volume (Mochilas Grandes):** Mochilas de grande porte e volume elevado atrapalham a movimentação do personagem, aplicando penalidades diretas em testes de **Furtividade** e em ações/testes de **combate** enquanto estiverem equipadas.
    - **Equipar e Desequipar a Mochila:** Adicionar um botão de **Equipar / Desequipar Mochila** dentro do pop-up da mochila. Quando a mochila é desequipada (ex.: largada no chão antes de um combate ou infiltração), o personagem deixa de sofrer as penalidades de peso e de volume imediatamente, mas perde o acesso rápido aos itens guardados dentro dela até equipá-la novamente.
    - **Rigs (Coletes Táticos de Acesso Rápido):**
      - **Conceito:** Uma categoria alternativa ou complementar às mochilas tradicionais, focada em combate e agilidade.
      - **Rigs também são armadura**: Os rigs são coletes que tem bolsos, eles ficam no lugar da armadura do jogador e também tem redução de dano.
      - **Capacidade e Restrições de Itens:** Possuem um grid reduzido (ex.: `2x3` ou `2x4`) e comportam apenas itens compactos de **munição**, **cura** e **utilidades táticas** (não comportam armas grandes, armaduras ou objetos volumosos).
      - **Vantagens em Combate:** Diferente das mochilas grandes, os rigs **não aplicam penalidades de volume** em Furtividade ou combate, e os itens guardados neles ficam em **acesso rápido** (podendo ser usados diretamente durante o combate sem precisar abrir ou largar a mochila).
      - **Peso:** Continuam somando o peso dos itens carregados ao peso total do personagem (seguindo a regra de redução de passo físico a cada 10 kg).
      - **Uso Simultâneo (Rig no Peito + Mochila nas Costas):**
        - **Slots Independentes:** O personagem pode equipar **um Rig** (frontal) e **uma Mochila** (nas costas) ao mesmo tempo, exibidos lado a lado na seção de equipamentos com seus respectivos ícones e grids separados.
        - **Soma de Peso:** Enquanto ambos estiverem equipados, o peso total carregado pelo personagem é a **soma do Rig + Mochila + todos os itens dentro dos dois**, aplicando a penalidade de redução de passo físico a cada 10 kg completos.
        - **Estratégia de Combate ("Largar a Mochila"):** Como o Rig e a Mochila possuem botões independentes de **Equipar / Desequipar**, o jogador pode **desequipar apenas a mochila** ao iniciar um combate ou infiltração:
          - O personagem perde imediatamente as penalidades de volume e o peso da mochila.
          - Mantém o **Rig equipado no peito** com acesso rápido e sem penalidades para usar munições, ataduras e utilidades durante a luta.
        - **Restrição com Armaduras Pesadas:** Armaduras muito volumosas ou pesadas podem impedir o uso simultâneo de um Rig por cima, limitando o personagem a usar apenas a mochila ou um cinto tático leve (`1x4`).
  
  - **Interação e Usabilidade (Desktop e Mobile/Tablet):**
    - **Arrastar, soltar e rotacionar (Drag, Drop & Roll)** para mover itens entre células do grid, com pré-visualização em destaque (verde quando a posição é válida, vermelho quando há colisão com outro item ou borda) e poder rotacionar para fazer tudo caber.
    - **Suporte a toque (Touch):** Como o sistema já possui suporte e ajustes específicos para celular e tablet, permitir também selecionar um item com um toque e tocar na célula de destino para posicioná-lo (evitando depender apenas de arrastar em telas pequenas).
    - **Menu de ações ao tocar/clicar no item:** Visualizar detalhes, usar/consumir item (reduzindo a quantidade ou removendo do grid), dividir pilha, girar ou remover da mochila.
  
  - **Integração com a Ficha e Persistência:**
    - Salvar a estrutura da mochila e as coordenadas (`x`, `y`, `largura`, `altura`, `rotacao`) de cada item no **IndexedDB** e incluir esses dados no **JSON exportado e na sincronização com o GitHub**.
    - Suportar imagens personalizadas ou ícones padrão para mochilas e itens (mantendo o padrão de armazenamento local e exportação do projeto).
    - Permitir trocar o modelo da mochila (ex.: *Bolsa de Couro 4x4*, *Mochila de Explorador 5x6*), validando se os itens atuais cabem no novo tamanho antes de confirmar a troca.
  
  - **Localização da mochila e rig** devem ficar na parte esquerda inferior da ficha de personagem: ![Onde a foto da mochila e rig devem ficar](Onde a foto da mochila e rig devem ficar.png) 
  - Na ficha do personagem deve ficar a imagem da mochila e rig equipado.
  - Atualmente só existem rigs com armadura, ainda não foram criados rigs sem armadura.
  
  - [ ] **Sistema Modular de Armaduras (Cabeça, Tronco e Pernas)**
  - **Estrutura em Conjunto (3 Peças):** Substituir o slot único de armadura por três slots independentes na ficha: **Cabeça**, **Tronco** e **Pernas**, permitindo misturar livremente peças de diferentes categorias.
  - **Propriedades de Cada Peça:**
    - Cada peça possui **nome**, **slot** (`Cabeça`, `Tronco` ou `Pernas`), **imagem**, **categoria de peso** (`Leve`, `Normal` ou `Pesada`), **redução de dano (RD) própria**, **modificadores individuais** (bônus ou penalidades nas perícias), **efeito especial** (opcional), **peso (em kg)** e **tamanho em células** (`largura × altura`) para poder ser guardada na mochila.
    - **Exemplos de tamanho por peça:** Cabeça (`2x2`), Pernas (`2x3`), Tronco (`3x3`).
  - **Modificadores Individuais por Peça (Soma na Ficha):**
    - Cada peça equipada aplica seus próprios valores diretamente ao personagem, e a ficha soma automaticamente a **Redução de Dano total**, os **bônus numéricos** e as **reduções de passo** de todas as peças vestidas:
    - **Peça Leve:**
      - **Redução de Dano:** Baixa (ex.: **3** na Cabeça, **8** no Tronco, **4** nas Pernas — somando **15 RD** no conjunto completo).
      - **Bônus individual:** Concede bônus numérico direto nas rolagens de **Furtividade**, **Atletismo**, **Acrobacia** e **Vigor** (ex.: **+2** na Cabeça, **+5** no Tronco, **+3** nas Pernas — somando **+10** com as 3 peças leves equipadas).
    - **Peça Normal (Média):**
      - **Redução de Dano:** Moderada (ex.: **5** na Cabeça, **13** no Tronco, **7** nas Pernas — somando **25 RD** no conjunto completo).
      - **Modificadores:** Neutra — não concede bônus nem aplica penalidades nas perícias.
    - **Peça Pesada:**
      - **Redução de Dano:** Alta (ex.: **10** na Cabeça, **25** no Tronco, **15** nas Pernas — somando **50 RD** no conjunto completo).
      - **Penalidade individual:** Cada peça pesada equipada reduz em **1 passo o dado** de **Furtividade**, **Atletismo**, **Acrobacia** e **Vigor** (acumulando até `-3 passos` se o conjunto inteiro for pesado;).
  - **Integração com a Ficha e Mochila:**
    - Exibir na interface da armadura um resumo consolidado dos atributos ativos da armadura (ex.: `RD Total: 26 | Bônus: +2 Furt/Atl/Acr/Vig | Penalidade: -1 passo`).
    - Peças podem ser equipadas ou guardadas na mochila pelo menu de ações do item, respeitando o espaço disponível no grid e somando seu peso ao cálculo de carga.


