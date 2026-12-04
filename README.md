# Alexandre Guimarães

Curriculum Link: https://alex3397.github.io/

## Fichas de RPG

Crie uma ficha e selecione **Criar personagem** para abri-la em modo jogável. Na ficha jogável, mantenha o nome do personagem pressionado por um segundo ou use Ctrl + Shift + F para acessar as ações, incluindo **Editar personagem** e **Exportar Ficha**. Para alterar o nome, use **Editar personagem**; na edição, **Voltar à ficha** retorna ao mesmo personagem. As fichas e retratos ficam salvos no navegador deste dispositivo; elas não são sincronizadas e podem ser apagadas ao limpar os dados do site. Exporte a ficha e use **Importar Ficha** na ficha editável para guardar ou transferir uma cópia JSON.

Para substituir a ficha atual por uma ficha do repositório LancerLore, abra **Progressão** na barra de ações e selecione **Importar do repositório**, escolha o personagem e confirme. Antes da substituição, uma cópia da ficha atual é guardada neste navegador e pode ser baixada no painel de progressão. A importação precisa de conexão com o repositório.

Ao abrir uma ficha jogável vinculada ao repositório, o nível é atualizado online sem substituir os demais dados locais. A atualização não recalcula Vida ou Determinação. Se a verificação falhar, a ficha local continua disponível e é possível tentar novamente. Fichas criadas localmente passam a ter esse vínculo quando são importadas do repositório; fichas locais sem vínculo não são verificadas.

### Progressão

O painel de progressão abre quando há pontos disponíveis ou valores a ajustar e desaparece quando terminam. Para acessá-lo novamente, inclusive para **Subir nível** e baixar backups, selecione **Progressão** na barra de ações. Use **+** ao lado de um dado para gastar um ponto e aumentar seu valor em 2. Para mudar a distribuição, selecione **Redistribuir** e use **−**; depois, selecione **Alocar pontos**. **Subir nível** concede três pontos de perícia por nível e um ponto de atributo a cada três níveis. No nível 1, perícias não passam de 6; depois, o limite é 20.

Na ficha jogável, cada atributo ou perícia rola a quantidade de dados indicada pela [escala](./rpg/regras/progress%C3%A3o%20de%20n%C3%ADvel.md#1-escala-de-dados-e-rolagens): por exemplo, 8 rola 3d8 e 20 rola 6d20. O painel destaca os maiores resultados de toda a rolagem, conforme o nível, e soma uma única vez o bônus do maior passo selecionado. São considerados até dois dados desde o nível 1 e, a partir do nível 60, no máximo cinco dados.

Para acessar **Armas, rituais e armaduras**, mostre as ações da ficha pelo nome do personagem ou com Ctrl + Shift + F. Nessa seção, cadastre nome, bônus, efeito, dados de dano ou cura, duração e resistência de cada equipamento. Adicione e escolha os dados pelos controles da ficha (até 100 dados); valores antigos em formato `2d6 + 1d8` continuam compatíveis. Em fichas antigas, os valores de dano e cura são combinados; textos que não forem expressões de dados precisam ser corrigidos no cadastro. Marque **Equipada** na armadura ou escolha-a no seletor para substituir a Defesa pelo bônus dela; apenas uma pode estar equipada e, ao desequipá-la, a Defesa anterior retorna. Clique no ícone de Defesa para rolar os dados da armadura equipada separadamente, sem aplicá-los automaticamente à vida. Os dados são salvos e exportados com a ficha; descrições antigas são preservadas.

Ao rolar Pontaria, Luta ou Bruxaria, o painel calcula o dano separadamente do resultado do teste: soma os dois maiores dados de cada característica rolada, o bônus de nível e o bônus da arma ou ritual. Se o ataque for crítico, essa soma é dobrada. Os dados de dano da arma ou ritual são rolados ao selecionar o equipamento e somados depois; se eles próprios formarem um crítico, a soma desses dados é dobrada. Eles são mantidos ao escolher novamente o mesmo equipamento na mesma rolagem. Dois resultados iguais na margem crítica de dados do mesmo tipo causam crítico; a partir do nível 50 são necessários três. Os críticos do ataque e dos dados de dano são verificados separadamente. As regras de margem estão em [dano, combate e testes.md](./rpg/regras/dano%2C%20combate%20e%20testes.md).

Vida e Determinação (Sanidade) máximas são calculadas pelos atributos, perícias e faixa de nível descritos em [progressão de nível.md](./rpg/regras/progress%C3%A3o%20de%20n%C3%ADvel.md). Ao mudar um valor relacionado ou passar manualmente para outra faixa de dez níveis, o recurso atual varia pela mesma diferença do máximo, limitado entre zero e o novo máximo. Máximos antigos são preservados até uma alteração que exija recálculo.

Se uma ficha antiga exceder os pontos ou limites, reduza manualmente os valores destacados antes de distribuir novos pontos nesse grupo. Uma cópia anterior ao ajuste é salva no navegador e fica disponível em **Baixar backup**; guarde-a em outro lugar, pois limpar os dados do navegador também apaga essa cópia. A ficha não é modificada se não for possível salvar o backup obrigatório.
