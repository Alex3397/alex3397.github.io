# Guia de criação de criaturas

As criaturas ficam em `rpg/bestiario/criaturas.json`. **Criar criatura** abre a ficha editável em branco (`rpg/criatura.html?novo`), com os mesmos campos da ficha da criatura, como na criação de NPCs; abra uma criatura existente para editá-la. A conexão com o GitHub só é necessária ao publicar; a publicação usa o token do GitHub, como no catálogo.

## O que a criatura tem
- Nível (sem classe, subclasse ou assimilação).
- Descrição e Fraqueza (texto opcional), lado a lado na ficha. Não há campo de tipo.
- Imagem opcional, escolhida pelo botão **Escolher imagem** (veja "Imagem" abaixo).
- Atributos: Físico, Mente e Emoção (dados pares de 2 a 20).
- 7 perícias: Acrobacia, Atletismo, Bruxaria, Furtividade, Luta, Pontaria e Vigor (dados pares de 2 a 20).
- PV e Armadura: valores **manuais**, não calculados. A ficha mostra `vida atual / vida máxima`; só a máxima é publicada e a atual começa cheia a cada abertura.
- Habilidades (não são mais passadas a personagens pela ficha).
- Aura ameaçadora: usa a cor dominante da imagem, um realce vizinho e animação, e fica mais intensa conforme o nível.
- Ao abrir uma criatura, todos os valores ficam borrados, como nos NPCs: segure um valor por 1 segundo para revelá-lo ou segure a imagem para revelar tudo (ela não volta a borrar). A imagem não pode ser selecionada. A aura só aparece quando o nível é revelado. A ficha em branco (`?novo`) já abre revelada.
- A ficha tem a mesma proporção das fichas de NPC e botão de tela cheia no topo.
- O rodapé começa escondido: segure o nome por 1 segundo para abri-lo. Nele ficam **+ Adicionar habilidade**, **Publicar no GitHub**, **Remover criatura**, **Remover habilidade** (apaga a última), **Escolher imagem**, **Editar ficha** e **Voltar ao bestiário**. A ficha em branco já abre com o rodapé visível.
- Fora do modo **Editar ficha** os campos são somente leitura e nada na ficha pode ser selecionado, como nos NPCs.
- Não tem armas, rituais, armadura, mochila nem colete tático.

## Imagem
- **Escolher imagem** (modo de edição) abre a galeria do celular ou o seletor de arquivos. A imagem é reduzida (máx. 1400 px), convertida para WebP (ou JPEG) e guardada no armazenamento local do aparelho, que tem prioridade na exibição.
- Ao **Publicar no GitHub**, a imagem é enviada para `rpg/imagens/bestiario/<id>.webp` (ou `.jpg`) e o campo `imagem` recebe `imagens/bestiario/<id>.webp`. Se o envio falhar, a criatura não é publicada.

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
- `imagem` (opcional): caminho em `rpg/imagens` ou URL HTTPS; o editor salva o endereço e envia o arquivo escolhido ao repositório.

## Passos
1. Crie ou edite a criatura na ficha e publique (informe o token do GitHub).
2. A imagem escolhida na ficha é enviada ao publicar; para imagens já existentes, informe o caminho no JSON.
3. Confira a lista no Bestiário.
