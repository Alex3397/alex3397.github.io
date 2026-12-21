// Painel do calabouço aberto no mapa: grade de salas com névoa, resolver/enfrentar a sala atual e sair.
const interfaceCalaboucoSolo = (() => {
  const cores = { entrada: "#3d6b4f", combate: "#8a3b3b", chefe: "#b0262e", armadilha: "#a8742a", enigma: "#4f5f9c", tesouro: "#b59a2e", descanso: "#3b7a86", sonho: "#7a4f9c", vazia: "#555a6b" };

  // Desenha o mapa das salas visitadas (e das vizinhas ainda na névoa) em um canvas.
  function desenharMapa(canvas, c, celula = 64) {
    const mapa = calaboucoSolo.mapaVisitado(c);
    const minX = Math.min(...mapa.salas.map((s) => s.x)), minY = Math.min(...mapa.salas.map((s) => s.y));
    const largura = Math.max(...mapa.salas.map((s) => s.x)) - minX + 1, altura = Math.max(...mapa.salas.map((s) => s.y)) - minY + 1;
    const margem = 24, topo = 48;
    canvas.width = largura * celula + margem * 2;
    canvas.height = altura * celula + margem * 2 + topo;
    const g = canvas.getContext("2d");
    g.fillStyle = "#0b0d1a";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#e8e8f0";
    g.font = "bold 16px sans-serif";
    g.fillText(c.nome, margem, 24);
    g.font = "12px sans-serif";
    g.fillText(`${mapa.visitadas}/${mapa.total} salas visitadas${c.concluido ? " · concluído" : ""}`, margem, 42);
    const centro = (s) => [margem + (s.x - minX) * celula + celula / 2, margem + topo + (s.y - minY) * celula + celula / 2];
    const porN = new Map(mapa.salas.map((s) => [s.n, s]));
    g.lineWidth = 3;
    for (const l of mapa.ligacoes) {
      const [x1, y1] = centro(porN.get(l.de)), [x2, y2] = centro(porN.get(l.para));
      g.strokeStyle = l.trancada ? "#c9a227" : "#8a8fa8";
      g.setLineDash(l.trancada ? [6, 4] : []);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    g.setLineDash([]);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const s of mapa.salas) {
      const [x, y] = centro(s), lado = celula - 16;
      g.fillStyle = s.visitada ? (cores[s.tipo] || cores.vazia) : "#1c2033";
      g.fillRect(x - lado / 2, y - lado / 2, lado, lado);
      g.lineWidth = s.atual ? 4 : 2;
      g.strokeStyle = s.atual ? "#ffffff" : s.resolvida ? "#6fcf97" : "#8a8fa8";
      g.strokeRect(x - lado / 2, y - lado / 2, lado, lado);
      g.fillStyle = "#fff";
      g.font = "bold 16px sans-serif";
      g.fillText(s.visitada ? `${s.n}${s.atual ? "★" : ""}` : "?", x, y);
    }
    return canvas;
  }

  function criar({ $, obterEstado, atualizar, aviso, aoEnfrentar, aoMover = () => {}, aoSair = async () => {}, aoEscolher = null, icone = null }) {
    const painel = $("painel-calabouco");
    const tente = (fn) => { try { fn(); } catch (erro) { aviso(erro.message); } };

    function desenhar() {
      const estado = obterEstado();
      const c = estado.calabouco;
      painel.hidden = !c;
      if (!c) return;
      const grade = $("calabouco-grade");
      const vis = calaboucoSolo.visiveis(c);
      const maxX = Math.max(...vis.map((s) => s.x)), maxY = Math.max(...vis.map((s) => s.y));
      const minX = Math.min(...vis.map((s) => s.x)), minY = Math.min(...vis.map((s) => s.y));
      grade.style.gridTemplateColumns = `repeat(${maxX - minX + 1}, minmax(2.6rem, 1fr))`;
      const aqui = calaboucoSolo.salaAtual(c);
      grade.replaceChildren(...vis.map((s) => {
        const b = document.createElement("button");
        b.type = "button";
        b.style.gridColumn = String(s.x - minX + 1);
        b.style.gridRow = String(s.y - minY + 1);
        b.className = `calabouco-sala${s.n === c.atual ? " atual" : ""}${s.resolvida ? " resolvida" : ""}${s.visitada ? "" : " nevoa"}`;
        const trancada = aqui.portas.includes(s.n) && calaboucoSolo.trancada(c, aqui.n, s.n);
        b.textContent = icone ? `${icone(s, trancada)}${s.visitada ? ` ${s.n}${s.n === c.atual ? " ★" : ""}` : ""}` : s.visitada ? `${s.n}${s.n === c.atual ? " ★" : ""}` : trancada ? "🔒" : "?";
        b.title = s.visitada ? `Sala ${s.n}: ${calaboucoSolo.rotulo(s)}` : "Sala não explorada";
        b.addEventListener("click", () => tente(() => {
          if (aoEscolher) return aoEscolher(s, b);
          if (s.n === c.atual) return;
          atualizar(calaboucoSolo.mover(obterEstado(), s.n));
          aoMover();
        }));
        return b;
      }));
      $("calabouco-info").textContent = `${calaboucoSolo.resumo(c)}\n${calaboucoSolo.rotulo(aqui)}: ${aqui.texto}`;
      const combate = ["combate", "chefe"].includes(aqui.tipo) && !aqui.resolvida;
      $("calabouco-enfrentar").hidden = !combate;
      $("calabouco-enfrentar").disabled = Boolean(estado.combate) || !estado.personagem;
      $("calabouco-resolver").hidden = aqui.resolvida || combate;
      $("calabouco-resolver").textContent = aqui.tipo === "armadilha" || aqui.tipo === "enigma" ? "Superei o desafio" : "Concluir sala";
      $("calabouco-sair").disabled = aqui.n !== 1 && !c.concluido;
    }

    $("calabouco-enfrentar").addEventListener("click", () => tente(() => aoEnfrentar(calaboucoSolo.salaAtual(obterEstado().calabouco))));
    $("calabouco-exportar").addEventListener("click", () => tente(() => {
      const c = obterEstado().calabouco;
      if (!c) return;
      const canvas = desenharMapa(document.createElement("canvas"), c);
      canvas.toBlob((blob) => {
        if (!blob) return aviso("Não foi possível gerar a imagem do mapa.");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `mapa-${c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "calabouco"}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        aviso("Mapa exportado como imagem.");
      }, "image/png");
    }));
    $("calabouco-resolver").addEventListener("click", () => tente(() => atualizar(calaboucoSolo.resolver(obterEstado()))));
    $("calabouco-sair").addEventListener("click", () => tente(() => {
      const r = calaboucoSolo.sair(obterEstado());
      atualizar(r.estado);
      aoSair(r.itens);
    }));
    return { desenhar };
  }
  return { criar, desenharMapa };
})();
