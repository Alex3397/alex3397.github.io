// Mapa de exploração do modo solo: grade hexagonal com o personagem e os círculos dos rituais lançados fora do combate.
function criarMapaSolo({ obterEstado, atualizar, aoMover = () => {}, obterMarcadores = () => [], aoMarcador = null }) {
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
      icone.textContent = m.icone;
      const rotulo = document.createElement("span");
      rotulo.className = "tu-rotulo";
      rotulo.textContent = m.rotulo;
      b.append(icone, rotulo);
      b.addEventListener("click", () => aoMarcador?.(m, b));
      camada.append(b);
    }
    return camada;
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
    $("mapa-grade").replaceChildren(...linhas, camadaMarcadores());
    $("mapa-info").textContent = `Hexágono ${posicao.x + 1},${posicao.y + 1}${estado.local ? ` · ${estado.local}` : ""} · ${marcas.length} círculo(s) no chão.`;
  }

  return { desenhar };
}
