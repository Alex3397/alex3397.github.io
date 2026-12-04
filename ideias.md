# Sistema de Evolução e Progressão de Ficha

## 1. Escala de Dados e Rolagens

Todos os atributos (**Físico, Mente, Emoção**) e **20 perícias** começam no valor mínimo **2** (1 moeda) e evoluem em passos pares até o máximo **20** (6d20).

| Valor na Ficha | Rolagem | Observação |
| :--- | :--- | :--- |
| **2** | **1d2** (Moeda) | Pior valor possível (início padrão) |
| **4** | **2d4** | Sobe para 2 dados |
| **6** | **2d6** | Aumenta o teto máximo |
| **8** | **3d8** | Sobe para 3 dados |
| **10** | **3d10** | Aumenta o teto máximo |
| **12** | **4d12** | Sobe para 4 dados |
| **14** | **4d14** | Aumenta o teto máximo |
| **16** | **5d16** | Sobe para 5 dados |
| **18** | **5d18** | Aumenta o teto máximo |
| **20** | **6d20** | Valor máximo da ficha |

---

## 2. Progressão de Nível (Nível 1 ao 50+)

Como a ficha possui **23 características** (3 atributos + 20 perícias) e **9 passos de evolução** por característica (`2 → 20`), existem **207 passos totais** para maximizar um personagem por completo.

### Criação de Personagem (Nível 1)
* **Atributos:** Todos começam em **2**. O jogador recebe **4 passos** para distribuir livremente entre Físico, Mente e Emoção.
* **Perícias:** Todas começam em **2**. O jogador recebe **5 passos** iniciais para distribuir (limite máximo de **6** no nível 1).

### Evolução por Nível (Nível 2 em diante)
* **Perícias:** Ganha **+3 passos de perícia** a cada nível.
* **Atributos:** A cada **3 níveis** (níveis 3, 6, 9, 12...), o jogador recebe **+1 passo de atributo** adicional.

> **Nota de Balanceamento (Nível 50+):** Com esse ritmo, ao alcançar o **Nível 50**, o personagem terá acumulado **171 passos** (~82% da ficha maximizada), permitindo ter vários atributos e perícias principais no **20 (6d20)** e ainda mantendo espaço para evoluir até o **Nível 61**, onde atinge o teto máximo do sistema.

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

---

## 4. Trava de Patamar por Nível (Opcional)

Para evitar que jogadores concentrem todos os pontos em uma única perícia logo nos primeiros níveis, utilize os seguintes tetos de dado:

| Faixa de Nível | Valor Máximo Permitido | Rolagem Máxima |
| :--- | :---: | :---: |
| **Níveis 1 a 5** | **8** | 3d8 |
| **Níveis 6 a 15** | **12** | 4d12 |
| **Níveis 16 a 30** | **16** | 5d16 |
| **Níveis 31 a 50+** | **20** | 6d20 |
