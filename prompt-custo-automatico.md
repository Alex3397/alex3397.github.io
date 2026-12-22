## Objetivo
Verifique se já existe no projeto uma calculadora/lógica automática de custo de **PD (Pontos de Determinação)** baseada nos atributos e efeitos das habilidades.

Caso **não exista**, crie e integre essa calculadora ao sistema de habilidades e progressão de classe, garantindo que o custo em **PD** escale proporcionalmente ao poder total, aos valores numéricos e à quantidade de efeitos secundários adicionados pela progressão.

## 1. Verificação Inicial
Antes de implementar, analise os arquivos de habilidades, fichas e progressão de classe (como `progressao-classes.js`, `progressao-ficha.js` e os JSONs de habilidades) e me informe:
1. Se já existe algum cálculo automático ou fórmula de custo de **PD**.
2. Em quais arquivos essa lógica deve ser centralizada para servir como fonte única de verdade.

## 2. Regras de Cálculo de Custo (PD)
A fórmula da calculadora deve considerar dinamicamente:
* **Potência dos Valores Base:** Quanto maiores forem os valores numéricos da habilidade (dano, cura, armadura, quantidade/tamanho de dados, passos de dado, alcance, duração, bônus de atributo ou perícia), maior deve ser o custo de **PD**.
* **Efeitos Secundários e Complexidade:** Quanto mais funções ou efeitos secundários a habilidade executar (ex.: causar dano *e* aplicar condição, curar *e* conceder armadura/bônus, afetar múltiplos alvos), maior deve ser o acréscimo no custo.
* **Impacto da Progressão de Classe:** Sempre que a progressão de classe (marcos de nível ou arquétipo) aumentar os valores da habilidade ou adicionar novos efeitos/modificadores secundários, o custo de **PD** deve ser recalculado automaticamente refletindo essa evolução (respeitando também modificadores diretos de redução/aumento de custo de PD, caso existam na progressão).

## 3. Requisitos Técnicos e Integração
* **Função Pura e Reutilizável:** Crie uma função centralizada (ex.: `calcularCustoPD(habilidade, progressao)`) que receba os dados efetivos da habilidade e retorne o custo final arredondado/padronizado conforme as regras do sistema.
* **Pesos Configuráveis:** Deixe os pesos de cada atributo/efeito organizados em um objeto/constante de configuração fácil de ajustar para balanceamento futuro (em vez de números mágicos espalhados pelo código).
* **Integração na UI e Ficha:** Atualize o custo de **PD** exibido nos cards de habilidade, no modal de progressão e no consumo de recursos durante o modo jogável sempre que uma habilidade for criada, editada ou evoluída de nível.

## Antes de Aplicar as Alterações
Apresente a **proposta da fórmula e dos pesos** para cada tipo de campo/efeito da habilidade para eu validar o balanceamento antes de você modificar os arquivos.
