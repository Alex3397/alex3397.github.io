# Cálculos da ficha de personagem

Resumo de todas as contas feitas pela ficha. Fontes: `scripts/progressao-ficha.js`, `progressao-classes.js`, `equipamentos-ficha.js`, `inventario-ficha.js`, `habilidades-ficha.js`.

## 1. Dados de atributos e perícias

Valor par de 4 a 20. Quantidade de dados: `piso(valor / 4) + 1`.

| Valor | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 |
|---|---|---|---|---|---|---|---|---|---|
| Rolagem | 2d4 | 2d6 | 3d8 | 3d10 | 4d12 | 4d14 | 5d16 | 5d18 | 6d20 |
| Bônus | +1 | +2 | +2 | +3 | +3 | +4 | +4 | +5 | +6 |

## 2. Passos disponíveis

- Atributos: `min(24, 5 + piso(nível / 3))`
- Perícias: `min(160, 10 + 2 × (nível − 1))`
- Gasto de um grupo: soma de `(valor − 4) / 2`. A ficha marca irregularidade se o gasto passa do total ou se, no nível 1, uma perícia passa de 10.

## 3. Vida e Determinação

Seja `B = piso(nível / 10)`:

- **Vida** = `(3+B) × Físico + (2+B) × (Vigor + Sobrevivência)`
- **Determinação** = `(3+B) × (Mente + Emoção) + (2+B) × Disciplina`

Ao mudar o máximo, o valor atual preserva o dano já sofrido: `novo atual = limitar(atual + novoMáx − máxAnterior, 0, novoMáx)`. Dano e cura nunca saem do intervalo `[0, máximo]`. Estados: 0 = crítico (Determinação: colapso); até 25 % = baixo; até 50 % = ferido.

## 4. Rolagem de teste

- Role todos os dados do atributo e da perícia.
- Some os **maiores N dados**, com `N = min(5, max(2, piso(nível / 10)))`.
- Some **uma vez** o bônus da tabela do item 1, usando o maior tipo de dado rolado.
- Crítico: resultados iguais, do mesmo tipo, na margem (d20: 18–20; demais dados com 4 ou mais lados: máximo ou máximo − 1). Exige **2** iguais até o nível 49 e **3** a partir do 50. Crítico dobra o resultado.

## 5. Ataque e dano

`Dano base = soma dos 2 maiores dados de cada atributo e perícia rolados + bônus fixo da arma/habilidade + piso(nível / 10)`.
Crítico dobra o dano base. Dados de dano de equipamento ou habilidade são somados à parte, com seu próprio teste de crítico (soma dobrada se crítico).

## 6. Habilidades

- Grau `G = piso(nível / 10)` (máx. 10). A tabela em `progressão de classe e subclasse.md` define bônus fixo, dados extras, passos de tipo (d6 → d8 → … → d20, limitado a d20), bônus de perícia/atributo e dificuldade.
- O bônus fixo do grau entra em dano, cura **e armadura**, apenas se a habilidade tiver esse efeito (armadura: bônus de armadura maior que 0).
- Arquétipos: marcial +2 de dano (grau ≥ 1) e −1 PD de custo, mínimo 1 (grau ≥ 3); místico +2 de dificuldade; suporte +2 de cura e +2 de armadura.
- Efeito da habilidade = `dados rolados + bônus fixo + resultado do teste` (a última parcela só existe se houve teste).
- **Persistentes:** ativar e manter custam o custo da habilidade em PD cada; enquanto ativas, entram nas rolagens que usem sua perícia/atributo ou em ataques, se causam dano.

Exemplo — Despertar Carmesim (base de armadura +30): a ficha de nível 100 exibe 48 (30 + 18 do grau 10).

## 7. Defesa e armadura

- **Defesa base:** sem proteção equipada, é o valor digitado. Com peças equipadas, é a soma da redução de dano (RD) das peças de cabeça, tronco e pernas (e do colete com armadura embutida, que ocupa o tronco). Ao remover a última proteção, a Defesa anterior é restaurada.
- **Bônus de armadura das habilidades:** a soma do bônus de armadura (já com a progressão) de cada habilidade **persistente ativa** é somada diretamente ao valor de Defesa exibido (`Defesa exibida = Defesa base + bônus`). O bônus não é salvo na ficha: o valor guardado é sempre a Defesa base, e ao desativar a habilidade o valor exibido volta ao anterior.
- Peças leves somam `bonusPericias` a Furtividade, Atletismo, Acrobacia e Vigor; cada peça pesada impõe −1 passo nessas perícias.
- O ícone de Defesa rola os dados da armadura equipada, com a regra de críticos do item 4.

## 8. Peso, volume e penalidades

- Peso total = mochila e colete equipados + conteúdo + armaduras equipadas. **Passos de peso** = `máximo(0, piso(peso / 10 kg) - 1)`: 1 passo aos 20 kg e mais 1 a cada 10 kg adicionais.
- Volume = células ocupadas na mochila. **Passos de volume** = `piso(células / 5)`.
- Cada passo reduz o dado em 2 lados (mínimo d2):
  - Peso: Físico, Acrobacia, Atletismo, Furtividade, Luta, Vigor, Pontaria.
  - Volume: Acrobacia, Atletismo, Furtividade, Luta.
  - Armadura pesada: Acrobacia, Atletismo, Furtividade, Vigor.

## 9. Nível

O nível sobe de 1 em 1. Os passos de atributo e perícia seguem o item 2, e Vida e Determinação são recalculadas (item 3).

## 10. Assimilação

- **Gatilho:** o teste de Assimilação é oferecido quando a Determinação restante cai de mais de 5% para 5% ou menos do máximo.
- **Níveis das cartas:** cada carta tem 5 níveis. Toda carta ganha sobe 1 nível: uma carta nova começa no nível 1 e uma carta já possuída ganha +1 nível, até o nível 5. Não há seleção manual de níveis; os níveis desbloqueados aparecem destacados no verso da carta.
- **Efeitos numéricos:** o texto do nível mais alto de cada carta aplica `±N` às perícias citadas (somado uma vez ao resultado do teste, dobrado em crítico) e `±N de Vida máxima` à Vida (item 3). Os bônus e penalidades secundários (Vida máxima, redução e bônus de dano, dano extra, custos e recuperações de PD/Vida) têm o dobro do valor original; `±N` em teste e `±1 dado` não mudam.
- **Dados de Assimilação:** os níveis que citam `+1 dado` ou `-1 dado` (níveis 2, 4 e 5 em todas as cartas, além dos que já citavam dado) somam ou subtraem dados das perícias citadas no início do próprio nível, acumulando todos os níveis desbloqueados. A quantidade rolada é a do dado da ficha mais esse ajuste (mínimo 1 dado); o botão da perícia na ficha jogável mostra a quantidade efetiva. Fonte: `assimilacoesFicha.efeitos`.
- **Cartas condicionais:** cartas com campo `condicao` (ex.: Anfíbia, Silvestre, Preguiça) só valem quando a condição é satisfeita. Ao jogar uma perícia que alguma delas cita, abre-se uma janela para marcar quais condições valem; só as marcadas somam bônus e dados à rolagem. A Vida máxima da carta vale sempre. Cartas sem `condicao` aplicam sempre.
