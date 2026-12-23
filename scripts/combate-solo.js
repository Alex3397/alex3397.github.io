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
  const maxCombatentes = 101;
  const maxRegistros = 1000;
  const maxHistorico = 200;
  const inteiro = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);
  // Grade hexagonal em linhas deslocadas ("odd-r"): x é a coluna e y a linha; a distância conta hexágonos.
  const cubo = ({ x, y }) => { const q = x - (y - (y & 1)) / 2; return { q, r: y, s: -q - y }; };
  const distanciaHex = (a, b) => {
    const p = cubo(a);
    const o = cubo(b);
    return Math.max(Math.abs(p.q - o.q), Math.abs(p.r - o.r), Math.abs(p.s - o.s));
  };
  const tamanhoDe = (combatente) => {
    const tamanho = Number(combatente.tamanho ?? 1);
    if (![0.5, 1, 2, 3, 4].includes(tamanho)) throw new Error("Tamanho de combatente inválido.");
    return tamanho;
  };
  function casasOcupadas(combatente) {
    const tamanho = tamanhoDe(combatente);
    const { q, r } = cubo(combatente);
    const offsets = [];
    if (tamanho <= 1) offsets.push([0, 0]);
    else if (tamanho === 2) offsets.push([0, 0], [1, 0], [0, 1]);
    else {
      const limite = tamanho === 3 ? 1 : 2;
      for (let dq = -1; dq <= limite; dq++) for (let dr = -1; dr <= limite; dr++) {
        if (dq + dr >= -1 && dq + dr <= limite) offsets.push([dq, dr]);
      }
    }
    return offsets.map(([dq, dr]) => {
      const linha = r + dr;
      return { x: q + dq + (linha - (linha & 1)) / 2, y: linha };
    });
  }
  const distancia = (a, b) => Math.min(...casasOcupadas(a).flatMap((p) => casasOcupadas(b).map((o) => distanciaHex(p, o))));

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
  const presente = (o) => o.vida > 0 || o.morrendo === true || o.estabilizado === true;
  const ocupanteEm = (c, x, y, ignorar) => c.combatentes.find((o) => presente(o) && o.id !== ignorar
    && casasOcupadas(o).some((p) => p.x === x && p.y === y));
  const ocupada = (c, x, y, ignorar) => Boolean(ocupanteEm(c, x, y, ignorar));
  // Cenário: parede (bloqueia movimento e linha de visão), terreno difícil (custa 2 de movimento) e cobertura (+2 de armadura para quem está nela contra golpes diretos). Valores sugeridos para playtest.
  const tiposObstaculo = ["parede", "dificil", "cobertura"];
  const bonusCobertura = 2;
  const dadosObstaculo = (c, x, y) => (c.obstaculos || []).find((o) => o.x === x && o.y === y);
  const obstaculoEm = (c, x, y) => dadosObstaculo(c, x, y)?.tipo || null;
  const vizinhos = (x, y) => (y % 2 ? [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]])
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter((p) => dentro(p.x, p.y));
  function posicaoPermitida(c, eu, x, y, passagem = false) {
    const casas = casasOcupadas({ ...eu, x, y });
    if (casas.some((p) => {
      const obstaculo = dadosObstaculo(c, p.x, p.y);
      return !dentro(p.x, p.y) || (obstaculo?.tipo === "parede"
        && !(passagem && (obstaculo.tamanho ?? Infinity) < tamanhoDe(eu)));
    })) return false;
    return casas.every((p) => {
      const outro = ocupanteEm(c, p.x, p.y, eu.id);
      return !outro || (passagem && (!hostis(eu, outro) || tamanhoDe(outro) < tamanhoDe(eu)));
    });
  }
  const custoPasso = (c, eu, p) => casasOcupadas({ ...eu, ...p })
    .some((casa) => obstaculoEm(c, casa.x, casa.y) === "dificil") ? 2 : 1;
  const engajado = (c, eu) => c.combatentes.some((outro) => outro.vida > 0 && hostis(eu, outro)
    && tamanhoDe(outro) >= tamanhoDe(eu) && distancia(eu, outro) <= 1);
  // Custo mínimo por posição da âncora; entrar em engajamento encerra esse deslocamento.
  function custosDe(c, eu, limite = Infinity) {
    const custos = new Map([[`${eu.x},${eu.y}`, 0]]);
    custos.anteriores = new Map();
    const ocupantes = new Map();
    const ameacas = new Set();
    for (const outro of c.combatentes) {
      if (!presente(outro) || outro.id === eu.id) continue;
      for (const casa of casasOcupadas(outro)) {
        ocupantes.set(`${casa.x},${casa.y}`, outro);
        if (outro.vida > 0 && hostis(eu, outro) && tamanhoDe(outro) >= tamanhoDe(eu)) {
          ameacas.add(`${casa.x},${casa.y}`);
          for (const vizinho of vizinhos(casa.x, casa.y)) ameacas.add(`${vizinho.x},${vizinho.y}`);
        }
      }
    }
    const obstaculos = new Map();
    for (const p of c.obstaculos || []) {
      const chave = `${p.x},${p.y}`;
      if (!obstaculos.has(chave)) obstaculos.set(chave, p);
    }
    const fila = [{ x: eu.x, y: eu.y, custo: 0 }];
    while (fila.length) {
      fila.sort((a, b) => a.custo - b.custo);
      const atualCasa = fila.shift();
      if (atualCasa.custo > custos.get(`${atualCasa.x},${atualCasa.y}`)) continue;
      if (atualCasa.custo > 0 && casasOcupadas({ ...eu, ...atualCasa }).some((p) => ameacas.has(`${p.x},${p.y}`))) continue;
      for (const v of vizinhos(atualCasa.x, atualCasa.y)) {
        const casas = casasOcupadas({ ...eu, ...v });
        if (casas.some((p) => {
          const chave = `${p.x},${p.y}`;
          const outro = ocupantes.get(chave);
          const obstaculo = obstaculos.get(chave);
          return !dentro(p.x, p.y) || (obstaculo?.tipo === "parede" && (obstaculo.tamanho ?? Infinity) >= tamanhoDe(eu))
            || (outro && hostis(eu, outro) && tamanhoDe(outro) >= tamanhoDe(eu));
        })) continue;
        const custo = atualCasa.custo + (casas.some((p) => obstaculos.get(`${p.x},${p.y}`)?.tipo === "dificil") ? 2 : 1);
        const chave = `${v.x},${v.y}`;
        if (custo > limite || custo >= (custos.get(chave) ?? Infinity)) continue;
        custos.set(chave, custo);
        custos.anteriores.set(chave, { x: atualCasa.x, y: atualCasa.y });
        fila.push({ ...v, custo });
      }
    }
    return custos;
  }
  function caminhoDe(c, eu, destino, custos = custosDe(c, eu)) {
    if (!custos.has(`${destino.x},${destino.y}`)) throw new Error("Não há caminho até essa casa.");
    const caminho = [destino];
    let casa = destino;
    while (casa.x !== eu.x || casa.y !== eu.y) {
      const anterior = custos.anteriores?.get(`${casa.x},${casa.y}`);
      if (!anterior) throw new Error("Não foi possível reconstruir o caminho de movimento.");
      caminho.unshift(anterior);
      casa = anterior;
    }
    return caminho;
  }
  const paraCubo = (p) => { const q = p.x - (p.y - (p.y & 1)) / 2; return { q, r: p.y, s: -q - p.y }; };
  function arredondar(q, r, s) {
    let rq = Math.round(q); let rr = Math.round(r); let rs = Math.round(s);
    const dq = Math.abs(rq - q); const dr = Math.abs(rr - r); const ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; else rs = -rq - rr;
    return { x: rq + (rr - (rr & 1)) / 2, y: rr };
  }
  // Linha de visão: nenhuma parede nas casas entre os dois hexágonos.
  function linhaEntreCasas(c, a, b, tamanhoObservador) {
    const n = distanciaHex(a, b);
    const p = paraCubo(a);
    const o = paraCubo(b);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const casa = arredondar(p.q + (o.q - p.q) * t + 1e-6, p.r + (o.r - p.r) * t + 2e-6, p.s + (o.s - p.s) * t - 3e-6);
      const obstaculo = dadosObstaculo(c, casa.x, casa.y);
      if (obstaculo?.tipo === "parede" && (obstaculo.tamanho ?? Infinity) > tamanhoObservador) return false;
    }
    return true;
  }
  function linhaLivre(c, a, b, alcanceMaximo = Infinity) {
    return casasOcupadas(a).some((p) => casasOcupadas(b).some((o) =>
      distanciaHex(p, o) <= alcanceMaximo && linhaEntreCasas(c, p, o, tamanhoDe(a))));
  }
  // Sorteia paredes e terrenos difíceis nas colunas centrais, longe da posição inicial dos lados.
  function gerarObstaculos(rng = Math.random) {
    const usados = new Set();
    const obstaculos = [];
    const sortear = (tipo, quantidade, minimo, maximo) => {
      const disponiveis = [];
      for (let y = 0; y < altura; y++) for (let x = minimo; x <= maximo; x++) {
        if (!usados.has(`${x},${y}`)) disponiveis.push({ x, y });
      }
      for (let i = 0; i < quantidade && disponiveis.length; i++) {
        const indice = Math.floor(rng() * disponiveis.length);
        const { x, y } = disponiveis[indice];
        disponiveis[indice] = disponiveis[disponiveis.length - 1];
        disponiveis.pop();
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
    desprevenido: { defesa: -2 }, regenerando: { pv: 2, benefico: true }, "regeneracao de determinacao": { pd: 2, benefico: true }, protegido: { defesa: 2, benefico: true },
    inspirado: { teste: -2, benefico: true }, acelerado: { mov: 2, benefico: true }, fortalecido: { dano: -2, benefico: true }
  };
  const mentais = new Set(["amedrontado", "abalado", "alquebrado", "confuso", "fascinado", "regeneracao de determinacao", "inspirado"]);
  const mistos = new Set(["apavorado", "inconsciente", "debilitado"]);
  for (const [nome, efeito] of Object.entries(efeitosCondicao)) {
    efeito.dominio = mentais.has(nome) ? "mental" : mistos.has(nome) ? "ambos" : "fisico";
  }
  const tiposCondicao = Object.keys(efeitosCondicao);
  if (typeof regrasCatalogo !== "undefined") {
    const padroes = structuredClone(efeitosCondicao);
    regrasCatalogo.assinar((regras) => {
      for (const chave of Object.keys(efeitosCondicao)) delete efeitosCondicao[chave];
      Object.assign(efeitosCondicao, structuredClone(padroes));
      for (const regra of regras.filter((r) => r.tipo === "condicao")) {
        efeitosCondicao[regra.chave] = { ...efeitosCondicao[regra.chave], ...regra.parametros };
      }
      tiposCondicao.splice(0, tiposCondicao.length, ...Object.keys(efeitosCondicao));
    });
  }
  const condicaoValida = (k) => k && tiposCondicao.includes(k.tipo) && Number.isSafeInteger(k.rodadas) && k.rodadas >= 1 && k.rodadas <= 100 && typeof k.origem === "string"
    && (k.origemId === undefined || typeof k.origemId === "string");

  const consequenciasDe = (eu) => {
    const condicoes = eu.consequencias?.condicoes || [];
    const regras = typeof module !== "undefined" && module.exports ? require("./consequencias-rpg.js")
      : typeof consequenciasRpg !== "undefined" ? consequenciasRpg : null;
    if (condicoes.length && !regras) throw new Error("As regras de consequências não estão disponíveis.");
    return regras?.efeitos(condicoes);
  };
  // Condições passivas vêm da armadura equipada e valem o combate inteiro.
  const efeitosDe = (eu) => [...(eu.condicoes || []).map((k) => k.tipo), ...(eu.passivas || [])].map((tipo) => efeitosCondicao[tipo]).filter(Boolean);
  const soma = (eu, campo) => efeitosDe(eu).reduce((total, e) => total + (e[campo] || 0), 0);
  const tem = (eu, tipo) => (eu.condicoes || []).some((k) => k.tipo === tipo) || (eu.passivas || []).includes(tipo);
  const temEfeito = (eu, campo) => efeitosDe(eu).some((e) => e[campo]);
  const penalidadesDe = (eu) => ({ medo: temEfeito(eu, "medo"), dano: soma(eu, "dano"), teste: soma(eu, "teste") });
  const defesaDe = (eu) => (temEfeito(eu, "ignoraDefesa") ? 0 : Math.max(0, eu.defesa + soma(eu, "defesa") + (consequenciasDe(eu)?.defesa || 0)));
  const pvPorTurno = (eu) => [...(eu.condicoes || []), ...(eu.passivas || []).map((tipo) => ({ tipo, origem: "armadura" }))].filter((k) => efeitosCondicao[k.tipo]?.pv)
    .map((k) => ({ nome: k.tipo, tipo: efeitosCondicao[k.tipo].pv < 0 ? "dano" : "cura", valor: Math.abs(efeitosCondicao[k.tipo].pv), origem: k.origem, origemId: k.origemId }));
  const pdPorTurno = (eu) => [...(eu.condicoes || []), ...(eu.passivas || []).map((tipo) => ({ tipo, origem: "armadura" }))].filter((k) => efeitosCondicao[k.tipo]?.pd)
    .map((k) => ({ nome: k.tipo, tipo: efeitosCondicao[k.tipo].pd < 0 ? "sanidade" : "curaSanidade", valor: Math.abs(efeitosCondicao[k.tipo].pd), origem: k.origem }));
  function motivoBloqueio(eu, acao) {
    if (eu.vida <= 0) return `${eu.morrendo ? "morrendo" : "derrotado"}: não pode agir`;
    if (eu.concentracao) return "concentrando: não pode agir antes de concluir a conjuração";
    const tipos = [...(eu.condicoes || []).map((k) => k.tipo), ...(eu.passivas || [])];
    const bloqueador = (bloqueio) => tipos.find((tipo) => efeitosCondicao[tipo]?.bloqueia === bloqueio);
    const habilidade = bloqueador("Habilidade");
    if (habilidade && acao.tipo === "Habilidade") return `${habilidade}: não pode usar habilidades nem rituais`;
    if (acao.semMunicao) return "sem munição: a arma precisa de munição na mochila ou no colete";
    const arma = bloqueador("Arma");
    if (arma && acao.tipo === "Arma") return `${arma}: não pode usar armas`;
    const ofensivaBloqueada = bloqueador("Ofensiva");
    if (ofensivaBloqueada && ofensiva(acao) && acao.tipo !== "Item") return `${ofensivaBloqueada}: não consegue agir contra ninguém`;
    return "";
  }
  function alcanceEfetivo(eu, acao) {
    const a = alcance(acao);
    if (a === null) return a;
    if (a > 1 && temEfeito(eu, "alcance1")) return 1;
    return a >= 1 ? Math.max(a, inteiro(acao.alcanceMin)) + inteiro(acao.alcanceExtra) : a;
  }
  function movimentoDe(eu) {
    if (eu.vida <= 0 || eu.concentracao) return 0;
    const efeitos = efeitosDe(eu);
    if (efeitos.some((e) => e.mov === "zero")) return 0;
    const consequencias = consequenciasDe(eu);
    const base = efeitos.some((e) => e.mov === "metade") || consequencias?.movimentoMetade ? Math.floor(eu.movimento / 2) : eu.movimento;
    return Math.max(0, base - (consequencias?.movimentoReduzido || 0) + efeitos.reduce((total, e) => total + (typeof e.mov === "number" ? e.mov : 0), 0));
  }

  function efeitoValido(e) {
    return e && typeof e.nome === "string" && ["dano", "cura", "sanidade", "curaSanidade"].includes(e.tipo) && Number.isSafeInteger(e.valor) && e.valor >= 0
      && Number.isSafeInteger(e.rodadas) && e.rodadas >= 1 && e.rodadas <= 100 && typeof e.origem === "string"
      && (e.origemId === undefined || typeof e.origemId === "string")
      && (e.natureza === undefined || ["calor", "luz", "calorELuz"].includes(e.natureza));
  }
  const efeitoArmaduraValido = (a) => a && a.tipo === "Armadura" && typeof a.nome === "string"
    && Number.isSafeInteger(a.area) && a.area >= 1 && a.area <= 20 && Number.isSafeInteger(a.duracao)
    && a.duracao >= 0 && a.duracao <= 100 && Number.isSafeInteger(a.duracaoCondicao)
    && a.duracaoCondicao >= 0 && a.duracaoCondicao <= 100 && Array.isArray(a.remove);

  const manutencaoInvocacaoValida = (m) => Boolean(m && typeof m === "object" && !Array.isArray(m)
    && ["permanece", "aliado", "inimigo", "desaparece"].includes(m.aoFalhar)
    && Array.isArray(m.testes) && m.testes.length >= 1 && m.testes.length <= 2
    && m.testes.every((t) => t && ["", "fisico", "mente", "emocao"].includes(t.atributo)
      && typeof t.pericia === "string" && /^[a-z]{0,30}$/.test(t.pericia) && (t.atributo || t.pericia)
      && Number.isSafeInteger(t.dificuldade) && t.dificuldade >= 1 && t.dificuldade <= 100));

  function validar(c) {
    if (Array.isArray(c?.combatentes) && c.combatentes.some((x) =>
      x && (x.gestacao !== undefined || x.nascimentoPendente !== undefined
        || x.eventoInvocacaoGestacao !== undefined || x.reducoesDefesa !== undefined || x.concentracao?.acao?.gestacao !== undefined))) {
      throw new Error("Esta batalha salva usa gestação, uma regra removida. Ela não foi alterada; iniciar outra batalha substituirá o salvamento atual.");
    }
    if (!c || c.versao !== 1 || (c.tamanhos !== undefined && c.tamanhos !== 1)
      || (c.morrendoVersao !== undefined && c.morrendoVersao !== 1) || !Array.isArray(c.combatentes) || c.combatentes.length < 2 || c.combatentes.length > maxRegistros
      || c.combatentes.filter((x) => x && x.vida > 0).length > maxCombatentes
      || !Array.isArray(c.ordem) || c.ordem.length !== c.combatentes.length
      || !Number.isSafeInteger(c.turno) || c.turno < 0 || c.turno >= c.ordem.length
      || !Number.isSafeInteger(c.rodada) || c.rodada < 1 || !Number.isSafeInteger(c.movido) || c.movido < 0
      || typeof c.agiu !== "boolean" || !Array.isArray(c.historico) || c.historico.some((t) => typeof t !== "string")
      || (c.auras !== undefined && (!Array.isArray(c.auras) || c.auras.length > maxRegistros || c.auras.some((a) =>
        !a || typeof a.origemId !== "string" || !c.combatentes.some((x) => x.id === a.origemId)
        || !Number.isSafeInteger(a.rodadas) || a.rodadas < 1 || a.rodadas > 100 || typeof a.recemCriada !== "boolean"
        || (a.persistente !== undefined && typeof a.persistente !== "boolean")
        || !a.acao || typeof a.acao.nome !== "string" || !Number.isSafeInteger(a.acao.area) || a.acao.area < 1 || a.acao.area > 20
        || !a.resolucao || !Array.isArray(a.resolucao.efeitos)
        || a.resolucao.efeitos.some((e) => !e || !["dano", "cura", "sanidade", "curaSanidade"].includes(e.tipo)
          || !Number.isSafeInteger(e.valor) || e.valor < 0))))
      || (c.obstaculos !== undefined && (!Array.isArray(c.obstaculos) || c.obstaculos.length > largura * altura
        || c.obstaculos.some((o) => !o || !dentro(o.x, o.y) || !tiposObstaculo.includes(o.tipo)
          || (o.tamanho !== undefined && (!["parede", "cobertura"].includes(o.tipo) || ![0.5, 1, 2, 3, 4].includes(o.tamanho))))))
      || (c.restos !== undefined && (!Array.isArray(c.restos) || c.restos.length > 100
        || c.restos.some((r) => !r || !dentro(r.x, r.y))
        || new Set(c.restos.map((r) => `${r.x},${r.y}`)).size !== c.restos.length))
      || !c.estatisticas || !Array.isArray(c.estatisticas.derrotados)
      || c.combatentes.some((x) => !x || typeof x.id !== "string" || !x.id || typeof x.nome !== "string" || !x.nome.trim()
        || !["jogador", "aliado", "inimigo"].includes(x.lado) || !dentro(x.x, x.y)
        || (x.tamanho !== undefined && ![0.5, 1, 2, 3, 4].includes(x.tamanho))
        || !Number.isSafeInteger(x.vida) || !Number.isSafeInteger(x.vidaMaxima) || x.vida < 0 || x.vida > x.vidaMaxima
        || (x.morrendo !== undefined && (x.morrendo !== true || x.vida !== 0 || x.tipo === "criatura"))
        || (x.estabilizado !== undefined && (x.estabilizado !== true || x.vida !== 0 || x.tipo === "criatura" || x.morrendo === true))
        || !Number.isSafeInteger(x.defesa) || x.defesa < 0 || !Number.isSafeInteger(x.movimento) || x.movimento < 0
        || (x.ia !== undefined && !iaValida(x.ia))
        || (x.independente !== undefined && typeof x.independente !== "boolean")
        || (x.equipe !== undefined && (typeof x.equipe !== "string" || !/^equipe-(?:[3-9]|[1-9]\d+)$/.test(x.equipe)))
        || (x.usosInvocacao !== undefined && (!x.usosInvocacao || typeof x.usosInvocacao !== "object"
          || Array.isArray(x.usosInvocacao) || Object.values(x.usosInvocacao).some((n) => !Number.isSafeInteger(n) || n < 0 || n > 100)))
        || (x.determinacao !== undefined && (!Number.isSafeInteger(x.determinacao) || x.determinacao < 0))
        || (x.turnosInvocacao !== undefined && (!Number.isSafeInteger(x.turnosInvocacao) || x.turnosInvocacao < 1 || x.turnosInvocacao > 100))
        || (x.aoMorrerInvocador !== undefined && !["permanece", "desaparece"].includes(x.aoMorrerInvocador))
        || (x.corpoConsumido !== undefined && typeof x.corpoConsumido !== "boolean")
        || (x.desapareceu !== undefined && typeof x.desapareceu !== "boolean")
        || (x.vinculoRitual !== undefined && x.vinculoRitual !== "proprio")
        || (x.primeiroDanoRecebido !== undefined && typeof x.primeiroDanoRecebido !== "boolean")
        || (x.eventoPrimeiroDano !== undefined && typeof x.eventoPrimeiroDano !== "boolean")
        || (x.manutencaoInvocacao !== undefined && !manutencaoInvocacaoValida(x.manutencaoInvocacao))
        || (x.condicoes !== undefined && (!Array.isArray(x.condicoes) || x.condicoes.length > 10 || !x.condicoes.every(condicaoValida)))
        || [x.passivas, x.imunidades].some((l) => l !== undefined && (!Array.isArray(l) || l.length > 20 || !l.every((t) => tiposCondicao.includes(t))))
        || (x.efeitos !== undefined && (!Array.isArray(x.efeitos) || x.efeitos.length > 20 || !x.efeitos.every(efeitoValido)))
        || (x.efeitosArmadura !== undefined && (!Array.isArray(x.efeitosArmadura) || x.efeitosArmadura.length > 20 || !x.efeitosArmadura.every(efeitoArmaduraValido)))
        || (x.concentracao !== undefined && (!x.concentracao || typeof x.concentracao !== "object"
          || !Number.isSafeInteger(x.concentracao.turnosRestantes) || x.concentracao.turnosRestantes < 1 || x.concentracao.turnosRestantes > 20
          || !x.concentracao.acao || typeof x.concentracao.acao.nome !== "string"
          || !x.concentracao.resolucao || typeof x.concentracao.resolucao !== "object"
          || (typeof x.concentracao.alvoId !== "string" && (!Number.isSafeInteger(x.concentracao.x) || !Number.isSafeInteger(x.concentracao.y)))))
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
    && (ia.distancia === undefined || (Number.isSafeInteger(ia.distancia) && ia.distancia >= 1 && ia.distancia <= 30))
    && (ia.invocacoes === undefined || (Array.isArray(ia.invocacoes) && ia.invocacoes.length <= 60
      && new Set(ia.invocacoes.map((i) => i?.nome)).size === ia.invocacoes.length
      && ia.invocacoes.every((i) => i && typeof i === "object" && !Array.isArray(i)
        && Object.keys(i).every((k) => ["nome", "gatilho", "equipamentosClone", "habilidadesClone", "morreAoInvocar"].includes(k))
        && typeof i.nome === "string" && i.nome.trim() && i.nome.length <= 120
        && (i.gatilho === undefined || ["acao", "primeiroDano"].includes(i.gatilho))
        && (i.equipamentosClone === undefined || ["todos", "armaPrincipal", "nenhum"].includes(i.equipamentosClone))
        && (i.habilidadesClone === undefined || ["copiar", "nenhuma"].includes(i.habilidadesClone))
        && (i.morreAoInvocar === undefined || typeof i.morreAoInvocar === "boolean"))));
  // A IA vem da ficha do NPC ou da criatura (campo `ia`); valores inválidos são ignorados.
  const iaDe = (dados) => (dados && iaValida(dados.ia) ? dados.ia : undefined);
  const iaEfetiva = (c) => (iaValida(c.ia) ? c.ia : iaDe(c.dados));

  function celulaLivre(ocupadas, x, y, combatente = {}) {
    const livre = (cx, cy) => casasOcupadas({ ...combatente, x: cx, y: cy })
      .every((p) => dentro(p.x, p.y) && !ocupadas.has(`${p.x},${p.y}`));
    for (let raio = 0; raio < Math.max(largura, altura); raio++) {
      for (let dx = -raio; dx <= raio; dx++) {
        for (let dy = -raio; dy <= raio; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === raio && livre(x + dx, y + dy)) return { x: x + dx, y: y + dy };
        }
      }
    }
    throw new Error("Não há espaço na grade.");
  }

  function casasInvocacao(c, invocador, centro, alcance) {
    if (!Number.isSafeInteger(alcance) || alcance < 0 || alcance > 100) throw new Error("Alcance de invocação inválido.");
    const casas = [];
    for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
      const local = { x, y };
      if (distancia(invocador, local) <= alcance && !ocupada(c, x, y)
        && obstaculoEm(c, x, y) !== "parede" && linhaLivre(c, invocador, local, alcance)) casas.push(local);
    }
    return casas.sort((a, b) => distancia(a, centro) - distancia(b, centro) || a.y - b.y || a.x - b.x);
  }

  function restosDisponiveis(c) {
    return [...(c.restos || []).map((r) => ({ ...r, tipo: "restos" })),
      ...c.combatentes.filter((x) => !presente(x) && !x.corpoConsumido && !x.desapareceu)
        .map((x) => ({ id: x.id, x: x.x, y: x.y, nome: x.nome, tipo: "corpo" }))];
  }

  function adicionarRestos(c, x, y) {
    validar(c);
    if (!dentro(x, y) || obstaculoEm(c, x, y) === "parede") throw new Error("Escolha uma casa válida para os restos.");
    if ((c.restos || []).some((r) => r.x === x && r.y === y)) throw new Error("Já existem restos nesta casa.");
    if ((c.restos || []).length >= 100) throw new Error("Limite de restos no mapa atingido.");
    return validar(registrar({ ...c, restos: [...(c.restos || []), { x, y }] }, `Restos orgânicos adicionados em ${x + 1},${y + 1}.`));
  }

  function removerRestos(c, x, y) {
    validar(c);
    if (!(c.restos || []).some((r) => r.x === x && r.y === y)) throw new Error("Não há marcador de restos nesta casa.");
    return validar(registrar({ ...c, restos: c.restos.filter((r) => r.x !== x || r.y !== y) }, `Restos orgânicos removidos de ${x + 1},${y + 1}.`));
  }

  function consumirRestos(c, x, y) {
    validar(c);
    const resto = restosDisponiveis(c).find((r) => r.x === x && r.y === y);
    if (!resto) throw new Error("Não há cadáver ou restos orgânicos disponíveis nessa casa.");
    const estado = resto.tipo === "restos"
      ? { ...c, restos: c.restos.filter((r) => r.x !== x || r.y !== y) }
      : { ...c, combatentes: c.combatentes.map((x) => x.id === resto.id ? { ...x, corpoConsumido: true } : x) };
    return validar(registrar(estado, resto.nome ? `O corpo de ${resto.nome} é consumido na invocação.` : "Os restos orgânicos são consumidos na invocação."));
  }

  // jogador, aliados e inimigos: { nome, vida, vidaMaxima, defesa, nivel, iniciativa, [tipo: "criatura" | "npc"], [movimento], [fase], [proximasFases] }.
  function iniciar({ jogador, aliados = [], inimigos, obstaculos = [] }) {
    if (!jogador || !Array.isArray(aliados) || !Array.isArray(inimigos) || !inimigos.length || inimigos.length + aliados.length >= maxCombatentes) {
      throw new Error(`O combate precisa do personagem e de inimigos (no máximo ${maxCombatentes} combatentes).`);
    }
    const ocupadas = new Set(obstaculos.map((o) => `${o.x},${o.y}`));
    const posicionar = (x, y, combatente) => {
      const p = celulaLivre(ocupadas, x, y, combatente);
      casasOcupadas({ ...combatente, ...p }).forEach((casa) => ocupadas.add(`${casa.x},${casa.y}`));
      return p;
    };
    const combatentes = [{ ...jogador, id: "jogador", lado: "jogador", movimento: jogador.movimento ?? movimentoPadrao,
      ...posicionar(1, Math.floor(altura / 2), jogador) }];
    aliados.forEach((aliado, i) => {
      combatentes.push({ tipo: "npc", ...aliado, id: `aliado-${i + 1}`, lado: "aliado", movimento: aliado.movimento ?? movimentoPadrao,
        ...posicionar(0, Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / aliados.length)), aliado) });
    });
    inimigos.forEach((inimigo, i) => {
      combatentes.push({ tipo: "criatura", ...inimigo, id: `inimigo-${i + 1}`, lado: "inimigo", movimento: inimigo.movimento ?? movimentoPadrao,
        ...posicionar(largura - 2 - (i % 2), Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / inimigos.length)), inimigo) });
    });
    combatentes.forEach((x) => { x.primeiroDanoRecebido = false; });
    const ordem = [...combatentes].sort((a, b) => (b.iniciativa || 0) - (a.iniciativa || 0) || (a.lado === "jogador" ? -1 : 1)).map((x) => x.id);
    const c = { versao: 1, tamanhos: 1, morrendoVersao: 1, rodada: 1, turno: 0, movido: 0, agiu: false, ordem, combatentes, ...(obstaculos.length ? { obstaculos } : {}),
      historico: [`Iniciativa: ${ordem.map((id) => combatentes.find((x) => x.id === id)).map((x) => `${x.nome} (${x.iniciativa || 0})`).join(", ")}.`],
      estatisticas: { danoCausado: 0, danoSofrido: 0, derrotados: [], fases: [], convencidos: [] } };
    return validar(atual(c).morrendo ? registrar(c, `${atual(c).nome} está morrendo: role Físico + Vigor manualmente no início do turno.`) : c);
  }

  function migrarTamanhos(c, tamanhoOriginal) {
    validar(c);
    if (c.tamanhos === 1) return c;
    const ocupadas = new Set((c.obstaculos || []).filter((o) => o.tipo === "parede").map((o) => `${o.x},${o.y}`));
    const movidos = [];
    const combatentes = c.combatentes.map((original) => {
      const combatente = { ...original, tamanho: Number(tamanhoOriginal(original)) };
      tamanhoDe(combatente);
      if (!presente(combatente)) return combatente;
      const valida = (p) => casasOcupadas({ ...combatente, ...p }).every((casa) =>
        dentro(casa.x, casa.y) && !ocupadas.has(`${casa.x},${casa.y}`));
      let destino = { x: original.x, y: original.y };
      if (!valida(destino)) {
        const candidatos = [];
        for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
          const ponto = { x, y };
          if (valida(ponto)) candidatos.push(ponto);
        }

        candidatos.sort((a, b) => distanciaHex(original, a) - distanciaHex(original, b) || a.y - b.y || a.x - b.x);
        destino = candidatos[0];
        if (!destino) throw new Error(`Não há espaço para reposicionar ${original.nome}; a batalha salva não foi alterada.`);
        movidos.push(`${original.nome} (${original.x + 1},${original.y + 1} → ${destino.x + 1},${destino.y + 1})`);
      }
      casasOcupadas({ ...combatente, ...destino }).forEach((p) => ocupadas.add(`${p.x},${p.y}`));
      return { ...combatente, ...destino };
    });
    let resultado = { ...c, tamanhos: 1, combatentes };
    if (movidos.length) {
      const { avisoAtaquePendente, reacaoPendente, reacaoMovimentoPendente, ...semPendencias } = resultado;
      resultado = registrar(semPendencias, `Tamanhos atualizados; reposicionados: ${movidos.join(", ")}.${avisoAtaquePendente || reacaoPendente || reacaoMovimentoPendente ? " Ação pendente cancelada." : ""}`);
    }
    return validar(resultado);
  }

  function migrarMorrendo(c) {
    validar(c);
    if (c.morrendoVersao === 1) return c;
    const ocupadas = new Set((c.obstaculos || []).filter((o) => o.tipo === "parede").map((o) => `${o.x},${o.y}`));
    for (const x of c.combatentes.filter((o) => o.vida > 0)) {
      for (const p of casasOcupadas(x)) ocupadas.add(`${p.x},${p.y}`);
    }
    const movidos = [];
    const combatentes = c.combatentes.map((x) => {
      if (!x.morrendo && !x.estabilizado) return x;
      const livre = (p) => casasOcupadas({ ...x, ...p }).every((casa) => dentro(casa.x, casa.y) && !ocupadas.has(`${casa.x},${casa.y}`));
      let destino = { x: x.x, y: x.y };
      if (!livre(destino)) {
        const candidatas = [];
        for (let y = 0; y < altura; y++) for (let coluna = 0; coluna < largura; coluna++) {
          if (livre({ x: coluna, y })) candidatas.push({ x: coluna, y });
        }
        candidatas.sort((a, b) => distanciaHex(x, a) - distanciaHex(x, b) || a.y - b.y || a.x - b.x);
        destino = candidatas[0];
        if (!destino) throw new Error(`Não há espaço para reposicionar ${x.nome}; a batalha salva não foi alterada.`);
        movidos.push(`${x.nome} (${x.x + 1},${x.y + 1} → ${destino.x + 1},${destino.y + 1})`);
      }
      for (const p of casasOcupadas({ ...x, ...destino })) ocupadas.add(`${p.x},${p.y}`);
      return { ...x, ...destino };
    });
    let resultado = { ...c, combatentes, morrendoVersao: 1 };
    if (movidos.length) {
      const { avisoAtaquePendente, reacaoPendente, reacaoMovimentoPendente, ...semPendencias } = resultado;
      resultado = registrar(semPendencias, `Morrendo reposicionados: ${movidos.join(", ")}.${avisoAtaquePendente || reacaoPendente || reacaoMovimentoPendente ? " Ação pendente cancelada." : ""}`);
    }
    return validar(resultado);
  }

  // Chama reforços a um combate em andamento (ou vencido): entram em casas livres, com iniciativa própria, sem mudar de quem é o turno.
  function adicionarCombatentes(c, { aliados = [], inimigos = [] }) {
    validar(c);
    if (!aliados.length && !inimigos.length) throw new Error("Escolha pelo menos um participante para entrar.");
    if (vivos(c).length + aliados.length + inimigos.length > maxCombatentes
      || c.combatentes.length + aliados.length + inimigos.length > maxRegistros) throw new Error("Limite de participantes atingido.");
    const ocupadas = new Set([...c.combatentes.filter(presente).flatMap(casasOcupadas).map((o) => `${o.x},${o.y}`), ...(c.obstaculos || []).map((o) => `${o.x},${o.y}`)]);
    const novos = [];
    const entrar = (lado, tipo, lista, coluna) => {
      const usados = c.combatentes.filter((x) => x.lado === lado).map((x) => Number(x.id.split("-")[1]) || 0);
      let proximo = Math.max(0, ...usados) + 1;
      lista.forEach((item, i) => {
        const p = celulaLivre(ocupadas, coluna(i), Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / lista.length)), item);
        casasOcupadas({ ...item, ...p }).forEach((casa) => ocupadas.add(`${casa.x},${casa.y}`));
        novos.push({ tipo, ...item, id: `${lado}-${proximo++}`, lado, movimento: item.movimento ?? movimentoPadrao, primeiroDanoRecebido: false, ...p });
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

  function invocar(c, { invocadorId, fichas, centro, limite = 0, origem = "", duracaoTurnos = 0, aoMorrerInvocador, alcance, manutencao, permitirInvocadorMorto = false, vinculoRitual }) {
    validar(c);
    const invocador = c.combatentes.find((x) => x.id === invocadorId && (x.vida > 0 || permitirInvocadorMorto));
    if (!invocador) throw new Error("O invocador precisa estar vivo.");
    const politicaMorte = aoMorrerInvocador ?? (vinculoRitual === "proprio" ? "desaparece" : "permanece");
    if (!Array.isArray(fichas) || !fichas.length || fichas.length > 10 || !Number.isSafeInteger(limite)
      || limite < 0 || limite > maxCombatentes || typeof origem !== "string" || origem.length > 120
      || !Number.isSafeInteger(duracaoTurnos) || duracaoTurnos < 0 || duracaoTurnos > 100
      || !["permanece", "desaparece"].includes(politicaMorte)
      || (vinculoRitual !== undefined && vinculoRitual !== "proprio")
      || (vinculoRitual === "proprio" && (!origem || invocador.vida <= 0 || politicaMorte !== "desaparece"))
      || (manutencao !== undefined && !manutencaoInvocacaoValida(manutencao)) || typeof permitirInvocadorMorto !== "boolean") {
      throw new Error("Configuração de invocação inválida.");
    }
    const ativos = c.combatentes.filter((x) => x.vida > 0 && x.invocadorId === invocadorId
      && (x.origemInvocacao || "") === origem).length;
    if (limite && ativos + fichas.length > limite) throw new Error("Limite de invocados ativos atingido.");
    if (vivos(c).length + fichas.length > maxCombatentes || c.combatentes.length + fichas.length > maxRegistros) {
      throw new Error("Limite de combatentes atingido.");
    }
    const posicao = centro || invocador;
    if (!dentro(posicao.x, posicao.y) || obstaculoEm(c, posicao.x, posicao.y) === "parede") {
      throw new Error("Escolha uma posição válida para a invocação.");
    }
    const disponiveis = alcance === undefined ? null : casasInvocacao(c, invocador, posicao, alcance);
    if (disponiveis && (distancia(invocador, posicao) > alcance || !linhaLivre(c, invocador, posicao, alcance))) {
      throw new Error("Local de invocação inválido ou fora de alcance.");
    }
    if (disponiveis && disponiveis.length < fichas.length) throw new Error("Não há espaço suficiente dentro do alcance da invocação.");
    const ocupadas = new Set([...c.combatentes.filter(presente).flatMap(casasOcupadas),
      ...(c.obstaculos || []).filter((x) => x.tipo === "parede")].map((x) => `${x.x},${x.y}`));
    const ids = new Set(c.combatentes.map((x) => x.id));
    const novos = fichas.map((ficha) => {
      if (!ficha || typeof ficha.nome !== "string" || !ficha.nome.trim()
        || !Number.isSafeInteger(ficha.vidaMaxima) || ficha.vidaMaxima < 1
        || !Number.isSafeInteger(ficha.vida) || ficha.vida < 1 || ficha.vida > ficha.vidaMaxima
        || !Number.isSafeInteger(ficha.defesa) || ficha.defesa < 0
        || !Number.isSafeInteger(ficha.nivel) || ficha.nivel < 1
        || !Number.isSafeInteger(ficha.iniciativa) || ficha.iniciativa < 0
        || !ficha.dadosInvocado || typeof ficha.dadosInvocado !== "object") {
        throw new Error("Ficha de invocado incompleta.");
      }
      const local = disponiveis ? disponiveis.find((p) => casasOcupadas({ ...ficha, ...p })
        .every((casa) => dentro(casa.x, casa.y) && !ocupadas.has(`${casa.x},${casa.y}`)))
        : celulaLivre(ocupadas, posicao.x, posicao.y, ficha);
      if (!local) throw new Error("Não há espaço suficiente dentro do alcance da invocação.");
      casasOcupadas({ ...ficha, ...local }).forEach((casa) => ocupadas.add(`${casa.x},${casa.y}`));
      let n = 1;
      while (ids.has(`invocado-${n}`)) n += 1;
      const id = `invocado-${n}`;
      ids.add(id);
      return { ...ficha, id, tipo: "npc", lado: invocador.lado === "inimigo" ? "inimigo" : "aliado",
        ...(invocador.equipe && !invocador.independente ? { equipe: invocador.equipe } : {}), ...(invocador.independente ? { independente: true } : {}),
        movimento: ficha.movimento ?? movimentoPadrao, primeiroDanoRecebido: false, invocadorId, origemInvocacao: origem,
        ...(duracaoTurnos ? { turnosInvocacao: duracaoTurnos } : {}),
        ...(manutencao ? { manutencaoInvocacao: manutencao } : {}),
        ...(vinculoRitual ? { vinculoRitual } : {}), aoMorrerInvocador: politicaMorte, ...local };
    });
    const combatentes = [...c.combatentes, ...novos];
    const atualId = atual(c).id;
    const ordem = [...combatentes].sort((a, b) => (b.iniciativa || 0) - (a.iniciativa || 0)
      || (a.lado === "jogador" ? -1 : b.lado === "jogador" ? 1 : 0)).map((x) => x.id);
    return validar(registrar({ ...c, combatentes, ordem, turno: ordem.indexOf(atualId) },
      `${invocador.nome} invoca ${novos.map((x) => x.nome).join(", ")}.`));
  }

  const registrar = (c, texto) => ({ ...c, historico: [...c.historico, texto].slice(-maxHistorico) });

  function aplicarEntradasEmAuras(anterior, estado, movidoId, resistir, testarConcentracao, resolverEfeitosArmadura) {
    for (const aura of estado.auras || []) {
      const origemAntes = anterior.combatentes.find((o) => o.id === aura.origemId);
      const origemDepois = estado.combatentes.find((o) => o.id === aura.origemId);
      if (!origemAntes || !origemDepois || origemDepois.vida <= 0) continue;
      const candidatos = aura.origemId === movidoId ? estado.combatentes : estado.combatentes.filter((o) => o.id === movidoId);
      for (const candidato of candidatos) {
        const antes = anterior.combatentes.find((o) => o.id === candidato.id);
        const alvo = estado.combatentes.find((o) => o.id === candidato.id);
        const origem = estado.combatentes.find((o) => o.id === aura.origemId);
        if (!antes || !alvo || alvo.vida <= 0 || !origem || origem.vida <= 0 || !hostis(origem, alvo)
          || !alvoDaArea(origem, alvo, aura.acao)
          || distancia(origemAntes, antes) < aura.acao.area || distancia(origem, alvo) >= aura.acao.area) continue;
        estado = aplicarAura(estado, aura, alvo.id, resistir, testarConcentracao, resolverEfeitosArmadura);
      }
    }
    return estado;
  }

  function mover(c, x, y, resistir, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const eu = atual(c);
    if (eu.vida <= 0) throw new Error(`${eu.nome} está derrotado e não pode se mover.`);
    if (!dentro(x, y)) throw new Error("Essa casa está fora da grade.");
    if (!posicaoPermitida(c, eu, x, y)) throw new Error("Essa posição está ocupada, fora da grade ou sobre uma parede.");
    if (eu.x === x && eu.y === y) throw new Error("O combatente já está nessa casa.");
    const custos = custosDe(c, eu);
    const custo = custos.get(`${x},${y}`);
    if (custo === undefined) throw new Error("Não há caminho até essa casa.");
    const restante = Math.max(0, movimentoDe(eu) - c.movido);
    if (custo > restante) throw new Error(`Movimento insuficiente: restam ${restante} casa(s).`);
    const caminho = caminhoDe(c, eu, { x, y }, custos);
    let estado = c;
    let percorrido = 0;
    for (const casa of caminho.slice(1)) {
      const anterior = estado;
      percorrido += custoPasso(estado, eu, casa);
      estado = { ...estado, movido: c.movido + percorrido,
        combatentes: estado.combatentes.map((o) => o.id === eu.id ? { ...o, ...casa } : o) };
      estado = aplicarEntradasEmAuras(anterior, estado, eu.id, resistir, testarConcentracao, resolverEfeitosArmadura);
      if (estado.combatentes.find((o) => o.id === eu.id).vida <= 0) break;
      const antes = anterior.combatentes.find((o) => o.id === eu.id);
      const depois = estado.combatentes.find((o) => o.id === eu.id);
      if (!engajado(anterior, antes) && engajado(estado, depois)) {
        estado = { ...estado, movido: Math.max(estado.movido, movimentoDe(depois)) };
        break;
      }
    }
    return registrar(estado, `${eu.nome} se move ${percorrido} casa(s).`);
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

  function causarDano(parcial, destinoId, valor, texto, defesa = true, bonusDefesa = 0, natureza = "", cenario, morteImediata = false, origemId) {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    const efetivo = Math.min(destino.vida, Math.max(0, valor - (defesa ? Math.max(0, defesaDe(destino) + (temEfeito(destino, "ignoraDefesa") ? 0 : bonusDefesa)) : 0)));
    const jogador = parcial.combatentes.find((x) => x.lado === "jogador");
    const origem = parcial.combatentes.find((x) => x.id === origemId);
    const alvoHostil = hostis(jogador, destino);
    const campo = alvoHostil ? "danoCausado" : "danoSofrido";
    let estatisticas = origem && hostis(jogador, origem) && alvoHostil
      ? parcial.estatisticas : { ...parcial.estatisticas, [campo]: parcial.estatisticas[campo] + efetivo };
    let combatentes = parcial.combatentes;
    const eventos = [texto(efetivo)];
    const vida = destino.vida - efetivo;
    const proxima = vida === 0 && destino.proximasFases?.length ? destino.proximasFases[0] : null;
    const primeiroDano = efetivo > 0 && destino.primeiroDanoRecebido !== true
      && (destino.primeiroDanoRecebido === false || destino.vida === destino.vidaMaxima);
    const evento = primeiroDano ? { primeiroDanoRecebido: true, eventoPrimeiroDano: true } : efetivo > 0 ? { primeiroDanoRecebido: true } : {};
    if (proxima) {
      const { proximasFases: [, ...restantes], ...base } = destino;
      const tamanho = Number(proxima.dados?.tamanho ?? destino.tamanho ?? 1);
      const novaFase = { ...destino, tamanho };
      tamanhoDe(novaFase);
      const ocupadas = new Set([
        ...combatentes.filter((x) => x.id !== destino.id && presente(x)).flatMap(casasOcupadas).map((p) => `${p.x},${p.y}`),
        ...(cenario.obstaculos || []).filter((o) => o.tipo === "parede").map((o) => `${o.x},${o.y}`)
      ]);
      const livre = (p) => casasOcupadas({ ...novaFase, ...p }).every((casa) =>
        dentro(casa.x, casa.y) && !ocupadas.has(`${casa.x},${casa.y}`));
      let posicao = { x: destino.x, y: destino.y };
      if (!livre(posicao)) {
        const candidatas = [];
        for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
          if (livre({ x, y })) candidatas.push({ x, y });
        }
        candidatas.sort((a, b) => distanciaHex(destino, a) - distanciaHex(destino, b) || a.y - b.y || a.x - b.x);
        posicao = candidatas[0];
        if (!posicao) throw new Error(`Não há espaço para a próxima fase de ${destino.nome}.`);
        eventos.push(`${proxima.nome} é reposicionado para ${posicao.x + 1},${posicao.y + 1} devido ao tamanho.`);
      }
      combatentes = combatentes.map((x) => x.id === destino.id ? { ...base, nome: proxima.nome, vida: proxima.vidaMaxima, vidaMaxima: proxima.vidaMaxima,
        defesa: proxima.defesa, nivel: proxima.nivel, dados: proxima.dados, imagem: proxima.imagem, tamanho, ...posicao, fase: (destino.fase || 1) + 1, efeitos: undefined, condicoes: undefined,
        ...evento,
        ...((primeiroDano || destino.eventoPrimeiroDano) && destino.dados
          ? { fontePrimeiroDano: destino.fontePrimeiroDano || { nome: destino.nome, dados: destino.dados,
            vidaMaxima: destino.vidaMaxima, defesa: destino.defesa, nivel: destino.nivel } } : {}),
        ...(restantes.length ? { proximasFases: restantes } : {}) } : x);
      estatisticas = { ...estatisticas, fases: [...estatisticas.fases, `${destino.nome} → ${proxima.nome}`] };
      eventos.push(`${destino.nome} cai e ${proxima.nome} entra em cena.`);
    } else {
      const morrendo = vida === 0 && destino.tipo !== "criatura" && !morteImediata && !destino.estabilizado;
      combatentes = combatentes.map((x) => x.id === destino.id ? { ...x, vida, ...evento, ...(morrendo ? { morrendo: true } : {}) } : x);
      if (vida === 0 && destino.vida > 0) {
        if (morrendo) eventos.push(`${destino.nome} está morrendo e não pode agir.`);
        else {
          estatisticas = { ...estatisticas, derrotados: [...estatisticas.derrotados, destino.nome] };
          eventos.push(`${destino.nome} foi derrotado.`);
        }
      }
    }
    return { combatentes, estatisticas, eventos, efetivo };
  }

  const curar = (parcial, destinoId, valor, texto) => {
    const destino = parcial.combatentes.find((x) => x.id === destinoId);
    const vida = Math.min(destino.vidaMaxima, destino.vida + valor);
    return { combatentes: parcial.combatentes.map((x) => {
      if (x.id !== destino.id) return x;
      const { morrendo, estabilizado, ...resto } = x;
      const consequencias = vida > 0 && x.consequencias
        ? (({ estabilizado: _, ...dados }) => ({ ...dados, dificuldadeMorte: 10 }))(x.consequencias) : x.consequencias;
      return { ...resto, vida, ...(consequencias ? { consequencias } : {}), ...(vida === 0 && morrendo ? { morrendo } : {}),
        ...(vida === 0 && estabilizado ? { estabilizado } : {}) };
    }), estatisticas: parcial.estatisticas, eventos: [texto(vida - destino.vida)] };
  };

  function resolverTesteMorte(c, id, rolagem, tabela, olho) {
    validar(c);
    const alvo = c.combatentes.find((x) => x.id === id);
    if (!alvo?.morrendo) throw new Error("O teste exige um combatente morrendo.");
    if (!Number.isSafeInteger(rolagem?.teste?.total) || !Array.isArray(rolagem.dados)
      || typeof rolagem.teste.critico !== "boolean") throw new Error("Resultado do teste de morte inválido.");
    const regras = typeof module !== "undefined" && module.exports ? require("./consequencias-rpg.js")
      : typeof consequenciasRpg !== "undefined" ? consequenciasRpg : null;
    if (!regras) throw new Error("As regras de consequências não estão disponíveis.");
    const dados = alvo.consequencias || { condicoes: [], dificuldadeMorte: 10 };
    if (!regras.valido(dados)) throw new Error("As consequências do combatente são inválidas.");
    const dificuldade = dados.dificuldadeMorte;
    const sucesso = rolagem.teste.total >= dificuldade;
    const falhaCritica = !sucesso && rolagem.dados.filter((d) => d.tipo === "teste" && d.valor === 1).length >= 2;
    let consequencias = { ...dados, dificuldadeMorte: dificuldade + 2 };
    let vida = alvo.vida;
    let morto = false;
    let estabilizado = false;
    let texto;
    if (sucesso && rolagem.teste.critico) {
      vida = Math.max(1, Math.ceil(alvo.vidaMaxima * 0.1));
      consequencias = { ...consequencias, dificuldadeMorte: 10 };
      texto = `acerto crítico; recupera ${vida} PV`;
    } else if (sucesso) texto = "sucesso";
    else if (falhaCritica) {
      consequencias = { ...consequencias, condicoes: [...consequencias.condicoes, regras.criarCondicao("vida", 1)] };
      morto = true;
      texto = "falha crítica; morte";
    } else {
      const condicao = regras.criarCondicao("vida", tabela, olho);
      if (tabela <= 16) consequencias = { ...consequencias, condicoes: [...consequencias.condicoes, condicao] };
      morto = tabela <= 2;
      estabilizado = tabela === 20;
      if (estabilizado) consequencias = { ...consequencias, estabilizado: true };
      texto = `falha; tabela de vida ${tabela}: ${regras.resultado("vida", tabela)}${condicao.olho ? ` Olho ${condicao.olho}.` : ""}`;
    }
    const combatentes = c.combatentes.map((x) => {
      if (x.id !== id) return x;
      const { morrendo: _, ...resto } = x;
      return { ...resto, vida, consequencias, ...(estabilizado ? { estabilizado: true } : {}),
        ...(!morto && !estabilizado && vida === 0 ? { morrendo: true } : {}) };
    });
    const estatisticas = morto ? { ...c.estatisticas, derrotados: [...c.estatisticas.derrotados, alvo.nome] } : c.estatisticas;
    return validar(registrar({ ...c, combatentes, estatisticas },
      `${alvo.nome} testa Físico + Vigor: ${rolagem.teste.total} contra ${dificuldade}, ${texto}.${rolagem.medo ? ` Dado de medo: ${rolagem.medo.valor}; ${rolagem.medo.invalidados} dado(s) anulado(s).` : ""}`));
  }

  function sortearTesteMorte(c, id, rolagem, rng = Math.random) {
    const alvo = c.combatentes.find((x) => x.id === id);
    if (!alvo?.morrendo) throw new Error("O teste exige um combatente morrendo.");
    if (!Number.isSafeInteger(rolagem?.teste?.total) || !Array.isArray(rolagem.dados)) throw new Error("Resultado do teste de morte inválido.");
    const falhou = rolagem.teste.total < (alvo.consequencias?.dificuldadeMorte ?? 10);
    const critica = falhou && rolagem.dados.filter((d) => d.tipo === "teste" && d.valor === 1).length >= 2;
    const tabela = falhou && !critica ? Math.floor(rng() * 20) + 1 : undefined;
    const olho = tabela === 7 ? (rng() < 0.5 ? "direito" : "esquerdo") : undefined;
    return resolverTesteMorte(c, id, rolagem, tabela, olho);
  }

  // Aplica o resultado de uma rolagem (efeitos de `simulacaoCombate.resolver`) a um alvo.
  // `resistir(alvo, acao)` devolve o teste de resistência já rolado ({ total, dificuldade, sucesso }): quem resiste sofre metade do dano e escapa do efeito contínuo.
  // Ações com duração em rodadas repetem o mesmo valor no início de cada turno do alvo (dano sem defesa) até acabar.
  // Ações com `area` (em casas) também atingem quem está a até area − 1 casas do alvo, com a mesma rolagem; cada um faz os próprios testes.
  // `acao.negacao` é um teste em que o alvo que passa anula todo o efeito e o dano.
  function iniciarConcentracao(c, acao, resolucao, alvoId, centro) {
    validar(c);
    const eu = atual(c);
    const turnos = inteiro(acao.tempoAtivacao);
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (turnos < 1 || turnos > 20) throw new Error("O tempo de ativação deve ser de 1 a 20 turnos.");
    if (motivoBloqueio(eu, acao)) throw new Error(`${eu.nome} está ${motivoBloqueio(eu, acao)}.`);
    const alcanceAcao = acao.invocacao ? acao.invocacao.alcance : alcanceEfetivo(eu, acao);
    if (centro) {
      if ((!acao.invocacao && (!Number.isSafeInteger(acao.area) || acao.area <= 1))
        || !dentro(centro.x, centro.y) || obstaculoEm(c, centro.x, centro.y) === "parede")
        throw new Error("Escolha um hexágono livre para o centro da área.");
      if (!Number.isSafeInteger(alcanceAcao) || distancia(eu, centro) > alcanceAcao || !linhaLivre(c, eu, centro, alcanceAcao))
        throw new Error("O centro da área não está ao alcance ou na linha de visão.");
    } else {
      const alvo = c.combatentes.find((x) => x.id === alvoId);
      if (!alvo || !presente(alvo)) throw new Error("Escolha um alvo em pé ou morrendo.");
      if (alcanceAcao === null || (alcanceAcao === 0 && alvo.id !== eu.id) || distancia(eu, alvo) > alcanceAcao
        || (alvo.id !== eu.id && !linhaLivre(c, eu, alvo, alcanceAcao))) throw new Error("O alvo não está ao alcance ou na linha de visão.");
    }
    const concentracao = { acao: { ...acao, tempoAtivacao: 0 }, resolucao, turnosRestantes: turnos,
      ...(alvoId ? { alvoId } : { x: centro.x, y: centro.y }) };
    const combatentes = c.combatentes.map((x) => x.id === eu.id ? { ...x, concentracao } : x);
    return validar(registrar({ ...c, agiu: true, combatentes }, `${eu.nome} começa a conjurar ${acao.nome}; faltam ${turnos} turno(s) de concentração.`));
  }

  function iniciarPersistenteAutomatica(c, poder) {
    validar(c);
    const eu = atual(c);
    if (eu.vida <= 0 || c.agiu || eu.concentracao || (eu.ativos || []).includes(poder.nome)) throw new Error("A habilidade persistente não pode ser iniciada agora.");
    if (!Number.isSafeInteger(poder.custo) || poder.custo < 0 || poder.custo > (eu.determinacao || 0)) throw new Error("Determinação insuficiente para a habilidade persistente.");
    const pago = { ...c, combatentes: c.combatentes.map((x) => x.id === eu.id
      ? { ...x, determinacao: (x.determinacao || 0) - poder.custo } : x) };
    return iniciarConcentracao(pago, { nome: poder.nome, tipo: "Habilidade", alcanceTexto: "0",
      tempoAtivacao: poder.tempoAtivacao, ativarPersistente: true }, { efeitos: [] }, eu.id);
  }

  function completarConcentracao(c, id, resistir, testarConcentracao, resolverEfeitosArmadura, executarInvocacao) {
    const conjurador = c.combatentes.find((x) => x.id === id);
    const concentracao = conjurador?.concentracao;
    if (!concentracao) return c;
    const alvo = concentracao.alvoId && c.combatentes.find((x) => x.id === concentracao.alvoId);
    if (concentracao.alvoId && (!alvo || !presente(alvo)
      || distancia(conjurador, alvo) > alcanceEfetivo(conjurador, concentracao.acao)
      || (alvo.id !== conjurador.id && !linhaLivre(c, conjurador, alvo, alcanceEfetivo(conjurador, concentracao.acao))))) {
      const combatentes = c.combatentes.map((x) => x.id === id ? cancelarConcentracao(c, x) : x);
      return validar(registrar({ ...c, agiu: true, combatentes }, `${conjurador.nome} perde a conjuração de ${concentracao.acao.nome}: o alvo não está mais ao alcance.`));
    }
    const combatentes = c.combatentes.map((x) => {
      if (x.id !== id) return x;
      const { concentracao: _, ...resto } = x;
      return resto;
    });
    const pronto = { ...c, agiu: false, combatentes };
    if (concentracao.acao.invocacao?.materialInvocacao === "restos"
      && (!restosDisponiveis(pronto).some((r) => r.x === concentracao.x && r.y === concentracao.y)
        || ocupada(pronto, concentracao.x, concentracao.y))) {
      const combatentes = c.combatentes.map((x) => x.id === id ? cancelarConcentracao(c, x) : x);
      return registrar({ ...pronto, agiu: true, combatentes }, `${conjurador.nome} perde a conjuração de ${concentracao.acao.nome}: os restos não estão disponíveis.`);
    }
    let resolvido = concentracao.acao.invocacao
      ? usarInvocacao(pronto, concentracao.acao, concentracao.resolucao, executarInvocacao, { x: concentracao.x, y: concentracao.y },
        resistir, testarConcentracao, resolverEfeitosArmadura)
      : concentracao.alvoId
      ? usarAcao(pronto, concentracao.alvoId, concentracao.acao, concentracao.resolucao, resistir, testarConcentracao, resolverEfeitosArmadura)
      : usarAcaoNoChao(pronto, concentracao.x, concentracao.y, concentracao.acao, concentracao.resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    if (concentracao.acao.ativarPersistente) {
      resolvido = { ...resolvido, combatentes: resolvido.combatentes.map((x) => x.id === id && x.vida > 0
        ? { ...x, ativos: [...new Set([...(x.ativos || []), concentracao.acao.nome])] } : x) };
    }
    return registrar(resolvido, `${conjurador.nome} conclui a conjuração de ${concentracao.acao.nome}.`);
  }

  function cancelarConcentracao(c, combatente) {
    const { concentracao, ...resto } = combatente;
    const acao = concentracao?.acao;
    if (acao?.aura && acao.persistente && !(c.auras || []).some((a) => a.origemId === combatente.id && a.acao.nome === acao.nome)) {
      return { ...resto, ativos: (resto.ativos || []).filter((nome) => nome !== acao.nome) };
    }
    return resto;
  }

  function usosInvocacaoRestantes(eu, acao) {
    const limite = acao.invocacao?.limiteUsos ?? 1;
    if (!Number.isSafeInteger(limite) || limite < 1 || limite > 100 || typeof acao.nome !== "string" || !acao.nome.trim()) {
      throw new Error("O limite de usos da invocação deve ser um inteiro de 1 a 100.");
    }
    const usados = Object.hasOwn(eu.usosInvocacao || {}, acao.nome) ? eu.usosInvocacao[acao.nome] : 0;
    return Math.max(0, limite - usados);
  }

  function executarInvocacaoLimitada(c, eu, acao, executar, resistir, testarConcentracao, resolverEfeitosArmadura) {
    if (!usosInvocacaoRestantes(eu, acao)) throw new Error(`${acao.nome} atingiu o limite de usos nesta batalha.`);
    let proximo = executar();
    const idsAnteriores = new Set(c.combatentes.map((x) => x.id));
    const invocou = proximo.combatentes.some((x) => !idsAnteriores.has(x.id) && x.invocadorId === eu.id);
    const invocador = proximo.combatentes.find((x) => x.id === eu.id);
    if (invocou && acao.invocacao.morreAoInvocar === true && invocador?.vida > 0) {
      const anterior = proximo;
      const parcial = causarDano(proximo, eu.id, invocador.vida, () => `${invocador.nome} morre ao invocar.`, false, 0, "", proximo, true);
      const combatentes = parcial.combatentes.map((x) => {
        if (x.id !== eu.id) return x;
        const resultado = { ...x };
        for (const campo of ["primeiroDanoRecebido", "eventoPrimeiroDano", "fontePrimeiroDano"]) {
          if (Object.hasOwn(invocador, campo)) resultado[campo] = invocador[campo];
          else delete resultado[campo];
        }
        return resultado;
      });
      proximo = { ...proximo, combatentes, estatisticas: { ...parcial.estatisticas,
        danoCausado: proximo.estatisticas.danoCausado, danoSofrido: proximo.estatisticas.danoSofrido },
        historico: [...proximo.historico, ...parcial.eventos].slice(-maxHistorico) };
      if (proximo.combatentes.find((x) => x.id === eu.id)?.fase !== invocador.fase) {
        proximo = aplicarEntradasEmAuras(anterior, proximo, eu.id, resistir, testarConcentracao, resolverEfeitosArmadura);
      }
    }
    const combatentes = proximo.combatentes.map((x) => x.id === eu.id
      ? { ...x, usosInvocacao: { ...x.usosInvocacao, [acao.nome]: (Object.hasOwn(x.usosInvocacao || {}, acao.nome) ? x.usosInvocacao[acao.nome] : 0) + 1 } } : x);
    return validar({ ...proximo, combatentes });
  }

  function usarInvocacao(c, acao, resolucao, executarInvocacao, centro, resistir, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const eu = atual(c);
    if (!acao.invocacao || typeof executarInvocacao !== "function") throw new Error("Invocação não configurada na cena.");
    if (!usosInvocacaoRestantes(eu, acao)) throw new Error(`${acao.nome} atingiu o limite de usos nesta batalha.`);
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    const bloqueio = motivoBloqueio(eu, acao);
    if (bloqueio) throw new Error(`${eu.nome} está ${bloqueio}.`);
    const ponto = centro || { x: eu.x, y: eu.y };
    const alcance = acao.invocacao.alcance;
    if (!Number.isSafeInteger(alcance) || alcance < 0 || !dentro(ponto.x, ponto.y)
      || obstaculoEm(c, ponto.x, ponto.y) === "parede" || distancia(eu, ponto) > alcance || !linhaLivre(c, eu, ponto, alcance)) {
      throw new Error("Local de invocação inválido ou fora de alcance.");
    }
    if (acao.aura && acao.persistente) {
      c = { ...c, combatentes: c.combatentes.map((x) => x.id === eu.id
        ? { ...x, ativos: [...new Set([...(x.ativos || []), acao.nome])] } : x) };
    }
    if (inteiro(acao.tempoAtivacao) > 0) return iniciarConcentracao(c, acao, resolucao, null, ponto);
    const invocado = executarInvocacaoLimitada(c, eu, acao, () => executarInvocacao(c, eu, acao, resolucao, ponto),
      resistir, testarConcentracao, resolverEfeitosArmadura);
    if (acao.aura && invocado.combatentes.find((x) => x.id === eu.id)?.vida > 0) {
      return usarAcao({ ...invocado, agiu: false }, eu.id, acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    }
    return validar({ ...invocado, agiu: true });
  }

  function validarAlvosArea(acao) {
    if (acao.alvosArea !== undefined && !["todos", "inimigos"].includes(acao.alvosArea)) {
      throw new Error("Filtro de alvos da área inválido.");
    }
    if (acao.natureza !== undefined && !["", "calor", "luz", "calorELuz"].includes(acao.natureza)) {
      throw new Error("Natureza do impacto inválida.");
    }
  }
  const equipeDe = (x) => x.equipe || (x.lado === "inimigo" ? "inimigo" : "aliado");
  const hostis = (a, b) => a.id !== b.id && (a.independente === true || b.independente === true || equipeDe(a) !== equipeDe(b));
  const alvoDaArea = (eu, alvo, acao) => acao.alvosArea !== "inimigos" || hostis(eu, alvo);

  function usarAcao(c, alvoId, acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura, reacaoAlvo) {
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    validarAlvosArea(acao);
    if (acao.aura && alvoId !== atual(c).id) throw new Error("Uma aura deve ser centrada no conjurador.");
    const duracaoAura = acao.aura ? (acao.persistente ? 1 : inteiro(acao.duracao)) : 0;
    if (acao.aura && acao.persistente) {
      const id = atual(c).id;
      c = { ...c, combatentes: c.combatentes.map((x) => x.id === id
        ? { ...x, ativos: [...new Set([...(x.ativos || []), acao.nome])] } : x) };
    }
    if (inteiro(acao.tempoAtivacao) > 0) return iniciarConcentracao(c, acao, resolucao, alvoId, null);
    if (acao.aura) acao = { ...acao, duracao: 0 };
    const respostaArmadura = acao.tipo === "Armadura";
    const afetaCentro = (!alvo || alvoDaArea(atual(c), alvo, acao)) && !(reacaoAlvo?.evitar && alvoId === reacaoAlvo.id);
    const acaoCentro = afetaCentro ? acao : { ...acao, condicao: "", remove: [], negacao: null, resistencia: null, duracao: 0 };
    const ajustarResolucao = (id) => reacaoAlvo?.reduzir && id === reacaoAlvo.id
      ? { ...resolucao, efeitos: (resolucao.efeitos || []).map((e) => ({ ...e, valor: Math.floor(e.valor / 2) })) } : resolucao;
    const resolucaoCentro = afetaCentro ? ajustarResolucao(alvoId) : { ...resolucao, efeitos: [] };
    const principal = usarAcaoEm(c, alvoId, acaoCentro, resolucaoCentro, resistir, respostaArmadura, respostaArmadura, testarConcentracao, resolverEfeitosArmadura);
    const raio = inteiro(acao.area) - 1;
    if (raio < 1) return duracaoAura ? adicionarAura(principal, c, acao, resolucao, duracaoAura) : principal;
    const centro = c.combatentes.find((x) => x.id === alvoId);
    let estado = principal;
    for (const outro of c.combatentes) {
      if (outro.id === alvoId || !presente(outro) || distancia(centro, outro) > raio || !alvoDaArea(atual(c), outro, acao)
        || (reacaoAlvo?.evitar && outro.id === reacaoAlvo.id)) continue;
      if (!presente(estado.combatentes.find((x) => x.id === outro.id)) || (!acao.areaIndiscriminada && atual(estado).vida <= 0)) continue;
      estado = usarAcaoEm({ ...estado, agiu: false }, outro.id, acao, ajustarResolucao(outro.id), resistir, true, true, testarConcentracao, resolverEfeitosArmadura);
    }
    return duracaoAura ? adicionarAura(estado, c, acao, resolucao, duracaoAura) : estado;
  }

  function adicionarAura(estado, original, acao, resolucao, rodadas) {
    const origemId = atual(original).id;
    if (estado.combatentes.find((x) => x.id === origemId).vida <= 0) return estado;
    const aura = { origemId, rodadas, recemCriada: true, ...(acao.persistente ? { persistente: true } : {}),
      acao: { ...acao, aura: false, tempoAtivacao: 0, recarga: false }, resolucao };
    const auras = [...(estado.auras || []).filter((a) => a.origemId !== origemId || a.acao.nome !== acao.nome), aura];
    return validar({ ...estado, auras });
  }

  function usarAcaoNoChao(c, x, y, acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const eu = atual(c);
    validarAlvosArea(acao);
    const centro = { x, y };
    const alcanceAcao = alcanceEfetivo(eu, acao);
    if (inteiro(acao.tempoAtivacao) > 0) return iniciarConcentracao(c, acao, resolucao, null, centro);
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (!dentro(x, y) || obstaculoEm(c, x, y) === "parede") throw new Error("Escolha um hexágono livre para o centro da área.");
    if (!Number.isSafeInteger(acao.area) || acao.area <= 1) throw new Error("Esta ação não tem uma área que possa ser centrada no chão.");
    if (motivoBloqueio(eu, acao)) throw new Error(`${eu.nome} está ${motivoBloqueio(eu, acao)}.`);
    if (alcanceAcao === null || alcanceAcao === 0) throw new Error("Esta ação não pode ser apontada para o chão.");
    if (distancia(eu, centro) > alcanceAcao) throw new Error(`Centro da área fora de alcance (${alcanceAcao} casa(s)).`);
    if (!linhaLivre(c, eu, centro, alcanceAcao)) throw new Error("Uma parede bloqueia a linha de visão para o centro da área.");
    const raio = acao.area - 1;
    const alvos = c.combatentes.filter((alvo) => presente(alvo) && distancia(centro, alvo) <= raio && alvoDaArea(eu, alvo, acao));
    if (!alvos.length) {
      return validar({ ...c, agiu: true, historico: [...c.historico, `${eu.nome} usa ${acao.nome} no chão, sem atingir criaturas.`].slice(-maxHistorico) });
    }
    let estado = c;
    alvos.forEach((alvo, indice) => {
      if (!presente(estado.combatentes.find((x) => x.id === alvo.id)) || (!acao.areaIndiscriminada && atual(estado).vida <= 0)) return;
      estado = usarAcaoEm({ ...estado, ...(indice ? { agiu: false } : {}) }, alvo.id, acao, resolucao, resistir, indice > 0, indice === 0, testarConcentracao, resolverEfeitosArmadura);
    });
    return estado;
  }

  function usarAcaoEm(c, alvoId, acao, resolucao, resistir, secundario, ignorarAlcance = false, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (!secundario) {
      if (c.agiu) throw new Error("A ação deste turno já foi usada.");
      if (!alvo || !presente(alvo)) throw new Error("Escolha um alvo em pé ou morrendo.");
      const bloqueio = motivoBloqueio(eu, acao);
      if (bloqueio) throw new Error(`${eu.nome} está ${bloqueio}.`);
      if (!ignorarAlcance) {
        const alcanceAcao = alcanceEfetivo(eu, acao);
        if (alcanceAcao === null) throw new Error("Esta ação não tem alcance definido: defina o alcance no equipamento ou no ritual.");
        if (alcanceAcao === 0 && alvo.id !== eu.id) throw new Error("Essa ação só vale para quem a usa.");
        if (distancia(eu, alvo) > alcanceAcao) throw new Error(`Alvo fora de alcance (${alcanceAcao} casa(s)).`);
        if (alvo.id !== eu.id && !linhaLivre(c, eu, alvo, alcanceAcao)) throw new Error("Uma parede bloqueia a linha de visão.");
      }
    }
    const negou = acao.negacao && alvo.id !== eu.id && typeof resistir === "function" ? resistir(alvo, { ...acao, resistencia: acao.negacao }) : null;
    const negado = Boolean(negou?.sucesso);
    const efeitos = negado ? [] : (resolucao.efeitos || []).filter((e) => !(secundario && !acao.areaIndiscriminada && !["Armadura", "Item"].includes(acao.tipo) && e.tipo === "cura"
      && (resolucao.efeitos || []).some((o) => o.tipo === "dano" || o.tipo === "sanidade")));
    const temDano = efeitos.some((e) => e.tipo === "dano" || e.tipo === "sanidade");
    const duracao = inteiro(acao.duracao);
    const duracaoCondicao = inteiro(acao.duracaoCondicao ?? acao.duracao);
    let parcial = { combatentes: c.combatentes, estatisticas: c.estatisticas };
    const eventos = [];
    let danoRecebido = 0;
    const condicao = !negado && tiposCondicao.includes(acao.condicao) ? acao.condicao : null;
    if (negado) eventos.push(`${alvo.nome} nega ${acao.nome} (${negou.total} contra ${negou.dificuldade}).`);
    if (negou?.medo) eventos.push(`${alvo.nome}: dado de medo ${negou.medo.valor}, ${negou.medo.invalidados} dado(s) invalidado(s) na negação.`);
    const teste = (temDano || condicao) && acao.resistencia && alvo.id !== eu.id && typeof resistir === "function" ? resistir(alvo, acao) : null;
    if (teste?.medo) eventos.push(`${alvo.nome}: dado de medo ${teste.medo.valor}, ${teste.medo.invalidados} dado(s) invalidado(s) na resistência.`);
    const rotuloTeste = teste ? ` ${alvo.nome} ${teste.sucesso ? "resiste" : "falha na resistência"} (${teste.total} contra ${teste.dificuldade}).` : "";
    for (const efeito of efeitos) {
      const destinoId = (efeito.tipo === "cura" && temDano && !acao.areaIndiscriminada && acao.tipo !== "Item")
        || (acao.tipo === "Armadura" && ["cura", "curaSanidade"].includes(efeito.tipo)) ? eu.id : alvo.id;
      const destino = parcial.combatentes.find((x) => x.id === destinoId);
      const resistiu = (efeito.tipo === "dano" || efeito.tipo === "sanidade") && Boolean(teste?.sucesso);
      let aplicado;
      const campoDano = "sanidadePerdida";
      const danoAntes = parcial.estatisticas[campoDano] || 0;
      if (efeito.tipo === "sanidade") {
        const valor = resistiu ? Math.floor(efeito.valor / 2) : efeito.valor;
        aplicado = perderSanidade(parcial, destino.id, valor, `${eu.nome} usa ${acao.nome} em ${destino.nome}: ${valor} de dano de sanidade${resistiu ? " (metade)" : ""}.`);
      } else if (efeito.tipo === "dano") {
        const abrigo = destino.id !== eu.id && !temEfeito(destino, "ignoraDefesa") && casasOcupadas(destino).some((p) => {
          const cobertura = dadosObstaculo(c, p.x, p.y);
          return cobertura?.tipo === "cobertura" && (cobertura.tamanho ?? Infinity) >= tamanhoDe(destino);
        }) ? bonusCobertura : 0;
        const perfura = inteiro(acao.perfura);
        const armaduraTotal = temEfeito(destino, "ignoraDefesa") ? 0 : Math.max(0, defesaDe(destino) + abrigo - perfura);
        const metade = resistiu ? Math.floor(efeito.valor / 2) : efeito.valor;
        const valor = acao.naoLetal && destino.id !== eu.id ? Math.min(metade, Math.max(0, destino.vida - 1) + armaduraTotal) : metade;
        aplicado = causarDano(parcial, destino.id, valor, (efetivo) => `${eu.nome} usa ${acao.nome}${resolucao.critico ? " (crítico)" : ""} em ${destino.nome}: ${valor} de dano${resistiu ? " (metade)" : ""}${acao.naoLetal ? " (não letal)" : ""}${perfura ? ` (ignora ${perfura} de armadura)` : ""}${armaduraTotal ? `, −${armaduraTotal} de armadura${abrigo ? " (cobertura)" : ""}` : ""} = ${efetivo} PV.${rotuloTeste}`, true, abrigo - perfura, acao.natureza, c, false, eu.id);
      } else if (efeito.tipo === "curaSanidade") {
        aplicado = recuperarSanidade(parcial, destino.id, efeito.valor, `${eu.nome} usa ${acao.nome}:`);
      } else {
        aplicado = curar(parcial, destino.id, efeito.valor, (curado) => `${eu.nome} usa ${acao.nome}: ${destino.nome} recupera ${curado} PV.`);
      }
      parcial = { combatentes: aplicado.combatentes, estatisticas: aplicado.estatisticas };
      eventos.push(...aplicado.eventos);
      if (destinoId === alvo.id && (efeito.tipo === "dano" || efeito.tipo === "sanidade")) {
        danoRecebido += efeito.tipo === "dano" ? aplicado.efetivo : Math.max(0, (aplicado.estatisticas[campoDano] || 0) - danoAntes);
      }
      const depois = parcial.combatentes.find((x) => x.id === destino.id);
      if (duracao > 0 && (["dano", "cura"].includes(efeito.tipo) || (acao.tipo === "Habilidade" && ["sanidade", "curaSanidade"].includes(efeito.tipo)))
        && !resistiu && depois.vida > 0 && depois.fase === destino.fase) {
        const novo = { nome: acao.nome, tipo: efeito.tipo, valor: efeito.valor, rodadas: duracao, origem: eu.nome, origemId: eu.id,
          ...(efeito.tipo === "dano" && acao.natureza ? { natureza: acao.natureza } : {}) };
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => x.id === depois.id ? { ...x, efeitos: [...(x.efeitos || []), novo].slice(-20) } : x) };
        eventos.push(`${acao.nome} continua em ${depois.nome} por ${duracao} rodada(s).`);
      }
    }
    const alvoDepoisDoDano = parcial.combatentes.find((x) => x.id === alvo.id);
    if (alvoDepoisDoDano.concentracao && (alvoDepoisDoDano.vida <= 0 || danoRecebido > 0)) {
      let manteve = false;
      if (alvoDepoisDoDano.vida > 0 && danoRecebido > 0) {
        if (typeof testarConcentracao !== "function") throw new Error("É necessário resolver o teste de concentração após o dano.");
        const testeConcentracao = testarConcentracao(alvoDepoisDoDano, danoRecebido, acao);
        if (testeConcentracao?.medo) eventos.push(`${alvoDepoisDoDano.nome}: dado de medo ${testeConcentracao.medo.valor}, ${testeConcentracao.medo.invalidados} dado(s) invalidado(s) na concentração.`);
        manteve = Boolean(testeConcentracao?.sucesso);
        eventos.push(testeConcentracao?.sucesso
          ? `${alvoDepoisDoDano.nome} mantém a concentração (${testeConcentracao.total} contra ${danoRecebido}).`
          : `${alvoDepoisDoDano.nome} falha no teste de concentração (${testeConcentracao?.total || 0} contra ${danoRecebido}) e perde a conjuração.`);
      } else {
        eventos.push(`${alvoDepoisDoDano.nome} não consegue continuar a conjuração.`);
      }
      if (!manteve) {
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => {
          if (x.id !== alvo.id) return x;
          return cancelarConcentracao(c, x);
        }) };
      }
    }
    if (condicao) {
      const depois = parcial.combatentes.find((x) => x.id === alvo.id);
      if (teste?.sucesso && !temDano) eventos.push(`${eu.nome} usa ${acao.nome} em ${alvo.nome}: ${alvo.nome} resiste (${teste.total} contra ${teste.dificuldade}).`);
      else if ((depois.imunidades || []).includes(condicao)) eventos.push(`${alvo.nome} é imune a ${condicao} (armadura).`);
      else if (!teste?.sucesso && depois.vida > 0 && depois.fase === alvo.fase) {
        const rodadas = Math.max(1, duracaoCondicao);
        const nova = { tipo: condicao, rodadas, origem: eu.nome, origemId: eu.id };
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => x.id === alvo.id ? { ...x, condicoes: [...(x.condicoes || []).filter((k) => k.tipo !== condicao), nova] } : x) };
        eventos.push(`${alvo.nome} fica ${condicao} por ${rodadas} rodada(s).${!temDano ? rotuloTeste : ""}`);
      }
    }
    if (resolucao.medo) eventos.push(`${eu.nome} está amedrontado: dado de medo ${resolucao.medo.valor}, ${resolucao.medo.invalidados} dado(s) invalidado(s).`);
    if (alvo.morrendo && alvoDepoisDoDano.morrendo && alvo.id !== eu.id
      && (acao.ataque || acao.dano || acao.danoSanidade || (resolucao.efeitos || []).some((e) => e.tipo === "dano" || e.tipo === "sanidade"))) {
      eventos.push(`${alvo.nome} foi atacado enquanto morria: role Físico + Vigor manualmente.`);
    }
    const alvoRemocaoId = acao.tipo === "Armadura" ? eu.id : alvo.id;
    const remover = !negado && Array.isArray(acao.remove) ? acao.remove.filter((t) => tiposCondicao.includes(t)) : [];
    if (remover.length) {
      const antes = parcial.combatentes.find((x) => x.id === alvoRemocaoId);
      const tirar = (antes.condicoes || []).filter((k) => remover.includes(k.tipo)).map((k) => k.tipo);
      if (tirar.length) {
        parcial = { ...parcial, combatentes: parcial.combatentes.map((x) => {
          if (x.id !== alvoRemocaoId) return x;
          const { condicoes: _, ...resto } = x;
          const restantes = x.condicoes.filter((k) => !remover.includes(k.tipo));
          return restantes.length ? { ...resto, condicoes: restantes } : resto;
        }) };
        eventos.push(`${eu.nome} usa ${acao.nome}: ${antes.nome} deixa de estar ${tirar.join(", ")}.`);
      }
    }
    if (!efeitos.length && !condicao && !eventos.length) eventos.push(`${eu.nome} usa ${acao.nome} em ${alvo.nome}, sem efeito.`);
    // Propriedade Recarga: o próximo turno de quem atacou é gasto recarregando.
    const combatentes = acao.recarga && !secundario ? parcial.combatentes.map((x) => x.id === eu.id ? { ...x, recarregando: true } : x) : parcial.combatentes;
    if (acao.recarga && !secundario) eventos.push(`${eu.nome} precisará recarregar ${acao.nome} no próximo turno.`);
    let resultado = validar({ ...c, agiu: true, combatentes, estatisticas: parcial.estatisticas, historico: [...c.historico, ...eventos].slice(-maxHistorico) });
    if (resultado.combatentes.find((x) => x.id === alvo.id)?.fase !== alvo.fase) {
      resultado = aplicarEntradasEmAuras(c, resultado, alvo.id, resistir, testarConcentracao, resolverEfeitosArmadura);
    }
    const defensor = resultado.combatentes.find((x) => x.id === alvo.id);
    if (acao.tipo === "Armadura" || alvo.id === eu.id || danoRecebido <= 0 || defensor.vida <= 0
      || !defensor.efeitosArmadura?.length) return resultado;
    if (typeof resolverEfeitosArmadura !== "function") throw new Error("É necessário resolver os efeitos da armadura após o dano.");
    const respostas = resolverEfeitosArmadura(defensor, danoRecebido);
    if (!Array.isArray(respostas)) throw new Error("A resolução dos efeitos da armadura deve retornar uma lista.");
    let estado = { ...resultado, turno: resultado.ordem.indexOf(defensor.id), agiu: false };
    for (const resposta of respostas) {
      if (!resposta?.acao || !resposta.resolucao) throw new Error("Um efeito de armadura não tem ação ou resolução.");
      estado = usarAcao(estado, eu.id, { ...resposta.acao, tipo: "Armadura" }, resposta.resolucao,
        resistir, testarConcentracao, resolverEfeitosArmadura);
      if (estado.combatentes.find((x) => x.id === eu.id).vida <= 0 || estado.combatentes.find((x) => x.id === defensor.id).vida <= 0) break;
    }
    return validar({ ...estado, turno: c.turno, agiu: true });
  }

  // No início do turno, os efeitos contínuos do combatente agem e perdem uma rodada.
  function aplicarContinuos(c, id, resistir, testarConcentracao, resolverEfeitosArmadura) {
    const alvo = c.combatentes.find((x) => x.id === id);
    const dots = alvo ? [...pvPorTurno(alvo), ...pdPorTurno(alvo)] : [];
    if (!alvo?.efeitos?.length && !dots.length) return c;
    let parcial = { combatentes: c.combatentes, estatisticas: c.estatisticas };
    const eventos = [];
    for (const efeito of [...(alvo.efeitos || []), ...dots]) {
      const atualAlvo = parcial.combatentes.find((x) => x.id === id);
      if (atualAlvo.vida <= 0) break;
      const aplicado = efeito.tipo === "sanidade"
        ? perderSanidade(parcial, id, efeito.valor, `${efeito.nome} (de ${efeito.origem}) causa ${efeito.valor} de dano de sanidade a ${atualAlvo.nome}.`)
        : efeito.tipo === "curaSanidade"
        ? recuperarSanidade(parcial, id, efeito.valor, `${efeito.nome} (de ${efeito.origem}) age em ${atualAlvo.nome}:`)
        : efeito.tipo === "dano"
        ? causarDano(parcial, id, efeito.valor, (efetivo) => `${efeito.nome} (de ${efeito.origem}) causa ${efetivo} PV a ${atualAlvo.nome}.`, false, 0,
          efeito.natureza || (efeito.nome === "em chamas" ? "calor" : ""), c, false, efeito.origemId)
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
    const resultado = { ...c, combatentes, estatisticas: parcial.estatisticas, historico: [...c.historico, ...eventos].slice(-maxHistorico) };
    return resultado.combatentes.find((x) => x.id === id)?.fase !== alvo.fase
      ? aplicarEntradasEmAuras(c, resultado, id, resistir, testarConcentracao, resolverEfeitosArmadura) : resultado;
  }

  function aplicarAura(estado, aura, id, resistir, testarConcentracao, resolverEfeitosArmadura) {
      const origem = estado.combatentes.find((x) => x.id === aura.origemId);
      const alvo = estado.combatentes.find((x) => x.id === id);
      if (!origem || origem.vida <= 0 || !alvo || !presente(alvo) || distancia(origem, alvo) >= aura.acao.area
        || !alvoDaArea(origem, alvo, aura.acao)) return estado;
      const turno = estado.turno;
      const agiu = estado.agiu;
      estado = usarAcaoEm({ ...estado, turno: estado.ordem.indexOf(origem.id), agiu: false }, id,
        aura.acao, aura.resolucao, resistir, true, true, testarConcentracao, resolverEfeitosArmadura);
      return { ...estado, turno, agiu };
  }
  function aplicarAuras(c, id, resistir, testarConcentracao, resolverEfeitosArmadura) {
    let estado = c;
    for (const aura of c.auras || []) estado = aplicarAura(estado, aura, id, resistir, testarConcentracao, resolverEfeitosArmadura);
    return estado;
  }

  function limparAurasPersistentes(c) {
    let estado = c;
    for (const x of c.combatentes) {
      const acao = x.concentracao?.acao;
      if (acao?.aura && acao.persistente && !(x.ativos || []).includes(acao.nome)) {
        estado = registrar({ ...estado, combatentes: estado.combatentes.map((atual) => atual.id === x.id
          ? cancelarConcentracao(estado, atual) : atual) }, `${x.nome} interrompe ${acao.nome} por falta de manutenção.`);
      }
    }
    if (!estado.auras?.length) return estado;
    return { ...estado, auras: estado.auras.filter((a) => !a.persistente
      || estado.combatentes.some((x) => x.id === a.origemId && x.vida > 0 && (x.ativos || []).includes(a.acao.nome))) };
  }
  function avancarAuras(c, id) {
    if (!c.auras?.length) return c;
    const auras = limparAurasPersistentes(c).auras.filter((a) => c.combatentes.find((x) => x.id === a.origemId)?.vida > 0)
      .map((a) => a.persistente || a.origemId !== id ? a : a.recemCriada ? { ...a, recemCriada: false } : { ...a, rodadas: a.rodadas - 1 })
      .filter((a) => a.rodadas > 0);
    return { ...c, auras };
  }

  function resultado(c) {
    const restantes = c.combatentes.filter(presente);
    if (restantes.some((a, i) => restantes.slice(i + 1).some((b) => hostis(a, b)))) return null;
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    return restantes.some((x) => !hostis(jogador, x)) ? "vitoria" : "derrota";
  }

  function consumirItemAutomatico(c, id, acao) {
    if (acao.tipo !== "Item" || !acao.chaveItem) return c;
    if (!Number.isSafeInteger(acao.totalItem) || acao.totalItem < 1) throw new Error(`A quantidade do item ${acao.nome} é inválida.`);
    const combatente = c.combatentes.find((x) => x.id === id);
    const usados = combatente.usados || {};
    const quantidade = inteiro(usados[acao.chaveItem]);
    if (quantidade >= acao.totalItem) throw new Error(`Não há mais unidades de ${acao.nome}.`);
    return { ...c, combatentes: c.combatentes.map((x) => x.id === id
      ? { ...x, usados: { ...usados, [acao.chaveItem]: quantidade + 1 } } : x) };
  }

  // Ao fim do turno de quem sofre a condição, ela perde uma rodada.
  function expirarCondicoes(c, id) {
    return { ...c, combatentes: c.combatentes.map((x) => {
      if (x.id !== id) return x;
      const { condicoes: _, ...resto } = x;
      const restantes = (x.condicoes || []).map((k) => ({ ...k, rodadas: k.rodadas - 1 })).filter((k) => k.rodadas > 0);
      return { ...resto, ...(restantes.length ? { condicoes: restantes } : {}) };
    }) };
  }

  function manterInvocacoes(c, invocador, resolverManutencao) {
    const grupos = new Map();
    for (const invocado of c.combatentes) {
      if (invocado.vida <= 0 || invocado.invocadorId !== invocador.id || !invocado.manutencaoInvocacao) continue;
      const chave = JSON.stringify([invocado.origemInvocacao, invocado.manutencaoInvocacao]);
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(invocado);
    }
    let estado = c;
    for (const grupo of grupos.values()) {
      if (typeof resolverManutencao !== "function") throw new Error("É necessário resolver o teste de manutenção da invocação.");
      const config = grupo[0].manutencaoInvocacao;
      const resultados = config.testes.slice(0, 1).map((teste) => {
        const resultado = resolverManutencao(invocador, teste);
        if (!resultado || !Number.isSafeInteger(resultado.total) || resultado.total < 0) throw new Error("Resultado do teste de manutenção inválido.");
        return { ...teste, total: resultado.total };
      });
      const texto = resultados.map((t) => `${[t.atributo, t.pericia].filter(Boolean).join(" + ")} ${t.total}/${t.dificuldade}`).join(", ");
      const falhou = resultados.some((t) => t.total < t.dificuldade);
      estado = registrar(estado, `${invocador.nome} ${falhou ? "falha na manutenção" : "mantém a invocação"} de ${grupo[0].origemInvocacao}: ${texto}.`);
      if (!falhou) continue;
      const ids = new Set(grupo.map((x) => x.id));
      const eventos = [];
      const combatentes = estado.combatentes.map((x) => {
        if (!ids.has(x.id)) return x;
        const { manutencaoInvocacao: _, vinculoRitual: __, ...resto } = x;
        eventos.push(`${x.nome} fica independente e pode atacar qualquer combatente.`);
        return { ...resto, independente: true, aoMorrerInvocador: "permanece" };
      });
      estado = { ...estado, combatentes, historico: [...estado.historico, ...eventos].slice(-maxHistorico) };
    }
    return estado;
  }

  function finalizarTurno(c, resistir, testarConcentracao, resolverEfeitosArmadura, executarInvocacao, resolverManutencao, resolverGatilhos, atualizarDefesaPersistente) {
    validar(c);
    const encerrando = atual(c);
    let estado = c;
    if (encerrando.vida > 0 && encerrando.concentracao) {
      if (encerrando.concentracao.turnosRestantes <= 1) {
        estado = completarConcentracao(estado, encerrando.id, resistir, testarConcentracao, resolverEfeitosArmadura, executarInvocacao);
        if ((encerrando.concentracao.acao.ativarPersistente || (encerrando.concentracao.acao.aura && encerrando.concentracao.acao.persistente))
          && atualizarDefesaPersistente) estado = atualizarDefesaPersistente(estado, encerrando.id);
      } else {
        estado = { ...estado, combatentes: estado.combatentes.map((x) => x.id === encerrando.id
          ? { ...x, concentracao: { ...x.concentracao, turnosRestantes: x.concentracao.turnosRestantes - 1 } } : x) };
      }
    }
    if (resolverGatilhos) estado = resolverGatilhos(estado);
    estado = avancarAuras(estado, encerrando.id);
    estado = expirarCondicoes(estado, encerrando.id);
    for (let i = 0; i < estado.ordem.length; i++) {
      const turno = (estado.turno + 1) % estado.ordem.length;
      estado = { ...estado, turno, rodada: turno === 0 ? estado.rodada + 1 : estado.rodada };
      const id = estado.ordem[turno];
      const noInicio = estado.combatentes.find((x) => x.id === id);
      if (noInicio.morrendo) estado = registrar(estado, `${noInicio.nome} está morrendo: role Físico + Vigor manualmente no início do turno.`);
      else if (noInicio.vida <= 0) continue;
      estado = aplicarContinuos(estado, id, resistir, testarConcentracao, resolverEfeitosArmadura);
      estado = aplicarAuras(estado, id, resistir, testarConcentracao, resolverEfeitosArmadura);
      if (resolverGatilhos) estado = resolverGatilhos(estado);
      const quem = estado.combatentes.find((x) => x.id === id);
      if (quem.morrendo) {
        if (!noInicio.morrendo) estado = registrar(estado, `${quem.nome} está morrendo: role Físico + Vigor manualmente no início do turno.`);
        break;
      }
      if (quem.vida <= 0) continue;
      estado = manterInvocacoes(estado, quem, resolverManutencao);
      if (temEfeito(quem, "perdeTurno")) {
        if (resolverGatilhos) estado = resolverGatilhos(estado);
        const impedimento = [...(quem.condicoes || []).map((k) => k.tipo), ...(quem.passivas || [])]
          .find((tipo) => efeitosCondicao[tipo]?.perdeTurno);
        estado = registrar(expirarCondicoes(estado, id), `${quem.nome} está ${impedimento} e perde o turno.`);
        continue;
      }
      break;
    }
    const quemAgora = estado.combatentes.find((x) => x.id === estado.ordem[estado.turno]);
    if (quemAgora.recarregando) {
      const livre = { ...estado, combatentes: estado.combatentes.map((x) => x.id === quemAgora.id ? (({ recarregando: _, ...resto }) => resto)(x) : x) };
      return validar({ ...registrar(livre, `${quemAgora.nome} gasta a ação do turno recarregando.`), movido: 0, agiu: true });
    }
    const concentrado = Boolean(quemAgora.concentracao);
    if (quemAgora.concentracao) estado = registrar(estado, `${quemAgora.nome} permanece imóvel, concentrando-se em ${quemAgora.concentracao.acao.nome} (${quemAgora.concentracao.turnosRestantes} turno(s) restante(s)).`);
    return validar({ ...estado, movido: 0, agiu: concentrado, ...(quemAgora.lado === "jogador" ? { reacoes: 0 } : {}) });
  }

  // Casa alcançável mais próxima da distância ideal do alvo (a atual conta); dentro do alcance, casas sem linha de visão perdem.
  function melhorCasa(c, eu, alvo, ideal, alcanceMax) {
    const restante = Math.max(0, movimentoDe(eu) - c.movido);
    let melhor = null;
    for (const [chave, custo] of custosDe(c, eu, restante)) {
      const [x, y] = chave.split(",").map(Number);
      if (!posicaoPermitida(c, eu, x, y)) continue;
      const posicao = { ...eu, x, y };
      const d = distancia(posicao, alvo);
      const semVisao = d <= alcanceMax && !linhaLivre(c, posicao, alvo, alcanceMax);
      const pontos = [Math.abs(d - ideal) + (semVisao ? 1 : 0) + (d < 1 ? 100 : 0), custo];
      if (!melhor || pontos[0] < melhor.pontos[0] || (pontos[0] === melhor.pontos[0] && pontos[1] < melhor.pontos[1])) melhor = { x, y, pontos };
    }
    return melhor;
  }

  const oponentes = (c, eu) => c.combatentes.filter((x) => x.vida > 0 && hostis(eu, x));

  // Convencer um NPC inimigo: o teste do jogador (Carisma, por exemplo) precisa alcançar 12 + nível do NPC, 4 a menos se ele hesitou.
  function convencer(c, alvoId, total) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (eu.lado !== "jogador") throw new Error("Só o personagem pode convencer.");
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (!alvo || alvo.vida <= 0 || alvo.tipo !== "npc" || alvo.lado !== "inimigo" || alvo.independente) throw new Error("Só dá para convencer um NPC inimigo em pé.");
    if (temEfeito(alvo, "surdo")) throw new Error(`${alvo.nome} está surdo e não ouve a conversa.`);
    if (distancia(eu, alvo) > alcanceConversa) throw new Error(`O NPC está longe para conversar (${alcanceConversa} casas).`);
    const dificuldade = 12 + alvo.nivel - (alvo.hesitou ? 4 : 0);
    const ok = total >= dificuldade;
    const texto = ok ? `${eu.nome} convence ${alvo.nome} (${total} contra ${dificuldade}): ele se volta contra seus antigos companheiros.`
      : `${eu.nome} tenta convencer ${alvo.nome}, mas ${total} não alcança ${dificuldade}.`;
    const combatentes = c.combatentes.map((x) => {
      if (x.id !== alvo.id || !ok) return x;
      const { equipe: _, ...resto } = x;
      return { ...resto, lado: "aliado", ...(eu.equipe ? { equipe: eu.equipe } : {}), hesitou: false };
    });
    const estatisticas = ok ? { ...c.estatisticas, convencidos: [...(c.estatisticas.convencidos || []), alvo.nome] } : c.estatisticas;
    return validar({ ...registrar(c, texto), agiu: true, combatentes, estatisticas });
  }

  // Criaturas e NPCs agem sozinhos contra o oponente mais próximo. Só NPCs hesitam (d6 = 1); um 6 faz o combatente preferir habilidades.
  function turnoAutomatico(c, { acoesDe, itensDe = () => [], resolver, resistir, testarConcentracao, resolverEfeitosArmadura,
    executarInvocacao, podeInvocar = () => false, centroInvocacao, reagir = false, zonaAmeaca = 0, rng = Math.random, observar = () => {} }) {
    validar(c);
    if (c.avisoAtaquePendente || c.reacaoMovimentoPendente) return c;
    const eu = atual(c);
    if (eu.vida <= 0) return c;
    const alvos = oponentes(c, eu);
    if (c.agiu) return c;
    const proximoAlvo = alvos.length ? alvos.reduce((melhor, x) => (distancia(eu, x) < distancia(eu, melhor) ? x : melhor)) : null;
    // Confuso: escolhe qualquer outro combatente em pé, aliado ou não.
    const todos = c.combatentes.filter((x) => x.vida > 0 && x.id !== eu.id);
    const alvo = proximoAlvo && temEfeito(eu, "aleatorio") && todos.length
      ? todos[Math.min(todos.length - 1, Math.floor(rng() * todos.length))] : proximoAlvo;
    const instinto = Math.floor(rng() * 6) + 1;
    if (eu.tipo === "npc" && eu.lado !== "jogador" && instinto === 1) {
      return registrar({ ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: true } : x) },
        `${eu.nome} hesita e baixa a guarda: talvez dê para convencê-lo.`);
    }
    const base = eu.hesitou ? { ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: false } : x) } : c;
    const condicaoBenefica = (tipo) => efeitosCondicao[tipo]?.benefico === true;
    const itens = itensDe(eu).filter((a) => a.tipo === "Item" && !motivoBloqueio(eu, a));
    const itemResgate = itens.find((a) => a.cura && !a.dano && !a.danoSanidade && alcanceEfetivo(eu, a) > 0);
    const caidos = base.combatentes.filter((x) => x.id !== eu.id && (x.morrendo || x.estabilizado) && !hostis(eu, x))
      .sort((a, b) => Number(Boolean(b.morrendo)) - Number(Boolean(a.morrendo)) || distancia(eu, a) - distancia(eu, b));
    if (itemResgate && caidos.length) {
      const caido = caidos[0];
      const alcanceItem = alcanceEfetivo(eu, itemResgate);
      let resgate = base;
      if (distancia(eu, caido) > alcanceItem || !linhaLivre(base, eu, caido, alcanceItem)) {
        const casa = melhorCasa(base, eu, caido, alcanceItem, alcanceItem);
        if (casa && (casa.x !== eu.x || casa.y !== eu.y)) {
          resgate = mover(base, casa.x, casa.y, resistir, testarConcentracao, resolverEfeitosArmadura);
          const movido = atual(resgate);
          observar({ tipo: "movimento", estado: base, destino: { x: movido.x, y: movido.y } });
          if (movido.vida <= 0 || resultado(resgate)) return resgate;
          const jogador = base.combatentes.find((x) => x.lado === "jogador" && x.vida > 0);
          const ameaca = Number.isSafeInteger(zonaAmeaca) && zonaAmeaca > 0 ? zonaAmeaca : 0;
          if (reagir && jogador && hostis(eu, jogador) && ameaca && distancia(eu, jogador) > ameaca
            && distancia(movido, jogador) <= ameaca && linhaLivre(resgate, jogador, movido, ameaca)) {
            return validar({ ...resgate, reacaoMovimentoPendente: { atacanteId: eu.id } });
          }
        }
      }
      const socorrista = atual(resgate);
      const alvoResgate = resgate.combatentes.find((x) => x.id === caido.id);
      if ((alvoResgate.morrendo || alvoResgate.estabilizado) && distancia(socorrista, alvoResgate) <= alcanceItem
        && linhaLivre(resgate, socorrista, alvoResgate, alcanceItem)) {
        observar({ tipo: "acao", estado: resgate, acao: itemResgate, alvoId: alvoResgate.id });
        const resolucao = resolver(socorrista, itemResgate);
        return usarAcao(consumirItemAutomatico(resgate, eu.id, itemResgate), alvoResgate.id, itemResgate, resolucao,
          resistir, testarConcentracao, resolverEfeitosArmadura);
      }
      if (resgate !== base) return registrar(resgate, `${eu.nome} se aproxima de ${caido.nome} para prestar socorro.`);
    }
    const itensSuporte = itens.filter((a) => a.cura || a.curaSanidade || a.remove?.length || a.condicao);
    const itemSuporte = itensSuporte.find((a) => (a.cura && eu.vida < eu.vidaMaxima)
      || (a.curaSanidade && Number.isSafeInteger(eu.determinacao) && eu.determinacao < eu.determinacaoMaxima)
      || (a.remove || []).some((tipo) => (eu.condicoes || []).some((k) => k.tipo === tipo))
      || (condicaoBenefica(a.condicao) && !tem(eu, a.condicao)));
    if (itemSuporte) {
      observar({ tipo: "acao", estado: base, acao: itemSuporte, alvoId: eu.id });
      const resolucao = resolver(eu, itemSuporte);
      const comItemConsumido = consumirItemAutomatico(base, eu.id, itemSuporte);
      return usarAcao(comItemConsumido, eu.id, itemSuporte, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    }
    if (!alvos.length) return base;
    // NPCs só usam o que os PD pagam; criaturas não têm PD e os custos não se aplicam a elas.
    const pd = eu.tipo === "npc" && Number.isSafeInteger(eu.determinacao) ? eu.determinacao : Infinity;
    const ia = iaEfetiva(eu);
    const invocacoes = acoesDe(eu).filter((acao) => acao.invocacao && usosInvocacaoRestantes(eu, acao) > 0 && !motivoBloqueio(eu, acao)
      && !(acao.persistente && (eu.ativos || []).includes(acao.nome))
      && (acao.custoPD || 0) <= pd && (!ia?.acoes || ia.acoes.includes(acao.nome)) && podeInvocar(eu, acao, base));
    const aurasInvocacao = invocacoes.filter((acao) => acao.aura && acao.persistente);
    if (invocacoes.length && typeof executarInvocacao === "function" && (aurasInvocacao.length || rng() < 0.5)) {
      const lista = aurasInvocacao.length ? aurasInvocacao : invocacoes;
      const acao = lista[Math.floor(rng() * lista.length)];
      const resolucao = resolver(eu, acao);
      const custo = Number.isFinite(pd) ? acao.custoPD || 0 : 0;
      const pago = custo ? { ...base, combatentes: base.combatentes.map((x) => x.id === eu.id
        ? { ...x, determinacao: x.determinacao - custo } : x) } : base;
      const centro = centroInvocacao ? centroInvocacao(eu, acao, pago) : undefined;
      observar({ tipo: "acao", estado: base, acao, alvoId: eu.id, centro: centro || { x: eu.x, y: eu.y } });
      return usarInvocacao(pago, acao, resolucao, executarInvocacao, centro, resistir, testarConcentracao, resolverEfeitosArmadura);
    }
    const itensOfensivos = itens.filter((a) => (a.dano || a.danoSanidade || (a.condicao && !condicaoBenefica(a.condicao)))
      && alcanceEfetivo(eu, a) > 0);
    const alcanceParaIA = (acao) => acao.aura ? Math.max(0, inteiro(acao.area) - 1) : alcanceEfetivo(eu, acao);
    const usaveis = [...acoesDe(eu), ...itensOfensivos].filter((a) => !a.invocacao && (ofensiva(a) || a.aura) && (a.aura || alcanceParaIA(a) > 0)
      && !(a.aura && (base.auras || []).some((aura) => aura.origemId === eu.id && aura.acao.nome === a.nome))
      && !(a.persistente && (eu.ativos || []).includes(a.nome))
      && !motivoBloqueio(eu, a) && (a.custoPD || 0) <= pd);
    const acoes = ia?.acoes ? usaveis.filter((a) => a.tipo === "Item" || ia.acoes.includes(a.nome)) : usaveis;
    const aurasDisponiveis = acoes.filter((a) => a.aura);
    const maiorAlcance = Math.max(1, ...(aurasDisponiveis.length ? aurasDisponiveis : acoes).map(alcanceParaIA));
    // Sem distância definida, quem tem ação à distância prefere ficar no alcance máximo; os demais ficam colados.
    const ideal = Math.min(ia?.distancia ?? maiorAlcance, maiorAlcance);
    let proximo = base;
    const casa = melhorCasa(base, eu, alvo, ideal, maiorAlcance);
    if (casa && (casa.x !== eu.x || casa.y !== eu.y)) {
      proximo = mover(base, casa.x, casa.y, resistir, testarConcentracao, resolverEfeitosArmadura);
      const destino = proximo.combatentes.find((x) => x.id === eu.id);
      observar({ tipo: "movimento", estado: base, destino: { x: destino.x, y: destino.y } });
      if (atual(proximo).vida <= 0 || resultado(proximo)) return proximo;
    }
    const jogadorAntes = base.combatentes.find((x) => x.lado === "jogador" && x.vida > 0);
    const inimigoDepois = atual(proximo);
    const ameaca = Number.isSafeInteger(zonaAmeaca) && zonaAmeaca > 0 ? zonaAmeaca : 0;
    if (reagir && jogadorAntes && hostis(eu, jogadorAntes) && ameaca
      && distancia(eu, jogadorAntes) > ameaca && distancia(inimigoDepois, jogadorAntes) <= ameaca
      && linhaLivre(proximo, jogadorAntes, inimigoDepois, ameaca)) {
      return validar({ ...proximo, reacaoMovimentoPendente: { atacanteId: eu.id } });
    }
    const distanciaFinal = distancia(atual(proximo), alvo);
    const alcancaveis = acoes.filter((a) => a.aura || alcanceParaIA(a) >= distanciaFinal);
    // Sem preferência do mestre, habilidades têm prioridade sempre que puderem ser usadas.
    const habilidades = alcancaveis.filter((a) => a.tipo === "Habilidade");
    const aurasAlcancaveis = alcancaveis.filter((a) => a.aura);
    const candidatas = aurasAlcancaveis.length ? aurasAlcancaveis : !ia?.acoes && habilidades.length ? habilidades : alcancaveis;
    const acao = candidatas.length ? candidatas[Math.min(candidatas.length - 1, Math.floor(rng() * candidatas.length))] : null;
    const alcanceAcao = acao ? alcanceParaIA(acao) : maiorAlcance;
    const agora = atual(proximo);
    if (!acao && acoes.length) return registrar(proximo, `${eu.nome} não alcança ${alvo.nome} neste turno.`);
    if (!acao) return registrar(proximo, `${eu.nome} não tem ação ofensiva utilizável.`);
    if (!acao.aura && distancia(agora, alvo) > alcanceAcao) return registrar(proximo, `${eu.nome} não alcança ${alvo.nome} neste turno.`);
    if (!acao.aura && !linhaLivre(proximo, agora, alvo, alcanceAcao)) return registrar(proximo, `${eu.nome} não enxerga ${alvo.nome} por causa de uma parede.`);
    const alvoAcao = acao.aura ? agora : alvo;
    observar({ tipo: "acao", estado: proximo, acao, alvoId: alvoAcao.id });
    const jogadorAfetado = proximo.combatentes.find((x) => x.lado === "jogador" && x.vida > 0
      && alvoDaArea(agora, x, acao) && distancia(alvoAcao, x) < Math.max(1, inteiro(acao.area)));
    if (reagir && jogadorAfetado && (!acao.aura || acao.dano || acao.bonusDano || acao.danoSanidade || (acao.condicao && !condicaoBenefica(acao.condicao)))) {
      return validar({ ...proximo, avisoAtaquePendente: { atacanteId: agora.id, alvoId: alvo.id, acao,
        ...(jogadorAfetado.id !== alvo.id ? { reacaoAlvoId: jogadorAfetado.id } : {}) } });
    }
    const resolucao = resolver(agora, acao);
    const custo = eu.tipo === "npc" && Number.isSafeInteger(eu.determinacao) ? acao.custoPD || 0 : 0;
    if (custo) proximo = { ...proximo, combatentes: proximo.combatentes.map((x) => (x.id === eu.id ? { ...x, determinacao: x.determinacao - custo } : x)) };
    proximo = consumirItemAutomatico(proximo, eu.id, acao);
    // O personagem pode reagir a ataques com teste; o golpe fica pendente até a escolha dele.
    if (!acao.aura && reagir && alvo.lado === "jogador" && alvo.vida > 0 && resolucao.teste && (resolucao.efeitos || []).some((e) => e.tipo === "dano" || e.tipo === "sanidade")) {
      return registrar({ ...proximo, reacaoPendente: { atacanteId: eu.id, acao, resolucao } }, `${eu.nome} ataca ${alvo.nome} com ${acao.nome}: ${alvo.nome} pode reagir.`);
    }
    return usarAcao(proximo, alvoAcao.id, acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
  }

  function resolverAtaqueAvisado(c, resolver, resistir, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const aviso = c.avisoAtaquePendente;
    if (!aviso) throw new Error("Não há ataque aguardando confirmação.");
    const { avisoAtaquePendente: _, ...base } = c;
    const atacante = base.combatentes.find((x) => x.id === aviso.atacanteId);
    const alvo = base.combatentes.find((x) => x.id === aviso.alvoId);
    const alvoReacao = base.combatentes.find((x) => x.id === (aviso.reacaoAlvoId || aviso.alvoId));
    const alcanceAviso = !atacante ? null : aviso.acao.aura
      ? Math.max(0, inteiro(aviso.acao.area) - 1) : alcanceEfetivo(atacante, aviso.acao);
    if (!atacante || atacante.vida <= 0 || !alvo || alvo.vida <= 0 || !alvoReacao || alvoReacao.vida <= 0
      || alcanceAviso === null || distancia(atacante, alvo) > alcanceAviso
      || (!aviso.acao.aura && !linhaLivre(base, atacante, alvo, alcanceAviso))
      || !alvoDaArea(atacante, alvoReacao, aviso.acao)
      || distancia(aviso.acao.aura ? atacante : alvo, alvoReacao) >= Math.max(1, inteiro(aviso.acao.area))) {
      throw new Error("O ataque não pode mais atingir o alvo.");
    }
    const resolucao = resolver(atacante, aviso.acao);
    const custo = atacante.tipo === "npc" && Number.isSafeInteger(atacante.determinacao) ? aviso.acao.custoPD || 0 : 0;
    let proximo = custo ? { ...base, combatentes: base.combatentes.map((x) => x.id === atacante.id
      ? { ...x, determinacao: x.determinacao - custo } : x) } : base;
    if (alvoReacao.lado === "jogador" && resolucao.teste
      && (resolucao.efeitos || []).some((e) => e.tipo === "dano" || e.tipo === "sanidade")) {
      return registrar({ ...proximo, reacaoPendente: { atacanteId: atacante.id, acao: aviso.acao, resolucao,
        ...(alvo.id !== alvoReacao.id ? { centroId: alvo.id } : {}) } },
        `${atacante.nome} ataca ${alvoReacao.nome} com ${aviso.acao.nome}: ${alvoReacao.nome} pode reagir.`);
    }
    return usarAcao(proximo, aviso.acao.aura ? atacante.id : alvo.id, aviso.acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
  }

  // Passos de penalidade da próxima reação: 0 na primeira do round, +1 a cada reação seguinte.
  const passosDeReacao = (c) => Math.max(0, inteiro(c.reacoes));

  // Resolve o golpe pendente: "nenhuma" sofre o ataque; as demais disputam o teste de reação contra o do atacante.
  // `danoContra` é o dano já rolado com a arma principal do personagem; sem ele o revide vale metade do teste.
  function resolverReacao(c, escolha, totalReacao, resistir, danoContra, testarConcentracao, resolverEfeitosArmadura, naturezaContra = "") {
    validar(c);
    const pendente = c.reacaoPendente;
    if (!pendente) throw new Error("Não há ataque para reagir.");
    const { reacaoPendente: _, ...base } = c;
    const eu = atual(base);
    const centroId = pendente.acao.aura ? eu.id : pendente.centroId || "jogador";
    if (escolha === "nenhuma") return usarAcao(base, centroId, pendente.acao, pendente.resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    if (!["defender", "contra-atacar", "esquivar"].includes(escolha)) throw new Error("Reação inválida.");
    const jogador = base.combatentes.find((x) => x.lado === "jogador");
    if (!["", "calor", "luz", "calorELuz"].includes(naturezaContra)) throw new Error("Natureza do contra-ataque inválida.");
    const contra = pendente.resolucao.teste.total;
    const total = inteiro(totalReacao);
    const venceu = total >= contra;
    const gastas = { ...base, reacoes: passosDeReacao(base) + 1 };
    const rotulo = `${jogador.nome} ${escolha === "defender" ? "defende" : escolha === "esquivar" ? "se esquiva" : "contra-ataca"} (${total} contra ${contra})`;
    if (!venceu) return usarAcao(registrar(gastas, `${rotulo} e falha.`), centroId, pendente.acao, pendente.resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    if (escolha === "defender") {
      return usarAcao(registrar(gastas, `${rotulo} e reduz o golpe pela metade.`), centroId, pendente.acao,
        pendente.resolucao, resistir, testarConcentracao, resolverEfeitosArmadura, { id: jogador.id, reduzir: true });
    }

    let parcial = { combatentes: gastas.combatentes, estatisticas: gastas.estatisticas };
    const eventos = [`${rotulo} e evita o golpe de ${eu.nome}.`];
    if (escolha === "contra-atacar") {
      const valor = Number.isSafeInteger(danoContra) ? Math.max(0, danoContra) : Math.max(1, Math.floor(total / 2));
      const aplicado = causarDano(parcial, eu.id, valor, (efetivo) => `${jogador.nome} contra-ataca ${eu.nome}: ${efetivo} PV de dano.`, true, 0, naturezaContra, gastas, false, jogador.id);
      parcial = { combatentes: aplicado.combatentes, estatisticas: aplicado.estatisticas };
      eventos.push(...aplicado.eventos);
    }
    let depois = { ...gastas, agiu: true, combatentes: parcial.combatentes, estatisticas: parcial.estatisticas, historico: [...gastas.historico, ...eventos].slice(-maxHistorico) };
    if (depois.combatentes.find((x) => x.id === eu.id)?.fase !== eu.fase) {
      depois = aplicarEntradasEmAuras(gastas, depois, eu.id, resistir, testarConcentracao, resolverEfeitosArmadura);
    }
    if (inteiro(pendente.acao.area) > 1 && depois.combatentes.find((x) => x.id === eu.id).vida > 0) {
      return usarAcao({ ...depois, agiu: false }, centroId, pendente.acao, pendente.resolucao,
        resistir, testarConcentracao, resolverEfeitosArmadura, { id: jogador.id, evitar: true });
    }
    return validar(depois);
  }

  function resolverReacaoMovimento(c, escolha, acao, resolver, resistir, testarConcentracao, resolverEfeitosArmadura) {
    validar(c);
    const pendente = c.reacaoMovimentoPendente;
    if (!pendente) throw new Error("Não há movimento para reagir.");
    const { reacaoMovimentoPendente: pendenciaRemovida, ...base } = c;
    if (escolha !== "atacar") return validar(base);
    const jogador = base.combatentes.find((x) => x.lado === "jogador");
    const atacante = base.combatentes.find((x) => x.id === pendente.atacanteId);
    if (!jogador || !atacante || atacante.vida <= 0 || distancia(jogador, atacante) > alcanceEfetivo(jogador, acao)
      || !linhaLivre(base, jogador, atacante, alcanceEfetivo(jogador, acao))) {
      throw new Error("A criatura não está mais na zona de ameaça.");
    }
    const turnoOriginal = base.turno;
    const jogadorNoTurno = { ...base, turno: base.ordem.indexOf(jogador.id), agiu: false };
    const resolucao = resolver(jogador, acao);
    const ataque = usarAcao(jogadorNoTurno, atacante.id, acao, resolucao, resistir, testarConcentracao, resolverEfeitosArmadura);
    const { reacoes: reacoesTemporarias, ...semReacoes } = ataque;
    return validar({
      ...semReacoes,
      turno: turnoOriginal,
      agiu: base.agiu,
      reacoes: passosDeReacao(base) + 1
    });
  }

  function resumo(c) {
    const fim = resultado(c);
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    const linhas = [`Combate: ${fim === "vitoria" ? "vitória" : fim === "derrota" ? "derrota" : "encerrado antes do fim"} em ${c.rodada} rodada(s).`,
      `A equipe de ${jogador.nome} causou ${c.estatisticas.danoCausado} PV de dano e sofreu ${c.estatisticas.danoSofrido} PV (${jogador.nome} tem ${jogador.vida} de ${jogador.vidaMaxima} PV).`];
    if (c.estatisticas.derrotados.length) linhas.push(`Derrotados: ${c.estatisticas.derrotados.join(", ")}.`);
    if (c.estatisticas.convencidos?.length) linhas.push(`NPCs convencidos: ${c.estatisticas.convencidos.join(", ")}.`);
    if (c.estatisticas.fases.length) linhas.push(`Fases do chefe: ${c.estatisticas.fases.join("; ")}.`);
    const foragidos = vivos(c, "inimigo").map((x) => x.nome);
    if (foragidos.length) linhas.push(`Ainda em pé: ${foragidos.join(", ")}.`);
    return linhas.join(" ");
  }

  return { bonusCobertura, tiposObstaculo, obstaculoEm, custosDe, caminhoDe, linhaLivre, gerarObstaculos, get largura() { return largura; }, get altura() { return altura; }, maxCombatentes, maxRegistros, definirGrade, movimentoPadrao, movimentoDe, penalidadesDe, passosDeReacao, resolverReacao, resolverReacaoMovimento, resolverAtaqueAvisado, resolverTesteMorte, sortearTesteMorte, defesaDe, efeitosCondicao, motivoBloqueio, alcanceEfetivo, tiposCondicao, alcance, distancia, casasOcupadas, tamanhoDe, ocupanteEm, posicaoPermitida, migrarTamanhos, migrarMorrendo, validar, iniciar, adicionarCombatentes, casasInvocacao, restosDisponiveis, adicionarRestos, removerRestos, consumirRestos, invocar, usarInvocacao, usosInvocacaoRestantes, executarInvocacaoLimitada, limparAurasPersistentes, iniciarPersistenteAutomatica, ofensiva, iaDe, iaValida, mover, usarAcao, usarAcaoNoChao, finalizarTurno, turnoAutomatico, convencer, hostis, resultado, resumo, atual, vivos };
})();

if (typeof module !== "undefined" && module.exports) module.exports = combateSolo;
