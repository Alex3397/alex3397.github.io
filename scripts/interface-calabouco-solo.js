// Painel do calabouço aberto no mapa: grade de salas com névoa, resolver/enfrentar a sala atual e sair.
const interfaceCalaboucoSolo = (() => {
  function criar({ $, obterEstado, atualizar, aviso, aoEnfrentar, aoMover = () => {}, aoSair = async () => {} }) {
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
        b.textContent = s.visitada ? `${s.n}${s.n === c.atual ? " ★" : ""}` : trancada ? "🔒" : "?";
        b.title = s.visitada ? `Sala ${s.n}: ${calaboucoSolo.rotulo(s)}` : "Sala não explorada";
        b.addEventListener("click", () => tente(() => {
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
    $("calabouco-resolver").addEventListener("click", () => tente(() => atualizar(calaboucoSolo.resolver(obterEstado()))));
    $("calabouco-sair").addEventListener("click", () => tente(() => {
      const r = calaboucoSolo.sair(obterEstado());
      atualizar(r.estado);
      aoSair(r.itens);
    }));
    return { desenhar };
  }
  return { criar };
})();
