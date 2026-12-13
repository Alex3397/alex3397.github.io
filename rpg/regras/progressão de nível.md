# Sistema de Evolução e Progressão de Ficha

## 1. Escala de Dados e Rolagens

Todos os atributos (**Físico, Mente, Emoção**) e **20 perícias** começam no valor mínimo **2** (1 moeda) e evoluem em passos pares até o máximo **20** (6d20).

| Valor na Ficha | Rolagem | Observação | Bonus |
| :--- | :--- | :--- |  :--- |
| **2** | **1d2** (Moeda) | Se for 2 o jogador ganha | +0 |
| **4** | **2d4** | Sobe para 2 dados | +1 |
| **6** | **2d6** | Aumenta o teto máximo | +2 |
| **8** | **3d8** | Sobe para 3 dados | +2 |
| **10** | **3d10** | Aumenta o teto máximo | +3 |
| **12** | **4d12** | Sobe para 4 dados | +3 |
| **14** | **4d14** | Aumenta o teto máximo | +4 |
| **16** | **5d16** | Sobe para 5 dados | +4 |
| **18** | **5d18** | Aumenta o teto máximo | +5 |
| **20** | **6d20** | Valor máximo da ficha | +6 |

O bonus só pode ser adicionado uma vez por rolagem, é usado o maior valor dos dados selecionados para calcular o resultado.

---

## 2. Progressão de Nível (Nível 1 ao 100+)

Como a ficha possui **23 características** (3 atributos + 20 perícias) e **9 passos de evolução** por característica (`2 → 20`), existem **207 passos totais** para maximizar um personagem por completo.

### Criação de Personagem (Nível 1)
* **Atributos:** Todos começam em **2**. O jogador recebe **4 passos** para distribuir livremente entre Físico, Mente e Emoção.
* **Perícias:** Todas começam em **2**. O jogador recebe **5 passos** iniciais para distribuir (limite máximo de **6** no nível 1).

### Evolução por Nível (Nível 2 em diante)
* **Perícias:** Ganha **+2 passos de perícia** a cada nível.
* **Atributos:** A cada **3 níveis** (níveis 3, 6, 9, 12...), o jogador recebe **+1 passo de atributo** adicional.

> **Nota de Balanceamento:** No nível 50, o personagem terá recebido 123 passos de atributos e perícias. Com distribuição adequada, pode maximizar as 23 características no nível 89; passos excedentes não ultrapassam o limite de 20.

---

## 3. Cálculo de Saúde (Vida) e Sanidade

Os pontos de Saúde e Sanidade são recalculados sempre que o valor do dado de um dos atributos ou perícias envolvidas subir de passo.

### Saúde (Vida)
Calculada com base em **Físico**, **Vigor** e **Sobrevivência**:

$$\text{Saúde} = (3 \times \text{Físico}) + (2 \times \text{Vigor}) + (2 \times \text{Sobrevivência})$$

* **Mínimo (tudo em 2):** $(3 \times 2) + (2 \times 2) + (2 \times 2) = \mathbf{14\text{ PV}}$
* **Exemplo (Físico 8, Vigor 14, Sobrevivência 14):** $(3 \times 8) + (2 \times 14) + (2 \times 14) = \mathbf{80\text{ PV}}$
* **Máximo (tudo em 20):** $(3 \times 20) + (2 \times 20) + (2 \times 20) = \mathbf{140\text{ PV}}$

### Sanidade
Calculada com base em **Mente**, **Emoção** e **Disciplina**:

$$\text{Sanidade} = (3 \times \text{Mente}) + (3 \times \text{Emoção}) + (2 \times \text{Disciplina})$$

* **Mínimo (tudo em 2):** $(3 \times 2) + (3 \times 2) + (2 \times 2) = \mathbf{16\text{ SAN}}$
* **Exemplo (Mente 12, Emoção 12, Disciplina 8):** $(3 \times 12) + (3 \times 12) + (2 \times 8) = \mathbf{88\text{ SAN}}$
* **Máximo (tudo em 20):** $(3 \times 20) + (3 \times 20) + (2 \times 20) = \mathbf{160\text{ SAN}}$

### Tabela de Multiplicadores por Faixa de Nível

| Faixa de Nível | Bônus ($B$) | Multiplicadores de Saúde (Fís / Vig / Sob) | Multiplicadores de Sanidade (Men / Emo / Dis) | Saúde Máxima (Tudo 20) | Sanidade Máxima (Tudo 20) | Bonus de dano | Soma dos maiores dados | Críticos | 
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Níveis 1 – 9** | +0 | 3x / 2x / 2x | 3x / 3x / 2x | 140 PV | 160 PD | +0 | 2 (Os 2 maiores dados) | 2 resultados iguais |
| **Níveis 10 – 19** | +1 | 4x / 3x / 3x | 4x / 4x / 3x | 200 PV | 220 PD | +1 | 2 (Os 2 maiores dados) | 2 resultados iguais |
| **Níveis 20 – 29** | +2 | 5x / 4x / 4x | 5x / 5x / 4x | 260 PV | 280 PD | +2 | 2 (Os 2 maiores dados) | 2 resultados iguais |
| **Níveis 30 – 39** | +3 | 6x / 5x / 5x | 6x / 6x / 5x | 320 PV | 340 PD | +3 | 3 (Os 3 maiores dados) | 2 resultados iguais |
| **Níveis 40 – 49** | +4 | 7x / 6x / 6x | 7x / 7x / 6x | 380 PV | 400 PD | +4 | 4 (Os 4 maiores dados) | 2 resultados iguais |
| **Níveis 50 – 59** | +5 | 8x / 7x / 7x | 8x / 8x / 7x | 440 PV | 460 PD | +5 | 5 (Os 5 maiores dados) | 3 resultados iguais |
| **Níveis 60 – 69** | +6 | 9x / 8x / 8x | 9x / 9x / 8x | 500 PV | 520 PD | +6 | 5 | 3 resultados iguais |
| **Níveis 70 – 79** | +7 | 10x / 9x / 9x | 10x / 10x / 9x | 560 PV | 580 PD | +7 | 5 | 3 resultados iguais |
| **Níveis 80 – 89** | +8 | 11x / 10x / 10x | 11x / 11x / 10x | 620 PV | 640 PD | +8 | 5 | 3 resultados iguais |
| **Níveis 90 – 99** | +9 | 12x / 11x / 11x | 12x / 12x / 11x | 680 PV | 700 PD | +9 | 5 | 3 resultados iguais |
| **Nível 100** | +10 | 13x / 12x / 12x | 13x / 13x / 12x | 740 PV | 760 PD | +10 | 5 | 3 resultados iguais |

A partir do nível 60, a soma dos maiores dados permanece limitada a 5.

Para críticos, considere resultados iguais na margem crítica de dados do mesmo tipo: são necessários 2 resultados nos níveis 1 a 49 e 3 a partir do nível 50. O bônus de dano continua aumentando a cada 10 níveis, inclusive depois do nível 59.