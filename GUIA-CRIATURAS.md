# Guia de criação de criaturas

As criaturas ficam em `rpg/bestiario/criaturas.json`. **Criar criatura** abre a ficha editável em branco (`rpg/criatura.html?novo`), com os mesmos campos da ficha da criatura, como na criação de NPCs; abra uma criatura existente para editá-la. A conexão com o GitHub só é necessária ao publicar; a publicação usa o token do GitHub, como no catálogo.

## O que a criatura tem
- Nível (sem classe, subclasse ou assimilação).
- Descrição. A imagem opcional fica só no JSON; não há campo de tipo.
- Atributos: Físico, Mente e Emoção (dados pares de 2 a 20).
- 7 perícias: Acrobacia, Atletismo, Bruxaria, Furtividade, Luta, Pontaria e Vigor (dados pares de 2 a 20).
- PV e Armadura: valores **manuais**, não calculados.
- Habilidades, que podem ser passadas a personagens (botão "Passar para personagem").
- Fraqueza (texto opcional).
- Aura ameaçadora: usa a cor dominante da imagem, um realce vizinho e animação, e fica mais intensa conforme o nível.
- Ao abrir uma criatura, todos os valores ficam borrados, como nos NPCs: segure um valor por 1 segundo para revelá-lo ou segure a imagem para revelar ou ocultar tudo. A aura só aparece quando o nível é revelado. A ficha em branco (`?novo`) já abre revelada.
- Não tem armas, rituais, armadura, mochila nem colete tático.

## Formato JSON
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
    { "nome": "Garra", "custo": "1 PE", "descricao": "Efeito da habilidade." }
  ],
  "imagem": "imagens/bestiario/nome.webp"
}
```

## Regras de validação
- `id`: slug em minúsculas (letras, números e hífens), único.
- `nivel`: inteiro ≥ 1. `vida` e `armadura`: inteiros ≥ 0.
- Atributos e perícias: todos obrigatórios, valores pares de 2 a 20.
- `habilidades`: lista de `{ nome, custo, descricao }` (`custo` pode ser vazio).
- `fraqueza` (opcional): texto.
- `imagem` (opcional): caminho em `rpg/imagens` ou URL HTTPS; o editor salva só o endereço.

## Passos
1. Crie ou edite a criatura na ficha e publique (informe o token do GitHub).
2. Se usar imagem local, publique o arquivo junto com o site.
3. Confira a lista no Bestiário.
