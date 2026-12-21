// Combate do modo solo: rodadas por iniciativa numa grade tática, com movimento, alcance e uma ação por turno.
// Os valores de grade, movimento, alcance e dificuldade de convencer são sugestões para playtest. O módulo é puro: as rolagens chegam prontas.
// Criaturas e NPCs jogam sozinhos; só NPCs hesitam, e o jogador pode convencer um NPC inimigo a se voltar contra os seus.
const combateSolo = (() => {
  let largura = 10;
  let altura = 8;
  // Cada tela escolhe o tamanho da grade antes de iniciar o combate; os valores padrão mantêm o modo solo.
  const definirGrade = (colunas, linhas) => { largura = colunas; altura = linhas; };
  const movimentoPadrao = 6;
  const casasPorAlcance = { curto: 4, medio: 8, longo: 12 };
  const alcanceConversa = 4;
  const maxCombatentes = 30;
  const maxHistorico = 200;
  const inteiro = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);
  // Grade hexagonal em linhas deslocadas ("odd-r"): x é a coluna e y a linha; a distância conta hexágonos.
  const cubo = ({ x, y }) => { const q = x - (y - (y & 1)) / 2; return { q, r: y, s: -q - y }; };
  const distancia = (a, b) => {
    const p = cubo(a);
    const o = cubo(b);
    return Math.max(Math.abs(p.q - o.q), Math.abs(p.r - o.r), Math.abs(p.s - o.s));
  };

  const ofensiva = (acao) => Boolean(acao.dano || acao.ataque || acao.bonusDano || acao.condicao || acao.danoSanidade);

  // Alcance em casas, lido do texto da arma, do ritual ou da criatura. Sem alcance definido (ou bruxaria genérica) a ação não pode ser usada.
  function alcance(acao) {
    const t = String(acao.alcanceTexto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/^\d+$/.test(t)) return Math.min(100, Number(t));
    if (/corpo|toque|adjacente/.test(t)) return 1;
    if (/pessoal|si mesmo/.test(t)) return 0;
    for (const [nome, casas] of Object.entries(casasPorAlcance)) if (t.includes(nome)) return casas;
    const metros = /(\d+)\s*m\b/.exec(t);
    if (metros) return Math.max(1, Math.round(Number(metros[1]) / 1.5));
    return !t && acao.pericia === "luta" && acao.tipo !== "Habilidade" ? 1 : null;
  }

  const atual = (c) => c.combatentes.find((x) => x.id === c.ordem[c.turno]);
  const vivos = (c, lado) => c.combatentes.filter((x) => x.vida > 0 && (!lado || x.lado === lado));
  const ocupada = (c, x, y, ignorar) => c.combatentes.some((o) => o.vida > 0 && o.id !== ignorar && o.x === x && o.y === y);
  // Cenário: parede (bloqueia movimento e linha de visão), terreno difícil (custa 2 de movimento) e cobertura (+2 de armadura para quem está nela contra golpes diretos). Valores sugeridos para playtest.
  const tiposObstaculo = ["parede", "dificil", "cobertura"];
  const bonusCobertura = 2;
  const obstaculoEm = (c, x, y) => (c.obstaculos || []).find((o) => o.x === x && o.y === y)?.tipo || null;
  const vizinhos = (x, y) => (y % 2 ? [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]])
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter((p) => dentro(p.x, p.y));
  // Custo mínimo de movimento até cada casa alcançável (Dijkstra); atravessa combatentes, mas não paredes.
  function custosDe(c, eu, limite = Infinity) {
    const custos = new Map([[`${eu.x},${eu.y}`, 0]]);
    const fila = [{ x: eu.x, y: eu.y, custo: 0 }];
    while (fila.length) {
      fila.sort((a, b) => a.custo - b.custo);
      const atualCasa = fila.shift();
      if (atualCasa.custo > custos.get(`${atualCasa.x},${atualCasa.y}`)) continue;
      for (const v of vizinhos(atualCasa.x, atualCasa.y)) {
        const tipo = obstaculoEm(c, v.x, v.y);
        if (tipo === "parede") continue;
        const custo = atualCasa.custo + (tipo === "dificil" ? 2 : 1);
        const chave = `${v.x},${v.y}`;
        if (custo > limite || custo >= (custos.get(chave) ?? Infinity)) continue;
        custos.set(chave, custo);
        fila.push({ ...v, custo });
      }
    }
    return custos;
  }
  const paraCubo = (p) => { const q = p.x - (p.y - (p.y & 1)) / 2; return { q, r: p.y, s: -q - p.y }; };
  function arredondar(q, r, s) {
    let rq = Math.round(q); let rr = Math.round(r); let rs = Math.round(s);
    const dq = Math.abs(rq - q); const dr = Math.abs(rr - r); const ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; else rs = -rq - rr;
    return { x: rq + (rr - (rr & 1)) / 2, y: rr };
  }
  // Linha de visão: nenhuma parede nas casas entre os dois hexágonos.
  function linhaLivre(c, a, b) {
    const n = distancia(a, b);
    const p = paraCubo(a);
    const o = paraCubo(b);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const casa = arredondar(p.q + (o.q - p.q) * t + 1e-6, p.r + (o.r - p.r) * t + 2e-6, p.s + (o.s - p.s) * t - 3e-6);
      if (obstaculoEm(c, casa.x, casa.y) === "parede") return false;
    }
    return true;
  }
  // Sorteia paredes e terrenos difíceis nas colunas centrais, longe da posição inicial dos lados.
  function gerarObstaculos(rng = Math.random) {
    const usados = new Set();
    const obstaculos = [];
    const sortear = (tipo, quantidade, minimo, maximo) => {
      for (let i = 0; i < quantidade; i++) {
        const x = minimo + Math.floor(rng() * (maximo - minimo + 1));
        const y = Math.floor(rng() * altura);
        if (usados.has(`${x},${y}`)) continue;
        usados.add(`${x},${y}`);
        obstaculos.push({ x, y, tipo });
      }
    };
    const escala = Math.max(1, Math.round((largura * altura) / 80));
    sortear("parede", escala * (3 + Math.floor(rng() * 3)), 3, largura - 4);
    sortear("dificil", escala * (3 + Math.floor(rng() * 3)), 2, largura - 3);
    sortear("cobertura", escala * (2 + Math.floor(rng() * 3)), 2, largura - 3);
    return obstaculos;
  }
  const dentro = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < largura && y < altura;

  function faseValida(f) {
    return f && typeof f.nome === "string" && f.nome.trim() && Number.isSafeInteger(f.vidaMaxima) && f.vidaMaxima > 0
      && Number.isSafeInteger(f.defesa) && f.defesa >= 0 && Number.isSafeInteger(f.nivel) && f.nivel >= 1;
  }

  // Efeitos de cada condição (valores sugeridos para playtest). mov: "zero" | "metade" | bônus numérico; teste/dano: penalidade (negativa = bônus);
  // defesa: ajuste na armadura; pv: PV por turno (negativo fere, positivo cura); bloqueia: tipo de ação vedada ("Ofensiva" = qualquer ação ofensiva).
  const efeitosCondicao = {
    lento: { mov: "metade" }, imobilizado: { mov: "zero" }, atordoado: { perdeTurno: true }, cego: { alcance1: true },
    silenciado: { bloqueia: "Habilidade" }, desarmado: { bloqueia: "Arma" }, amedrontado: { medo: true }, enfraquecido: { dano: 2 },
    derrubado: { mov: "metade", alcance1: true }, vulneravel: { ignoraDefesa: true }, sangrando: { pv: -2 }, "em chamas": { pv: -3 }, envenenado: { pv: -2 },
    abalado: { teste: 1 }, alquebrado: { teste: 2, dano: 1 }, apavorado: { medo: true, mov: "metade" }, debilitado: { teste: 2, dano: 2 },
    fatigado: { mov: "metade", teste: 1 }, exausto: { mov: "metade", teste: 2, dano: 2 }, paralisado: { perdeTurno: true, ignoraDefesa: true },
    inconsciente: { perdeTurno: true, ignoraDefesa: true }, indefeso: { ignoraDefesa: true, teste: 2 }, petrificado: { perdeTurno: true, defesa: 3 },
    confuso: { teste: 2, aleatorio: true }, fascinado: { bloqueia: "Ofensiva" }, enjoado: { teste: 1, dano: 1 }, doente: { pv: -1, teste: 1 },
    ofuscado: { teste: 2 }, surdo: { surdo: true }, emaranhado: { mov: "metade", teste: 2 }, agarrado: { mov: "zero", teste: 2 },
    desprevenido: { defesa: -2 }, regenerando: { pv: 2 }, "regeneracao de determinacao": { pd: 2 }, protegido: { defesa: 2 }, inspirado: { teste: -2 }, acelerado: { mov: 2 }, fortalecido: { dano: -2 }
  };
  const tiposCondicao = Object.keys(efeitosCondicao);
  const condicaoValida = (k) => k && tiposCondicao.includes(k.tipo) && Number.isSafeInteger(k.rodadas) && k.rodadas >= 1 && k.rodadas <= 100 && typeof k.origem === "string";

  // Condições passivas vêm da armadura equipada e valem o combate inteiro.
  const efeitosDe = (eu) => [...(eu.condicoes || []).map((k) => k.tipo), ...(eu.passivas || [])].map((tipo) => efeitosCondicao[tipo]).filter(Boolean);
  const soma = (eu, campo) => efeitosDe(eu).reduce((total, e) => total + (e[campo] || 0), 0);
  const tem = (eu, tipo) => (eu.condicoes || []).some((k) => k.tipo === tipo) || (eu.passivas || []).includes(tipo);
  const temEfeito = (eu, campo) => efeitosDe(eu).some((e) => e[campo]);
  const penalidadesDe = (eu) => ({ medo: temEfeito(eu, "medo"), dano: soma(eu, "dano"), teste: soma(eu, "teste") });
  const defesaDe = (eu) => (temEfeito(eu, "ignoraDefesa") ? 0 : Math.max(0, eu.defesa + soma(eu, "defesa")));
  const pvPorTurno = (eu) => [...(eu.condicoes || []), ...(eu.passivas || []).map((tipo) => ({ tipo, origem: "armadura" }))].filter((k) => efeitosCondicao[k.tipo]?.pv)
    .map((k) => ({ nome: k.tipo, tipo: efeitosCondicao[k.tipo].pv < 0 ? "dano" : "cura", valor: Math.abs(efeitosCondicao[k.tipo].pv), origem: k.origem }));
  const pdPorTurno = (eu) => [...(eu.condicoes || []), ...(eu.passivas || []).map((tipo) => ({ tipo, origem: "armadura" }))].filter((k) => efeitosCondicao[k.tipo]?.pd)
    .map((k) => ({ nome: k.tipo, tipo: "curaSanidade", valor: efeitosCondicao[k.tipo].pd, origem: k.origem }));
  function motivoBloqueio(eu, acao) {
    if (tem(eu, "silenciado") && acao.tipo === "Habilidade") return "silenciado: não pode usar habilidades nem rituais";
    if (acao.semMunicao) return "sem munição: a arma precisa de munição na mochila ou no colete";
    if (tem(eu, "desarmado") && acao.tipo === "Arma") return "desarmado: não pode usar armas";
    if (tem(eu, "fascinado") && ofensiva(acao) && acao.tipo !== "Item") return "fascinado: não consegue agir contra ninguém";
    return "";
  }
  function alcanceEfetivo(eu, acao) {
    const a = alcance(acao);
    if (a === null) return a;
    if (a > 1 && temEfeito(eu, "alcance1")) return 1;
    return a >= 1 ? Math.max(a, inteiro(acao.alcanceMin)) + inteiro(acao.alcanceExtra) : a;
  }
  function movimentoDe(eu) {
    const efeitos = efeitosDe(eu);
    if (efeitos.some((e) => e.mov === "zero")) return 0;
    const base = efeitos.some((e) => e.mov === "metade") ? Math.floor(eu.movimento / 2) : eu.movimento;
    return Math.max(0, base + efeitos.reduce((total, e) => total + (typeof e.mov === "number" ? e.mov : 0), 0));
  }

  function efeitoValido(e) {
    return e && typeof e.nome === "string" && ["dano", "cura"].includes(e.tipo) && Number.isSafeInteger(e.valor) && e.valor >= 0
      && Number.isSafeInteger(e.rodadas) && e.rodadas >= 1 && e.rodadas <= 100 && typeof e.origem === "string";
  }

  function validar(c) {
    if (!c || c.versao !== 1 || !Array.isArray(c.combatentes) || c.combatentes.length < 2 || c.combatentes.length > maxCombatentes
      || !Array.isArray(c.ordem) || c.ordem.length !== c.combatentes.length
      || !Number.isSafeInteger(c.turno) || c.turno < 0 || c.turno >= c.ordem.length
      || !Number.isSafeInteger(c.rodada) || c.rodada < 1 || !Number.isSafeInteger(c.movido) || c.movido < 0
      || typeof c.agiu !== "boolean" || !Array.isArray(c.historico) || c.historico.some((t) => typeof t !== "string")
      || (c.obstaculos !== undefined && (!Array.isArray(c.obstaculos) || c.obstaculos.length > 40
        || c.obstaculos.some((o) => !o || !dentro(o.x, o.y) || !tiposObstaculo.includes(o.tipo))))
      || !c.estatisticas || !Array.isArray(c.estatisticas.derrotados)
      || c.combatentes.some((x) => !x || typeof x.id !== "string" || !x.id || typeof x.nome !== "string" || !x.nome.trim()
        || !["jogador", "aliado", "inimigo"].includes(x.lado) || !dentro(x.x, x.y)
        || !Number.isSafeInteger(x.vida) || !Number.isSafeInteger(x.vidaMaxima) || x.vida < 0 || x.vida > x.vidaMaxima
        || !Number.isSafeInteger(x.defesa) || x.defesa < 0 || !Number.isSafeInteger(x.movimento) || x.movimento < 0
        || (x.ia !== undefined && !iaValida(x.ia))
        || (x.determinacao !== undefined && (!Number.isSafeInteger(x.determinacao) || x.determinacao < 0))
        || (x.condicoes !== undefined && (!Array.isArray(x.condicoes) || x.condicoes.length > 10 || !x.condicoes.every(condicaoValida)))
        || [x.passivas, x.imunidades].some((l) => l !== undefined && (!Array.isArray(l) || l.length > 20 || !l.every((t) => tiposCondicao.includes(t))))
        || (x.efeitos !== undefined && (!Array.isArray(x.efeitos) || x.efeitos.length > 20 || !x.efeitos.every(efeitoValido)))
        || (x.proximasFases !== undefined && (!Array.isArray(x.proximasFases) || x.proximasFases.length > 10 || !x.proximasFases.every(faseValida))))
      || new Set(c.combatentes.map((x) => x.id)).size !== c.combatentes.length
      || c.combatentes.filter((x) => x.lado === "jogador").length !== 1
      || !c.ordem.every((id) => c.combatentes.some((x) => x.id === id))) {
      throw new Error("Os dados do combate são inválidos.");
    }
    return c;
  }

  // `ia`: { acoes: nomes das ações que a IA pode usar (ausente = todas), distancia: casas em que ela prefere ficar do alvo (ausente = automática) }.
  const iaValida = (ia) => Boolean(ia) && typeof ia === "object"
    && (ia.acoes === undefined || (Array.isArray(ia.acoes) && ia.acoes.length <= 60 && ia.acoes.every((n) => typeof n === "string" && n.length <= 120)))
    && (ia.distancia === undefined || (Number.isSafeInteger(ia.distancia) && ia.distancia >= 1 && ia.distancia <= 30));
  // A IA vem da ficha do NPC ou da criatura (campo `ia`); valores inválidos são ignorados.
  const iaDe = (dados) => (dados && iaValida(dados.ia) ? dados.ia : undefined);
  const iaEfetiva = (c) => (iaValida(c.ia) ? c.ia : iaDe(c.dados));

  function celulaLivre(ocupadas, x, y) {
    const livre = (cx, cy) => dentro(cx, cy) && !ocupadas.has(`${cx},${cy}`);
    for (let raio = 0; raio < Math.max(largura, altura); raio++) {
      for (let dx = -raio; dx <= raio; dx++) {
        for (let dy = -raio; dy <= raio; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === raio && livre(x + dx, y + dy)) return { x: x + dx, y: y + dy };
        }
      }
    }
    throw new Error("Não há espaço na grade.");
  }

  // jogador, aliados e inimigos: { nome, vida, vidaMaxima, defesa, nivel, iniciativa, [tipo: "criatura" | "npc"], [movimento], [fase], [proximasFases] }.
  function iniciar({ jogador, aliados = [], inimigos, obstaculos = [] }) {
    if (!jogador || !Array.isArray(aliados) || !Array.isArray(inimigos) || !inimigos.length || inimigos.length + aliados.length >= maxCombatentes) {
      throw new Error("O combate precisa do personagem e de inimigos (no máximo 30 combatentes).");
    }
    const ocupadas = new Set(obstaculos.map((o) => `${o.x},${o.y}`));
    const posicionar = (x, y) => {
      const p = celulaLivre(ocupadas, x, y);
      ocupadas.add(`${p.x},${p.y}`);
      return p;
    };
    const combatentes = [{ ...jogador, id: "jogador", lado: "jogador", movimento: jogador.movimento ?? movimentoPadrao,
      ...posicionar(1, Math.floor(altura / 2)) }];
    aliados.forEach((aliado, i) => {
      combatentes.push({ tipo: "npc", ...aliado, id: `aliado-${i + 1}`, lado: "aliado", movimento: aliado.movimento ?? movimentoPadrao,
        ...posicionar(0, Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / aliados.length))) });
    });
    inimigos.forEach((inimigo, i) => {
      combatentes.push({ tipo: "criatura", ...inimigo, id: `inimigo-${i + 1}`, lado: "inimigo", movimento: inimigo.movimento ?? movimentoPadrao,
        ...posicionar(largura - 2 - (i % 2), Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / inimigos.length))) });
    });
    const ordem = [...combatentes].sort((a, b) => (b.iniciativa || 0) - (a.iniciativa || 0) || (a.lado === "jogador" ? -1 : 1)).map((x) => x.id);
    const c = { versao: 1, rodada: 1, turno: 0, movido: 0, agiu: false, ordem, combatentes, ...(obstaculos.length ? { obstaculos } : {}),
      historico: [`Iniciativa: ${ordem.map((id) => combatentes.find((x) => x.id === id)).map((x) => `${x.nome} (${x.iniciativa || 0})`).join(", ")}.`],
      estatisticas: { danoCausado: 0, danoSofrido: 0, derrotados: [], fases: [], convencidos: [] } };
    return validar(c);
  }

  // Chama reforços a um combate em andamento (ou vencido): entram em casas livres, com iniciativa própria, sem mudar de quem é o turno.
  function adicionarCombatentes(c, { aliados = [], inimigos = [] }) {
    validar(c);
    if (!aliados.length && !inimigos.length) throw new Error("Escolha pelo menos um participante para entrar.");
    if (c.combatentes.length + aliados.length + inimigos.length >= maxCombatentes) throw new Error("A batalha aceita até 29 participantes.");
    const ocupadas = new Set([...c.combatentes.map((o) => `${o.x},${o.y}`), ...(c.obstaculos || []).map((o) => `${o.x},${o.y}`)]);
    const novos = [];
    const entrar = (lado, tipo, lista, coluna) => {
      const usados = c.combatentes.filter((x) => x.lado === lado).map((x) => Number(x.id.split("-")[1]) || 0);
      let proximo = Math.max(0, ...usados) + 1;
      lista.forEach((item, i) => {
        const p = celulaLivre(ocupadas, coluna(i), Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / lista.length)));
        ocupadas.add(`${p.x},${p.y}`);
        novos.push({ tipo, ...item, id: `${lado}-${proximo++}`, lado, movimento: item.movimento ?? movimentoPadrao, ...p });
      });
    };
    entrar("aliado", "npc", aliados, () => 0);
    entrar("inimigo", "criatura", inimigos, (i) => largura - 2 - (i % 2));
    const combatentes = [...c.combatentes, ...novos];
    const idAtual = atual(c).id;
    const ordem = [...combatentes].sort((a, b) => (b.iniciativa || 0) - (a.iniciativa || 0) || (a.lado === "jogador" ? -1 : 1)).map((x) => x.id);
    return validar(registrar({ ...c, combatentes, ordem, turno: ordem.indexOf(idAtual) },
      `Reforços entram na batalha: ${novos.map((x) => `${x.nome} (${x.lado === "inimigo" ? "inimigo" : "aliado"})`).join(", ")}.`));
  }

  const registrar = (c, texto) => ({ ...c, historico: [...c.historico, texto].slice(-maxHistorico) });

  function mover(c, x, y) {
    validar(c);
    const eu = atual(c);
    if (!dentro(x, y)) throw new Error("Essa casa está fora da grade.");
    if (ocupada(c, x, y, eu.id)) throw new Error("Essa casa está ocupada.");
    if (obstaculoEm(c, x, y) === "parede") throw new Error("Essa casa é uma parede.");
    if (eu.x === x && eu.y === y) throw new Error("O combatente já está nessa casa.");
    const custo = custosDe(c, eu).get(`${x},${y}`);
    if (custo === undefined) throw new Error("Não há caminho até essa casa.");
    const restante = Math.max(0, movimentoDe(eu) - c.movido);
    if (custo > restante) throw new Error(`Movimento insuficiente: restam ${restante} casa(s).`);
    return registrar({ ...c, movido: c.movido + custo, combatentes: c.combatentes.map((o) => o.id === eu.id ? { ...o, x, y } : o) },
      `${eu.nome} se move ${custo} casa(s).`);
  }

  // Aplica dano a um combatente (fase de chefe, derrota e estatísticas). A defesa só vale para golpes diretos.
  // Só quem tem sanidade (o personagem do jogador) sofre dano de sanidade; outros combatentes ignoram o efeito.
  function perderSanidade(parcial, destinoId, valor, texto) {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    if (!Number.isSafeInteger(destino?.determinacao)) return { combatentes: parcial.combatentes, estatisticas: parcial.estatisticas, eventos: [`${destino?.nome || "O alvo"} não sofre dano de sanidade.`] };
    const perdido = Math.min(destino.determinacao, inteiro(valor));
    const combatentes = parcial.combatentes.map((x) => x.id === destinoId ? { ...x, determinacao: x.determinacao - perdido } : x);
    const estatisticas = { ...parcial.estatisticas, sanidadePerdida: (parcial.estatisticas.sanidadePerdida || 0) + perdido };
    return { combatentes, estatisticas, eventos: [`${texto} ${destino.nome} perde ${perdido} PD.`] };
  }

  // Recupera PD até o máximo; só quem tem determinação (o personagem do jogador e NPCs) recupera.
  function recuperarSanidade(parcial, destinoId, valor, texto) {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    if (!Number.isSafeInteger(destino?.determinacao)) return { combatentes: parcial.combatentes, estatisticas: parcial.estatisticas, eventos: [`${destino?.nome || "O alvo"} não tem determinação para recuperar.`] };
    const teto = Number.isSafeInteger(destino.determinacaoMaxima) ? destino.determinacaoMaxima : destino.determinacao + inteiro(valor);
    const novo = Math.min(Math.max(teto, destino.determinacao), destino.determinacao + inteiro(valor));
    return { combatentes: parcial.combatentes.map((x) => x.id === destinoId ? { ...x, determinacao: novo } : x), estatisticas: parcial.estatisticas, eventos: [`${texto} ${destino.nome} recupera ${novo - destino.determinacao} PD.`] };
  }

  function causarDano(parcial, destinoId, valor, texto, defesa = true, bonusDefesa = 0) {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    const efetivo = Math.min(destino.vida, Math.max(0, valor - (defesa ? Math.max(0, defesaDe(destino) + (temEfeito(destino, "ignoraDefesa") ? 0 : bonusDefesa)) : 0)));
    const campo = destino.lado === "inimigo" ? "danoCausado" : "danoSofrido";
    let estatisticas = { ...parcial.estatisticas, [campo]: parcial.estatisticas[campo] + efetivo };
    let combatentes = parcial.combatentes;
    const eventos = [texto(efetivo)];
    const vida = destino.vida - efetivo;
    const proxima = vida === 0 && destino.proximasFases?.length ? destino.proximasFases[0] : null;
    if (proxima) {
      const { proximasFases: [, ...restantes], ...base } = destino;
      combatentes = combatentes.map((x) => x.id === destino.id ? { ...base, nome: proxima.nome, vida: proxima.vidaMaxima, vidaMaxima: proxima.vidaMaxima,
        defesa: proxima.defesa, nivel: proxima.nivel, dados: proxima.dados, imagem: proxima.imagem, fase: (destino.fase || 1) + 1, efeitos: undefined, condicoes: undefined,
        ...(restantes.length ? { proximasFases: restantes } : {}) } : x);
      estatisticas = { ...estatisticas, fases: [...estatisticas.fases, `${destino.nome} → ${proxima.nome}`] };
      eventos.push(`${destino.nome} cai e ${proxima.nome} entra em cena.`);
    } else {
      combatentes = combatentes.map((x) => x.id === destino.id ? { ...x, vida } : x);
      if (vida === 0) {
        estatisticas = { ...estatisticas, derrotados: [...estatisticas.derrotados, destino.nome] };
        eventos.push(`${destino.nome} foi derrotado.`);
      }
    }
    return { combatentes, estatisticas, eventos };
  }

  const curar = (parcial, destinoId, valor, texto) => {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    const vida = Math.min(destino.vidaMaxima, destino.vida + valor);
    return { combatentes: parcial.combatentes.map((x) => x.id === destino.id ? { ...x, vida } : x), estatisticas: parcial.estatisticas, eventos: [texto(vida - destino.vida)] };
  };

  // Aplica o resultado de uma rolagem (efeitos de `simulacaoCombate.resolver`) a um alvo. Cura vai para quem agiu quando a ação também causa dano.
  // `resistir(alvo, acao)` devolve o teste de resistência já rolado ({ total, dificuldade, sucesso }): quem resiste sofre metade do dano e escapa do efeito contínuo.
  // Ações com duração em rodadas repetem o mesmo valor no início de cada turno do alvo (dano sem defesa) até acabar.
  // Ações com `area` (em casas) também atingem quem está a até area − 1 casas do alvo, com a mesma rolagem; cada um faz os próprios testes.
  // `acao.negacao` é um teste em que o alvo que passa anula todo o efeito e o dano.
  function usarAcao(c, alvoId, acao, resolucao, resistir) {
    const principal = usarAcaoEm(c, alvoId, acao, resolucao, resistir, false);
    const raio = inteiro(acao.area) - 1;
    if (raio < 1) return principal;
    const centro = c.combatentes.find((x) => x.id === alvoId);
    let estado = principal;
    for (const outro of c.combatentes) {
      if (outro.id === alvoId || outro.vida <= 0 || distancia(centro, outro) > raio) continue;
      if (estado.combatentes.find((x) => x.id === outro.id).vida <= 0 || atual(estado).vida <= 0) continue;
      estado = usarAcaoEm({ ...estado, agiu: false }, outro.id, acao, resolucao, resistir, true);
    }
    return estado;
  }

  function usarAcaoEm(c, alvoId, acao, resolucao, resistir, secundario) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (!secundario) {
      if (c.agiu) throw new Error("A ação deste turno já foi usada.");
      if (!alvo || alvo.vida <= 0) throw new Error("Escolha um alvo em pé.");
      const bloqueio = motivoBloqueio(eu, acao);
      if (bloqueio) throw new Error(`${eu.nome} está ${bloqueio}.`);
      const alcanceAcao = alcanceEfetivo(eu, acao);
      if (alcanceAcao === null) throw new Error("Esta ação não tem alcance definido: defina o alcance no equipamento ou no ritual.");
      if (alcanceAcao === 0 && alvo.id !== eu.id) throw new Error("Essa ação só vale para quem a usa.");
      if (distancia(eu, alvo) > alcanceAcao) throw new Error(`Alvo fora de alcance (${alcanceAcao} casa(s)).`);
      if (alvo.id !== eu.id && !linhaLivre(c, eu, alvo)) throw new Error("Uma parede bloqueia a linha de visão.");
    }
    const negou = acao.negacao && alvo.id !== eu.id && typeof resistir === "function" ? resistir(alvo, { ...acao, resistencia: acao.negacao }) : null;
    const negado = Boolean(negou?.sucesso);
    const efeitos = negado ? [] : (resolucao.efeitos || []).filter((e) => !(secundario && e.tipo === "cura" && (resolucao.efeitos || []).some((o) => o.tipo === "dano" || o.tipo === "sanidade")));
    const temDano = efeitos.some((e) => e.tipo === "dano" || e.tipo === "sanidade");
    const duracao = inteiro(acao.duracao);
    let parcial = { combatentes: c.combatentes, estatisticas: c.estatisticas };
    const eventos = [];
    const condicao = !negado && tiposCondicao.includes(acao.condicao) ? acao.condicao : null;
    if (negado) eventos.push(`${alvo.nome} nega ${acao.nome} (${negou.total} contra ${negou.dificuldade}).`);
    const teste = (temDano || condicao) && acao.resistencia && alvo.id !== eu.id && typeof resistir === "function" ? resistir(alvo, acao) : null;
    const rotuloTeste = teste ? ` ${alvo.nome} ${teste.sucesso ? "resiste" : "falha na resistência"} (${teste.total} contra ${teste.dificuldade}).` : "";
    for (const efeito of efeitos) {
      const destinoId = efeito.tipo === "cura" && temDano ? eu.id : alvo.id;
      const destino = parcial.combatentes.find((x) => x.id === destinoId);
      const resistiu = (efeito.tipo === "dano" || efeito.tipo === "sanidade") && Boolean(teste?.sucesso);
      let aplicado;
      if (efeito.tipo === "sanidade") {
        const valor = resistiu ? Math.floor(efeito.valor / 2) : efeito.valor;
        aplicado = perderSanidade(parcial, destino.id, valor, `${eu.nome} usa ${acao.nome} em ${destino.nome}: ${valor} de dano de sanidade${resistiu ? " (metade)" : ""}.`);
      } else if (efeito.tipo === "dano") {
        const abrigo = destino.id !== eu.id && obstaculoEm(c, destino.x, destino.y) === "cobertura" && !temEfeito(destino, "ignoraDefesa") ? bonusCobertura : 0;
        const perfura = inteiro(acao.perfura);
        const armaduraTotal = temEfeito(destino, "ignoraDefesa") ? 0 : Math.max(0, defesaDe(destino) + abrigo - perfura);
        const metade = resistiu ? Math.floor(efeito.valor / 2) : efeito.valor;
        const valor = acao.naoLetal && destino.id !== eu.id ? Math.min(metade, Math.max(0, destino.vida - 1) + armaduraTotal) : metade;
        aplicado = causarDano(parcial, destino.id, valor, (efetivo) => `${eu.nome} usa ${acao.nome}${resolucao.critico ? " (crítico)" : ""} em ${destino.nome}: ${valor} de dano${resistiu ? " (metade)" : ""}${acao.naoLetal ? " (não letal)" : ""}${perfura ? ` (ignora ${perfura} de armadura)` : ""}${armaduraTotal ? `, −${armaduraTotal} de armadura${abrigo ? " (cobertura)" : ""}` : ""} = ${efetivo} PV.${rotuloTeste}`, true, abrigo - perfura);
      } else if (efeito.tipo === "curaSanidade") {
        aplicado = recuperarSanidade(parcial, destino.id, efeito.valor, `${eu.nome} usa ${acao.nome}:`);
      } else {
        aplicado = curar(parcial, destino.id, efeito.valor, (curado) => `${eu.nome} usa ${acao.nome}: ${destino.nome} recupera ${curado} PV.`);
      }
      parcial = { combatentes: aplicado.combatentes, estatisticas: aplicado.estatisticas };
      eventos.push(...aplicado.eventos);
      const depois = parcial.combatentes.find((x) => x.id === destino.id);
      if (duracao > 0 && ["dano", "cura"].includes(efeito.tipo) && !resistiu && depois.vida > 0 && depois.fase === destino.fase) {
        const novo = { nome: acao.nome, tipo: efeito.tipo, valor: efeito.valor, rodadas: duracao, origem: eu.nome };
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => x.id === depois.id ? { ...x, efeitos: [...(x.efeitos || []), novo].slice(-20) } : x) };
        eventos.push(`${acao.nome} continua em ${depois.nome} por ${duracao} rodada(s).`);
      }
    }
    if (condicao) {
      const depois = parcial.combatentes.find((x) => x.id === alvo.id);
      if (teste?.sucesso && !temDano) eventos.push(`${eu.nome} usa ${acao.nome} em ${alvo.nome}: ${alvo.nome} resiste (${teste.total} contra ${teste.dificuldade}).`);
      else if ((depois.imunidades || []).includes(condicao)) eventos.push(`${alvo.nome} é imune a ${condicao} (armadura).`);
      else if (!teste?.sucesso && depois.vida > 0 && depois.fase === alvo.fase) {
        const rodadas = Math.max(1, duracao);
        const nova = { tipo: condicao, rodadas, origem: eu.nome };
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => x.id === alvo.id ? { ...x, condicoes: [...(x.condicoes || []).filter((k) => k.tipo !== condicao), nova] } : x) };
        eventos.push(`${alvo.nome} fica ${condicao} por ${rodadas} rodada(s).${!temDano ? rotuloTeste : ""}`);
      }
    }
    if (resolucao.medo) eventos.push(`${eu.nome} está amedrontado: dado de medo ${resolucao.medo.valor}, ${resolucao.medo.invalidados} dado(s) invalidado(s).`);
    const remover = !negado && Array.isArray(acao.remove) ? acao.remove.filter((t) => tiposCondicao.includes(t)) : [];
    if (remover.length) {
      const antes = parcial.combatentes.find((x) => x.id === alvo.id);
      const tirar = (antes.condicoes || []).filter((k) => remover.includes(k.tipo)).map((k) => k.tipo);
      if (tirar.length) {
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => {
          if (x.id !== alvo.id) return x;
          const { condicoes: _, ...resto } = x;
          const restantes = x.condicoes.filter((k) => !remover.includes(k.tipo));
          return restantes.length ? { ...resto, condicoes: restantes } : resto;
        }) };
        eventos.push(`${eu.nome} usa ${acao.nome}: ${alvo.nome} deixa de estar ${tirar.join(", ")}.`);
      }
    }
    if (!efeitos.length && !condicao && !eventos.length) eventos.push(`${eu.nome} usa ${acao.nome} em ${alvo.nome}, sem efeito.`);
    // Propriedade Recarga: o próximo turno de quem atacou é gasto recarregando.
    const combatentes = acao.recarga && !secundario ? parcial.combatentes.map((x) => x.id === eu.id ? { ...x, recarregando: true } : x) : parcial.combatentes;
    if (acao.recarga && !secundario) eventos.push(`${eu.nome} precisará recarregar ${acao.nome} no próximo turno.`);
    return validar({ ...c, agiu: true, combatentes, estatisticas: parcial.estatisticas, historico: [...c.historico, ...eventos].slice(-maxHistorico) });
  }

  // No início do turno, os efeitos contínuos do combatente agem e perdem uma rodada.
  function aplicarContinuos(c, id) {
    const alvo = c.combatentes.find((x) => x.id === id);
    const dots = alvo ? [...pvPorTurno(alvo), ...pdPorTurno(alvo)] : [];
    if (!alvo?.efeitos?.length && !dots.length) return c;
    let parcial = { combatentes: c.combatentes, estatisticas: c.estatisticas };
    const eventos = [];
    for (const efeito of [...(alvo.efeitos || []), ...dots]) {
      const atualAlvo = parcial.combatentes.find((x) => x.id === id);
      if (atualAlvo.vida <= 0) break;
      const aplicado = efeito.tipo === "curaSanidade"
        ? recuperarSanidade(parcial, id, efeito.valor, `${efeito.nome} (de ${efeito.origem}) age em ${atualAlvo.nome}:`)
        : efeito.tipo === "dano"
        ? causarDano(parcial, id, efeito.valor, (efetivo) => `${efeito.nome} (de ${efeito.origem}) causa ${efetivo} PV a ${atualAlvo.nome}.`, false)
        : curar(parcial, id, efeito.valor, (curado) => `${efeito.nome} (de ${efeito.origem}) cura ${curado} PV de ${atualAlvo.nome}.`);
      parcial = { combatentes: aplicado.combatentes, estatisticas: aplicado.estatisticas };
      eventos.push(...aplicado.eventos);
    }
    const restantes = (alvo.efeitos || []).map((e) => ({ ...e, rodadas: e.rodadas - 1 })).filter((e) => e.rodadas > 0);
    const combatentes = parcial.combatentes.map((x) => {
      if (x.id !== id) return x;
      const { efeitos: _, ...resto } = x;
      return restantes.length && x.vida > 0 ? { ...resto, efeitos: restantes } : resto;
    });
    return { ...c, combatentes, estatisticas: parcial.estatisticas, historico: [...c.historico, ...eventos].slice(-maxHistorico) };
  }

  function resultado(c) {
    if (c.combatentes.find((x) => x.lado === "jogador").vida <= 0) return "derrota";
    return vivos(c, "inimigo").length ? null : "vitoria";
  }

  // Ao fim do turno de quem sofre a condição, ela perde uma rodada.
  function expirarCondicoes(c, id) {
    return { ...c, combatentes: c.combatentes.map((x) => {
      if (x.id !== id || !x.condicoes?.length) return x;
      const { condicoes: _, ...resto } = x;
      const restantes = x.condicoes.map((k) => ({ ...k, rodadas: k.rodadas - 1 })).filter((k) => k.rodadas > 0);
      return restantes.length ? { ...resto, condicoes: restantes } : resto;
    }) };
  }

  function finalizarTurno(c) {
    validar(c);
    let estado = expirarCondicoes(c, c.ordem[c.turno]);
    for (let i = 0; i < c.ordem.length; i++) {
      const turno = (estado.turno + 1) % c.ordem.length;
      estado = { ...estado, turno, rodada: turno === 0 ? estado.rodada + 1 : estado.rodada };
      const id = c.ordem[turno];
      if (estado.combatentes.find((x) => x.id === id).vida <= 0) continue;
      estado = aplicarContinuos(estado, id);
      const quem = estado.combatentes.find((x) => x.id === id);
      if (quem.vida <= 0) continue;
      if (temEfeito(quem, "perdeTurno")) {
        estado = registrar(expirarCondicoes(estado, id), `${quem.nome} está ${(quem.condicoes || []).find((k) => efeitosCondicao[k.tipo]?.perdeTurno).tipo} e perde o turno.`);
        continue;
      }
      break;
    }
    const quemAgora = estado.combatentes.find((x) => x.id === estado.ordem[estado.turno]);
    if (quemAgora.recarregando) {
      const livre = { ...estado, combatentes: estado.combatentes.map((x) => x.id === quemAgora.id ? (({ recarregando: _, ...resto }) => resto)(x) : x) };
      return validar({ ...registrar(livre, `${quemAgora.nome} gasta a ação do turno recarregando.`), movido: 0, agiu: true });
    }
    return validar({ ...estado, movido: 0, agiu: false, ...(quemAgora.lado === "jogador" ? { reacoes: 0 } : {}) });
  }

  // Casa alcançável mais próxima da distância ideal do alvo (a atual conta); dentro do alcance, casas sem linha de visão perdem.
  function melhorCasa(c, eu, alvo, ideal, alcanceMax) {
    const restante = Math.max(0, movimentoDe(eu) - c.movido);
    let melhor = null;
    for (const [chave, custo] of custosDe(c, eu, restante)) {
      const [x, y] = chave.split(",").map(Number);
      if (ocupada(c, x, y, eu.id)) continue;
      const d = distancia({ x, y }, alvo);
      const semVisao = d <= alcanceMax && !linhaLivre(c, { x, y }, alvo);
      const pontos = [Math.abs(d - ideal) + (semVisao ? 1 : 0) + (d < 1 ? 100 : 0), custo];
      if (!melhor || pontos[0] < melhor.pontos[0] || (pontos[0] === melhor.pontos[0] && pontos[1] < melhor.pontos[1])) melhor = { x, y, pontos };
    }
    return melhor;
  }

  const oponentes = (c, eu) => c.combatentes.filter((x) => x.vida > 0 && (eu.lado === "inimigo" ? x.lado !== "inimigo" : x.lado === "inimigo"));

  // Convencer um NPC inimigo: o teste do jogador (Carisma, por exemplo) precisa alcançar 12 + nível do NPC, 4 a menos se ele hesitou.
  function convencer(c, alvoId, total) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (eu.lado !== "jogador") throw new Error("Só o personagem pode convencer.");
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (!alvo || alvo.vida <= 0 || alvo.tipo !== "npc" || alvo.lado !== "inimigo") throw new Error("Só dá para convencer um NPC inimigo em pé.");
    if (temEfeito(alvo, "surdo")) throw new Error(`${alvo.nome} está surdo e não ouve a conversa.`);
    if (distancia(eu, alvo) > alcanceConversa) throw new Error(`O NPC está longe para conversar (${alcanceConversa} casas).`);
    const dificuldade = 12 + alvo.nivel - (alvo.hesitou ? 4 : 0);
    const ok = total >= dificuldade;
    const texto = ok ? `${eu.nome} convence ${alvo.nome} (${total} contra ${dificuldade}): ele se volta contra seus antigos companheiros.`
      : `${eu.nome} tenta convencer ${alvo.nome}, mas ${total} não alcança ${dificuldade}.`;
    const combatentes = c.combatentes.map((x) => x.id === alvo.id && ok ? { ...x, lado: "aliado", hesitou: false } : x);
    const estatisticas = ok ? { ...c.estatisticas, convencidos: [...(c.estatisticas.convencidos || []), alvo.nome] } : c.estatisticas;
    return validar({ ...registrar(c, texto), agiu: true, combatentes, estatisticas });
  }

  // Criaturas e NPCs agem sozinhos contra o oponente mais próximo. Só NPCs hesitam (d6 = 1); um 6 faz o combatente preferir habilidades.
  function turnoAutomatico(c, { acoesDe, resolver, resistir, reagir = false, rng = Math.random }) {
    validar(c);
    const eu = atual(c);
    const alvos = oponentes(c, eu);
    if (!alvos.length || c.agiu) return c;
    const proximoAlvo = alvos.reduce((melhor, x) => (distancia(eu, x) < distancia(eu, melhor) ? x : melhor));
    // Confuso: escolhe qualquer outro combatente em pé, aliado ou não.
    const todos = c.combatentes.filter((x) => x.vida > 0 && x.id !== eu.id);
    const alvo = temEfeito(eu, "aleatorio") && todos.length ? todos[Math.min(todos.length - 1, Math.floor(rng() * todos.length))] : proximoAlvo;
    const instinto = Math.floor(rng() * 6) + 1;
    if (eu.tipo === "npc" && instinto === 1) {
      return registrar({ ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: true } : x) },
        `${eu.nome} hesita e baixa a guarda: talvez dê para convencê-lo.`);
    }
    const base = eu.hesitou ? { ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: false } : x) } : c;
    // NPCs só usam o que os PD pagam; criaturas não têm PD e os custos não se aplicam a elas.
    const pd = eu.tipo === "npc" && Number.isSafeInteger(eu.determinacao) ? eu.determinacao : Infinity;
    const usaveis = acoesDe(eu).filter((a) => ofensiva(a) && alcanceEfetivo(eu, a) > 0 && !motivoBloqueio(eu, a) && (a.custoPD || 0) <= pd);
    const ia = iaEfetiva(eu);
    const acoes = ia?.acoes ? usaveis.filter((a) => ia.acoes.includes(a.nome)) : usaveis;
    const maiorAlcance = Math.max(1, ...acoes.map((a) => alcanceEfetivo(eu, a)));
    // Sem distância definida, quem tem ação à distância prefere ficar no alcance máximo; os demais ficam colados.
    const ideal = Math.min(ia?.distancia ?? maiorAlcance, maiorAlcance);
    let proximo = base;
    const casa = melhorCasa(base, eu, alvo, ideal, maiorAlcance);
    if (casa && (casa.x !== eu.x || casa.y !== eu.y)) proximo = mover(base, casa.x, casa.y);
    const distanciaFinal = distancia(atual(proximo), alvo);
    const alcancaveis = acoes.filter((a) => alcanceEfetivo(eu, a) >= distanciaFinal);
    // Sem preferência do mestre, habilidades têm prioridade sempre que puderem ser usadas.
    const habilidades = alcancaveis.filter((a) => a.tipo === "Habilidade");
    const candidatas = !ia?.acoes && habilidades.length ? habilidades : alcancaveis;
    const acao = candidatas.length ? candidatas[Math.min(candidatas.length - 1, Math.floor(rng() * candidatas.length))] : null;
    const alcanceAcao = acao ? alcanceEfetivo(eu, acao) : maiorAlcance;
    const agora = atual(proximo);
    if (!acao && acoes.length) return registrar(proximo, `${eu.nome} não alcança ${alvo.nome} neste turno.`);
    if (!acao) return registrar(proximo, `${eu.nome} não tem ação ofensiva utilizável.`);
    if (distancia(agora, alvo) > alcanceAcao) return registrar(proximo, `${eu.nome} não alcança ${alvo.nome} neste turno.`);
    if (!linhaLivre(proximo, agora, alvo)) return registrar(proximo, `${eu.nome} não enxerga ${alvo.nome} por causa de uma parede.`);
    const resolucao = resolver(agora, acao);
    const custo = eu.tipo === "npc" && Number.isSafeInteger(eu.determinacao) ? acao.custoPD || 0 : 0;
    if (custo) proximo = { ...proximo, combatentes: proximo.combatentes.map((x) => (x.id === eu.id ? { ...x, determinacao: x.determinacao - custo } : x)) };
    // O personagem pode reagir a ataques com teste; o golpe fica pendente até a escolha dele.
    if (reagir && alvo.lado === "jogador" && alvo.vida > 0 && resolucao.teste && (resolucao.efeitos || []).some((e) => e.tipo === "dano" || e.tipo === "sanidade")) {
      return registrar({ ...proximo, reacaoPendente: { atacanteId: eu.id, acao, resolucao } }, `${eu.nome} ataca ${alvo.nome} com ${acao.nome}: ${alvo.nome} pode reagir.`);
    }
    return usarAcao(proximo, alvo.id, acao, resolucao, resistir);
  }

  // Passos de penalidade da próxima reação: 0 na primeira do round, +1 a cada reação seguinte.
  const passosDeReacao = (c) => Math.max(0, inteiro(c.reacoes));

  // Resolve o golpe pendente: "nenhuma" sofre o ataque; as demais disputam o teste de reação contra o do atacante.
  // `danoContra` é o dano já rolado com a arma principal do personagem; sem ele o revide vale metade do teste.
  function resolverReacao(c, escolha, totalReacao, resistir, danoContra) {
    validar(c);
    const pendente = c.reacaoPendente;
    if (!pendente) throw new Error("Não há ataque para reagir.");
    const { reacaoPendente: _, ...base } = c;
    const eu = atual(base);
    if (escolha === "nenhuma") return usarAcao(base, "jogador", pendente.acao, pendente.resolucao, resistir);
    if (!["defender", "contra-atacar", "esquivar"].includes(escolha)) throw new Error("Reação inválida.");
    const jogador = base.combatentes.find((x) => x.lado === "jogador");
    const contra = pendente.resolucao.teste.total;
    const total = inteiro(totalReacao);
    const venceu = total >= contra;
    const gastas = { ...base, reacoes: passosDeReacao(base) + 1 };
    const rotulo = `${jogador.nome} ${escolha === "defender" ? "defende" : escolha === "esquivar" ? "se esquiva" : "contra-ataca"} (${total} contra ${contra})`;
    if (!venceu) return usarAcao(registrar(gastas, `${rotulo} e falha.`), "jogador", pendente.acao, pendente.resolucao, resistir);
    if (escolha === "defender") {
      const efeitos = pendente.resolucao.efeitos.map((e) => ({ ...e, valor: Math.floor(e.valor / 2) }));
      return usarAcao(registrar(gastas, `${rotulo} e reduz o golpe pela metade.`), "jogador", pendente.acao, { ...pendente.resolucao, efeitos }, resistir);
    }
    let parcial = { combatentes: gastas.combatentes, estatisticas: gastas.estatisticas };
    const eventos = [`${rotulo} e evita o golpe de ${eu.nome}.`];
    if (escolha === "contra-atacar") {
      const valor = Number.isSafeInteger(danoContra) ? Math.max(0, danoContra) : Math.max(1, Math.floor(total / 2));
      const aplicado = causarDano(parcial, eu.id, valor, (efetivo) => `${jogador.nome} contra-ataca ${eu.nome}: ${efetivo} PV de dano.`);
      parcial = { combatentes: aplicado.combatentes, estatisticas: aplicado.estatisticas };
      eventos.push(...aplicado.eventos);
    }
    return validar({ ...gastas, agiu: true, combatentes: parcial.combatentes, estatisticas: parcial.estatisticas, historico: [...gastas.historico, ...eventos].slice(-maxHistorico) });
  }

  function resumo(c) {
    const fim = resultado(c);
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    const linhas = [`Combate: ${fim === "vitoria" ? "vitória" : fim === "derrota" ? "derrota" : "encerrado antes do fim"} em ${c.rodada} rodada(s).`,
      `${jogador.nome} causou ${c.estatisticas.danoCausado} PV de dano e sofreu ${c.estatisticas.danoSofrido} PV (restam ${jogador.vida} de ${jogador.vidaMaxima}).`];
    if (c.estatisticas.derrotados.length) linhas.push(`Derrotados: ${c.estatisticas.derrotados.join(", ")}.`);
    if (c.estatisticas.convencidos?.length) linhas.push(`NPCs convencidos: ${c.estatisticas.convencidos.join(", ")}.`);
    if (c.estatisticas.fases.length) linhas.push(`Fases do chefe: ${c.estatisticas.fases.join("; ")}.`);
    const foragidos = vivos(c, "inimigo").map((x) => x.nome);
    if (foragidos.length) linhas.push(`Ainda em pé: ${foragidos.join(", ")}.`);
    return linhas.join(" ");
  }

  return { bonusCobertura, tiposObstaculo, obstaculoEm, custosDe, linhaLivre, gerarObstaculos, get largura() { return largura; }, get altura() { return altura; }, definirGrade, movimentoPadrao, movimentoDe, penalidadesDe, passosDeReacao, resolverReacao, defesaDe, efeitosCondicao, motivoBloqueio, alcanceEfetivo, tiposCondicao, alcance, distancia, validar, iniciar, adicionarCombatentes, ofensiva, iaDe, iaValida, mover, usarAcao, finalizarTurno, turnoAutomatico, convencer, resultado, resumo, atual, vivos };
})();

if (typeof module !== "undefined" && module.exports) module.exports = combateSolo;
