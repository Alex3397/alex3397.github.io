// Calendário do downtime: junta prazos de missões, conclusão de tarefas e manutenção dos NPCs numa linha do tempo ordenada.
// Só lê o estado do downtime (`downtime-sistema.js`); não altera nada.
const calendarioDowntime = (() => {
  const minutosDia = 1440;
  const urgenteAte = minutosDia;

  const posicao = (min) => ({ dia: Math.floor(min / minutosDia), hora: Math.floor((min % minutosDia) / 60) });

  // Itens: { tipo: "prazo" | "tarefa" | "manutencao", min, dia, hora, restaMin, titulo, urgente } e, sem data, tarefas pausadas.
  function montar(estado) {
    const agora = estado.relogioMin;
    const itens = [];
    const semData = [];
    const abertas = ["oferecida", "aceita", "delegada", "pausada"];
    for (const m of estado.missoes.filter((x) => abertas.includes(x.status) && x.prazoMin != null)) {
      const resta = Math.max(0, m.prazoMin - agora);
      itens.push({ tipo: "prazo", id: m.id, min: m.prazoMin, ...posicao(m.prazoMin), restaMin: resta, titulo: m.titulo, status: m.status, urgente: resta <= urgenteAte,
        consequencia: m.consequencia?.texto || "" });
    }
    for (const t of estado.tarefas.filter((x) => ["andamento", "pausada"].includes(x.status))) {
      const resta = Math.max(0, t.minutosTotais - t.minutosGastos);
      if (t.status === "pausada") { semData.push({ tipo: "tarefa", id: t.id, restaMin: resta, titulo: t.nome, status: t.status }); continue; }
      itens.push({ tipo: "tarefa", id: t.id, min: agora + resta, ...posicao(agora + resta), restaMin: resta, titulo: t.nome, status: t.status, urgente: false });
    }
    const mantidos = estado.npcs.filter((n) => n.status !== "ausente");
    if (mantidos.length) {
      const diaSeguinte = estado.ultimaManutencaoDia + 1;
      const min = diaSeguinte * minutosDia;
      const consumo = mantidos.filter((n) => diaSeguinte % (n.manutencao?.periodo === "semanas" ? 7 : 1) === 0).reduce((t, n) => t + (n.manutencao?.racao || 0), 0);
      if (consumo) itens.push({ tipo: "manutencao", id: `dia-${diaSeguinte}`, min: Math.max(agora, min), ...posicao(Math.max(agora, min)), restaMin: Math.max(0, min - agora), titulo: `Ração dos NPCs (${consumo})`, urgente: (estado.estoque.racao || 0) < consumo });
    }
    itens.sort((a, b) => a.min - b.min || a.tipo.localeCompare(b.tipo));
    return { agora: { min: agora, ...posicao(agora) }, itens, semData };
  }

  // Agrupa os itens por dia (do dia atual em diante) para desenhar a agenda.
  function porDia(calendario) {
    const dias = new Map();
    for (const item of calendario.itens) {
      if (!dias.has(item.dia)) dias.set(item.dia, []);
      dias.get(item.dia).push(item);
    }
    return [...dias.entries()].map(([dia, itens]) => ({ dia, itens }));
  }

  return { minutosDia, montar, porDia };
})();

if (typeof module !== "undefined" && module.exports) module.exports = calendarioDowntime;
