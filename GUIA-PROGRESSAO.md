# Guia de progressão de classes

A progressão é estritamente numérica e orientada a dados. Os JSONs não têm textos descritivos: a ficha gera chips e descrições a partir dos números (`progressaoClasses.descrever` / `resumir`).

## 1. Arquivos (`rpg/progressao/`)

| Arquivo | Conteúdo |
| --- | --- |
| `arquetipos.json` | `arquetipos` (marcial, mistico, suporte → lista de classes/subclasses canônicas), `aliasesClasses` (sinônimos e variações de gênero, sem requisição própria) e `progressao` (`padrao`, `marcial`, `mistico`, `suporte`) com modificadores por marco. |
| `<classe>.json` | Um arquivo por classe **e** por subclasse (ex.: `medico.json` e `oya.json`). |
| `exemplos/exemplo_nivel_a_nivel.json` | Exemplo de classe com marcos de nível 1 a 100; não é carregado como classe jogável. |

Não há índice: as classes carregadas são as listadas em `arquetipos.json`. Classe listada sem arquivo é ignorada (404 tolerado). O service worker também descobre os arquivos por `arquetipos.json`.

## 2. Arquivo de classe

```json
{
  "classe": "medico",
  "habilidades": [
    { "nome": "Eletricidade", "marcos": { "10": { "bonusDano": 2 }, "20": { "quantidadeDadosDano": 1 } } }
  ]
}
```

- Os dados base da habilidade vêm de `rpg/equipamentos/Habilidades/<nome_normalizado>.json` (fonte única). O arquivo de progressão guarda só os modificadores por marco.
- Marcos podem ser qualquer nível inteiro de 1 a 100. As classes existentes costumam usar intervalos de 10 níveis; para evoluir nível a nível, inclua cada nível em `marcos`. Um marco com `{}` significa que não há alteração naquele nível.
- Os valores em cada marco são alterações somadas às dos níveis anteriores, não o total acumulado. Níveis acima de 100 continuam usando os modificadores do marco 100.
- O exemplo nível a nível é um modelo copiável: usa nomes genéricos (`Habilidade 1` etc.) e inclui todos os campos em todos os níveis, com +1 entre marcos de cinco níveis e +2 nos níveis múltiplos de cinco. Ao copiá-lo para uma classe, troque os nomes pelas habilidades cadastradas. Os campos sem suporte na habilidade base continuam no JSON, mas não produzem efeito.

## 3. Modificadores disponíveis

| Campo | Efeito e condição |
| --- | --- |
| `custo` | Altera o custo em PD; o resultado não fica abaixo de 1. |
| `bonusDano`, `bonusCura` | Altera o bônus fixo, se a habilidade causar dano (`isDano`) ou curar (`isCura`). |
| `bonusArmadura` | Altera o bônus de armadura se a habilidade já tiver bônus de armadura positivo. |
| `quantidadeDadosDano`, `quantidadeDadosCura` | Altera a quantidade de dados se a habilidade já usar dados de dano ou cura. |
| `passosTipoDados` | Sobe o tipo do dado em 2 faces por passo, até d20, quando há dados de dano ou cura. |
| `passosTipoDadosCura` | Sobe o tipo do dado de cura em 2 faces por passo, até d20, se `tipoDadosCura` existir. |
| `bonusPericia`, `bonusAtributo` | Altera o bônus de teste se a habilidade tiver uma perícia ou atributo com nome. |
| `dificuldade` | Altera a dificuldade se a habilidade tiver um teste de resistência definido. |

## 4. Acúmulo dos modificadores

Para o nível N, somam-se todos os marcos ≤ N da habilidade na classe/subclasse e das tabelas de arquétipo da classe e da subclasse. Habilidades sem entrada na classe (criaturas, personalizadas) usam `progressao.padrao`.

## 5. Nova classe ou subclasse

1. Crie `rpg/progressao/<nome>.json` (minúsculo, sem acento).
2. Liste o nome no arquétipo certo em `arquetipos.json`; variações vão em `aliasesClasses`.
3. Garanta que cada habilidade exista em `rpg/equipamentos/Habilidades/`.
4. Nada mais: service worker e carregamento descobrem o arquivo sozinhos. Rode `node --test scripts/*.test.js`.

## 6. API

`progressaoClasses.carregar()` carrega tudo; depois `habilidade(nome, classe, subclasse, nivel, detalhes)` devolve a habilidade calculada, compatível com `progressao-ficha.js`. Retorna `null` se a habilidade não for encontrada.
