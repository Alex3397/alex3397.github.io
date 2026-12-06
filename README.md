# Alexandre Guimarães

Curriculum Link: https://alex3397.github.io/

Os scripts e testes ficam em `scripts`, as folhas de estilo em `css` e os ícones em `favicons` (separados entre site e RPG). Execute os testes com `node --test scripts/*.test.js`.

## Fichas de RPG

Use **Tela cheia** no menu e na ficha editável para ampliar a visualização. Na ficha jogável, o botão aparece em telas pequenas ou de toque. Ele fica oculto enquanto a tela cheia está ativa; para sair, use o controle do navegador ou do dispositivo.

Crie uma ficha e selecione **Criar personagem** para abri-la em modo jogável. Na ficha jogável, mantenha o nome do personagem pressionado por um segundo ou use Ctrl + Shift + F para acessar as ações, incluindo **Editar personagem** e **Exportar Ficha**. Para alterar o nome, use **Editar personagem**; na edição, **Voltar à ficha** retorna ao mesmo personagem. As fichas e retratos ficam salvos no navegador deste dispositivo; elas não são sincronizadas e podem ser apagadas ao limpar os dados do site. Exporte a ficha e use **Importar Ficha** na ficha editável para guardar ou transferir uma cópia JSON.

Na ficha jogável, altere o retrato, a classe, a subclasse e as habilidades em **Editar personagem**. Os valores atuais de Vida e Determinação continuam editáveis no cartão, e os equipamentos continuam editáveis no painel.

A aura de chamas e filamentos de energia do retrato usa as cores da classe e subclasse; quando as cores coincidem, usa uma cor de contraste. É quase invisível até o nível 5, torna-se mais perceptível a partir do nível 15 e cresce até o nível 100. Em NPCs, sua intensidade permanece oculta enquanto o nível estiver oculto. A preferência de movimento reduzido mantém a aura estática.

Nos cartões de equipamentos, os principais valores ficam visíveis junto à imagem; use **Detalhes e edição** para editar os demais campos. Os dados e bônus de dano e cura dos rituais são exibidos separadamente a partir dos campos cadastrados, sem interpretar automaticamente o texto da descrição.

Na ficha editável em telas baixas na horizontal, os controles são compactados para manter a ficha inicial visível. Descrições longas continuam roláveis dentro do campo; habilidades adicionais e painéis expandidos podem exigir rolagem da página.

Ao exportar um retrato escolhido no aparelho, o JSON aponta para `imagensPersonagens/nome-do-personagem.png` em vez de incorporar a imagem. Coloque o PNG correspondente em `rpg/imagensPersonagens` e publique-o para usá-lo em outros dispositivos; a exportação avisa quando isso for necessário. Fichas antigas com retratos em base64 continuam sendo aceitas. URLs existentes são preservadas.

### Uso offline

Abra o site por HTTPS ou localhost e mantenha-o aberto até a mensagem de sincronização terminar. O aplicativo pode ser instalado pelo navegador; a primeira preparação baixa os arquivos do site e uma cópia dos personagens, NPCs e equipamentos publicados neste repositório. É necessária conexão e espaço disponível. Os dados remotos são atualizados automaticamente, sem sobrescrever fichas editadas localmente; se uma atualização falhar, a última cópia completa é preservada. A primeira preparação não funciona em `file://`, e limpar os dados do navegador remove as cópias locais. Retratos de personagens do repositório em `rpg/imagensPersonagens` são baixados quando disponíveis durante a sincronização; retratos em URLs externas não são preparados para uso offline.

Retratos publicados e já sincronizados são reutilizados sem novo download enquanto não mudarem no repositório. Se um retrato for atualizado, ele pode aparecer após recarregar a página quando a sincronização terminar.

Os rituais decorativos usam versões WebP em `rpg/rituais/otimizados`, preparadas para uso offline e consultadas no cache antes da rede. Os SVGs originais permanecem em `rpg/rituais/colecao`; as máscaras dos pop-ups também têm matrizes SVG na pasta de imagens otimizadas. Ao atualizar essas imagens, regenere os WebP correspondentes com transparência e atualize a versão do cache em `service-worker.js`.

Na ficha jogável, clique na habilidade para abrir seus detalhes; para alterá-la, use **Editar personagem**. Na edição, use **Detalhes** para preencher os campos no pop-up ou escolha uma habilidade do repositório. Os detalhes escolhidos são salvos com a ficha. Habilidades antigas sem detalhes são procuradas pelo nome do arquivo no catálogo; se o nome dentro do arquivo for diferente, os detalhes são exibidos com um aviso. Se a consulta falhar, o resumo local continua disponível.

Para usar habilidades com dados, mantenha uma habilidade pressionada, selecione outras habilidades e dados e toque em **Jogar selecionados**. No teclado, use Shift + Enter ou Shift + Espaço na habilidade. Seus atributos e perícias beneficiados são destacados. O custo total é descontado da Determinação ao lançar; se não houver pontos suficientes, a rolagem é bloqueada. Habilidades passivas custam zero. Dano e cura estruturados são rolados separadamente e somam o resultado final do teste, quando houver. Para receber a cura, marque a opção correspondente; ela é aplicada imediatamente uma única vez, até o limite da vida máxima. Cadastre os detalhes na edição para habilidades sem progressão incorporada; textos descritivos não são convertidos automaticamente em dados.

Toque no nome de uma perícia ou atributo para abrir sua descrição na própria ficha. Vida e Determinação geram efeitos visuais progressivos até 50%, até 25% e ao chegar a zero; podem aparecer sangue, tremores, distorções e alterações no retrato. Ative a preferência de movimento reduzido no dispositivo para desativar as animações, mantendo os indicadores estáticos. Nos NPCs, os indicadores ficam ocultos enquanto os respectivos valores estiverem borrados.

Se a consulta ao catálogo falhar, a ficha tenta buscar detalhes diretamente por nomes de arquivo com palavras separadas por `_` ou `-` e pede que você confirme o resultado. Se o acesso direto ao arquivo falhar, tenta a API do GitHub. Essa busca não substitui uma listagem completa: se não encontrar a habilidade, use os dados locais e tente novamente depois. A seleção de personagens e catálogos ainda depende da API e também pode exigir aguardar a liberação do limite.

Em telas horizontais menores, o cartão de edição acompanha as proporções da ficha jogável; role dentro do cartão para acessar todos os controles de edição.

Para substituir a ficha atual por uma ficha deste repositório, abra **Progressão** na barra de ações e selecione **Importar do repositório**, escolha o personagem e confirme. Antes da substituição, uma cópia da ficha atual é guardada neste navegador e pode ser baixada no painel de progressão. A importação usa os arquivos publicados em `rpg/personagens` e `rpg/npcs`, ou a cópia offline previamente sincronizada.

Ao sincronizar uma ficha com o GitHub, armas, rituais, armaduras e habilidades também são publicados como JSONs individuais nos catálogos compartilhados em `rpg/equipamentos`. Um item com o mesmo nome substitui o catálogo; ao renomear ou remover um item, o arquivo antigo é preservado. Na edição, abra **Detalhes** de cada habilidade, preencha os campos e selecione **Concluir** antes de sincronizar. Os dados continuam dentro da ficha para compatibilidade. Equipamentos antigos são convertidos para o modelo atual: dados sem representação no modelo são descartados apenas do catálogo, com aviso; em rituais com dados de tipos diferentes, apenas o primeiro tipo é publicado. As gravações são separadas e, se alguma falhar, parte do catálogo pode já ter sido atualizada.

Ao abrir uma ficha jogável vinculada ao repositório, o nível é atualizado online sem substituir os demais dados locais. A atualização não recalcula Vida ou Determinação. Se a verificação falhar, a ficha local continua disponível e é possível tentar novamente. Fichas criadas localmente passam a ter esse vínculo quando são importadas do repositório; fichas locais sem vínculo não são verificadas.

### Progressão

Mantenha classe ou subclasse pressionada por um segundo para ver os marcos alcançados. Na janela, mantenha o título pressionado para alternar a visão completa do mestre; Enter ou Espaço também funcionam. A ocultação é apenas visual, não é uma proteção contra jogadores. Veja os marcos e as limitações de automação em [progressão de classe e subclasse](./rpg/regras/progress%C3%A3o%20de%20classe%20e%20subclasse.md). Classes e subclasses ainda não cadastradas exibem um aviso.

O painel de progressão abre quando há pontos disponíveis ou valores a ajustar e desaparece quando terminam. Para acessá-lo novamente, inclusive para **Subir nível** e baixar backups, selecione **Progressão** na barra de ações. Na ficha jogável, mantenha o nível pressionado por um segundo para aumentá-lo; pelo teclado, selecione-o e pressione Enter ou Espaço. Use **+** ao lado de um dado para gastar um ponto e aumentar seu valor em 2. Para mudar a distribuição, selecione **Redistribuir** e use **−**; depois, selecione **Alocar pontos**. **Subir nível** concede três pontos de perícia por nível e um ponto de atributo a cada três níveis. No nível 1, perícias não passam de 6; depois, o limite é 20.

Na ficha jogável, cada atributo ou perícia rola a quantidade de dados indicada pela [escala](./rpg/regras/progress%C3%A3o%20de%20n%C3%ADvel.md#1-escala-de-dados-e-rolagens): por exemplo, 8 rola 3d8 e 20 rola 6d20. O painel destaca os maiores resultados de toda a rolagem, conforme o nível, e soma uma única vez o bônus do maior passo selecionado. São considerados até dois dados desde o nível 1 e, a partir do nível 60, no máximo cinco dados.

Para acessar **Armas, rituais e armaduras**, mostre as ações da ficha pelo nome do personagem ou com Ctrl + Shift + F. Cadastre itens manualmente ou use **Buscar no catálogo** para adicionar itens disponíveis no repositório. Use **Remover da ficha** no cartão e confirme para excluir um item da ficha; o catálogo não é apagado. O catálogo de rituais também oferece as habilidades compatíveis da pasta Habilidades: escolha as que serão usadas como ritual. Os campos seguem os exemplos de armas, rituais e armaduras do LancerLore; itens antigos continuam editáveis. Marque **Equipada** na armadura ou escolha-a no seletor para substituir a Defesa por sua redução de dano; ao desequipá-la, a Defesa anterior retorna. Armaduras antigas com dados podem ser roladas pelo ícone de Defesa. Os itens são salvos e exportados com a ficha.

Cada item aparece em um cartão horizontal; abra **Detalhes de** seu nome para modificar seus campos ou escolher uma imagem PNG, JPEG, WebP ou GIF de até 3 MB. A imagem do equipamento fica na ficha salva no navegador e é incorporada ao JSON exportado, aumentando seu tamanho; pode ser removida no mesmo painel. Fichas antigas sem imagens continuam funcionando.

Ao rolar Pontaria, Luta ou Bruxaria, o painel calcula o dano do ataque separadamente do resultado do teste. Selecione uma arma ou ritual e use **Lançar ritual** para confirmar o custo e os efeitos de um ritual. O crítico do ataque e os críticos dos dados de dano e de cura são verificados separadamente. Dois resultados iguais na margem crítica de dados do mesmo tipo causam crítico; a partir do nível 50 são necessários três. A cura do ritual também pode ser aplicada ao próprio personagem ao marcar a opção correspondente; efeitos narrativos, roubo de vida e bônus de armadura são informativos. As regras de margem estão em [dano, combate e testes.md](./rpg/regras/dano%2C%20combate%20e%20testes.md).

Vida e Determinação (Sanidade) máximas são calculadas pelos atributos, perícias e faixa de nível descritos em [progressão de nível.md](./rpg/regras/progress%C3%A3o%20de%20n%C3%ADvel.md). Ao mudar um valor relacionado ou passar manualmente para outra faixa de dez níveis, o recurso atual varia pela mesma diferença do máximo, limitado entre zero e o novo máximo. Máximos antigos são preservados até uma alteração que exija recálculo.

Se uma ficha antiga exceder os pontos ou limites, reduza manualmente os valores destacados antes de distribuir novos pontos nesse grupo. Uma cópia anterior ao ajuste é salva no navegador e fica disponível em **Baixar backup**; guarde-a em outro lugar, pois limpar os dados do navegador também apaga essa cópia. A ficha não é modificada se não for possível salvar o backup obrigatório.
