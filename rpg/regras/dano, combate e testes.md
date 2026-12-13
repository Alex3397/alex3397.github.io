# Regras de Combate: Ataque, Dano e Acertos Críticos

## 1. Rolagens de Ataque

* Sempre que as perícias **Pontaria**, **Luta** ou **Bruxaria** forem roladas, o teste é considerado uma **rolagem de ataque** e gera cálculo de dano mesmo que não acerte o alvo.
* O **dano de ataque com arma ou ritual é calculado à parte** do resultado de sucesso da rolagem (não se soma a dificuldade ou o resultado final do teste a esse dano). Como exceção, o dano e a cura de cada habilidade selecionada somam o resultado final do teste uma vez; sem teste, não há essa parcela.

---

## 2. Cálculo de Dano Base

Para calcular o dano de um ataque bem-sucedido, considere separadamente cada grupo de dados (*pool*) de atributo e perícia adicionados na rolagem:

$$\text{Dano Base} = \sum (\text{2 Maiores Dados de cada Atributo e Perícia rolada}) + \text{Bônus da Arma ou Ritual} + \text{Bônus de nível do personagem}$$

O dano total soma o dano base e os dados de dano da arma ou ritual, após aplicar os críticos de cada parte separadamente.

* **Extração por Pool:** De cada atributo e perícia rolados no ataque, pegue os **2 maiores resultados** obtidos e some-os.
  * *Exceção:* Caso um atributo ou perícia possua apenas 1 dado (ex: `1d2`), utilize o valor desse único dado.
* **Bônus de Equipamento/Poder:** Ao final da soma dos dados extraídos, adicione o **bônus fixo da arma ou do ritual** utilizado.
* **Dados de dano ou cura:** Role e some todos os dados cadastrados na arma ou ritual. Eles são rolados ao selecionar o equipamento e verificam crítico separadamente dos dados do ataque. Se formarem crítico, dobre a soma de todos os dados; adicione esse valor depois de aplicar um eventual crítico do ataque. Se o equipamento for selecionado novamente no mesmo ataque, mantenha esses resultados. Os dados da armadura são rolados separadamente ao clicar no ícone de Defesa.
* **Bônus de Nível do personagem:** Ao final da soma dos dados extraídos, adicione o **bônus fixo de progressão de nível do personagem**.
  * A partir do nível 60, o bônus continua aumentando em 1 a cada 10 níveis (+6 no nível 60, +7 no 70 e assim por diante).
  * No nível 100, esse bônus é +10. A progressão de habilidades de classe e subclasse é calculada separadamente, conforme sua própria tabela.

### Exemplo Prático
* Um personagem ataca usando **Físico** (`3d8`) + **Luta** (`4d12`) com uma espada de **+4 de dano** estando no **nível 10**.
* **Rolagem de Físico (`3d8`):** tirou `7`, `5`, `2` → Os 2 maiores são `7 + 5 = 12`.
* **Rolagem de Luta (`4d12`):** tirou `11`, `9`, `4`, `3` → Os 2 maiores são `11 + 9 = 20`.
* **Dano Total:** `12 + 20 + 4 (espada) + 1 (Nível do personagem)` = **37 de dano**.

---

## 3. Acertos Críticos

Um ataque é confirmado como **Acerto Crítico** quando a quantidade exigida pela faixa de nível apresenta valores iguais dentro da margem crítica de dados do mesmo tipo:

| Tipo de Dado | Valores na margem crítica |
| :--- | :--- |
| **d20** | **20, 19 ou 18** |
| **d18** | **18 ou 17** |
| **d16** | **16 ou 15** |
| **d14** | **14 ou 13** |
| **d12** | **12 ou 11** |
| **d10** | **10 ou 9** |
| **d8** | **8 ou 7** |
| **d6** | **6 ou 5** |
| **d4** | **4 ou 3** |

> **Regra Geral:** No **d20**, os três maiores valores (`20, 19, 18`) são críticos. Em todos os demais dados, o **valor máximo ou 1 abaixo do máximo** são críticos.

Os resultados iguais devem vir de dados do mesmo tipo, mesmo que pertençam a atributos ou perícias diferentes. Do nível 1 ao 49, são necessários 2 resultados; a partir do nível 50, são necessários 3. Em um crítico de ataque, o resultado do teste (após somar o bônus de passo) e o dano base do ataque são dobrados separadamente. Dados de dano do equipamento verificam crítico em separado e são somados após o cálculo do dano base.
