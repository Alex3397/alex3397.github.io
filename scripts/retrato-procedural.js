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

  const especies = ["humano", "humano", "humano", "orelhudo", "escamoso", "luminoso"];
  const acessoriosLista = ["nenhum", "nenhum", "oculos", "chapeu", "brincos", "tapa-olho", "cicatriz", "barba", "faixa"];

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
    // Variações extras vêm de um segundo gerador, para os retratos antigos continuarem iguais.
    const extra = criarRng((Number(semente) ^ 0x9e3779b9) >>> 0);
    const especie = especies.includes(opcoes.especie) ? opcoes.especie : escolher(extra, especies);
    const acessorio = acessoriosLista.includes(opcoes.acessorio) ? opcoes.acessorio : escolher(extra, acessoriosLista);
    const estiloRoupa = Math.floor(extra() * 4);
    const corAcessorio = cor(escolher(extra, ["#2c2c34", "#8a2a2a", "#d8c070", "#3a5a8a", "#5a8a4a"]));
    const formas = [];
    if (opcoes.nhp) formas.push(`<circle cx="128" cy="112" r="${altura + 34}" fill="none" stroke="#e8d27a" stroke-width="3" opacity="0.8"/><circle cx="128" cy="112" r="${altura + 48}" fill="none" stroke="#e8d27a" stroke-width="1.5" opacity="0.45"/>`);
    if (chifres) formas.push(`<path d="M${128 - rosto + 6} 92 Q${128 - rosto - 14} 40 ${128 - rosto + 12} 28 Q${128 - rosto + 8} 62 ${128 - rosto + 22} 82Z" fill="#d8d0b8"/><path d="M${128 + rosto - 6} 92 Q${128 + rosto + 14} 40 ${128 + rosto - 12} 28 Q${128 + rosto - 8} 62 ${128 + rosto - 22} 82Z" fill="#d8d0b8"/>`);
    if (folhas) formas.push(`<g fill="#4f9a4a"><ellipse cx="${128 - rosto + 4}" cy="104" rx="14" ry="6" transform="rotate(-30 ${128 - rosto + 4} 104)"/><ellipse cx="${128 + rosto - 4}" cy="100" rx="14" ry="6" transform="rotate(30 ${128 + rosto - 4} 100)"/></g>`);
    const orelhas = especie === "orelhudo"
      ? `<path d="M${128 - rosto + 8} 110 L${128 - rosto - 22} 84 L${128 - rosto + 6} 126Z" fill="${pele}"/><path d="M${128 + rosto - 8} 110 L${128 + rosto + 22} 84 L${128 + rosto - 6} 126Z" fill="${pele}"/>`
      : `<ellipse cx="${128 - rosto + 6}" cy="120" rx="6" ry="10" fill="${pele}"/><ellipse cx="${128 + rosto - 6}" cy="120" rx="6" ry="10" fill="${pele}"/>`;
    const escamas = especie === "escamoso"
      ? `<g fill="#00000022">${Array.from({ length: 14 }, (_, i) => `<circle cx="${128 - 40 + (i % 5) * 20}" cy="${96 + Math.floor(i / 5) * 18}" r="5"/>`).join("")}</g>` : "";
    const luminoso = especie === "luminoso"
      ? `<g stroke="#8af0ff" stroke-width="2" fill="none" opacity="0.85"><path d="M${128 - 30} 96 Q128 80 ${128 + 30} 96"/><path d="M128 100 L128 140"/></g>` : "";
    const roupaDetalhe = [
      `<path d="M100 178 L128 214 L156 178Z" fill="#00000033"/>`,
      `<rect x="124" y="178" width="8" height="78" fill="#00000033"/>`,
      `<path d="M88 184 Q128 224 168 184 L172 200 Q128 244 84 200Z" fill="#ffffff22"/>`,
      `<circle cx="100" cy="214" r="4" fill="#d8c070"/><circle cx="156" cy="214" r="4" fill="#d8c070"/>`
    ][estiloRoupa];
    const acessorioSvg = {
      nenhum: "",
      oculos: `<g fill="none" stroke="${corAcessorio}" stroke-width="3"><circle cx="${128 - olhos}" cy="118" r="11"/><circle cx="${128 + olhos}" cy="118" r="11"/><path d="M${128 - olhos + 11} 118 L${128 + olhos - 11} 118"/></g>`,
      chapeu: `<path d="M${128 - rosto - 14} 84 L${128 + rosto + 14} 84 L${128 + rosto - 6} 70 Q128 ${34 - altura / 6} ${128 - rosto + 6} 70Z" fill="${corAcessorio}"/>`,
      brincos: `<circle cx="${128 - rosto + 4}" cy="136" r="4" fill="${corAcessorio}"/><circle cx="${128 + rosto - 4}" cy="136" r="4" fill="${corAcessorio}"/>`,
      "tapa-olho": `<ellipse cx="${128 + olhos}" cy="118" rx="10" ry="8" fill="${corAcessorio}"/><path d="M${128 - rosto + 8} 96 L${128 + olhos} 112" stroke="${corAcessorio}" stroke-width="3"/>`,
      cicatriz: `<path d="M${128 + olhos - 6} 98 L${128 + olhos + 10} 138" stroke="#8a2a2a" stroke-width="3" opacity="0.75"/>`,
      barba: `<path d="M${128 - 30} 142 Q128 ${196 - altura / 4} ${128 + 30} 142 Q128 150 ${128 - 30} 142Z" fill="${cabelo}"/>`,
      faixa: `<rect x="${128 - rosto + 4}" y="88" width="${(rosto - 4) * 2}" height="8" rx="3" fill="${corAcessorio}"/>`
    }[acessorio];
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
      + roupaDetalhe + formas.join("") + cabeloTras + orelhas
      + `<ellipse cx="128" cy="116" rx="${rosto - 6}" ry="${altura - 6}" fill="${pele}"/>` + escamas + luminoso
      + cabeloFrente
      + olho(128 - olhos) + olho(128 + olhos)
      + `<path d="M${128 - 12} 146 Q128 ${152 + Math.floor(rng() * 6)} ${128 + 12} 146" stroke="#5a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`
      + `<path d="M${128 - 3} 126 L${128 - 6} 138 L${128 + 2} 138" stroke="#00000055" stroke-width="2" fill="none"/>`
      + acessorioSvg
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
