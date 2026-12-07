# Equipamentos, Habilidades e Rituais - LancerLore

Este diretório contém todos os equipamentos, habilidades e rituais do RPG LancerLore, organizados em pastas separadas.

## Estrutura

```
Equipamentos/
├── Armaduras/
│   ├── Capacetes/
│   ├── Pernas/
│   └── Coletes/
├── Armas/
│   ├── arma1.json
│   └── ...
├── Habilidades/
│   ├── golpe_de_bigorna.json
│   ├── pele_calejada.json
│   └── ...
├── Itens/
│   ├── ataduras.json
│   └── ...
├── Mochilas/
├── Rigs/
├── Rituais/
│   ├── infusao_de_ervas.json
│   ├── circuito_de_raizes.json
│   └── ...
├── exemplo_habilidade.json
├── exemplo_ritual.json
├── exemplo_arma.json
├── exemplo_armadura.json
└── README.md
```

## Itens gerais

Os arquivos de `Itens/` usam `nome`, `descricao`, `categoria`, `empilhavel`, `peso` em quilogramas e dimensões inteiras `largura` e `altura` em células. As categorias incluem `consumivel`, `municao`, `ritualistico`, `ferramenta`, `cura` e `tatico`. As descrições orientam o mestre; os efeitos não são aplicados automaticamente. A ficha busca os itens publicados no GitHub para adicioná-los à mochila.

O catálogo do mestre exibe os recursos publicados no GitHub em seções por tipo, com cartões, busca e filtro. Clique no nome para consultar os detalhes. A imagem cadastrada no recurso é exibida no cartão; recursos sem imagem mostram “Sem imagem”, exceto habilidades. Arquivos ainda não publicados não aparecem no catálogo remoto. As armaduras também podem continuar na raiz de `Armaduras/`; os rigs permanecem em `Rigs/`.

O mestre pode selecionar itens, armas, armaduras, mochilas e coletes nos cartões ou em seus detalhes e publicá-los no chão. Habilidades e rituais não são objetos físicos. Na mochila, jogadores podem consultar, reservar e recolher objetos; as marcações são públicas e exigem token com permissão de escrita no repositório. Armas e armaduras recolhidas podem ser equipadas normalmente. Mochilas e coletes recolhidos são guardados como objetos, sem equipá-los automaticamente, e ocupam 2×2 células quando não há dimensões externas definidas. A lista é atualizada enquanto a mochila está aberta, aproximadamente a cada 20 segundos com token ou 120 segundos sem token. A reserva e a recuperação de uma retirada ficam vinculadas ao mesmo personagem e navegador; limpar os dados do navegador ou trocar de navegador impede a recuperação automática. Ao publicar objetos além de itens gerais, o formato do chão passa à versão 2; todos devem atualizar a página para usar essa versão.

Mochilas e coletes táticos podem ser configurados manualmente ou escolhidos no catálogo publicado. A abertura fica na imagem e no botão de cada contêiner, na seção de equipamentos. Suas grades aceitam de 1 a 20 linhas e colunas; modelos menores são recusados quando não acomodam os itens existentes. Itens do catálogo podem ser girados antes de adicioná-los à grade. Para girar ou mover um item já guardado, selecione-o e toque em **Girar** ou em uma célula livre; a operação é recusada se ele não couber. O colete aceita itens de munição, cura e utilidade tática; seus itens podem ser usados pelo acesso rápido enquanto estiver equipado. Coletes com armadura embutida ocupam o tronco, podendo ser combinados com peças de cabeça e pernas; coletes sem armadura podem ser usados junto a uma peça de tronco. A ficha salva e exporta ambos os contêineres.

Os modelos de capacetes, proteção de pernas, mochilas e coletes acompanham as imagens existentes em `rpg/imagens`. Seus atributos são provisórios e podem ser ajustados pelo mestre. Os arquivos JSON e suas imagens precisam ser publicados no site para aparecerem no catálogo remoto. As imagens locais referenciadas por caminho são guardadas para uso offline apenas após serem exibidas online.

Armas e armaduras podem ser guardadas pelo botão no cartão e equipadas pelo item na mochila equipada. É necessário haver espaço livre; a busca também considera o item girado. Equipamentos antigos recebem largura, altura e peso 1 somente quando esses campos estão ausentes. Para equipar uma peça guardada, libere primeiro o espaço correspondente; no tronco, também é necessário desequipar o colete blindado. Ao desequipar ou trocar uma peça pelo seletor, a anterior é guardada na mochila equipada; sem espaço, a seleção permanece inalterada.

## Exemplo de arma

Armas usam uma estrutura própria. O dano agrupa a rolagem, o tipo de dano e o bônus; `pericia` indica a perícia usada para manejar a arma. Uma arma com a propriedade `Vampírica` cura o personagem que a empunha com a porcentagem do dano causado definida em `porcentagemRouboVida`. No exemplo, `propriedades` contém as propriedades da arma; `propriedadesPossiveis` é apenas um catálogo de sugestões comuns para ajudar a criar outras armas, não um campo que precisa ser copiado para cada arma.

```json
{
  "nome": "Espada vampírica",
  "descricao": "Uma espada leve que drena a vitalidade dos alvos atingidos.",
  "categoria": "Arma corpo a corpo",
  "pericia": "Luta",
  "alcance": "Corpo a corpo",
  "dano": {
    "dados": "1d6",
    "tipo": "cortante",
    "bonus": 0
  },
  "propriedades": [
    "Leve",
    "Vampírica"
  ],
  "propriedadesPossiveis": [
    "Leve",
    "Pesada",
    "Duas mãos",
    "Versátil",
    "Alcance",
    "Arremesso",
    "Rápida",
    "Precisa",
    "Brutal",
    "Não letal",
    "Quebra-armadura",
    "Área",
    "Recarga",
    "Mágica",
    "Vampírica"
  ],
  "porcentagemRouboVida": 25,
  "peso": 1,
  "preco": 10
}
```

## Exemplo de armadura

Armaduras também usam uma estrutura própria. `slot` pode ser `cabeca`, `tronco` ou `pernas`; quando ausente, a peça antiga ocupa o tronco. `categoriaPeso` pode ser `leve`, `normal` ou `pesada`. Peças leves aplicam `bonusPericias` a Furtividade, Atletismo, Acrobacia e Vigor; cada peça pesada reduz um passo nessas perícias. As reduções de dano e o peso das peças equipadas são somados. `caracteristicas` e `penalidades` descrevem outros efeitos aplicados manualmente; os campos `caracteristicasPossiveis` e `penalidadesPossiveis` são apenas sugestões.

```json
{
  "nome": "Armadura de couro reforçado",
  "descricao": "Uma proteção flexível de couro reforçado, adequada para viagens e combate.",
  "categoria": "Armadura leve",
  "slot": "tronco",
  "categoriaPeso": "leve",
  "bonusPericias": 5,
  "reducaoDano": 2,
  "caracteristicas": [
    "Flexível",
    "Silenciosa"
  ],
  "penalidades": [],
  "caracteristicasPossiveis": [
    "Leve",
    "Reforçada",
    "Flexível",
    "Silenciosa",
    "Camuflada",
    "Impermeável",
    "Isolante",
    "Resistente a fogo",
    "Resistente a frio",
    "Resistente a veneno",
    "Resistente a maldições",
    "Mágica",
    "Absorvente",
    "Regenerativa",
    "Oculta"
  ],
  "penalidadesPossiveis": [
    "Desvantagem em Furtividade",
    "Desvantagem em Acrobacia",
    "Redução de deslocamento",
    "Penalidade em Iniciativa",
    "Penalidade em Esquiva",
    "Limita natação",
    "Ruído ao se mover",
    "Exige Força mínima",
    "Restrição de movimento",
    "Consome energia"
  ],
  "peso": 4,
  "preco": 25
}
```

## Formato do JSON para Habilidades e Rituais

Cada arquivo de habilidade ou ritual segue esta estrutura:

```json
{
  "nome": "Nome da Habilidade/Ritual",
  "custo": 5,
  "resistencia": {
    "teste": "Vigor",
    "dificuldade": 12
  },
  "descricao": "Descrição breve da habilidade ou ritual",
  "isDano": true,
  "isCura": false,
  "quantidadeDadosDano": 2,
  "quantidadeDadosCura": 0,
  "tipoDados": "d6",
  "bonusArmadura": 0,
  "bonusDano": 3,
  "bonusCura": 0,
  "efeito": "Descrição do efeito aplicado",
  "duracao": "1 rodada / Permanente / Instantâneo",
  "bonusPericia": {
    "nome": "Luta",
    "bonus": 2
  },
  "bonusAtributo": {
    "nome": "Físico",
    "bonus": 2
  }
}
```

### Descrição dos Campos

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `nome` | string | Nome da habilidade ou ritual |
| `custo` | number | Custo em pontos de poder (PD) |
| `resistencia` | object ou `null` | Teste e dificuldade que o inimigo deve superar; use `null` quando o efeito não exigir teste de resistência (`teste` pode ser um atributo ou perícia) |
| `descricao` | string | Descrição breve e detalhada da habilidade/ritual |
| `isDano` | boolean | Se a habilidade causa dano |
| `isCura` | boolean | Se a habilidade cura |
| `quantidadeDadosDano` | number | Quantidade de dados para rolagem de dano |
| `quantidadeDadosCura` | number | Quantidade de dados para rolagem de cura |
| `tipoDados` | string | Tipo de dado (d4, d6, d8, d10, d12, d20) ou vazio para passivas |
| `bonusArmadura` | number | Redução de dano recebido (défesa/proteção) |
| `bonusDano` | number | Bônus adicional ao dano causado |
| `bonusCura` | number | Bônus adicional à cura causada |
| `efeito` | string | Descrição do efeito aplicado (duração, aplicação, etc) |
| `duracao` | string | Duração do efeito (Instantâneo, 1 rodada, Permanente, Próximo turno, etc) |
| `bonusPericia` | object | Perícia que recebe o bônus e o valor (`nome` e `bonus`) |
| `bonusAtributo` | object | Bônus para atributo específico (Físico, Mente, Emoção) |

## Habilidades Disponíveis

### Briar Folha-Rubra (Druída)
- **Infusão de Ervas** - Ritual de cura e remoção de condições negativas (2 PD)
- **Sombrinha Escarlate** - Ritual defensivo contra dano e efeitos (1 PD)
- **Esporos Soníferos** - Ritual de ataque em área que envenena (2 PD)
- **Circuito de Raízes** - Ritual que prende e causa dano contínuo (3 PD)

### Thrain Forja-Éterea (Guerreiro/Ferreiro)
- **Golpe de Bigorna** - Ataque pesado que pode derribar (5 PD)
- **Pele Calejada** - Habilidade passiva de redução de dano
- **Reparo Rápido** - Habilidade passiva de manutenção de equipamento
- **Postura Inabalável** - Habilidade passiva de resistência

### Lev Davidovich Brunstein (Necromante/Vidente)
- **Semente Mórbida** - Ritual de drenagem de vida (1 PD)
- **Toque da Podridão** - Ritual de envenenamento potente (2 PD)
- **Famélicos da Terra** - Ritual de animação de mortos-vivos (3 PD)
- **Espiral da Colheita** - Ritual de dano refletido (4 PD)

## Como Adicionar uma Nova Habilidade/Ritual

1. Crie um novo arquivo JSON na pasta apropriada (`Habilidades/` ou `Rituais/`)
2. Nomeie o arquivo com o nome em snake_case (ex: `bola_de_fogo.json`)
3. Preencha todos os campos conforme o template acima
4. Para habilidades passivas, use `quantidadeDadosDano: 0`, `quantidadeDadosCura: 0` e `tipoDados: ""`
5. Para habilidades ativas de dano, use `isDano: true` e `isCura: false`
6. Para rituais de cura, use `isDano: false` e `isCura: true`
7. Salve o arquivo

## Notas

- **Habilidades ativas** requerem custo (PD) e rolagem de dados
- **Habilidades passivas** têm custo 0 e funcionam permanentemente ou em situações específicas
- **Rituais** são geralmente mais poderosos e custam mais PD
- **Bônus de Armadura** reduz o dano recebido pela defesa/proteção
- **Bônus de Dano** adiciona valor ao resultado dos dados de dano
- **Bônus de Cura** adiciona valor ao resultado dos dados de cura
