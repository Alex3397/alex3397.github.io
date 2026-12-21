// Mapa de exploração do modo solo: grade hexagonal com o personagem e os círculos dos rituais lançados fora do combate.
// Hexágonos só de enfeite (mapa e combate): preenchem os vãos das bordas (metades nas laterais e fileiras cortadas em cima e embaixo).
function criarEnfeitesHex({ largura, altura }) {
  const camada = document.createElement("div");
  camada.className = "tu-enfeites";
  camada.setAttribute("aria-hidden", "true");
  for (let y = -1; y <= altura; y++) {
    const impar = y % 2 !== 0 ? 1 : 0;
    const dentro = y >= 0 && y < altura;
    for (let x = -1; x <= largura; x++) {
      if (dentro && x >= 0 && x < largura) continue;
      if (dentro && (impar ? x === largura : x === -1)) continue;
      const h = document.createElement("span");
      h.className = "tu-enfeite";
      h.style.setProperty("--x", String(x));
      h.style.setProperty("--y", String(y));
      h.style.setProperty("--impar", String(impar));
      camada.append(h);
    }
  }
  return camada;
}

function criarMapaSolo({ obterEstado, atualizar, aoMover = () => {}, obterMarcadores = () => [], aoMarcador = null, obterJogador = () => null }) {
  const $ = (id) => document.getElementById(id);
  const pasta = "../rpg/imagens/rituais/otimizados/";

  function hexagono(estado, x, y, posicao, marcas) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "combate-hex";
    const aqui = marcas.filter((m) => m.x === x && m.y === y);
    const jogador = posicao.x === x && posicao.y === y;
    if (jogador) { b.classList.add("combate-jogador"); b.textContent = "★"; }
    if (aqui.length) {
      b.classList.add("mapa-ritual");
      b.style.setProperty("--ritual-mapa", `url("${pasta}ritual-${String(aqui.at(-1).imagem).padStart(2, "0")}.webp")`);
    }
    const nomes = aqui.map((m) => m.nome).join(", ");
    b.title = nomes ? `Círculo: ${nomes}` : "";
    b.setAttribute("aria-label", `Hexágono ${x + 1},${y + 1}${jogador ? ", personagem" : ""}${nomes ? `, círculo de ritual: ${nomes}` : ""}`);
    b.addEventListener("click", () => { atualizar(solo.moverNoMapa(obterEstado(), x, y)); aoMover(); });
    return b;
  }

  // Marcadores clicáveis (inimigos, NPCs, loot, perigos, círculos e itens do chão) sobre a grade; a posição segue a geometria dos hexágonos.
  function camadaMarcadores() {
    const camada = document.createElement("div");
    camada.className = "tu-camada";
    for (const m of obterMarcadores()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tu-marcador tu-marcador-${m.tipo}`;
      b.style.setProperty("--x", String(m.x));
      b.style.setProperty("--y", String(m.y));
      b.style.setProperty("--impar", String(m.y % 2));
      b.setAttribute("aria-label", `${m.rotulo}. Toque para ver as ações.`);
      const icone = document.createElement("span");
      icone.className = "tu-icone";
      if (m.miniatura) {
        const img = document.createElement("img");
        img.className = "tu-mini";
        img.src = m.miniatura;
        img.alt = "";
        img.draggable = false;
        icone.classList.add("tu-icone-mini");
        icone.append(img);
      } else icone.textContent = m.icone;
      const rotulo = document.createElement("span");
      rotulo.className = "tu-rotulo";
      rotulo.textContent = m.rotulo;
      b.append(icone, rotulo);
      b.addEventListener("click", () => aoMarcador?.(m, b));
      camada.append(b);
    }
    return camada;
  }

  function marcadorDoJogador(posicao) {
    const url = obterJogador();
    if (!url) return null;
    const b = document.createElement("span");
    b.className = "tu-jogador";
    b.style.setProperty("--x", String(posicao.x));
    b.style.setProperty("--y", String(posicao.y));
    b.style.setProperty("--impar", String(posicao.y % 2));
    const img = document.createElement("img");
    img.className = "tu-mini";
    img.src = url;
    img.alt = "";
    img.draggable = false;
    b.append(img);
    return b;
  }

  function desenhar() {
    const estado = obterEstado();
    const posicao = solo.posicaoNoMapa(estado);
    const marcas = solo.marcasDoLocal(estado);
    const linhas = [];
    for (let y = 0; y < solo.mapa.altura; y++) {
      const linha = document.createElement("div");
      linha.className = `combate-linha${y % 2 ? " combate-impar" : ""}`;
      for (let x = 0; x < solo.mapa.largura; x++) linha.append(hexagono(estado, x, y, posicao, marcas));
      linhas.push(linha);
    }
    const camada = camadaMarcadores();
    const eu = marcadorDoJogador(posicao);
    if (eu) camada.prepend(eu);
    $("mapa-grade").replaceChildren(...linhas, criarEnfeitesHex(solo.mapa), camada);
    $("mapa-info").textContent = `Hexágono ${posicao.x + 1},${posicao.y + 1}${estado.local ? ` · ${estado.local}` : ""} · ${marcas.length} círculo(s) no chão.`;
  }

  return { desenhar };
}
