# Lore principal

A Lore principal é a base de tudo. As lores de **Ordem Paranormal**, **Assimilação** e **Lancer** se ligam a ela; nenhum sistema tem história própria isolada. O trabalho é contínuo: localizações, NPCs, personagens, criaturas e sistemas novos podem entrar a qualquer momento.

## Índice

| Arquivo | Conteúdo | Estado |
| --- | --- | --- |
| `Cronología.md` | Linha do tempo: Antes da União → Segunda Expansão | Termina em 4500 da União (“Encontramos... Alienígenas?”) |
| `Burocracia.md` | CentCom, DAU, Marinha, Justiça e DH, EUGO/NT | Revisar: o DAU é substituído pela MCU no ano 3130–3200 |
| `PilaresUtopicos.md` + `Princípios perdidos.md` | Os 12 pilares (1–3 e 4–12) | Completo; os dois arquivos poderiam ser unificados |
| `AbyaYala.md` | Planeta, cultura, facções e ganchos | Completo; modelo para novas localizações |
| `AresInebriantes.md` | Metamorfose dos Yaltecatlecas aos 25 anos | Solto: ligar a `AbyaYala.md` |
| `Calendario.md` | Escalas DT / AU / U e marcos | Rascunho com pontos a confirmar |
| `Assimilacao.md` | Ligação do sistema Assimilação com Abya Yala e o fungo | Rascunho com perguntas abertas |
| `OrdemParanormal-Lancer.md` | MONISTA-1, NHPs e criaturas paranormais | Rascunho com perguntas abertas |

## Lacunas conhecidas

- [ ] Cronologia depois do ano 4500 da União (primeiro contato alienígena).
- [ ] Calendário: ver `Calendario.md` (proto-União na Terra, União em Abya Yala; pontos a confirmar).
- [ ] Sem seção para a MCU, que substitui o DAU.
- [ ] Faltam arquivos de ligação para cada sistema (abaixo).
- [ ] Faltam entradas para as localizações, NPCs e criaturas que já existem no site (`rpg/npcs`, `rpg/bestiario`, `rpg/imagens/cenarios`).

## Ligação entre sistemas

Cada sistema ganha um arquivo (`Sistema-Nome.md`) com os campos abaixo. Preencha só o que estiver decidido; o resto fica como pergunta aberta.

- **Origem na Lore principal:** em que ano e de que evento nasce.
- **O que muda no mundo:** o que ele introduz (tecnologia, entidade, fenômeno).
- **Relação com a União, as PNHs e o lampejo.**
- **Onde aparece:** localizações, facções, NPCs.
- **Mecânica no site:** habilidades, rituais, assimilações e criaturas ligadas.

Pontos de encaixe já existentes:

- **Lancer:** União, PNHs, MONISTA, lampejo e Marinha da União já estão em `Cronología.md` e `Burocracia.md`.
- **Assimilação:** cartas em `rpg/assimilacoes/` (evolutivas, adaptativas, inoportunas); falta explicar de onde vêm.
- **Ordem Paranormal:** o bestiário e os rituais usam essa base; falta a ligação com a ciência paracausal (ano 3000) e o espaço lampejo.

## Modelos

### Localização
```md
## NOME
__“frase-tema”__

### Dados básicos
- Classificação:
- Afiliado atual:
- Status militar:

### Fundação / história
### Cultura local
### Tecnologia única
### Facções ativas
### Ganchos para campanhas
### Ficha técnica para o GM
```

### NPC ou personagem
```md
## NOME
- Origem / localização:
- Ano de nascimento (União):
- Facção:
- Ligação com os sistemas:
- Segredos e ganchos:
- Ficha: `rpg/npcs/...` ou `rpg/personagens/...`
```

### Criatura
```md
## NOME
- Onde vive:
- Origem (natural, paracausal, assimilação...):
- Relação com a Lore principal:
- Ficha: `rpg/bestiario/criaturas.json` (id)
```

### Sistema novo
Use o modelo de “Ligação entre sistemas”.

## Convenções

- Datas no calendário da União; indicar a equivalência quando usar outro.
- Trechos riscados ou ocultos (`<span class="censor">`) são propositais; não corrigir.
- Cada entrada nova deve citar pelo menos uma ligação com outro arquivo.
