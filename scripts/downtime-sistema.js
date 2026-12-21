// Sistema de downtime sem DOM: tarefas com tempo, NPCs recrutados, missões e complicações. Os dados vêm de rpg/downtime/*.json.
// Todo tempo é guardado em minutos; o estoque é separado do inventário e não tem dinheiro.
const downtimeSistema = (() => {
  const minutosDia = 1440;
  const statusNpc = ["disponivel", "ocupado", "ferido", "ausente"];
  const statusTarefaAtiva = ["andamento"];
  const statusMissaoAberta = ["oferecida", "aceita", "delegada", "pausada"];

  const inteiro = (v, min = 0) => Math.max(min, Math.trunc(Number(v)) || 0);
  const novoId = (prefixo, lista) => {
    let n = lista.length + 1;
    while (lista.some((x) => x.id === `${prefixo}-${n}`)) n += 1;
    return `${prefixo}-${n}`;
  };
  const escolher = (lista, rng) => lista[Math.min(lista.length - 1, Math.floor(rng() * lista.length))];
  const semAcento = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function minutos(tempo, unidades) {
    const fator = unidades[tempo?.unidade];
    if (!fator || !Number.isFinite(Number(tempo.valor)) || Number(tempo.valor) <= 0) throw new Error("Tempo inválido.");
    return Math.round(Number(tempo.valor) * fator);
  }

  function formatarTempo(total) {
    const m = inteiro(total);
    if (m < 60) return `${m} min`;
    if (m < minutosDia) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
    const d = Math.floor(m / minutosDia);
    const h = Math.floor((m % minutosDia) / 60);
    return d >= 14 && !h ? `${Math.floor(d / 7)} sem${d % 7 ? ` ${d % 7} d` : ""}` : `${d} d${h ? ` ${h} h` : ""}`;
  }

  function formatarCusto(custo, nomes = {}) {
    const itens = Object.entries(custo || {}).filter(([, q]) => q > 0).map(([r, q]) => `${q} ${nomes[r] || r}`);
    return itens.length ? itens.join(", ") : "sem custo";
  }

  function novoEstado(personagem, config = {}) {
    return { versao: 1, personagem: String(personagem || ""), relogioMin: 0, estoque: { ...(config.estoqueInicial || {}) },
      npcs: [], tarefas: [], missoes: [], diario: [], ultimaManutencaoDia: 0 };
  }

  function validarEstado(e) {
    if (!e || e.versao !== 1 || typeof e.personagem !== "string") throw new Error("Estado de downtime inválido.");
    if (!Number.isSafeInteger(e.relogioMin) || e.relogioMin < 0) throw new Error("Relógio inválido.");
    if (!e.estoque || typeof e.estoque !== "object" || Object.values(e.estoque).some((q) => !Number.isSafeInteger(q) || q < 0)) throw new Error("Estoque inválido.");
    for (const lista of ["npcs", "tarefas", "missoes", "diario"]) if (!Array.isArray(e[lista])) throw new Error(`Lista inválida: ${lista}.`);
    for (const n of e.npcs) if (!n.id || !n.nome || !statusNpc.includes(n.status)) throw new Error("NPC inválido.");
    return e;
  }

  function validarAcao(a, config) {
    if (!a || typeof a.id !== "string" || !a.id || typeof a.nome !== "string" || !a.nome.trim()) throw new Error("A ação precisa de id e nome.");
    if (!config.categorias.some((c) => c.id === a.categoria)) throw new Error(`Categoria desconhecida: ${a.categoria}.`);
    if (!config.complexidades[a.complexidade]) throw new Error(`Complexidade desconhecida: ${a.complexidade}.`);
    if (a.tempo) minutos(a.tempo, config.unidades);
    for (const [r, q] of Object.entries(a.custo || {})) if (!Number.isSafeInteger(q) || q < 0 || !r) throw new Error("Custo inválido.");
    if (a.teste && (!config.atributos.includes(a.teste.atributo) || !config.pericias.includes(a.teste.pericia))) throw new Error("O teste combina um atributo e uma perícia da ficha.");
    return a;
  }

  const registrar = (e, texto) => ({ ...e, diario: [...e.diario, { min: e.relogioMin, texto }].slice(-200) });

  // Estoque
  function ajustarEstoque(e, recurso, delta) {
    const atual = e.estoque[recurso] || 0;
    const novo = atual + Math.trunc(delta);
    if (novo < 0) throw new Error(`Estoque insuficiente de ${recurso}: ${atual}.`);
    return { ...e, estoque: { ...e.estoque, [recurso]: novo } };
  }
  const faltas = (e, custo) => Object.entries(custo || {}).filter(([r, q]) => (e.estoque[r] || 0) < q).map(([r, q]) => `${r} (${e.estoque[r] || 0}/${q})`);
  function pagar(e, custo) {
    const f = faltas(e, custo);
    if (f.length) throw new Error(`Estoque insuficiente: ${f.join(", ")}.`);
    let n = e;
    for (const [r, q] of Object.entries(custo || {})) if (q > 0) n = ajustarEstoque(n, r, -q);
    return n;
  }
  function definirEstoque(e, recurso, quantidade) {
    const q = Math.trunc(Number(quantidade));
    if (!recurso || !Number.isSafeInteger(q) || q < 0) throw new Error("Quantidade inválida.");
    return { ...e, estoque: { ...e.estoque, [recurso]: q } };
  }

  // NPCs
  const npcPorId = (e, id) => e.npcs.find((n) => n.id === id);
  function recrutarNpc(e, perfil) {
    const nome = String(perfil?.nome || "").trim();
    if (!nome) throw new Error("O NPC precisa de nome.");
    const npc = { id: novoId("npc", e.npcs), nome, funcao: String(perfil.funcao || "Ajudante"), especialidades: [...(perfil.especialidades || [])].map(semAcento),
      status: statusNpc.includes(perfil.status) ? perfil.status : "disponivel", lealdade: Math.max(0, Math.min(10, inteiro(perfil.lealdade ?? 3))),
      manutencao: { racao: inteiro(perfil.manutencao?.racao ?? 1), periodo: perfil.manutencao?.periodo === "semanas" ? "semanas" : "dias" },
      ocupadoCom: null, ficha: perfil.ficha || null, ...(perfil.mundoId ? { mundoId: String(perfil.mundoId) } : {}), historico: [] };
    return registrar({ ...e, npcs: [...e.npcs, npc] }, `${npc.nome} (${npc.funcao}) se juntou ao grupo.`);
  }
  function editarNpc(e, id, campos) {
    const antigo = npcPorId(e, id);
    if (!antigo) throw new Error("NPC não encontrado.");
    const novo = { ...antigo, ...campos, id };
    if (!statusNpc.includes(novo.status)) throw new Error("Status inválido.");
    novo.lealdade = Math.max(0, Math.min(10, inteiro(novo.lealdade)));
    return { ...e, npcs: e.npcs.map((n) => (n.id === id ? novo : n)) };
  }
  function removerNpc(e, id) {
    if (e.tarefas.some((t) => t.executor === id && t.status === "andamento")) throw new Error("O NPC está em uma tarefa em andamento.");
    return { ...e, npcs: e.npcs.filter((n) => n.id !== id) };
  }
  const mudarLealdade = (e, id, delta) => {
    const n = npcPorId(e, id);
    return n && delta ? editarNpc(e, id, { lealdade: n.lealdade + delta }) : e;
  };
  const livre = (n) => n.status === "disponivel";

  // NPCs recrutados que vieram do mundo vivo somem do grupo quando morrem lá.
  function sincronizarMundo(e, mundo) {
    let n = e;
    for (const npc of e.npcs.filter((x) => x.mundoId && x.status !== "ausente")) {
      const vivo = mundo?.npcs?.find((x) => x.id === npc.mundoId);
      if (!vivo || vivo.vivo) continue;
      n = { ...n, tarefas: n.tarefas.map((t) => (t.status === "andamento" && (t.executor === npc.id || t.auxiliares.includes(npc.id)) ? { ...t, status: "cancelada" } : t)) };
      n = editarNpc(n, npc.id, { status: "ausente", ocupadoCom: null });
      n = registrar(n, `${npc.nome} morreu no mundo e não volta mais.`);
    }
    return n;
  }

  // Tarefas
  function acaoLivre(dados, config) {
    const base = config.complexidades[dados.complexidade];
    if (!base) throw new Error("Escolha a complexidade.");
    const nome = String(dados.nome || "").trim();
    if (!nome) throw new Error("Descreva o que o personagem vai fazer.");
    const acao = { id: "livre", nome, categoria: "livre", complexidade: dados.complexidade, custo: dados.custo || {}, origem: "jogador",
      ...(dados.tempo ? { tempo: dados.tempo } : {}), ...(dados.teste ? { teste: dados.teste } : {}),
      efeito: { texto: String(dados.efeito || "") }, ...(dados.recompensas ? { recompensas: dados.recompensas } : {}), ...(dados.risco ? { risco: dados.risco } : {}) };
    if (dados.categoria && config.categorias.some((c) => c.id === dados.categoria)) acao.categoria = dados.categoria;
    if (acao.tempo) minutos(acao.tempo, config.unidades);
    if (acao.teste && (!config.atributos.includes(acao.teste.atributo) || !config.pericias.includes(acao.teste.pericia))) throw new Error("O teste combina um atributo e uma perícia da ficha.");
    return acao;
  }

  // Salva uma ação livre no catálogo com um id único derivado do nome.
  function salvarNoCatalogo(catalogo, acao, config) {
    const base = semAcento(acao.nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "acao";
    let id = base;
    for (let n = 2; catalogo.some((a) => a.id === id); n += 1) id = `${base}-${n}`;
    const nova = { ...acao, id };
    validarAcao(nova, config);
    return { catalogo: [...catalogo, nova], acao: nova };
  }

  function exigenciaAtendida(e, acao, executor) {
    const esp = acao.exige?.especialidade ? semAcento(acao.exige.especialidade) : "";
    if (!esp) return true;
    const min = acao.exige.minLealdade || 0;
    const candidatos = executor === "jogador" ? e.npcs.filter((n) => n.status !== "ausente") : [npcPorId(e, executor)];
    return candidatos.some((n) => n && n.especialidades.includes(esp) && n.lealdade >= min);
  }

  // Cada auxiliar reduz o tempo: 25% se tem a especialidade da perícia da ação, 10% caso contrário (limite de 50%).
  function duracao(e, acao, executor, auxiliares, config) {
    const base = acao.tempo ? minutos(acao.tempo, config.unidades) : minutos(config.complexidades[acao.complexidade].tempo, config.unidades);
    const pericia = acao.teste ? semAcento(acao.teste.pericia) : "";
    const ajudantes = [...auxiliares.map((id) => npcPorId(e, id)), ...(executor === "jogador" ? [] : [npcPorId(e, executor)])].filter(Boolean);
    const reducao = Math.min(0.5, ajudantes.reduce((s, n) => s + (pericia && n.especialidades.includes(pericia) ? 0.25 : 0.1), 0) * (executor === "jogador" ? 1 : 0.5));
    return Math.max(1, Math.round(base * (1 - reducao)));
  }

  function iniciarTarefa(e, acao, { executor = "jogador", auxiliares = [], missao = null, custoPago = false, rituaisLiberados = true } = {}, config) {
    validarAcao(acao, config);
    if (acao.exige?.ritual && !rituaisLiberados) throw new Error("Ainda não há rituais: eles só respondem depois que o MONISTA-1 se cria.");
    if (executor !== "jogador") {
      const n = npcPorId(e, executor);
      if (!n) throw new Error("NPC não encontrado.");
      if (!livre(n)) throw new Error(`${n.nome} não está disponível (${n.status}).`);
    }
    for (const id of auxiliares) {
      const n = npcPorId(e, id);
      if (!n || !livre(n) || id === executor) throw new Error("Auxiliar indisponível.");
    }
    if (!exigenciaAtendida(e, acao, executor)) throw new Error(`Exige um NPC com a especialidade "${acao.exige.especialidade}".`);
    let n = custoPago ? e : pagar(e, acao.custo);
    const total = duracao(n, acao, executor, auxiliares, config);
    const etapas = Math.max(1, acao.etapas || config.complexidades[acao.complexidade].etapas || 1);
    const tarefa = { id: novoId("tarefa", n.tarefas), acao: acao.id || null, nome: acao.nome, categoria: acao.categoria, complexidade: acao.complexidade, executor, auxiliares: [...auxiliares],
      etapas, etapa: 1, minutosGastos: 0, minutosTotais: total, teste: acao.teste || null, efeito: acao.efeito || null, recompensas: acao.recompensas || null, risco: acao.risco || null,
      custo: acao.custo || {}, missao, status: "andamento" };
    n = { ...n, tarefas: [...n.tarefas, tarefa] };
    for (const id of [executor, ...auxiliares]) if (id !== "jogador") n = editarNpc(n, id, { status: "ocupado", ocupadoCom: tarefa.id });
    return registrar(n, `${executor === "jogador" ? "Você começou" : `${npcPorId(n, executor).nome} começou`}: ${tarefa.nome} (${formatarTempo(total)}).`);
  }

  function liberarNpcs(e, tarefa) {
    let n = e;
    for (const id of [tarefa.executor, ...tarefa.auxiliares]) {
      const npc = id !== "jogador" && npcPorId(n, id);
      if (npc && npc.ocupadoCom === tarefa.id) n = editarNpc(n, id, { status: npc.status === "ocupado" ? "disponivel" : npc.status, ocupadoCom: null });
    }
    return n;
  }
  const trocarTarefa = (e, id, campos) => ({ ...e, tarefas: e.tarefas.map((t) => (t.id === id ? { ...t, ...campos } : t)) });
  const tarefaPorId = (e, id) => {
    const t = e.tarefas.find((x) => x.id === id);
    if (!t) throw new Error("Tarefa não encontrada.");
    return t;
  };

  // Projetos longos: pausar guarda etapa e tempo gasto; retomar continua dali.
  function pausarTarefa(e, id) {
    const t = tarefaPorId(e, id);
    if (t.status !== "andamento") throw new Error("Só tarefas em andamento podem ser pausadas.");
    return registrar(liberarNpcs(trocarTarefa(e, id, { status: "pausada" }), t), `Pausada: ${t.nome} (etapa ${t.etapa}/${t.etapas}).`);
  }
  function retomarTarefa(e, id) {
    const t = tarefaPorId(e, id);
    if (t.status !== "pausada") throw new Error("A tarefa não está pausada.");
    for (const npcId of [t.executor, ...t.auxiliares]) {
      if (npcId === "jogador") continue;
      const n = npcPorId(e, npcId);
      if (!n || !livre(n)) throw new Error(`${n ? n.nome : "NPC"} não está disponível para retomar.`);
    }
    let n = trocarTarefa(e, id, { status: "andamento" });
    for (const npcId of [t.executor, ...t.auxiliares]) if (npcId !== "jogador") n = editarNpc(n, npcId, { status: "ocupado", ocupadoCom: id });
    return registrar(n, `Retomada: ${t.nome}.`);
  }
  function cancelarTarefa(e, id) {
    const t = tarefaPorId(e, id);
    if (!["andamento", "pausada"].includes(t.status)) throw new Error("A tarefa já terminou.");
    let n = liberarNpcs(trocarTarefa(e, id, { status: "cancelada" }), t);
    if (t.missao) n = { ...n, missoes: n.missoes.map((m) => (m.id === t.missao ? { ...m, status: "aceita", tarefa: null, delegadaA: null } : m)) };
    return registrar(n, `Cancelada: ${t.nome} (o custo não é devolvido).`);
  }

  // Eventos e complicações
  function rolarComplicacao(eventos, tabela, rng, gravidade) {
    const pesos = eventos.gravidade;
    let nivel = gravidade;
    if (!nivel) {
      let r = rng();
      nivel = "leve";
      for (const [g, p] of Object.entries(pesos)) { if (r < p) { nivel = g; break; } r -= p; }
    }
    const lista = (eventos.complicacoes[tabela] || eventos.complicacoes.geral)[nivel] || eventos.complicacoes.geral.leve;
    return { gravidade: nivel, texto: escolher(lista, rng) };
  }

  const NPC_TESTE_BASE = 0.5;
  // Resolve o resultado de uma tarefa. O jogador usa o teste da ficha (atributo + perícia) injetado em `ctx.testar`; NPCs usam lealdade e especialidade.
  function resolver(e, t, ctx) {
    const rng = ctx.rng;
    if (!t.teste) return { sucesso: true, texto: "" };
    if (t.executor === "jogador") {
      const r = ctx.testar ? ctx.testar(t.teste, t) : null;
      if (r) return { sucesso: Boolean(r.sucesso), texto: r.texto || "" };
      const dt = t.teste.dificuldade || ctx.config.complexidades[t.complexidade].dificuldade;
      const d = Math.floor(rng() * 20) + 1;
      return { sucesso: d >= dt - 4, texto: `d20 ${d} (sem ficha) contra DT ${dt}` };
    }
    const npc = npcPorId(e, t.executor);
    const bonus = (npc.especialidades.includes(semAcento(t.teste.pericia)) ? 0.25 : 0) + npc.lealdade * 0.03;
    const chance = Math.min(0.95, NPC_TESTE_BASE + bonus - (ctx.config.complexidades[t.complexidade].dificuldade - 10) * 0.02);
    const sorteio = rng();
    return { sucesso: sorteio < chance, texto: `${npc.nome}: ${Math.round(chance * 100)}% de chance` };
  }

  function aplicarRecompensas(e, rec, saida) {
    let n = e;
    for (const [r, q] of Object.entries(rec?.recursos || {})) n = ajustarEstoque(n, r, q);
    if (rec?.pv) saida.pv = rec.pv === "max" ? "max" : (saida.pv === "max" ? "max" : (saida.pv || 0) + rec.pv);
    if (rec?.pd) saida.pd = rec.pd === "max" ? "max" : (saida.pd === "max" ? "max" : (saida.pd || 0) + rec.pd);
    return n;
  }

  function concluir(e, t, ctx, saida) {
    const r = resolver(e, t, ctx);
    let n = liberarNpcs(e, t);
    const textos = [];
    if (r.sucesso) {
      n = aplicarRecompensas(n, t.recompensas, saida);
      if (t.efeito?.tipo === "recrutar") {
        const nome = escolher(ctx.config.nomes, ctx.rng);
        n = recrutarNpc(n, { ...t.efeito.perfil, nome: `${nome}`, lealdade: 3 });
        textos.push(`${nome} aceitou se juntar ao grupo.`);
      }
      const mundo = t.efeito?.tipo && ctx.mundo?.[t.efeito.tipo];
      if (mundo) { const texto = mundo(t.efeito); if (texto) textos.push(texto); }
      n = trocarTarefa(n, t.id, { status: "concluida", minutosGastos: t.minutosTotais, etapa: t.etapas });
    } else {
      n = trocarTarefa(n, t.id, { status: "falhou" });
    }
    textos.unshift(`${r.sucesso ? "Concluída" : "Falhou"}: ${t.nome}${r.texto ? ` (${r.texto})` : ""}.`);
    if (t.missao) n = encerrarMissaoDaTarefa(n, t, r.sucesso, saida, textos);
    if (ctx.eventos && ctx.complicacoes !== false) {
      const risco = t.risco;
      if ((!r.sucesso && t.risco) || (risco && ctx.rng() < risco.chance)) {
        const c = rolarComplicacao(ctx.eventos, risco.evento || "geral", ctx.rng, r.sucesso ? undefined : "media");
        textos.push(`Complicação (${c.gravidade}): ${c.texto}`);
        saida.complicacoes.push({ tarefa: t.id, ...c });
      }
    }
    for (const texto of textos) { n = registrar(n, texto); saida.ocorrencias.push({ min: n.relogioMin, texto }); }
    return n;
  }

  function encerrarMissaoDaTarefa(e, t, sucesso, saida, textos) {
    const m = e.missoes.find((x) => x.id === t.missao);
    if (!m) return e;
    let n = e;
    if (sucesso) {
      n = { ...n, missoes: n.missoes.map((x) => (x.id === m.id ? { ...x, status: "concluida" } : x)) };
      if (m.origem?.id) n = mudarLealdade(n, m.origem.id, m.recompensas?.lealdade || 0);
      const { lealdade, ...resto } = m.recompensas || {};
      n = aplicarRecompensas(n, resto, saida);
      textos.push(`Missão concluída: ${m.titulo}.`);
    } else {
      n = aplicarConsequencia(n, m);
      n = { ...n, missoes: n.missoes.map((x) => (x.id === m.id ? { ...x, status: "falhou" } : x)) };
      textos.push(`Missão falhou: ${m.titulo}. ${m.consequencia?.texto || ""}`.trim());
    }
    return n;
  }
  function aplicarConsequencia(e, m) {
    let n = e;
    if (m.origem?.id && m.consequencia?.lealdade) n = mudarLealdade(n, m.origem.id, m.consequencia.lealdade);
    for (const [r, q] of Object.entries(m.consequencia?.recursos || {})) n = ajustarEstoque(n, r, -Math.min(q, n.estoque[r] || 0));
    return n;
  }

  // Manutenção dos NPCs a cada dia que passa; sem estoque a lealdade cai.
  function manutencao(e, dias, saida) {
    let n = e;
    for (let i = 0; i < dias; i += 1) {
      const dia = n.ultimaManutencaoDia + 1;
      n = { ...n, ultimaManutencaoDia: dia };
      for (const npc of n.npcs.filter((x) => x.status !== "ausente")) {
        const periodo = npc.manutencao.periodo === "semanas" ? 7 : 1;
        if (dia % periodo) continue;
        const custo = npc.manutencao.racao;
        if ((n.estoque.racao || 0) >= custo) n = custo ? ajustarEstoque(n, "racao", -custo) : n;
        else {
          n = mudarLealdade(n, npc.id, -1);
          saida.ocorrencias.push({ min: n.relogioMin, texto: `Sem ração para ${npc.nome}: a lealdade caiu.` });
        }
      }
    }
    return n;
  }

  function expirarMissoes(e, saida) {
    let n = e;
    for (const m of e.missoes.filter((x) => statusMissaoAberta.includes(x.status) && x.prazoMin != null && n.relogioMin >= x.prazoMin)) {
      const tarefa = m.tarefa && n.tarefas.find((t) => t.id === m.tarefa && ["andamento", "pausada"].includes(t.status));
      if (tarefa) n = liberarNpcs(trocarTarefa(n, tarefa.id, { status: "cancelada" }), tarefa);
      n = aplicarConsequencia(n, m);
      n = { ...n, missoes: n.missoes.map((x) => (x.id === m.id ? { ...x, status: "expirada" } : x)) };
      const texto = `Prazo vencido: ${m.titulo}. ${m.consequencia?.texto || ""}`.trim();
      n = registrar(n, texto);
      saida.ocorrencias.push({ min: n.relogioMin, texto });
    }
    return n;
  }

  // Avança o relógio: todas as tarefas em andamento (do jogador e dos NPCs) rodam em paralelo.
  // ctx: { config, eventos, rng, testar(teste, tarefa) -> { sucesso, texto }, complicacoes }
  function avancar(e, quantidade, ctx) {
    const total = inteiro(quantidade, 1);
    const saida = { pv: 0, pd: 0, ocorrencias: [], complicacoes: [] };
    let n = { ...e, relogioMin: e.relogioMin + total };
    for (const t of e.tarefas.filter((x) => statusTarefaAtiva.includes(x.status))) {
      const gastos = t.minutosGastos + total;
      const etapa = Math.min(t.etapas, Math.floor((gastos / t.minutosTotais) * t.etapas) + 1);
      if (gastos >= t.minutosTotais) n = concluir(trocarTarefa(n, t.id, { minutosGastos: t.minutosTotais }), { ...t, minutosGastos: t.minutosTotais }, { ...ctx, rng: ctx.rng || Math.random }, saida);
      else {
        n = trocarTarefa(n, t.id, { minutosGastos: gastos, etapa });
        if (etapa > t.etapa) {
          const texto = `Etapa ${etapa}/${t.etapas} de ${t.nome}.`;
          n = registrar(n, texto);
          saida.ocorrencias.push({ min: n.relogioMin, texto });
        }
      }
    }
    n = manutencao(n, Math.floor(n.relogioMin / minutosDia) - n.ultimaManutencaoDia, saida);
    n = expirarMissoes(n, saida);
    return { estado: n, ...saida };
  }

  // Tempo restante para a próxima tarefa terminar (útil para "avançar até a conclusão").
  const proximaConclusao = (e) => {
    const restantes = e.tarefas.filter((t) => t.status === "andamento").map((t) => t.minutosTotais - t.minutosGastos);
    return restantes.length ? Math.min(...restantes) : 0;
  };

  // Interações com NPCs: alteram lealdade e podem gerar missões.
  function interagir(e, npcId, tipoId, ctx) {
    const config = ctx.config;
    const tipo = config.interacoes.find((i) => i.id === tipoId);
    const npc = npcPorId(e, npcId);
    if (!tipo) throw new Error("Interação desconhecida.");
    if (!npc) throw new Error("NPC não encontrado.");
    if (npc.status === "ausente") throw new Error(`${npc.nome} está ausente.`);
    const rng = ctx.rng || Math.random;
    const tempo = minutos(tipo.tempo, config.unidades);
    const t = { teste: tipo.teste, executor: "jogador", complexidade: "simples", nome: tipo.nome };
    const r = resolver(e, t, { ...ctx, rng, config });
    let n = e;
    const delta = r.sucesso ? tipo.lealdade.sucesso : tipo.lealdade.falha;
    n = mudarLealdade(n, npcId, delta);
    n = editarNpc(n, npcId, { historico: [...npcPorId(n, npcId).historico, { min: n.relogioMin, tipo: tipo.id, sucesso: r.sucesso }].slice(-20) });
    let texto = `${tipo.nome} com ${npc.nome}: ${r.sucesso ? "deu certo" : "não deu certo"}${r.texto ? ` (${r.texto})` : ""}; lealdade ${delta >= 0 ? "+" : ""}${delta}.`;
    let missao = null;
    if (r.sucesso && ctx.eventos && rng() < tipo.chanceMissao) {
      const modelos = ctx.eventos.missoes.filter((m) => !m.tipos || m.tipos.includes(tipo.id));
      if (modelos.length) {
        const gerado = missaoDeModelo(n, escolher(modelos, rng), npc, config);
        n = gerado;
        missao = n.missoes[n.missoes.length - 1];
        texto += ` ${npc.nome} propõe: ${missao.titulo}.`;
      }
    } else if (!r.sucesso && ctx.eventos && ctx.complicacoes !== false && rng() < 0.3) {
      const c = rolarComplicacao(ctx.eventos, "social", rng);
      texto += ` Complicação (${c.gravidade}): ${c.texto}`;
    }
    n = registrar(n, texto);
    const adv = avancar(n, tempo, ctx);
    return { ...adv, texto, missao, sucesso: r.sucesso, ocorrencias: [{ min: e.relogioMin, texto }, ...adv.ocorrencias] };
  }

  // Missões
  const preencher = (t, npc) => String(t).replaceAll("{npc}", npc ? npc.nome : "alguém");
  function criarMissao(e, dados, config) {
    const titulo = String(dados.titulo || "").trim();
    if (!titulo) throw new Error("A missão precisa de título.");
    if (!config.complexidades[dados.complexidade]) throw new Error("Complexidade inválida.");
    const prazo = dados.prazoDias ? e.relogioMin + inteiro(dados.prazoDias, 1) * minutosDia : null;
    const m = { id: novoId("missao", e.missoes), origem: dados.origem || { tipo: "jogador", id: null }, titulo, objetivo: String(dados.objetivo || ""),
      prazoMin: prazo, complexidade: dados.complexidade, custo: dados.custo || {}, recompensas: dados.recompensas || {},
      consequencia: dados.consequencia || { lealdade: 0, texto: "" }, teste: dados.teste || null, tempo: dados.tempo || null,
      status: "oferecida", delegadaA: null, tarefa: null };
    return registrar({ ...e, missoes: [...e.missoes, m] }, `Nova missão: ${titulo}.`);
  }
  function missaoDeModelo(e, modelo, npc, config) {
    return criarMissao(e, { origem: { tipo: "npc", id: npc.id }, titulo: preencher(modelo.titulo, npc), objetivo: preencher(modelo.objetivo, npc), complexidade: modelo.complexidade,
      custo: modelo.custo, recompensas: modelo.recompensas, teste: modelo.teste, prazoDias: modelo.prazoDias,
      consequencia: { ...modelo.consequencia, texto: preencher(modelo.consequencia?.texto || "", npc) } }, config);
  }
  const missaoPorId = (e, id) => {
    const m = e.missoes.find((x) => x.id === id);
    if (!m) throw new Error("Missão não encontrada.");
    return m;
  };
  const trocarMissao = (e, id, campos) => ({ ...e, missoes: e.missoes.map((m) => (m.id === id ? { ...m, ...campos } : m)) });
  const acaoDaMissao = (m) => ({ id: m.id, nome: m.titulo, categoria: "livre", complexidade: m.complexidade, custo: m.custo, teste: m.teste || undefined, efeito: { texto: m.objetivo },
    ...(m.tempo ? { tempo: m.tempo } : {}) });

  function aceitarMissao(e, id, config, executor = "jogador") {
    const m = missaoPorId(e, id);
    if (m.status !== "oferecida") throw new Error("A missão não está disponível para aceitar.");
    const n = iniciarTarefa(e, acaoDaMissao(m), { executor, missao: id }, config);
    const tarefa = n.tarefas[n.tarefas.length - 1];
    return trocarMissao(n, id, { status: executor === "jogador" ? "aceita" : "delegada", delegadaA: executor === "jogador" ? null : executor, tarefa: tarefa.id });
  }
  const delegarMissao = (e, id, npcId, config) => {
    if (!npcId || npcId === "jogador") throw new Error("Escolha um NPC.");
    return aceitarMissao(e, id, config, npcId);
  };
  function pausarMissao(e, id) {
    const m = missaoPorId(e, id);
    if (!m.tarefa) throw new Error("Aceite a missão antes de pausar.");
    return trocarMissao(pausarTarefa(e, m.tarefa), id, { status: "pausada" });
  }
  function retomarMissao(e, id) {
    const m = missaoPorId(e, id);
    if (m.status !== "pausada") throw new Error("A missão não está pausada.");
    const n = retomarTarefa(e, m.tarefa);
    return trocarMissao(n, id, { status: m.delegadaA ? "delegada" : "aceita" });
  }
  function recusarMissao(e, id) {
    const m = missaoPorId(e, id);
    if (!["oferecida", "aceita", "pausada"].includes(m.status)) throw new Error("A missão não pode ser recusada agora.");
    let n = m.tarefa ? liberarNpcs(trocarTarefa(e, m.tarefa, { status: "cancelada" }), tarefaPorId(e, m.tarefa)) : e;
    n = aplicarConsequencia(n, m);
    return registrar(trocarMissao(n, id, { status: "recusada" }), `Missão recusada: ${m.titulo}. ${m.consequencia?.texto || ""}`.trim());
  }
  // Conclusão manual (o jogador narra o resultado): paga as recompensas sem testar.
  function concluirMissao(e, id) {
    const m = missaoPorId(e, id);
    if (!statusMissaoAberta.includes(m.status)) throw new Error("A missão já terminou.");
    const saida = { pv: 0, pd: 0, ocorrencias: [], complicacoes: [] };
    let n = m.tarefa ? liberarNpcs(trocarTarefa(e, m.tarefa, { status: "concluida" }), tarefaPorId(e, m.tarefa)) : e;
    n = encerrarMissaoDaTarefa(n, { missao: id }, true, saida, []);
    return { estado: registrar(n, `Missão concluída: ${m.titulo}.`), pv: saida.pv, pd: saida.pd };
  }

  return { minutosDia, statusNpc, minutos, formatarTempo, formatarCusto, novoEstado, validarEstado, validarAcao, ajustarEstoque, definirEstoque, faltas, pagar,
    recrutarNpc, editarNpc, removerNpc, sincronizarMundo, acaoLivre, salvarNoCatalogo, duracao, iniciarTarefa, pausarTarefa, retomarTarefa, cancelarTarefa, avancar, proximaConclusao,
    interagir, criarMissao, aceitarMissao, delegarMissao, pausarMissao, retomarMissao, recusarMissao, concluirMissao, rolarComplicacao, exigenciaAtendida, registrar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = downtimeSistema;
