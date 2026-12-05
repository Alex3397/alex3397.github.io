function ajustarMetadadosFicha(classe, subclasse, medidorTexto, fonteMinima = 0) {
  // Reserva o nível e distribui o espaço restante pela largura real dos textos; as larguras mínimas são editáveis abaixo.
  const metadados = document.querySelector(".metadados-personagem");
  const larguraNivel = metadados.querySelector(".metadado-nivel").getBoundingClientRect().width;
  const gap = parseFloat(getComputedStyle(metadados).gap) || 0;
  const larguraDisponivel = Math.max(1, metadados.clientWidth - larguraNivel - gap * 2);
  const campos = [
    { input: classe, larguraMinima: 88 },
    { input: subclasse, larguraMinima: 100 }
  ].map(({ input, larguraMinima }) => {
    const arquetipo = progressaoClasses.arquetipo(input.value);
    if (arquetipo) input.parentElement.dataset.arquetipo = arquetipo;
    else delete input.parentElement.dataset.arquetipo;
    input.style.removeProperty("font-size");
    input.style.removeProperty("width");
    input.parentElement.style.removeProperty("width");

    const estilo = getComputedStyle(input);
    const texto = (input.value || input.placeholder || input.dataset.placeholder || "").toLocaleUpperCase("pt-BR");
    medidorTexto.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    return {
      input,
      campo: input.parentElement,
      tamanhoBase: parseFloat(estilo.fontSize),
      larguraMinima,
      larguraTexto: medidorTexto.measureText(texto).width,
      paddingHorizontal: parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight)
    };
  });

  // Reduz largura e fonte proporcionalmente somente quando os dois campos não cabem.
  const largurasNaturais = campos.map(({ larguraMinima, larguraTexto }) => Math.max(larguraMinima, larguraTexto + 24));
  const escalaLargura = Math.min(1, larguraDisponivel / Math.max(1, largurasNaturais.reduce((total, largura) => total + largura, 0)));

  campos.forEach(({ input, campo, tamanhoBase, larguraTexto, paddingHorizontal }, indice) => {
    const largura = largurasNaturais[indice] * escalaLargura;
    const larguraTextoDisponivel = Math.max(1, largura - paddingHorizontal);
    const escalaFonte = Math.min(1, larguraTextoDisponivel / Math.max(1, larguraTexto));
    if (escalaFonte < 1) {
      input.style.fontSize = `${Math.max(Math.min(fonteMinima, tamanhoBase), tamanhoBase * escalaFonte)}px`;
    }
    campo.style.width = `${largura}px`;
    input.style.width = `${largura}px`;
  });
}
