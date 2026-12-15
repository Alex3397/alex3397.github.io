# Guia de progressão de classes e subclasses

Como criar ou editar a progressão em `rpg/progressao/`. Os dados são carregados por `scripts/progressao-classes.js`.

## 1. Estrutura de arquivos

| Arquivo | Função |
| --- | --- |
| `indice.json` | Lista (`classes`) dos arquivos de progressão carregados. Todo arquivo novo precisa estar aqui. |
| `regras.json` | Arquétipos, efeitos de arquétipo, descrição dos marcos, efeitos por habilidade, tabela de graus e aliases. |
| `<nome>.json` | Um arquivo por classe **ou** subclasse, em minúsculas e sem acento (`cacador.json`, `boticaria.json`). |

A busca usa o nome normalizado (sem acento, minúsculo) da **classe** e da **subclasse** da ficha. Por isso a habilidade pode estar no arquivo de qualquer um dos dois.

Exemplos: Corvo (Caçador / Vigia) usa `cacador.json` e `vigia.json`; Kælen (Sayf / Azar) usa `sayf.json` e `azar.json`; Maya (Rememorista / Alquimista) usa `rememorista.json` e `alquimista.json`.

## 2. Modelo de arquivo

```json
{
  "classe": "nome-normalizado",
  "subclasses": [
    {
      "nome": "Nome da Habilidade",
      "base": {
        "custo": 2,
        "isDano": true,
        "isCura": false,
        "quantidadeDadosDano": 2,
        "quantidadeDadosCura": 0,
        "tipoDados": "d10",
        "bonusDano": 5,
        "bonusCura": 0,
        "bonusArmadura": 0,
        "persistente": false,
        "resistencia": { "teste": "Físico", "dificuldade": 12 },
        "bonusPericia": { "nome": "Luta", "bonus": 2 },
        "bonusAtributo": { "nome": "Físico", "bonus": 2 }
      },
      "marcos": [
        [10, "Descrição do marco.", { "bonusDano": 7 }]
      ]
    }
  ]
}
```

- `classe` deve ser igual ao nome do arquivo e constar em `indice.json`.
- `subclasses` lista as **habilidades** (convenção histórica do formato). Use 2 a 4 por arquivo.
- `base` é a habilidade no nível 0–9. Omita campos que não se aplicam.
- Use `isDano`, `isCura` ou nenhum dos dois (utilitária/defensiva). Só campos ativos recebem bônus de grau.
- `resistencia.teste` vazio desativa o bônus de dificuldade.
- `marcos` de cada arquivo são notas de design (`[nível, texto, alterações]`). Os marcos aplicados na ficha vêm de `regras.json` (seção 3), e os números vêm de `graus` (seção 4). Use marcos 10, 20, 30, 40 e 50 no arquivo; 60 a 100 seguem só a regra global.

## 3. Todos os marcos (nível 10 a 100)

O grau é `floor(nível / 10)`, de 0 a 10. Cada marco soma a descrição global, o efeito de arquétipo (se houver) e o efeito próprio da habilidade, nessa ordem.

| Marco | Efeito global (`descricoesMarcos`) |
| --- | --- |
| 10 | +2 ao bônus fixo e +3 à dificuldade. |
| 20 | +2 ao bônus fixo, +1 dado, +1 nos bônus de teste e +3 à dificuldade. |
| 30 | +4 ao bônus fixo, +1 dado, um passo no tipo, +1 nos bônus de teste e +6 à dificuldade. |
| 40 | +6 ao bônus fixo, +2 dados, um passo no tipo, +2 nos bônus de teste e +6 à dificuldade. |
| 50 | +8 ao bônus fixo, +3 dados, dois passos no tipo, +2 nos bônus de teste e +8 à dificuldade. |
| 60 | +10 ao bônus fixo, +4 dados, três passos no tipo, +3 nos bônus de teste e +10 à dificuldade. |
| 70 | +12 ao bônus fixo, +5 dados, três passos no tipo, +3 nos bônus de teste e +12 à dificuldade. |
| 80 | +14 ao bônus fixo, +6 dados, quatro passos no tipo, +4 nos bônus de teste e +14 à dificuldade. |
| 90 | +16 ao bônus fixo, +7 dados, quatro passos no tipo, +4 nos bônus de teste e +16 à dificuldade. |
| 100 | +18 ao bônus fixo, +8 dados, cinco passos no tipo, +5 nos bônus de teste e +18 à dificuldade. |

### Efeitos de arquétipo

| Arquétipo | 10 | 30 | 50 |
| --- | --- | --- | --- |
| Marcial | +2 de dano em ataques. | Custo de pelo menos 2 PD reduzido em 1 PD (mínimo 1). | Crítico aplica condição física sem resistência. |
| Místico | +2 à dificuldade de resistência. | +1 alvo próximo ou +1 categoria de alcance em área. | Pode pagar +2 PD para maximizar um dado antes dos críticos. |
| Suporte | +2 à cura ou armadura e remove mais uma condição negativa. | +1 rodada benéfica ou +2 na próxima rolagem do aliado para efeitos instantâneos. | Ao curar ou proteger um aliado, recebe metade da cura ou armadura. |

Classe e subclasse são consultadas separadamente; se ambas pertencerem a arquétipos, os dois efeitos se somam. Classes de arquétipo atual:

- **Marcial:** guerreiro, cacador, lutador, atirador, sayf.
- **Místico:** azar, druida, necromante, coveiro, ocultista, elementalista, rememorista.
- **Suporte:** boticaria (e aliases), ferreiro, medico, bardo, engenheiro, alquimista.

Para um novo nome, acrescente-o ao arquétipo certo em `regras.json` (`arquetipos`). Se não constar, não há efeito de arquétipo.

## 4. Tabela de graus

Índice = grau (0 a 10).

| Grau | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `bonusFixo` | 0 | 2 | 2 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 |
| `bonusTeste` | 0 | 0 | 1 | 1 | 2 | 2 | 3 | 3 | 4 | 4 | 5 |
| `bonusDificuldade` | 0 | 3 | 3 | 6 | 6 | 8 | 10 | 12 | 14 | 16 | 18 |
| `bonusDados` | 0 | 0 | 1 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| `passosDado` | 0 | 0 | 0 | 1 | 1 | 2 | 3 | 3 | 4 | 4 | 5 |

Aplicação:

- `bonusFixo` soma em `bonusDano` (se `isDano`), `bonusCura` (se `isCura`) e `bonusArmadura` (se maior que 0).
- `bonusDados` soma em `quantidadeDadosDano`/`quantidadeDadosCura` quando já forem maiores que 0.
- `passosDado` sobe o dado em 2 lados por passo (d6 → d8 → d10 → d12 → d14…), até d20.
- `bonusTeste` soma em `bonusPericia.bonus` e `bonusAtributo.bonus` quando têm `nome`.
- `bonusDificuldade` soma em `resistencia.dificuldade` quando há teste e dificuldade.
- Arquétipo marcial a partir do grau 1: +2 de dano; místico: +2 de dificuldade; suporte: +2 de cura/armadura.
- Marcial no grau 3 ou mais: custo ≥ 2 cai 1 PD.

## 5. Efeitos específicos de habilidade (opcional)

Em `regras.json` → `efeitosHabilidade`, use como chave o nome **normalizado** da habilidade (minúsculo, sem acento, espaços simples) e como valor um objeto `{ "marco": "texto" }`:

```json
"nome da habilidade": {
  "30": "Efeito narrativo que surge no marco 30."
}
```

O texto é anexado à descrição daquele marco. Use apenas para efeitos que não são números (alcance, alvos extras, condições).

## 6. Passo a passo

1. Defina a classe ou subclasse e crie `rpg/progressao/<nome-normalizado>.json`.
2. Escreva 2 a 4 habilidades com `base` de nível baixo (valores a partir do nível 1, não os de nível 100).
3. Preencha os marcos 10 a 50 com a nota de design e as alterações relevantes.
4. Acrescente o nome em `indice.json` (`classes`).
5. Se necessário, inclua o nome no arquétipo em `regras.json` e efeitos em `efeitosHabilidade`.
6. Valide:

```bash
node -e 'const p=require("./scripts/progressao-classes.js");console.log(p.habilidade("Nome da Habilidade","classe","subclasse",50,null))'
```

Retornar `null` significa que a habilidade não foi encontrada (nome, arquivo ou `indice.json` incorretos).

## 7. Cobertura atual

| Arquivo | Habilidades |
| --- | --- |
| `druida` | Círculo de Raízes, Sombrinha Escarlate |
| `boticaria` | Esporos Soníferos, Infusão de Ervas |
| `guerreiro` | Golpe de Bigorna, Pele Calejada |
| `ferreiro` | Reparo Rápido, Postura Inabalável |
| `necromante` | Semente Mórbida, Toque da Podridão |
| `coveiro` | Famélicos da Terra, Espiral da Colheita |
| `cacador` | Tiro Marcado, Disparo de Presságio, Passo Etéreo, Manto de Cinzas |
| `vigia` | Olhar de Vigia, Disparo de Cobertura |
| `sayf` | Golpe Incandescente, Despertar Carmesim, Imagem de Ifrit, Passo das brumas |
| `azar` | Maré de Infortúnio, Golpe de Sorte Torta |
| `rememorista` | Destilar Lembrança, Bálsamo de Ecos, Reação Nostálgica, Catálogo Vivo |
| `alquimista` | Frasco Reativo, Elixir de Fortitude |
| `medico` | Eletricidade, Chicote de cobre, Rapidez, Radar |

Toda habilidade listada deve ter, em `efeitosHabilidade`, um efeito para cada marco de 10 a 50.
