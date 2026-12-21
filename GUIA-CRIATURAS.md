# Guia de ameaças: como criar criaturas rápido

Guia de mestre para montar uma criatura em minutos e preencher a ficha (`rpg/criatura.html?novo`, botão **Criar criatura** no Bestiário). Há um **prompt pronto para o ChatGPT** no fim. As criaturas ficam em `rpg/bestiario/criaturas.json`; o formato técnico está no fim do arquivo.

## 1. Receita de 5 passos
1. **Conceito:** uma frase com o que a criatura é e o que ela quer (ex.: "silhueta de cinzas que fareja feridos").
2. **Nível:** o poder dela em relação ao grupo (tabela 2).
3. **Papel:** escolha um papel (tabela 3); ele define atributos e perícias.
4. **Vida e armadura:** use a faixa do nível (tabela 2).
5. **Habilidades:** 1 a 3, cada uma com um efeito claro e um gancho de história. Escreva Descrição e Fraqueza.

## 2. Números por nível
Valores tirados do bestiário atual. Use a faixa baixa para criaturas frágeis ou numerosas e a alta para brutamontes.

| Nível | Vida | Armadura | Atributos (soma Fís+Men+Emo) | Maior perícia |
|---|---|---|---|---|
| 1–4 | 12–24 | 0–5 | 12–14 | 6–8 |
| 5 | 30–40 | 2–5 | 12–18 | 6–12 |
| 8 | 40–55 | 5–10 | 16–22 | 6–14 |
| 10 | 55–75 | 7–10 | 16–22 | 8–16 |
| 15 | 90–105 | 8–15 | 20–24 | 8–16 |
| 20 | 130–160 | 10–15 | 24–28 | 20 |
| 30 | 220–260 | 12–20 | 28–34 | 20 |
| 40 | 320–360 | 15–25 | 34–40 | 20 |
| 50 | 420–460 | 20–30 | 40–46 | 20 |
| 60 | 520–560 | 25–40 | 46–52 | 20 |
| 70 | 620–660 | 30–50 | 50–56 | 20 |
| 80 | 720–760 | 40–60 | 54–58 | 20 |
| 90 | 820–860 | 50–70 | 56–60 | 20 |
| 100 | 920–1000 | 60–100 | 60 | 20 |

Para níveis intermediários, interpole (a partir do 20: cerca de +10 de vida e +0,2 de armadura por nível; atributos e perícias nunca passam de 20). Criaturas "chefe" ficam na faixa alta e podem ter 1 nível a mais.

## 3. Valores dos dados
Atributos e perícias são **dados pares de 2 a 20**. Ao tocar num dado na ficha, ele rola a quantidade do passo (2 = 1 dado; 4 = 2d4; 6 = 2d6; 8 = 3d8; 10 = 3d10; 12 = 4d12; 14 = 4d14; 16 = 5d16; 18 = 5d18; 20 = 6d20) e soma o bônus do passo, igual à ficha de personagem. Os maiores dados são considerados conforme o nível da criatura. Ver `rpg/regras/cálculos da ficha.md`.

- **Físico** (corpo), **Mente** (percepção e raciocínio), **Emoção** (vontade e instinto).
- Perícias: Acrobacia, Atletismo, Bruxaria, Furtividade, Luta, Pontaria, Vigor. **Todas são obrigatórias**; use 2 nas que a criatura não usa.
- Regra de bolso: 2 a 3 perícias fortes (a de ataque principal no máximo), 2 medianas e o resto em 2–4.

## 4. Papéis (escolha um)
| Papel | Atributos típicos | Perícias fortes | Vida | Armadura |
|---|---|---|---|---|
| **Bruto** | Fís alto, Men 2–4 | Luta, Atletismo, Vigor | alta | média |
| **Espreitador** | Fís médio, Men médio | Furtividade, Acrobacia, Luta | baixa | baixa |
| **Atirador** | Men alto | Pontaria, Furtividade | baixa | baixa |
| **Feiticeiro** | Men e Emo altos | Bruxaria, Vigor | média | baixa |
| **Tanque** | Fís alto | Vigor, Atletismo | alta | alta |
| **Horda** | todos baixos | Luta | muito baixa | 0 |
| **Chefe** | tudo alto | 3–4 perícias fortes | muito alta | alta |

## 5. Habilidades que funcionam bem
Cada habilidade tem **Nome**, **Custo** (pode ficar vazio) e **Descrição**. A descrição deve dizer: **gatilho ou alcance, efeito e dano/duração**.

- Ataque: "ataque corpo a corpo, 1d8+3 de corte." (dano por nível: cerca de 1d6+2 no nível 1–4, 1d8+3 no 5, 2d8+4 no 10, 3d8+6 no 15, 4d10+8 no 20; do 20 em diante, cerca de (nível ÷ 5)d10 + (nível × 0,4), ex.: 12d10+40 no 100).
- Percepção/controle: "percebe criaturas feridas próximas mesmo sem vê-las."
- Defesa/movimento: "reduz à metade o próximo dano e recua uma zona."
- **Assinatura** (1 por criatura): o que a faz única e que o jogador lembra.
- Use `Custo` (ex.: "2 PD") para habilidades poderosas ou de uso limitado; deixe vazio para ataques básicos.
- Evite mais de 3 habilidades: a ficha mostra poucas por tela.
- **Detalhes (opcional):** veja a seção 5.1. Sem detalhes, a habilidade só mostra a descrição e não rola dano nem cura.
- A criatura não gasta PD: o `Custo` é apenas informativo.

### 5.1 Detalhes das habilidades (o que preencher)
No editor (**Editar ficha**), cada habilidade tem **Escolher do repositório** (copia os detalhes de uma habilidade já cadastrada e preenche os campos abaixo) e **Detalhes** (abre o formulário). Todos os campos são opcionais: preencha só o que a habilidade faz e deixe o resto vazio ou desmarcado. Números são inteiros ≥ 0. Confirme fechando o diálogo (×) e depois **Publicar**.

| Campo | Quando preencher | Como preencher |
|---|---|---|
| **Causa dano** | A habilidade machuca alguém | Marque. Ativa a rolagem de dano. |
| **Quantidade de dados de dano** | Causa dano | Nº de dados base (ex.: `2`). |
| **Tipo de dado** | Causa dano ou cura | `d4`, `d6`, `d8`, `d10`, `d12`… (máx. `d20`). Vale para dano e cura. |
| **Bônus de dano** | Causa dano | Valor fixo somado ao total (ex.: `3`). |
| **Cura** | A habilidade recupera vida | Marque. Ativa a rolagem de cura. |
| **Quantidade de dados de cura** | Cura | Nº de dados base. |
| **Bônus de cura** | Cura | Valor fixo somado à cura. |
| **Bônus de armadura** | A habilidade protege | Valor que a armadura ganha enquanto ela estiver ativa. |
| **Efeito** | Há efeito além de dano/cura | 1 frase curta (ex.: "Derruba o alvo"). Só informativo. |
| **Duração** | O efeito dura um tempo | Texto curto (ex.: "2 turnos", "cena"). Só informativo. |
| **Teste de resistência** + **Dificuldade** | O alvo pode resistir | Perícia ou atributo do alvo (ex.: `Vigor`) e a dificuldade (nº). Preencha os dois, senão é ignorado. |
| **Perícia** + **Bônus da perícia** | A habilidade melhora um teste de perícia | Nome exato (`Luta`, `Pontaria`, `Bruxaria`, `Furtividade`, `Acrobacia`, `Atletismo`, `Vigor`) e o bônus. Se valer para mais de uma, separe com " ou ". |
| **Atributo** + **Bônus do atributo** | Melhora um teste de atributo | `Físico`, `Mente` ou `Emoção` e o bônus. |
| **Persistente** | Dura a cena inteira | Marque. Quando ativa, entra sozinha nas rolagens compatíveis (a perícia/atributo do bônus, ou ataques se causar dano). |

**Importante: use valores do nível 1.** A ficha soma automaticamente, conforme o nível da criatura (a cada 10 níveis), bônus fixo de dano/cura/armadura, dados extras, passos do tipo de dado, bônus de perícia/atributo e dificuldade do teste. Se você já colocar o valor "final" do nível, ele será somado duas vezes. Os danos sugeridos na seção 5 (ex.: 4d10+8 no nível 20) são um alvo para o resultado final: ajuste os valores base até o que a ficha mostrar nos **Detalhes** ficar próximo dele.

Acréscimos automáticos por nível (grau = nível ÷ 10, arredondado para baixo):

| Grau (nível) | Bônus fixo (dano/cura/armadura) | Dados extras | Passos de dado | Bônus de perícia/atributo | Dificuldade |
|---|---|---|---|---|---|
| 0 (1–9) | +0 | +0 | 0 | +0 | +0 |
| 1 (10) | +2 | +0 | 0 | +0 | +3 |
| 2 (20) | +2 | +1 | 0 | +1 | +3 |
| 3 (30) | +4 | +1 | +1 | +1 | +6 |
| 4 (40) | +6 | +2 | +1 | +2 | +6 |
| 5 (50) | +8 | +3 | +2 | +2 | +8 |
| 6 (60) | +10 | +4 | +3 | +3 | +10 |
| 7 (70) | +12 | +5 | +3 | +3 | +12 |
| 8 (80) | +14 | +6 | +4 | +4 | +14 |
| 9 (90) | +16 | +7 | +4 | +4 | +16 |
| 10 (100) | +18 | +8 | +5 | +5 | +18 |

Um passo de dado sobe o tipo em 2 faces (d6 → d8). Dados extras e bônus fixo só entram em habilidades que causam dano ou cura; o bônus de armadura só cresce se já for maior que 0; a dificuldade só cresce com teste de resistência completo. Valores de referência: `rpg/progressao/arquetipos.json`.

Exemplos (valores base):
- **Mordida** (ataque): Causa dano ✔, dados `1`, tipo `d8`, bônus de dano `2`, Perícia `Luta` com bônus `0`.
- **Sopro Fétido** (área): Causa dano ✔, dados `2`, tipo `d6`, Teste `Vigor`, Dificuldade `8`, Efeito "Enjoo", Duração "2 turnos".
- **Regeneração** (cura): Cura ✔, dados `1`, tipo `d8`, bônus de cura `2`.
- **Pele de Pedra** (defesa): Bônus de armadura `3`, Persistente ✔, Duração "cena".
- **Olhar Paralisante** (controle): sem dano; Teste `Mente`, Dificuldade `10`, Efeito "Imobiliza", Duração "1 turno".

Na ficha, ao rolar uma habilidade, o bônus de perícia/atributo soma ao teste, os dados de dano/cura rolam com crítico e o resultado mostra tudo detalhado.

## 6. Descrição e Fraqueza
- **Descrição:** 1–2 frases com aparência, comportamento e sinais de presença (som, cheiro).
- **Fraqueza:** 1 frase que dê aos jogadores algo a descobrir ("Fogo e sal grosso", "Fica cega à luz forte"). É opcional, mas boa para investigação.

## 7. Preenchendo a ficha
1. Abra **Criar criatura**. O rodapé já aparece aberto (em criaturas existentes, segure o nome por 1 segundo).
2. Preencha nome, nível, vida (máxima), armadura, os 3 atributos, as 7 perícias, Descrição, Fraqueza e as habilidades (**+ Adicionar habilidade**; **Remover habilidade** apaga a última).
3. **Escolher imagem** abre a galeria do celular. A imagem é reduzida, guardada no aparelho e enviada a `rpg/imagens/bestiario/<id>.webp` ao publicar.
4. **Publicar no GitHub** (token com permissão de escrita em **Configurar acesso ao GitHub**).
5. **Rolando na ficha:** toque num dado para rolá-lo. Segure uma habilidade por cerca de meio segundo para selecioná-la, marque também os dados desejados e toque em **Rolar selecionados**: o teste e o dano/cura da habilidade (com bônus de perícia e crítico) saem juntos. Toque numa habilidade fora da seleção para ver seus detalhes. Curas podem ser aplicadas à vida atual da criatura.
6. Em criaturas existentes, use **Editar ficha** para alterar; fora dela os campos são só leitura. Os valores abrem borrados: segure um valor ou a imagem por 1 segundo para revelar.

## 8. Prompt para o ChatGPT
Copie o bloco abaixo, troque o que está entre `[colchetes]` e cole no ChatGPT. Depois é só copiar cada campo para a ficha.

```text
Você é um designer de ameaças para o meu RPG de mesa. Crie UMA criatura em português do Brasil e responda SOMENTE no formato indicado no fim.

Conceito: [ex.: silhueta de cinzas que fareja pessoas feridas]
Nível: [número inteiro, ex.: 5]
Papel: [Bruto | Espreitador | Atirador | Feiticeiro | Tanque | Horda | Chefe]
Tom: [ex.: terror, sombrio, estranho]
Ambiente: [ex.: ruínas queimadas]

REGRAS DO SISTEMA
- Atributos: Físico, Mente, Emoção. Perícias: Acrobacia, Atletismo, Bruxaria, Furtividade, Luta, Pontaria, Vigor.
- Todos os atributos e perícias são números PARES de 2 a 20 (2 = fraco, 6 = bom, 10 = excelente, 20 = lendário). Todos precisam ser preenchidos; use 2 no que a criatura não usa.
- Vida é calculada pela ficha (3× a fórmula do jogador: físico, vigor e nível; Sobrevivência = 2) e a Armadura cadastrada é a base (a ficha soma +1 por nível acima do 1). Faixas de referência:
  nível 1–4: vida 12–24, armadura 0–5 | nível 5: vida 30–40, armadura 2–5 | nível 8: vida 40–55, armadura 5–10 | nível 10: vida 55–75, armadura 7–10 | nível 15: vida 90–105, armadura 8–15 | nível 20: vida 130–160, armadura 10–15 | nível 30: 220–260, armadura 12–20 | nível 50: 420–460, armadura 20–30 | nível 100: 920–1000, armadura 60–100 (do 30 ao 100, vida ≈ 10 × nível ±10 %). Interpole para outros níveis.
- Soma dos 3 atributos: nível 1–5: 12–18 | nível 10: 16–22 | nível 15: 20–24 | nível 20: 24–28 | 30: 28–34 | 40: 34–40 | 50: 40–46 | 60: 46–52 | 70: 50–56 | 80: 54–58 | 90+: 56–60. Maior perícia: 6–8 até o nível 4, 6–12 no 5, 6–14 no 8, 8–16 do 10 ao 15 e 20 do nível 20 em diante.
- 2 a 3 perícias fortes, 2 medianas, o resto entre 2 e 4. A perícia do ataque principal pode ser a mais alta.
- Habilidades: 1 a 3. Cada uma tem nome curto, custo (texto curto como "2 PD" ou vazio para ataques básicos) e descrição de 1–2 frases com alcance/gatilho, efeito e dano ou duração. Dano sugerido: nível 1–4: 1d6+2 | 5: 1d8+3 | 10: 2d8+4 | 15: 3d8+6 | 20: 4d10+8 | acima de 20: (nível ÷ 5)d10 + (nível × 0,4). Inclua 1 habilidade assinatura que torne a criatura única.
- Descrição: 1–2 frases (aparência e comportamento). Fraqueza: 1 frase que os jogadores possam descobrir.
- Não use classe, subclasse, assimilação, armas, rituais nem equipamentos.

FORMATO DA RESPOSTA (exatamente estes campos, nesta ordem)
Nome:
Nível:
Vida:
Armadura:
Físico / Mente / Emoção:
Acrobacia / Atletismo / Bruxaria / Furtividade / Luta / Pontaria / Vigor:
Descrição:
Fraqueza:
Habilidade 1 — nome | custo | descrição
Habilidade 2 — nome | custo | descrição
Habilidade 3 — nome | custo | descrição (opcional)
Prompt de imagem: [uma frase em inglês para gerar a arte da criatura, sem texto na imagem]
JSON: [um bloco JSON válido com os mesmos dados, no formato abaixo]

FORMATO DO JSON
{
  "id": "slug-em-minusculas-sem-acentos",
  "nome": "", "nivel": 0, "descricao": "", "fraqueza": "",
  "vida": 0, "armadura": 0,
  "atributos": { "fisico": 0, "mente": 0, "emocao": 0 },
  "pericias": { "acrobacia": 0, "atletismo": 0, "bruxaria": 0, "furtividade": 0, "luta": 0, "pontaria": 0, "vigor": 0 },
  "habilidades": [ { "nome": "", "custo": "", "descricao": "" } ]
}
```
(O campo opcional `detalhes` das habilidades é preenchido no editor, não pelo ChatGPT.)

### Variações úteis
- **Mais criaturas de uma vez:** acrescente "Crie [N] criaturas diferentes para o mesmo ambiente, uma por papel" e peça uma lista numerada.
- **Ajustar dificuldade:** "Torne-a mais difícil para um grupo de [N] jogadores" (suba vida e dano em ~25 % por jogador extra).
- **Revisar:** cole a criatura pronta e peça "Confira se todos os valores são pares de 2 a 20 e se vida/armadura estão na faixa do nível".

## 9. Formato JSON (referência técnica)
```json
{
  "id": "nome-da-criatura",
  "nome": "Nome da Criatura",
  "nivel": 3,
  "descricao": "Texto descritivo.",
  "vida": 30,
  "armadura": 5,
  "atributos": { "fisico": 8, "mente": 6, "emocao": 4 },
  "pericias": {
    "acrobacia": 6, "atletismo": 8, "bruxaria": 4,
    "furtividade": 6, "luta": 10, "pontaria": 4, "vigor": 8
  },
  "fraqueza": "Fogo e sal grosso.",
  "habilidades": [
    {
      "nome": "Garra", "custo": "1 PD", "descricao": "Efeito da habilidade.",
      "detalhes": { "isDano": true, "quantidadeDadosDano": 3, "tipoDados": "d6" }
    }
  ],
  "imagem": "imagens/bestiario/nome.webp"
}
```

Regras de validação:
- `id`: slug em minúsculas (letras, números e hífens), único.
- `nivel`: inteiro ≥ 1. `vida` e `armadura`: inteiros ≥ 0.
- Atributos e perícias: todos obrigatórios, valores pares de 2 a 20.
- `habilidades`: lista de `{ nome, custo, descricao, detalhes? }`; `nome` obrigatório, `custo` pode ser vazio. `detalhes` é um objeto opcional, com o mesmo formato dos detalhes de habilidades da ficha de personagem (gerado pelo botão **Detalhes** do editor).
- `fraqueza` e `imagem` são opcionais. `imagem`: caminho `imagens/...` (png, jpg, webp ou gif) ou URL HTTPS.

## Criaturas chefes

Na ficha de edição, marque **Pode ser chefe** para que a criatura possa ser sorteada como chefe. O campo `chefe` (booleano) é opcional; criaturas sem ele contam como não chefe. No modo solo, os geradores de criatura e de encontro só escolhem chefes entre as criaturas marcadas, e a sala do chefe do calabouço usa uma criatura marcada. As criaturas marcadas não aparecem nos sorteios comuns.

Com a caixa marcada, a ficha mostra:
- **Fases do chefe** (`fases`): lista de fichas completas guardadas dentro do chefe (sem `id`). Só a primeira fase, o próprio chefe, aparece na página do bestiário; as demais só são vistas e editadas pela ficha do chefe (`?id=chefe&fase=2`, `fase=3`...). Para criar, salve o chefe e use **Adicionar fase**; cada fase tem os próprios atributos, perícias, vida, armadura e habilidades (as regras de poder). A fase seguinte entra quando a vida da anterior chega a zero. Até 10 fases extras.
- **Recompensas** (`recompensas`): itens que podem cair ao derrotar o chefe, adicionados pelo botão **Adicionar item do catálogo**: lista de `{ tipo, nome, quantidade }`, escolhida só entre os itens do catálogo (`rpg/solo/loot-catalogo.json`); não é possível criar item na ficha da criatura. Novos itens entram pelo catálogo do mestre.

Os dois campos só valem em criaturas marcadas como chefe. O encontro com chefe e a sala do chefe do calabouço mostram fases e recompensas, e as recompensas podem ser deixadas no chão pelo botão do gerador.

Ao clicar em "Adicionar fase" num chefe ainda não publicado, o editor pede confirmação, publica o chefe e abre a ficha da nova fase.

Cada fase precisa de imagem própria (**Escolher imagem**; não pode repetir a do chefe). Na ficha de leitura do chefe, o botão **Passar de fase** abre a fase seguinte; ele some na última fase.

Na cena de combate (`rpg/cena-combate.html`), ao adicionar um chefe com fases, quando a vida de uma fase chega a zero a próxima entra no mesmo lugar, com a própria ficha, imagem e vida cheia; só a última fase derrotada deixa o chefe com vida zero.

## Dano de sanidade
Em `detalhes` de uma habilidade, `danoSanidade` (ex.: `"1d6"`, texto) e `bonusDanoSanidade` (número) fazem a criatura tirar PD do personagem no modo solo. Pode haver dano de PV e de sanidade na mesma habilidade.
