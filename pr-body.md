Empilhado sobre #18.

- `criatura.html` agora é só leitura: nada pode ser selecionado (nome, valores, textos) e os campos são somente leitura.
- Segurar o nome por 1 s abre o rodapé com **Editar ficha** e **Voltar ao bestiário**.
- Segurar a foto revela os valores; segurar de novo borra tudo outra vez.
- Nova página `criatura-editar.html` (`?id=` ou `?novo`): campos editáveis, rodapé aberto, **Escolher imagem** (galeria do celular → localStorage + GitHub ao publicar) e **Voltar à ficha**.
- "Criar criatura" no bestiário aponta para a página editável.

Testado com toques simulados (Chrome mobile, CDP): rodapé abre ao segurar o nome sem seleção, foto borra/desborra, editar → trocar foto → publicar envia a imagem e o JSON.

![Página de edição](./editor-criatura.png)
