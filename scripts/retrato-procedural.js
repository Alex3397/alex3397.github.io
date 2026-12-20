const retratoProcedural = (() => {
  function criarRng(semente) {
    let a = (Number(semente) >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const peles = ["#f1d3b8", "#e0b48c", "#c68d62", "#a86c45", "#7b4a2e", "#553320", "#b9c9a6", "#9fb4c9"];
  const cabelos = ["#1c1613", "#3a2616", "#6a4a2c", "#b8873f", "#d8d2c4", "#7a2f2a", "#2c3a5a", "#2e5a3a"];
  const roupas = ["#3b4a5a", "#5a3b3b", "#3b5a46", "#594a2c", "#4a3b5a", "#2c2c34", "#6b5b3a"];
  const fundos = [["#1a2330", "#3b4a63"], ["#2a1d1d", "#5a3a2f"], ["#14261f", "#2f5a48"], ["#241a33", "#4a3a6b"], ["#1f1f1f", "#4a4a4a"]];

  const escolher = (rng, lista) => lista[Math.floor(rng() * lista.length)];
  const cor = (valor) => (/^#[0-9a-f]{6}$/i.test(valor) ? valor : "#888888");

  // Retrato em busto, desenhado só pela semente (e por marcas opcionais); o mesmo número gera a mesma imagem.
  function svg(semente, opcoes = {}) {
    const rng = criarRng(semente);
    const pele = cor(opcoes.pele || escolher(rng, peles));
    const cabelo = cor(opcoes.cabelo || escolher(rng, cabelos));
    const roupa = cor(opcoes.roupa || escolher(rng, roupas));
    const [fundoA, fundoB] = escolher(rng, fundos);
    const rosto = 56 + Math.floor(rng() * 10);
    const altura = 70 + Math.floor(rng() * 10);
    const olhos = 22 + Math.floor(rng() * 6);
    const corOlhos = escolher(rng, ["#1b1b1b", "#3a5a8a", "#4a7a3a", "#8a5a2a", "#b03030", "#c8b040"]);
    const penteado = Math.floor(rng() * 5);
    const marca = String(opcoes.marca || "").toLowerCase();
    const brilho = /olho|luz|brilh|fogo|chama/.test(marca);
    const chifres = /chifre|garra|osso|espinho/.test(marca);
    const folhas = /folha|planta|raiz|galho|musgo|flor|cogumelo|fungo/.test(marca);
    const formas = [];
    if (opcoes.nhp) formas.push(`<circle cx="128" cy="112" r="${altura + 34}" fill="none" stroke="#e8d27a" stroke-width="3" opacity="0.8"/><circle cx="128" cy="112" r="${altura + 48}" fill="none" stroke="#e8d27a" stroke-width="1.5" opacity="0.45"/>`);
    if (chifres) formas.push(`<path d="M${128 - rosto + 6} 92 Q${128 - rosto - 14} 40 ${128 - rosto + 12} 28 Q${128 - rosto + 8} 62 ${128 - rosto + 22} 82Z" fill="#d8d0b8"/><path d="M${128 + rosto - 6} 92 Q${128 + rosto + 14} 40 ${128 + rosto - 12} 28 Q${128 + rosto - 8} 62 ${128 + rosto - 22} 82Z" fill="#d8d0b8"/>`);
    if (folhas) formas.push(`<g fill="#4f9a4a"><ellipse cx="${128 - rosto + 4}" cy="104" rx="14" ry="6" transform="rotate(-30 ${128 - rosto + 4} 104)"/><ellipse cx="${128 + rosto - 4}" cy="100" rx="14" ry="6" transform="rotate(30 ${128 + rosto - 4} 100)"/></g>`);
    const cabeloTras = penteado === 4 ? "" : `<ellipse cx="128" cy="${112 - 4}" rx="${rosto + 6}" ry="${altura + 4}" fill="${cabelo}"/>`;
    const cabeloFrente = [
      `<path d="M${128 - rosto} 108 Q128 ${108 - altura - 14} ${128 + rosto} 108 Q128 ${94 - altura / 4} ${128 - rosto} 108Z" fill="${cabelo}"/>`,
      `<path d="M${128 - rosto - 2} 120 Q${128 - rosto} ${108 - altura} 128 ${100 - altura} Q${128 + rosto} ${108 - altura} ${128 + rosto + 2} 120 L${128 + rosto - 8} 100 Q128 82 ${128 - rosto + 8} 100Z" fill="${cabelo}"/>`,
      `<path d="M${128 - rosto} 104 Q128 ${96 - altura} ${128 + rosto} 104 Q128 90 ${128 - rosto} 104Z" fill="${cabelo}"/>`,
      `<path d="M${128 - rosto} 112 Q${128 - rosto + 6} ${100 - altura} 128 ${102 - altura} Q${128 + rosto - 6} ${100 - altura} ${128 + rosto} 112 L${128 + rosto - 14} 96 L128 104 L${128 - rosto + 14} 96Z" fill="${cabelo}"/>`,
      ""
    ][penteado];
    const olho = (x) => `<ellipse cx="${x}" cy="118" rx="7" ry="5" fill="#f4f0e8"/><circle cx="${x}" cy="118" r="3.4" fill="${brilho ? "#ffe680" : corOlhos}"/>${brilho ? `<circle cx="${x}" cy="118" r="9" fill="#ffe680" opacity="0.25"/>` : ""}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">`
      + `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${fundoA}"/><stop offset="1" stop-color="${fundoB}"/></linearGradient></defs>`
      + `<rect width="256" height="256" fill="url(#f)"/>`
      + `<path d="M28 256 Q34 190 100 178 L156 178 Q222 190 228 256Z" fill="${roupa}"/>`
      + `<rect x="${128 - 14}" y="150" width="28" height="36" fill="${pele}"/>`
      + formas.join("") + cabeloTras
      + `<ellipse cx="128" cy="116" rx="${rosto - 6}" ry="${altura - 6}" fill="${pele}"/>`
      + cabeloFrente
      + olho(128 - olhos) + olho(128 + olhos)
      + `<path d="M${128 - 12} 146 Q128 ${152 + Math.floor(rng() * 6)} ${128 + 12} 146" stroke="#5a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`
      + `<path d="M${128 - 3} 126 L${128 - 6} 138 L${128 + 2} 138" stroke="#00000055" stroke-width="2" fill="none"/>`
      + `</svg>`;
  }

  function dataUrlSvg(texto) {
    const bytes = typeof Buffer !== "undefined" ? Buffer.from(texto, "utf8").toString("base64") : btoa(unescape(encodeURIComponent(texto)));
    return `data:image/svg+xml;base64,${bytes}`;
  }

  // No navegador, converte o SVG em PNG (a sincronização publica retratos como PNG); se falhar, devolve o SVG em data URL.
  async function paraPng(texto, tamanho = 256) {
    const url = dataUrlSvg(texto);
    try {
      const imagem = new Image();
      imagem.src = url;
      await imagem.decode();
      const tela = document.createElement("canvas");
      tela.width = tela.height = tamanho;
      tela.getContext("2d").drawImage(imagem, 0, 0, tamanho, tamanho);
      return tela.toDataURL("image/png");
    } catch {
      return url;
    }
  }

  return { svg, dataUrlSvg, paraPng };
})();

if (typeof module !== "undefined" && module.exports) module.exports = retratoProcedural;
