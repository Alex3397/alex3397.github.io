## Contexto e Imagens
Estou enviando duas capturas de tela do modal de progressão de classe do meu sistema (`Progressão: {classe}`):

* **Imagem 1:** Visualização resumida (mostrando os marcos alcançados nas habilidades da classe, ex.: *Banho de Quartinha*, *Paciência da Iniciada*, *Proteção de Ervas*).
* **Imagem 2:** Visualização completa (mostrando todos os níveis configurados e as pílulas de modificadores de cada habilidade).

## Objetivo
Refatorar o fluxo e a estrutura de dados da progressão de classe para que eu consiga editar a progressão diretamente pela interface, definir o arquétipo da classe e vincular os modificadores aos campos reais das habilidades.

### 1. Alterações na Interface (UI/UX)
* **Botão de edição no cabeçalho:** Adicione um ícone de edição (ex.: lápis/engrenagem) ao lado direito do título `"Progressão: {classe}"` (próximo ao botão de fechar `X`), tanto na tela resumida quanto na visualização completa (ou garantindo acesso direto a partir de ambas).
* **Definição de Arquétipo:** Ao ativar o modo de edição, permita selecionar/definir qual é o **arquétipo** daquela classe (ex.: `marcial`, `mistico`, `suporte`).
* **Gerenciamento de Níveis:** Permita adicionar, editar ou remover marcos para **qualquer nível** desejado (ex.: Nível 10, 15, 20, 100+, etc.), sem ficar travado apenas em níveis fixos.

### 2. Regras de Negócio e Estrutura de Dados
* **Sincronização com as Habilidades:** Todos os campos disponíveis na progressão devem corresponder aos campos reais que já existem na estrutura de dados das habilidades (como cura, armadura, dificuldade, dado de cura, passo no dado de cura, PD de custo, bônus de perícia, bônus de atributo, etc.).
* **Apenas Campos Pré-definidos:** Na interface de edição da progressão, **não** permita texto livre para criar tipos de modificadores. Todos os modificadores adicionados/editados devem ser escolhidos a partir de uma lista fechada (`select`/`dropdown`) dos campos pré-definidos das habilidades.
* **Compatibilidade e Persistência:** Garanta que as alterações feitas na progressão sejam salvas corretamente e reflitam tanto na visualização completa (**Imagem 2**) quanto no cálculo de marcos alcançados na visualização resumida (**Imagem 1**) e nas fichas/habilidades dos personagens.
