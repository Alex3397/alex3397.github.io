# Equipamentos, Habilidades e Rituais - LancerLore

Este diretório contém todos os equipamentos, habilidades e rituais do RPG LancerLore, organizados em pastas separadas.

## Estrutura

```
Equipamentos/
├── Armaduras/
│   ├── armadura1.json
│   └── ...
├── Armas/
│   ├── arma1.json
│   └── ...
├── Habilidades/
│   ├── golpe_de_bigorna.json
│   ├── pele_calejada.json
│   └── ...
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

Armaduras também usam uma estrutura própria. `reducaoDano` indica quanto dano a armadura reduz. `caracteristicas` e `penalidades` listam os efeitos aplicados à peça; os campos `caracteristicasPossiveis` e `penalidadesPossiveis` no exemplo são catálogos de sugestões comuns, não precisam ser copiados para cada armadura.

```json
{
  "nome": "Armadura de couro reforçado",
  "descricao": "Uma proteção flexível de couro reforçado, adequada para viagens e combate.",
  "categoria": "Armadura leve",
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
