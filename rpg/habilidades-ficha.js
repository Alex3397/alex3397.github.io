function ajustarLargurasCustos(listaHabilidades, medidorTexto) {
  listaHabilidades.querySelectorAll(".custo-habilidade input").forEach((input) => {
    const estilo = getComputedStyle(input);
    const texto = (input.value || input.placeholder).toLocaleUpperCase("pt-BR");
    const espacamento = parseFloat(estilo.letterSpacing) || 0;
    const padding = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
    const bordas = parseFloat(estilo.borderLeftWidth) + parseFloat(estilo.borderRightWidth);
    medidorTexto.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    const largura = medidorTexto.measureText(texto).width
      + Math.max(0, texto.length - 1) * espacamento + padding + bordas + 2;
    input.style.width = `${Math.ceil(largura)}px`;
  });
}
