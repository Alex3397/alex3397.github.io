// Mapa de exploração do modo solo: grade hexagonal com o personagem e os círculos dos rituais lançados fora do combate.
function criarMapaSolo({ obterEstado, atualizar, aoMover = () => {} }) {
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
    $("mapa-grade").replaceChildren(...linhas);
    $("mapa-info").textContent = `Hexágono ${posicao.x + 1},${posicao.y + 1}${estado.local ? ` · ${estado.local}` : ""} · ${marcas.length} círculo(s) no chão.`;
  }

  return { desenhar };
}
