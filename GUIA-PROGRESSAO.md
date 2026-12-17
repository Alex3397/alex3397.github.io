# Guia de progressão de classes

A progressão é estritamente numérica e orientada a dados. Os JSONs não têm textos descritivos: a ficha gera chips e descrições a partir dos números (`progressaoClasses.descrever` / `resumir`).

## 1. Arquivos (`rpg/progressao/`)

| Arquivo | Conteúdo |
| --- | --- |
| `arquetipos.json` | `arquetipos` (marcial, mistico, suporte → lista de classes/subclasses canônicas), `aliasesClasses` (sinônimos e variações de gênero, sem requisição própria) e `progressao` (`padrao`, `marcial`, `mistico`, `suporte`) com modificadores por marco. |
| `<classe>.json` | Um arquivo por classe **e** por subclasse (ex.: `medico.json` e `oya.json`). |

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
- Marcos aceitos: 10, 20, … 100.

## 3. Modificadores

| Campo | Efeito |
| --- | --- |
| `custo` | Soma ao custo (mínimo 1). |
| `bonusDano`, `bonusCura`, `bonusArmadura` | Somam ao bônus fixo (dano só se `isDano`, cura só se `isCura`, armadura só se já > 0). |
| `quantidadeDadosDano`, `quantidadeDadosCura` | Somam à quantidade de dados (só se já > 0). |
| `passosTipoDados`, `passosTipoDadosCura` | Cada passo sobe 2 faces, até d20. |
| `bonusPericia`, `bonusAtributo` | Somam ao bônus de teste (só se a habilidade tiver nome). |
| `dificuldade` | Soma à dificuldade da resistência (só com teste definido). |

Para o nível N, somam-se todos os marcos ≤ N da habilidade na classe/subclasse e das tabelas de arquétipo da classe e da subclasse. Habilidades sem entrada na classe (criaturas, personalizadas) usam `progressao.padrao`.

## 4. Nova classe ou subclasse

1. Crie `rpg/progressao/<nome>.json` (minúsculo, sem acento).
2. Liste o nome no arquétipo certo em `arquetipos.json`; variações vão em `aliasesClasses`.
3. Garanta que cada habilidade exista em `rpg/equipamentos/Habilidades/`.
4. Nada mais: service worker e carregamento descobrem o arquivo sozinhos. Rode `node --test scripts/*.test.js`.

## 5. API

`progressaoClasses.carregar()` carrega tudo; depois `habilidade(nome, classe, subclasse, nivel, detalhes)` devolve a habilidade calculada, compatível com `progressao-ficha.js`. Retorna `null` se a habilidade não for encontrada.
