# Guia: criar a progressão de uma classe ou subclasse

Como criar ou editar, pela própria ficha, a progressão e o arquétipo de uma classe ou subclasse. As regras numéricas ficam em [progressão de classe e subclasse](progressão%20de%20classe%20e%20subclasse.md); aqui está o passo a passo do editor.

## 1. Abrir o editor
1. Na ficha, **segure por 1 segundo** o nome da classe ou da subclasse. Abre o diálogo **Progressão: nome**.
2. **Segure o título** do diálogo por 1 segundo. O editor abre no lugar da lista de marcos. No teclado: foque o título e use **Shift+Enter**.
3. Um toque curto no título continua alternando entre mostrar só os marcos alcançados ou todos.

O que você edita pertence ao nome que você segurou: classe e subclasse têm progressões independentes (ex.: "Necromante" e "Coveiro").

> Em fichas de NPC com valores ocultos, revele a classe e a subclasse antes.

## 2. Definir o arquétipo
No campo **Arquétipo**, escolha:

| Opção | Efeito |
|---|---|
| Padrão | Usa o arquétipo já cadastrado em `regras.json` (se houver). |
| Marcial | +2 de dano, custo menor, crítico com condição física. |
| Místico | +2 de dificuldade, mais alvos ou alcance, maximizar dado. |
| Suporte | +2 de cura ou armadura, mais duração, parte da cura de volta. |

O arquétipo vale para **toda a ficha** (as habilidades usam os arquétipos da classe e da subclasse) e seus textos dos níveis 10, 30 e 50 são somados aos marcos. Detalhes em [progressão de classe e subclasse](progressão%20de%20classe%20e%20subclasse.md#arquétipos).

## 3. Criar as habilidades
Cada habilidade da progressão é um bloco com:
- **Nome** da habilidade (blocos sem nome são descartados ao salvar);
- **um texto por marco**: níveis 10, 20, 30, 40, 50, 60, 70, 80, 90 e 100+.

Dicas:
- Deixe em branco os marcos sem novidade; eles não aparecem na ficha.
- Escreva o efeito do marco, não a soma de tudo: ex. "Dano +4 e dificuldade 15.", "Dura duas rodadas."
- Mantenha cada texto curto (uma ou duas frases). O jogador só vê os marcos que o nível dele já alcançou.
- Use **Adicionar habilidade** para mais blocos e **Remover habilidade** para apagar um.
- O texto do arquétipo é acrescentado automaticamente ao marco correspondente; não o repita.

## 4. Salvar e publicar
- **Salvar:** guarda no navegador e **publica no GitHub** em `rpg/progressao/personalizadas.json`, usando o token da sincronização das fichas. Aparece "Publicado no GitHub".
- Sem token (ou com erro), o conteúdo fica **só neste dispositivo**, com um aviso. Conecte o token e salve de novo para publicar.
- **Restaurar padrão:** remove a personalização (e a entrada no GitHub), voltando à progressão e ao arquétipo originais.
- **Cancelar:** fecha o editor sem alterar nada.

Depois de publicar, o GitHub Pages pode levar um pouco para servir a versão nova aos outros dispositivos.

## 5. Regras importantes
- Uma progressão personalizada **substitui** a padrão daquela classe ou subclasse. Para ajustar a padrão, recrie os marcos que quer manter.
- Se você só escolher o arquétipo e não criar habilidades, a progressão padrão continua e só o arquétipo muda.
- Alterações locais ainda não publicadas prevalecem sobre o que está no repositório.
- Os arquivos `rpg/progressao/<classe>.json` e `regras.json` não são alterados pelo editor.

## 6. Formato do arquivo publicado
`rpg/progressao/personalizadas.json` guarda uma entrada por classe/subclasse, com o nome em minúsculas e sem acentos:

```json
{
  "azar": {
    "arquetipo": "mistico",
    "habilidades": [
      {
        "nome": "Sorte Sombria",
        "marcos": {
          "10": "Rola novamente um teste falho.",
          "20": "+1 dado ao rolar azar."
        }
      }
    ]
  }
}
```

`arquetipo` pode ser `"marcial"`, `"mistico"`, `"suporte"` ou `""` (padrão). Os marcos válidos são 10 a 100, de dez em dez.
