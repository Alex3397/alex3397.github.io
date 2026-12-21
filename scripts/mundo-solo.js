const mundoSolo = (() => {
  // Relógio e estado do mundo do modo solo. Tudo é puro e determinístico: o mesmo mundo, os mesmos dias e o mesmo caos dão os mesmos eventos.
  // A duração do ano e das estações é provisória (o Calendário da Lore ainda não define dias por ano); ajuste só aqui.
  const diasPorEstacao = 90;
  const estacoes = ["Primeira estação", "Segunda estação", "Terceira estação", "Quarta estação"];
  const diasPorAno = diasPorEstacao * estacoes.length;
  const diasPorPeriodo = 30;
  const estadosLocalidade = ["florescendo", "estável", "em crise", "em ruínas"];
  const maxLocalidades = 40;
  const maxNhps = 12;
  const maxHistorico = 200;
  const maxDias = 3650;
  const maxNpcs = 60;
  const maxFaccoes = 12;
  const maxAgentes = 6;
  // O personagem começa alguns meses antes de o MONISTA-1 se criar; o intervalo exato ainda não é canon e é ajustável por mundo.
  const diasAteMonista = 120;
  const objetivos = ["prosperar no próprio ofício", "proteger a família", "descobrir a verdade por trás de um segredo", "ganhar influência na facção",
    "vingar uma ofensa antiga", "escapar de uma dívida", "encontrar um lugar melhor para viver", "reunir gente para uma causa"];
  const acoesAgente = ["espalha boatos", "vigia uma rota", "leva algo para um lugar escondido", "recruta mais gente", "prepara um ritual", "sabota um suprimento", "faz uma oferenda"];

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

  const sorteio = (rng, minimo, maximo) => minimo + Math.floor(rng() * (maximo - minimo + 1));
  const campo = (campos, chave) => (campos.find((c) => c.chave === chave)?.texto || "").trim();
  const limitar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));

  function relogio(dia) {
    const d = Math.max(1, Math.trunc(Number(dia)) || 1);
    const indice = d - 1;
    const diaDoAno = indice % diasPorAno;
    return {
      dia: d,
      ano: Math.floor(indice / diasPorAno) + 1,
      diaDoAno: diaDoAno + 1,
      estacao: estacoes[Math.floor(diaDoAno / diasPorEstacao)],
      diaDaEstacao: (diaDoAno % diasPorEstacao) + 1
    };
  }

  function textoRelogio(dia) {
    const r = relogio(dia);
    return `Dia ${r.diaDaEstacao} da ${r.estacao.toLowerCase()}, ano ${r.ano} (dia ${r.dia} do mundo)`;
  }

  const tabelaDe = (tabelas, id) => (tabelas instanceof Map ? tabelas.get(id) : tabelas?.[id]);
  const escolher = (rng, lista) => lista[Math.floor(rng() * lista.length)];
  const nomeLimpo = (texto, padrao) => String(texto || "").replace(/\s*\(.*$/, "").trim() || padrao;

  function criarLocalidade(geradores, tabelas, semente, id, rng) {
    const g = geradores.gerar("localidade", tabelas, { semente });
    return {
      id, nome: campo(g.campos, "nome") || `Localidade ${id}`, assentamento: campo(g.campos, "assentamento"),
      facao: campo(g.campos, "facao"), faccaoId: "", problema: campo(g.campos, "problema"), tradicao: campo(g.campos, "tradicao"),
      populacao: sorteio(rng, 40, 4000), recursos: sorteio(rng, 30, 80), estado: "estável", fundadaNoDia: 1
    };
  }

  function criarNhp(geradores, tabelas, semente, id, dia) {
    const g = geradores.gerar("nhp", tabelas, { semente });
    return {
      id, nome: campo(g.campos, "nome") || `NHP ${id}`, natureza: campo(g.campos, "natureza"), desejo: campo(g.campos, "desejo"),
      servos: campo(g.campos, "servos"), alvo: "universo", progresso: 0, descoberta: false, ciclos: 0, desde: dia, agentes: []
    };
  }

  function criarFaccao(geradores, tabelas, semente, id, rng) {
    const g = geradores.gerar("faccao", tabelas, { semente });
    return {
      id, nome: campo(g.campos, "nome") || `Facção ${id}`, forma: campo(g.campos, "forma"), ideal: campo(g.campos, "ideal"),
      metodo: campo(g.campos, "metodo"), recurso: campo(g.campos, "recurso"), fraqueza: campo(g.campos, "fraqueza"),
      lider: campo(g.campos, "lider"), segredo: campo(g.campos, "segredo"), simbolo: campo(g.campos, "simbolo"),
      forca: sorteio(rng, 30, 70), ativa: true
    };
  }

  function criarNpc(geradores, tabelas, semente, id, { localId = "", dia, idade, rng, importante = false, pais = [], papel }) {
    const g = geradores.gerar("npc", tabelas, { semente });
    return {
      id, nome: nomeLimpo(campo(g.campos, "nome"), `Pessoa ${id}`), papel: papel || campo(g.campos, "papel"), atitude: campo(g.campos, "atitude"),
      segredo: campo(g.campos, "segredo"), segredoRevelado: false, objetivo: escolher(rng, objetivos), progresso: 0,
      localId, nascidoNoDia: dia - idade * diasPorAno, vivo: true, importante, pais, filhos: 0, relacoes: [], servoDe: ""
    };
  }

  const idade = (npc, dia) => Math.max(0, Math.floor((dia - npc.nascidoNoDia) / diasPorAno));

  function novoMundo({ semente, geradores, tabelas, localidades = 10, nhps = 2, npcs = 6, faccoes = 3, diaMonista = diasAteMonista } = {}) {
    if (!geradores || !tabelas) throw new Error("Geradores e tabelas são necessários para criar o mundo.");
    const base = (Number(semente) >>> 0) || 1;
    const rng = criarRng(base);
    const inteiro = (v, min, max) => limitar(Math.trunc(Number(v)) || 0, min, max);
    const mundo = {
      versao: 1, semente: base, dia: 1, proximoId: 1, horas: 0, diaMonista: inteiro(diaMonista, 2, 3650), monista: false, pressagio: false, ultimaIntervencao: {},
      localidades: [], nhps: [], npcs: [], faccoes: [], historico: []
    };
    for (let i = 0; i < inteiro(faccoes, 0, maxFaccoes); i++) mundo.faccoes.push(criarFaccao(geradores, tabelas, base + 4231 * (i + 1), `fac-${mundo.proximoId++}`, rng));
    for (let i = 0; i < inteiro(localidades, 1, maxLocalidades); i++) {
      const l = criarLocalidade(geradores, tabelas, base + 101 * (i + 1), `loc-${mundo.proximoId++}`, rng);
      if (mundo.faccoes.length) {
        const f = mundo.faccoes[i % mundo.faccoes.length];
        l.faccaoId = f.id;
        l.facao = f.nome;
      }
      mundo.localidades.push(l);
    }
    for (let i = 0; i < inteiro(nhps, 0, maxNhps); i++) mundo.nhps.push(criarNhp(geradores, tabelas, base + 7919 * (i + 1), `nhp-${mundo.proximoId++}`, 1));
    for (let i = 0; i < inteiro(npcs, 0, maxNpcs); i++) {
      const local = mundo.localidades[i % mundo.localidades.length];
      const n = criarNpc(geradores, tabelas, base + 3571 * (i + 1), `npc-${mundo.proximoId++}`, { localId: local.id, dia: 1, idade: sorteio(rng, 18, 70), rng, importante: i < 3 });
      mundo.npcs.push(n);
    }
    for (const n of mundo.npcs) {
      const outro = escolher(rng, mundo.npcs.filter((x) => x.id !== n.id));
      if (outro) n.relacoes.push({ com: outro.id, tipo: escolher(rng, ["aliado", "rival", "parente", "devedor"]) });
    }
    return mundo;
  }

  // Aceita mundos salvos antes de NPCs, facções, agentes e do evento do MONISTA-1 existirem.
  function completar(mundo) {
    mundo.horas ??= 0;
    mundo.diaMonista ??= diasAteMonista;
    mundo.monista ??= false;
    mundo.pressagio ??= false;
    mundo.ultimaIntervencao ??= {};
    mundo.reputacao ??= {};
    mundo.ultimaAcaoFaccao ??= {};
    mundo.npcs ??= [];
    mundo.faccoes ??= [];
    for (const n of mundo.nhps) n.agentes ??= [];
    for (const l of mundo.localidades) l.faccaoId ??= "";
    return mundo;
  }

  const idxEstado = (l) => estadosLocalidade.indexOf(l.estado);
  const vivas = (mundo) => mundo.localidades.filter((l) => l.estado !== "em ruínas");

  function mudarEstado(l, passo) {
    const novo = limitar(idxEstado(l) + passo, 0, estadosLocalidade.length - 1);
    if (novo === idxEstado(l)) return false;
    l.estado = estadosLocalidade[novo];
    return true;
  }

  // Um período (30 dias) de vida das localidades; o Fator de Caos (1 a 9) pesa para o lado ruim.
  function periodoLocalidade(l, rng, caos, dia, eventos) {
    if (l.estado === "em ruínas") return;
    const deslocamento = (caos - 5) * 4;
    const dado = sorteio(rng, 1, 100);
    const antes = l.estado;
    if (dado <= 7 + deslocamento) {
      if (mudarEstado(l, 1)) {
        l.populacao = Math.max(0, Math.floor(l.populacao * (l.estado === "em ruínas" ? 0 : 0.7)));
        l.recursos = Math.max(0, l.recursos - 20);
      }
    } else if (dado >= 82 + deslocamento) {
      mudarEstado(l, -1);
      l.populacao = Math.floor(l.populacao * 1.15) + 5;
      l.recursos = Math.min(100, l.recursos + 10);
    } else {
      const variacao = (l.estado === "florescendo" ? 0.04 : l.estado === "estável" ? 0.01 : -0.03);
      l.populacao = Math.max(0, Math.round(l.populacao * (1 + variacao)));
      l.recursos = limitar(l.recursos + sorteio(rng, -4, 4), 0, 100);
    }
    if (l.estado !== antes) {
      const texto = l.estado === "em ruínas"
        ? `${l.nome} virou ruína; ninguém mais vive lá.`
        : `${l.nome} passou de ${antes} para ${l.estado}.`;
      eventos.push({ dia, tipo: "localidade", alvo: l.id, texto, ruina: l.estado === "em ruínas" });
    }
  }

  function fundarLocalidade(mundo, rng, caos, dia, eventos, geradores, tabelas) {
    if (mundo.localidades.length >= maxLocalidades) return;
    const ruinas = mundo.localidades.filter((l) => l.estado === "em ruínas").length;
    const chance = 6 + ruinas * 3 - (caos - 5) * 2;
    if (sorteio(rng, 1, 100) > chance) return;
    const id = `loc-${mundo.proximoId++}`;
    const nova = criarLocalidade(geradores, tabelas, (mundo.semente + dia * 31 + mundo.proximoId) >>> 0, id, rng);
    nova.populacao = sorteio(rng, 20, 200);
    nova.fundadaNoDia = dia;
    mundo.localidades.push(nova);
    eventos.push({ dia, tipo: "fundacao", alvo: id, texto: `Fundaram ${nova.nome}: ${nova.assentamento}` });
  }

  // Toda localidade que vira ruína ganha uma descrição do gerador de ruínas, para o jogador poder explorá-la depois.
  function registrarRuinas(mundo, dia, eventos, geradores, tabelas) {
    for (const l of mundo.localidades.filter((x) => x.estado === "em ruínas" && !x.ruina)) {
      const g = geradores.gerar("ruinas", tabelas, { semente: (mundo.semente + dia * 11 + l.nome.length) >>> 0, andares: 2 });
      l.ruina = `${campo(g.campos, "lugar")} ${campo(g.campos, "origem")} Estado: ${campo(g.campos, "estado")} Segredo: ${campo(g.campos, "segredo")}`.slice(0, 580);
      eventos.push({ dia, tipo: "ruina", alvo: l.id, texto: `As ruínas de ${l.nome} podem ser exploradas: ${campo(g.campos, "segredo")}` });
    }
  }

  // Explorar uma ruína marca a localidade como explorada e devolve a semente do calabouço que a tela abre no mapa.
  function explorarRuina(mundo, idLocal) {
    validar(mundo);
    const base = completar(JSON.parse(JSON.stringify(mundo)));
    const l = base.localidades.find((x) => x.id === idLocal && x.estado === "em ruínas");
    if (!l) throw new Error("Essa localidade não é uma ruína.");
    if (l.explorada) throw new Error("Essas ruínas já foram exploradas.");
    l.explorada = true;
    base.historico = [...base.historico, { dia: base.dia, tipo: "ruina", alvo: l.id, texto: `Você entrou nas ruínas de ${l.nome}.` }].slice(-maxHistorico);
    const semente = (base.semente + [...l.id].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 3)) >>> 0;
    return { mundo: base, nome: l.nome, descricao: l.ruina || "", semente };
  }

  // O MONISTA-1 se cria a si mesmo: o universo sente, criaturas paranormais atacam todas as cidades e só as maiores sobrevivem.
  // Quem estava numa cidade destruída quase sempre morre; os poucos que escapam fogem para uma sobrevivente. Depois, os rituais passam a responder.
  function eventoMonista(mundo, dia, eventos, geradores, tabelas) {
    const rng = criarRng((mundo.semente ^ Math.imul(dia, 97) ^ 0x4d6f6e) >>> 0);
    mundo.monista = true;
    eventos.push({ dia, tipo: "monista", alvo: "", texto: "O MONISTA-1 se cria a si mesmo. O universo inteiro sente; fissuras se abrem e, pela influência das NHPs, os rituais passam a responder." });
    const atingidas = vivas(mundo).sort((x, y) => y.populacao - x.populacao || x.id.localeCompare(y.id));
    const sobreviventes = new Set(atingidas.slice(0, Math.min(atingidas.length, Math.max(sobreviventesMinimos, Math.ceil(atingidas.length / 4)))).map((l) => l.id));
    for (const l of atingidas) {
      const c = geradores.gerar("criatura", tabelas, { semente: (mundo.semente + dia * 13 + l.nome.length * 7) >>> 0 });
      const criatura = (campo(c.campos, "mutacao") || "uma criatura paranormal").toLowerCase();
      if (sobreviventes.has(l.id)) {
        l.estado = "em crise";
        l.populacao = Math.floor(l.populacao * 0.35);
        l.recursos = Math.max(0, l.recursos - 30);
        eventos.push({ dia, tipo: "localidade", alvo: l.id, ruina: false, texto: `Criaturas paranormais atacam ${l.nome} (${criatura}); ela resiste, mas fica em crise.` });
      } else {
        l.estado = "em ruínas";
        l.populacao = 0;
        l.recursos = 0;
        eventos.push({ dia, tipo: "localidade", alvo: l.id, ruina: true, texto: `Criaturas paranormais atacam ${l.nome} (${criatura}); ela é destruída.` });
      }
    }
    const refugios = mundo.localidades.filter((l) => sobreviventes.has(l.id));
    for (const n of mundo.npcs.filter((x) => x.vivo && mundo.localidades.find((l) => l.id === x.localId)?.estado === "em ruínas")) {
      if (!refugios.length || rng() < 0.6) {
        morrerNpc(mundo, n, dia, eventos, "no ataque do MONISTA-1");
      } else {
        n.localId = escolher(rng, refugios).id;
        if (n.importante) eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} escapou do ataque e fugiu para ${mundo.localidades.find((l) => l.id === n.localId).nome}.` });
      }
    }
    eventos.push({ dia, tipo: "monista", alvo: "", texto: `Só ${sobreviventes.size} de ${atingidas.length} localidade(s) sobreviveu ao ataque.` });
  }

  // As NHPs só agem depois do MONISTA-1; a vontade, por padrão, alcança o universo inteiro, não só uma localidade.
  function periodoNhp(mundo, n, rng, caos, dia, eventos, geradores, tabelas) {
    recrutarAgente(mundo, n, rng, dia, geradores, tabelas);
    let ganho = sorteio(rng, 3, 12) + Math.max(0, caos - 5);
    for (const a of [...n.agentes]) {
      const npc = a.tipo === "npc" ? mundo.npcs.find((x) => x.id === a.ref) : null;
      if (a.tipo === "npc" && !npc?.vivo) { n.agentes = n.agentes.filter((x) => x !== a); continue; }
      ganho += sorteio(rng, 1, 4);
      if (rng() < 0.25) {
        const acao = escolher(rng, acoesAgente);
        eventos.push({ dia, tipo: "rumor", alvo: n.id, texto: n.descoberta ? `${a.nome}, a serviço de ${n.nome}, ${acao}.` : `Dizem que ${a.nome} ${acao}, e ninguém sabe a mando de quem.` });
      }
    }
    n.progresso += ganho;
    if (n.progresso < 100) return;
    n.ciclos += 1;
    n.progresso = 0;
    n.descoberta = false;
    const alvos = n.alvo === "universo" ? vivas(mundo) : mundo.localidades.filter((l) => l.id === n.alvo && l.estado !== "em ruínas");
    const atingidas = [];
    for (const l of alvos) {
      if (n.alvo === "universo" && rng() > 0.35) continue;
      if (l.estado === "em crise" && vivas(mundo).length <= sobreviventesMinimos) continue;
      if (mudarEstado(l, 1)) {
        atingidas.push(l.nome);
        if (l.estado === "em ruínas") {
          l.populacao = 0;
          eventos.push({ dia, tipo: "localidade", alvo: l.id, texto: `${l.nome} virou ruína; ninguém mais vive lá.`, ruina: true });
        }
      }
    }
    const alcance = n.alvo === "universo" ? "o universo inteiro" : "uma localidade";
    eventos.push({
      dia, tipo: "nhp", alvo: n.id,
      texto: `A vontade de ${n.nome} (${n.desejo.toLowerCase()}) se cumpre sobre ${alcance}${atingidas.length ? `: ${atingidas.join(", ")} sofre` : ""}.`
    });
    n.desejo = campo(geradores.gerar("nhp", tabelas, { semente: (mundo.semente + dia * 17 + n.ciclos) >>> 0 }).campos, "desejo") || n.desejo;
  }

  // Cada NHP arregimenta agentes: NPCs do mundo ou criaturas, que agem às escondidas entre as cenas.
  function recrutarAgente(mundo, n, rng, dia, geradores, tabelas) {
    if (n.agentes.length >= maxAgentes || rng() > 0.35) return;
    const livres = mundo.npcs.filter((x) => x.vivo && !x.servoDe && idade(x, dia) >= 16);
    if (livres.length && rng() < 0.5) {
      const npc = escolher(rng, livres);
      npc.servoDe = n.id;
      n.agentes.push({ tipo: "npc", ref: npc.id, nome: npc.nome });
    } else {
      const c = geradores.gerar("criatura", tabelas, { semente: (mundo.semente + dia * 29 + n.agentes.length) >>> 0 });
      const nome = campo(c.campos, "mutacao").replace(/\.$/, "") || "Criatura paranormal";
      n.agentes.push({ tipo: "criatura", ref: "", nome: nome.slice(0, 120) });
    }
  }

  function rumorDoPeriodo(mundo, rng, dia, eventos) {
    const candidatas = mundo.nhps.filter((n) => !n.descoberta && n.progresso >= 40);
    if (!candidatas.length || rng() > 0.5) return;
    const n = candidatas[Math.floor(rng() * candidatas.length)];
    n.descoberta = true;
    eventos.push({ dia, tipo: "rumor", alvo: n.id, texto: `Rumor: algo se move por trás de ${n.nome}; ${n.servos.toLowerCase()}.` });
  }

  // A morte de alguém mexe com quem tinha ligação: parentes e aliados perdem o rumo, rivais ganham fôlego e devedores respiram.
  function morrerNpc(mundo, n, dia, eventos, causa = "") {
    n.vivo = false;
    const anos = idade(n, dia);
    const filhos = mundo.npcs.filter((x) => x.vivo && x.pais.includes(n.id)).map((x) => x.nome);
    eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} (${n.papel}) morreu aos ${anos} anos${causa ? ` ${causa}` : ""}${filhos.length ? `; deixa ${filhos.join(", ")}` : ""}.` });
    if (n.servoDe) { const nhp = mundo.nhps.find((x) => x.id === n.servoDe); if (nhp) nhp.agentes = nhp.agentes.filter((a) => a.ref !== n.id); }
    for (const outro of mundo.npcs.filter((x) => x.vivo)) {
      const ligacao = outro.relacoes.find((r) => r.com === n.id) || n.relacoes.find((r) => r.com === outro.id);
      if (!ligacao) continue;
      if (ligacao.tipo === "parente" || ligacao.tipo === "aliado") {
        outro.progresso = 0;
        if (outro.importante) eventos.push({ dia, tipo: "npc", alvo: outro.id, texto: `${outro.nome} sofre a perda de ${n.nome} e abandona o que planejava.` });
      } else if (ligacao.tipo === "rival") {
        outro.progresso = Math.min(99, outro.progresso + 30);
        if (outro.importante) eventos.push({ dia, tipo: "npc", alvo: outro.id, texto: `${outro.nome} soube da morte do rival ${n.nome} e se sente livre para agir.` });
      } else {
        outro.progresso = Math.min(99, outro.progresso + 20);
      }
      reagirAoLuto(outro, n, ligacao.tipo);
    }
    for (const outro of mundo.npcs) outro.relacoes = outro.relacoes.filter((r) => r.com !== n.id);
  }

  // O objetivo de quem perdeu alguém muda com a relação: aliados e parentes passam a honrar a memória, rivais ocupam o espaço deixado.
  // Quem já tem um objetivo de luto não o troca de novo, e o objetivo volta a ser sorteado quando o progresso fecha.
  function reagirAoLuto(outro, morto, tipo) {
    if (outro.objetivo.startsWith("honrar a memória de") || outro.objetivo.startsWith("ocupar o espaço de")) return;
    if (tipo === "parente" || tipo === "aliado") outro.objetivo = `honrar a memória de ${morto.nome}`;
    else if (tipo === "rival") outro.objetivo = `ocupar o espaço de ${morto.nome}`;
  }

  // NPCs vivem entre as cenas: viajam, mudam de papel, avançam objetivos, deixam descendentes, envelhecem e morrem.
  // Só quem importa ou morre vira rumor, para o diário não encher.
  function periodoNpcs(mundo, rng, caos, dia, eventos, geradores, tabelas) {
    const papeis = tabelaDe(tabelas, "npcs")?.colunas?.papel || [];
    for (const n of mundo.npcs.filter((x) => x.vivo)) {
      const anos = idade(n, dia);
      const local = mundo.localidades.find((l) => l.id === n.localId);
      const risco = 0.003 + Math.max(0, anos - 60) * 0.005 + (local?.estado === "em ruínas" ? 0.1 : local?.estado === "em crise" ? 0.02 : 0) + (caos - 5) * 0.002;
      if (rng() < risco) {
        morrerNpc(mundo, n, dia, eventos);
        continue;
      }
      if (n.papel === "Criança" && anos >= 16) n.papel = papeis.length ? escolher(rng, papeis) : "Aprendiz";
      if (anos >= 18 && anos <= 45 && n.filhos < 4 && mundo.npcs.length < maxNpcs && rng() < 0.04) {
        n.filhos += 1;
        const id = `npc-${mundo.proximoId++}`;
        const filho = criarNpc(geradores, tabelas, (mundo.semente + dia * 41 + mundo.proximoId) >>> 0, id, { localId: n.localId, dia, idade: 0, rng, pais: [n.id], papel: "Criança" });
        mundo.npcs.push(filho);
        filho.relacoes.push({ com: n.id, tipo: "parente" });
        if (n.relacoes.length < 6) n.relacoes.push({ com: filho.id, tipo: "parente" });
        if (n.importante) eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} teve um filho: ${filho.nome}.` });
      }
      const destinos = mundo.localidades.filter((l) => l.estado !== "em ruínas" && l.id !== n.localId);
      if (destinos.length && (local?.estado === "em ruínas" || rng() < 0.08)) {
        const destino = escolher(rng, destinos);
        if (n.importante) eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} viaja ${local ? `de ${local.nome} ` : ""}para ${destino.nome}.` });
        n.localId = destino.id;
      }
      if (anos >= 16 && papeis.length && rng() < 0.04) {
        const antigo = n.papel;
        n.papel = escolher(rng, papeis);
        if (n.importante) eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} deixou de ser ${antigo.toLowerCase()} e agora é ${n.papel.toLowerCase()}.` });
      }
      n.progresso += sorteio(rng, 2, 10);
      if (n.progresso >= 100) {
        if (n.importante) eventos.push({ dia, tipo: "npc", alvo: n.id, texto: `${n.nome} alcançou um objetivo: ${n.objetivo}.` });
        n.progresso = 0;
        n.objetivo = escolher(rng, objetivos);
      }
      if (!n.segredoRevelado && n.importante && rng() < 0.02) {
        n.segredoRevelado = true;
        eventos.push({ dia, tipo: "rumor", alvo: n.id, texto: `O segredo de ${n.nome} vem à tona: ${n.segredo}` });
      }
    }
  }

  // Facções crescem, disputam e tomam localidades umas das outras, ou se dissolvem.
  function periodoFaccoes(mundo, rng, caos, dia, eventos) {
    const ativas = () => mundo.faccoes.filter((f) => f.ativa);
    for (const f of ativas()) {
      f.forca = limitar(f.forca + sorteio(rng, -6, 6) - (caos - 5), 0, 100);
      const outras = ativas().filter((o) => o.id !== f.id);
      if (outras.length && rng() < 0.2) {
        const rival = escolher(rng, outras);
        const [vencedora, perdedora] = f.forca >= rival.forca ? [f, rival] : [rival, f];
        vencedora.forca = Math.min(100, vencedora.forca + 8);
        perdedora.forca = Math.max(0, perdedora.forca - 8);
        const alvo = mundo.localidades.find((l) => l.faccaoId === perdedora.id && l.estado !== "em ruínas");
        if (alvo && vencedora.forca - perdedora.forca > 15 && rng() < 0.4) {
          alvo.faccaoId = vencedora.id;
          alvo.facao = vencedora.nome;
          eventos.push({ dia, tipo: "faccao", alvo: vencedora.id, texto: `${vencedora.nome} tomou ${alvo.nome} de ${perdedora.nome}.` });
        } else {
          eventos.push({ dia, tipo: "faccao", alvo: vencedora.id, texto: `${vencedora.nome} e ${perdedora.nome} se enfrentaram; ${perdedora.nome} saiu enfraquecida.` });
        }
      }
    }
    for (const f of ativas().filter((x) => x.forca <= 0)) {
      f.ativa = false;
      eventos.push({ dia, tipo: "faccao", alvo: f.id, texto: `${f.nome} se dissolveu.` });
    }
  }

  // Passa dias no mundo. Cada período fechado roda uma vez, mesmo que as chamadas sejam quebradas em passos menores.
  function avancar(mundo, dias, { caos = 5, geradores, tabelas } = {}) {
    validar(mundo);
    const total = Math.trunc(Number(dias));
    if (!Number.isSafeInteger(total) || total < 1 || total > maxDias) throw new Error(`Os dias devem ser inteiros entre 1 e ${maxDias}.`);
    const fator = limitar(Math.trunc(Number(caos)) || 5, 1, 9);
    if (!geradores || !tabelas) throw new Error("Geradores e tabelas são necessários para avançar o mundo.");
    const novo = completar(JSON.parse(JSON.stringify(mundo)));
    const eventos = [];
    for (let i = 0; i < total; i++) {
      novo.dia += 1;
      if (!novo.monista && novo.dia >= novo.diaMonista) { eventoMonista(novo, novo.dia, eventos, geradores, tabelas); registrarRuinas(novo, novo.dia, eventos, geradores, tabelas); }
      if ((novo.dia - 1) % diasPorPeriodo !== 0) continue;
      const rng = criarRng((novo.semente ^ Math.imul(novo.dia, 2654435761)) >>> 0);
      if (!novo.monista && !novo.pressagio && novo.dia + diasPorPeriodo >= novo.diaMonista) {
        novo.pressagio = true;
        eventos.push({ dia: novo.dia, tipo: "rumor", alvo: "", texto: "Muita gente anda inquieta, com um peso no ar que ninguém sabe explicar." });
      }
      for (const l of novo.localidades) {
        const copia = { ...l };
        const nEventos = eventos.length;
        periodoLocalidade(l, rng, fator, novo.dia, eventos);
        // O mundo mantém sempre ao menos 5 localidades vivas (as que sobrevivem ao MONISTA-1 seguram a civilização).
        if (l.estado === "em ruínas" && copia.estado !== "em ruínas" && novo.localidades.filter((x) => x.estado !== "em ruínas").length < sobreviventesMinimos) {
          Object.assign(l, copia);
          eventos.length = nEventos;
        }
      }
      periodoNpcs(novo, rng, fator, novo.dia, eventos, geradores, tabelas);
      periodoFaccoes(novo, rng, fator, novo.dia, eventos);
      if (novo.monista) {
        for (const n of novo.nhps) periodoNhp(novo, n, rng, fator, novo.dia, eventos, geradores, tabelas);
        rumorDoPeriodo(novo, rng, novo.dia, eventos);
      }
      fundarLocalidade(novo, rng, fator, novo.dia, eventos, geradores, tabelas);
      registrarRuinas(novo, novo.dia, eventos, geradores, tabelas);
      reputacaoDoPeriodo(novo, novo.dia, eventos);
    }
    novo.historico = [...novo.historico, ...eventos].slice(-maxHistorico);
    return { mundo: novo, eventos };
  }

  // Descansos e viagens gastam horas; ao fechar 24 h o relógio do mundo anda um dia.
  function passarHoras(mundo, horas, opcoes = {}) {
    validar(mundo);
    const segundos = Math.round(Number(horas) * 3600);
    if (!Number.isSafeInteger(segundos) || segundos < 1) throw new Error("As horas devem ser um número maior que zero.");
    const soma = Math.round((mundo.horas || 0) * 3600) + segundos;
    const dias = Math.floor(soma / 86400);
    const resto = (soma % 86400) / 3600;
    if (!dias) return { mundo: { ...mundo, horas: resto }, eventos: [] };
    const r = avancar(mundo, dias, opcoes);
    return { mundo: { ...r.mundo, horas: resto }, eventos: r.eventos };
  }

  // Facções com opinião forte sobre o jogador se manifestam a cada período.
  function reputacaoDoPeriodo(mundo, dia, eventos) {
    for (const f of mundo.faccoes.filter((x) => x.ativa)) {
      const r = mundo.reputacao[f.id] || 0;
      if (r >= 50) eventos.push({ dia, tipo: "faccao", alvo: f.id, texto: `${f.nome} considera você amigo e oferece ajuda: ${f.recurso.replace(/\.$/, "").toLowerCase()}.` });
      else if (r <= -50) eventos.push({ dia, tipo: "faccao", alvo: f.id, texto: `${f.nome} quer o seu fim e age contra você (${f.metodo.toLowerCase()}).` });
    }
  }

  const sobreviventesMinimos = 5;
  const periodoDe = (dia) => Math.floor((dia - 1) / diasPorPeriodo);

  // O que o jogador faz muda o plano: impedir atrasa a NHP, apoiar adianta; só uma ação por NHP a cada período.
  function intervir(mundo, idNhp, acao) {
    validar(mundo);
    const base = completar(JSON.parse(JSON.stringify(mundo)));
    if (!base.monista) throw new Error("As NHPs só agem depois que o MONISTA-1 se cria.");
    const alvo = base.nhps.find((x) => x.id === idNhp);
    if (!alvo) throw new Error("NHP desconhecida.");
    if (!["impedir", "apoiar"].includes(acao)) throw new Error("A ação deve ser impedir ou apoiar.");
    if (base.ultimaIntervencao[idNhp] === periodoDe(base.dia)) throw new Error("Você já agiu sobre essa NHP neste período.");
    base.ultimaIntervencao[idNhp] = periodoDe(base.dia);
    alvo.progresso = limitar(alvo.progresso + (acao === "apoiar" ? 30 : -30), 0, 99);
    alvo.descoberta = true;
    const texto = acao === "apoiar" ? `Você ajudou os planos de ${alvo.nome}.` : `Você atrapalhou os planos de ${alvo.nome}.`;
    base.historico = [...base.historico, { dia: base.dia, tipo: "intervencao", alvo: alvo.id, texto }].slice(-maxHistorico);
    return base;
  }

  // Ajudar ou prejudicar uma facção muda a opinião dela sobre o jogador e a força dela; só uma ação por facção a cada período.
  function agirFaccao(mundo, idFaccao, acao) {
    validar(mundo);
    const base = completar(JSON.parse(JSON.stringify(mundo)));
    const f = base.faccoes.find((x) => x.id === idFaccao && x.ativa);
    if (!f) throw new Error("Facção desconhecida ou dissolvida.");
    if (!["ajudar", "prejudicar"].includes(acao)) throw new Error("A ação deve ser ajudar ou prejudicar.");
    if (base.ultimaAcaoFaccao[idFaccao] === periodoDe(base.dia)) throw new Error("Você já agiu sobre essa facção neste período.");
    base.ultimaAcaoFaccao[idFaccao] = periodoDe(base.dia);
    const sinal = acao === "ajudar" ? 1 : -1;
    base.reputacao[idFaccao] = limitar((base.reputacao[idFaccao] || 0) + 10 * sinal, -100, 100);
    f.forca = limitar(f.forca + 6 * sinal, 0, 100);
    base.historico = [...base.historico, { dia: base.dia, tipo: "reputacao", alvo: f.id, texto: `Você ${acao === "ajudar" ? "ajudou" : "prejudicou"} ${f.nome}; reputação ${base.reputacao[idFaccao]}.` }].slice(-maxHistorico);
    return base;
  }

  // Marca o NPC como já encontrado pelo jogador (a ficha foi criada) para não duplicar.
  function marcarEncontrado(mundo, idNpc) {
    validar(mundo);
    const base = completar(JSON.parse(JSON.stringify(mundo)));
    const n = base.npcs.find((x) => x.id === idNpc && x.vivo);
    if (!n) throw new Error("NPC desconhecido ou morto.");
    if (n.encontrado) throw new Error("Você já encontrou esse NPC.");
    n.encontrado = true;
    return base;
  }

  const modelosPassado = [
    "Num espelho que atrasa, você vê: {x} Não sabe se foi hoje ou se vai acontecer de novo.",
    "Uma voz parecida com a sua sussurra: {x} Depois ri, e não há mais voz.",
    "A imagem é borrada e os rostos mudam a cada piscada: {x}"
  ];
  const modelosIntencao = [
    "{nome} olha para além de você e murmura sobre «{objetivo}». Não dá para saber se é desejo ou aviso.",
    "{nome} aparece de costas, de mãos ocupadas com algo que parece «{objetivo}»; ao virar, o rosto é de outra pessoa.",
    "Você ouve {nome} dizer «{objetivo}», mas a voz vem de dentro de um poço."
  ];
  const modelosFuturo = [
    "Uma luz se apaga sobre {nome}. Pode ser um fim; pode ser só a noite.",
    "Você vê {nome} em ruínas, coberta de esporos, e logo depois cheia de gente rindo. Os dois parecem possíveis.",
    "Há um fio esticado entre {nome} e um lugar sem nome. Alguém puxa, mas não se vê quem."
  ];

  // 0 (raso) a 3 (profundo): soma o avanço das NHPs depois do MONISTA-1 e o que o jogador fez no último período (intervenções, facções e a própria morte).
  function profundidadeDoSonho(m) {
    const recente = m.historico.filter((e) => e.dia >= m.dia - diasPorPeriodo);
    const nhps = m.monista && m.nhps.length ? m.nhps.reduce((t, n) => t + n.progresso, 0) / m.nhps.length : 0;
    const feitos = recente.filter((e) => ["intervencao", "reputacao", "jogador"].includes(e.tipo)).length;
    return Math.min(3, Math.floor(nhps / 35) + Math.min(2, feitos) + (recente.some((e) => e.tipo === "jogador") ? 1 : 0));
  }

  // O personagem morreu: o mundo guarda o fato, quem o conheceu passa a honrar sua memória e as facções esquecem metade do que sentiam.
  function registrarMorteDoJogador(mundo, { nome, causa = "", local = "" } = {}) {
    validar(mundo);
    if (!String(nome || "").trim()) throw new Error("Informe o nome do personagem que morreu.");
    const base = completar(JSON.parse(JSON.stringify(mundo)));
    const texto = `${String(nome).trim()} morreu${local ? ` em ${local}` : ""}${causa ? `: ${causa}` : ""}.`.slice(0, 600);
    const eventos = [{ dia: base.dia, tipo: "jogador", alvo: "", texto }];
    for (const n of base.npcs.filter((x) => x.vivo && x.encontrado)) {
      reagirAoLuto(n, { nome: String(nome).trim() }, "aliado");
      if (n.importante) eventos.push({ dia: base.dia, tipo: "npc", alvo: n.id, texto: `${n.nome} soube da morte de ${String(nome).trim()} e passou a honrar a memória.` });
    }
    for (const id of Object.keys(base.reputacao)) base.reputacao[id] = Math.trunc(base.reputacao[id] / 2);
    base.historico = [...base.historico, ...eventos].slice(-maxHistorico);
    return { mundo: base, eventos };
  }

  // Sonho do dia: mostra o que o personagem não viu (acontecimentos recentes), intenções dúbias de NPCs importantes e futuros possíveis.
  // É determinístico por mundo e dia, então dormir de novo no mesmo dia repete as mesmas visões.
  function sonhar(mundo, { tabelas } = {}) {
    validar(mundo);
    const m = completar(JSON.parse(JSON.stringify(mundo)));
    const rng = criarRng((m.semente ^ Math.imul(m.dia, 40503) ^ 0x5bd1e995) >>> 0);
    const coluna = (nome) => tabelaDe(tabelas, "mundo-sonhos")?.colunas?.[nome] || [];
    const sorteado = (nome) => (coluna(nome).length ? escolher(rng, coluna(nome)) : "");
    const visoes = [];

    const recentes = m.historico.filter((e) => e.tipo !== "intervencao" && e.dia >= m.dia - diasPorPeriodo);
    const ultimoDia = Math.max(0, ...recentes.map((e) => e.dia));
    const doDia = recentes.filter((e) => e.dia === ultimoDia);
    for (const e of doDia.slice(0, 2)) visoes.push({ tipo: "passado", texto: escolher(rng, modelosPassado).replace("{x}", e.texto) });

    const importantes = m.npcs.filter((n) => n.vivo && (n.importante || n.servoDe));
    for (const n of importantes.sort(() => rng() - 0.5).slice(0, 2)) {
      visoes.push({ tipo: "intencao", texto: escolher(rng, modelosIntencao).replace("{nome}", n.nome).replace("{objetivo}", n.servoDe ? "uma sombra que não é dele" : n.objetivo) });
    }

    const recenteTipo = (tipo) => m.historico.filter((x) => x.tipo === tipo && x.dia >= m.dia - diasPorPeriodo);
    for (const e of recenteTipo("intervencao").slice(-2)) {
      const nome = m.nhps.find((n) => n.id === e.alvo)?.nome || "algo";
      visoes.push({ tipo: "futuro", texto: `O fio que você mexeu ainda vibra: ${nome} parece mudar de rumo. Ou é só o que você quer ver.` });
    }
    for (const e of recenteTipo("jogador").slice(-1)) visoes.push({ tipo: "passado", texto: `Há uma lápide sem data com um nome que você reconhece. Ao tocá-la, o mundo lembra: ${e.texto}` });
    for (const e of recenteTipo("reputacao").slice(-1)) {
      const f = m.faccoes.find((x) => x.id === e.alvo);
      if (f) visoes.push({ tipo: "intencao", texto: `Gente de ${f.nome} cochicha seu nome num corredor de espelhos. Não dá para saber se é gratidão ou rancor.` });
    }
    const agentes = m.nhps.flatMap((n) => n.agentes);
    if (m.monista && agentes.length) visoes.push({ tipo: "intencao", texto: `Uma sombra com forma de «${escolher(rng, agentes).nome}» atravessa o sonho, a caminho de um lugar que você quase reconhece.` });

    const emRisco = m.localidades.filter((l) => l.estado === "em crise" || l.estado === "em ruínas" || rng() < 0.2);
    if (emRisco.length) visoes.push({ tipo: "futuro", texto: escolher(rng, modelosFuturo).replace("{nome}", escolher(rng, emRisco).nome) });
    const nhp = m.monista ? m.nhps.filter((n) => n.progresso >= 30)[0] : null;
    if (nhp) visoes.push({ tipo: "futuro", texto: `Algo que lembra «${nhp.desejo.toLowerCase()}» cresce em silêncio. Ainda dá tempo, ou talvez já seja tarde.` });

    if (!visoes.length) visoes.push({ tipo: "futuro", texto: "O sonho é só névoa; nada se firma." });
    const profundidade = profundidadeDoSonho(m);
    const camadas = coluna("camada");
    // Quanto mais o mundo e o jogador mexeram nas NHPs, mais fundo o sonho vai: a camada sai de uma janela que desce pela lista.
    const janela = Math.min(4, camadas.length);
    const inicio = Math.floor((camadas.length - janela) * profundidade / 3);
    const camada = camadas.length ? camadas[inicio + Math.floor(rng() * janela)] : "";
    return { dia: m.dia, profundidade, camada, simbolo: sorteado("simbolo"), guardiao: sorteado("guardiao"), visoes };
  }

  const textoValido = (v, max = 400) => typeof v === "string" && v.length <= max;

  function validar(mundo) {
    const inteiro = (v, min = 0) => Number.isSafeInteger(v) && v >= min;
    const lista = (v, max) => v === undefined || (Array.isArray(v) && v.length <= max);
    if (!mundo || typeof mundo !== "object" || mundo.versao !== 1 || !inteiro(mundo.semente) || !inteiro(mundo.dia, 1) || !inteiro(mundo.proximoId, 1)
      || !Array.isArray(mundo.localidades) || mundo.localidades.length > maxLocalidades
      || !Array.isArray(mundo.nhps) || mundo.nhps.length > maxNhps
      || !Array.isArray(mundo.historico) || mundo.historico.length > maxHistorico
      || !lista(mundo.npcs, maxNpcs) || !lista(mundo.faccoes, maxFaccoes)
      || (mundo.horas !== undefined && !(Number.isFinite(mundo.horas) && mundo.horas >= 0 && mundo.horas < 24)) || (mundo.diaMonista !== undefined && !inteiro(mundo.diaMonista, 2))
      || (mundo.monista !== undefined && typeof mundo.monista !== "boolean")
      || (mundo.ultimaIntervencao !== undefined && (typeof mundo.ultimaIntervencao !== "object" || mundo.ultimaIntervencao === null
        || Object.values(mundo.ultimaIntervencao).some((p) => !inteiro(p))))
      || (mundo.reputacao !== undefined && (typeof mundo.reputacao !== "object" || mundo.reputacao === null || Object.values(mundo.reputacao).some((v) => !Number.isSafeInteger(v) || v < -100 || v > 100)))
      || (mundo.ultimaAcaoFaccao !== undefined && (typeof mundo.ultimaAcaoFaccao !== "object" || mundo.ultimaAcaoFaccao === null || Object.values(mundo.ultimaAcaoFaccao).some((p) => !inteiro(p))))
      || mundo.localidades.some((l) => !l || typeof l.id !== "string" || !textoValido(l.nome, 120) || !estadosLocalidade.includes(l.estado)
        || (l.ruina !== undefined && !textoValido(l.ruina, 600)) || (l.explorada !== undefined && typeof l.explorada !== "boolean") || !inteiro(l.populacao) || !Number.isSafeInteger(l.recursos) || l.recursos < 0 || l.recursos > 100 || !inteiro(l.fundadaNoDia, 1))
      || mundo.nhps.some((n) => !n || typeof n.id !== "string" || !textoValido(n.nome, 160) || !textoValido(n.desejo) || !textoValido(n.servos)
        || !(n.alvo === "universo" || mundo.localidades.some((l) => l.id === n.alvo))
        || !Number.isSafeInteger(n.progresso) || n.progresso < 0 || n.progresso > 99 || typeof n.descoberta !== "boolean"
        || !lista(n.agentes, maxAgentes) || (n.agentes || []).some((a) => !a || !["npc", "criatura"].includes(a.tipo) || !textoValido(a.nome, 160)))
      || (mundo.npcs || []).some((n) => !n || typeof n.id !== "string" || !textoValido(n.nome, 160) || !textoValido(n.papel, 200)
        || typeof n.vivo !== "boolean" || !Number.isSafeInteger(n.nascidoNoDia) || !Number.isSafeInteger(n.progresso) || n.progresso < 0 || n.progresso > 99
        || !textoValido(n.objetivo) || !Array.isArray(n.pais) || !Array.isArray(n.relacoes))
      || (mundo.faccoes || []).some((f) => !f || typeof f.id !== "string" || !textoValido(f.nome, 160) || !Number.isSafeInteger(f.forca) || f.forca < 0 || f.forca > 100
        || typeof f.ativa !== "boolean")
      || mundo.historico.some((e) => !e || !inteiro(e.dia, 1) || typeof e.tipo !== "string" || !textoValido(e.texto, 600))) {
      throw new Error("Os dados do mundo são inválidos.");
    }
    return mundo;
  }

  const exportar = (mundo) => JSON.stringify(validar(mundo), null, 2);

  function importar(texto) {
    let dados;
    try { dados = JSON.parse(texto); } catch { throw new Error("O arquivo do mundo não é um JSON válido."); }
    return completar(validar(dados));
  }

  const rituaisLiberados = (mundo) => !mundo || Boolean(mundo.monista);

  // Escala da Lore (Lore/Calendario.md): o MONISTA-1 se cria no dia 1 do ano 2998 U (7898 DT); o solo começa `diaMonista - 1` dias antes.
  const anoMonistaU = 2998;
  function dataUniversal(dia, diaMonista = diasAteMonista) {
    const total = anoMonistaU * diasPorAno + (dia - diaMonista);
    const anoU = Math.floor(total / diasPorAno);
    return { anoU, anoDT: 4900 + anoU, diaDoAno: total - anoU * diasPorAno + 1, texto: `dia ${total - anoU * diasPorAno + 1} do ano ${anoU} U (${4900 + anoU} DT)` };
  }

  function resumo(mundo) {
    validar(mundo);
    const contagem = Object.fromEntries(estadosLocalidade.map((e) => [e, mundo.localidades.filter((l) => l.estado === e).length]));
    const diaMonista = mundo.diaMonista ?? diasAteMonista;
    return {
      relogio: relogio(mundo.dia), texto: textoRelogio(mundo.dia), dataUniversal: dataUniversal(mundo.dia, diaMonista), localidades: contagem,
      populacao: mundo.localidades.reduce((t, l) => t + l.populacao, 0), nhps: mundo.nhps.length,
      npcsVivos: (mundo.npcs || []).filter((n) => n.vivo).length, faccoesAtivas: (mundo.faccoes || []).filter((f) => f.ativa).length,
      reputacao: mundo.reputacao || {}, ruinas: mundo.localidades.filter((l) => l.ruina).length, monista: Boolean(mundo.monista), diasParaMonista: mundo.monista ? 0 : Math.max(0, diaMonista - mundo.dia), rituais: rituaisLiberados(mundo)
    };
  }

  // Linhas para o diário do solo, no formato que `solo.registrar` recebe.
  function paraDiario(eventos) {
    return eventos.map((e) => ({ tipo: e.tipo === "rumor" ? "rumor" : "nota", texto: `Dia ${e.dia}: ${e.texto}` }));
  }

  return { novoMundo, avancar, passarHoras, intervir, agirFaccao, marcarEncontrado, explorarRuina, sonhar, registrarMorteDoJogador, profundidadeDoSonho, rituaisLiberados, relogio, textoRelogio, dataUniversal, validar, exportar, importar, resumo, paraDiario, estadosLocalidade, diasPorPeriodo, diasPorAno, diasAteMonista };
})();

if (typeof module !== "undefined" && module.exports) module.exports = mundoSolo;
