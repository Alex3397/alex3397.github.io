// Combate do modo solo: rodadas por iniciativa numa grade tática, com movimento, alcance e uma ação por turno.
// Os valores de grade, movimento e alcance são sugestões para playtest. O módulo é puro: as rolagens chegam prontas.
const combateSolo = (() => {
  const largura = 10;
  const altura = 8;
  const movimentoPadrao = 6;
  const alcances = { luta: 1, pontaria: 8, bruxaria: 6 };
  const maxCombatentes = 30;
  const maxHistorico = 200;
  const inteiro = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);
  const distancia = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

  const ofensiva = (acao) => Boolean(acao.dano || acao.ataque || acao.bonusDano);

  // Alcance em casas: 0 só vale para quem age (cura sem ataque).
  function alcance(acao) {
    if (Number.isInteger(acao.alcance)) return acao.alcance;
    if (!ofensiva(acao)) return 0;
    return alcances[acao.pericia] ?? 1;
  }

  const atual = (c) => c.combatentes.find((x) => x.id === c.ordem[c.turno]);
  const vivos = (c, lado) => c.combatentes.filter((x) => x.vida > 0 && (!lado || x.lado === lado));
  const ocupada = (c, x, y, ignorar) => c.combatentes.some((o) => o.vida > 0 && o.id !== ignorar && o.x === x && o.y === y);
  const dentro = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < largura && y < altura;

  function faseValida(f) {
    return f && typeof f.nome === "string" && f.nome.trim() && Number.isSafeInteger(f.vidaMaxima) && f.vidaMaxima > 0
      && Number.isSafeInteger(f.defesa) && f.defesa >= 0 && Number.isSafeInteger(f.nivel) && f.nivel >= 1;
  }

  function validar(c) {
    if (!c || c.versao !== 1 || !Array.isArray(c.combatentes) || c.combatentes.length < 2 || c.combatentes.length > maxCombatentes
      || !Array.isArray(c.ordem) || c.ordem.length !== c.combatentes.length
      || !Number.isSafeInteger(c.turno) || c.turno < 0 || c.turno >= c.ordem.length
      || !Number.isSafeInteger(c.rodada) || c.rodada < 1 || !Number.isSafeInteger(c.movido) || c.movido < 0
      || typeof c.agiu !== "boolean" || !Array.isArray(c.historico) || c.historico.some((t) => typeof t !== "string")
      || !c.estatisticas || !Array.isArray(c.estatisticas.derrotados)
      || c.combatentes.some((x) => !x || typeof x.id !== "string" || !x.id || typeof x.nome !== "string" || !x.nome.trim()
        || !["jogador", "inimigo"].includes(x.lado) || !dentro(x.x, x.y)
        || !Number.isSafeInteger(x.vida) || !Number.isSafeInteger(x.vidaMaxima) || x.vida < 0 || x.vida > x.vidaMaxima
        || !Number.isSafeInteger(x.defesa) || x.defesa < 0 || !Number.isSafeInteger(x.movimento) || x.movimento < 0
        || (x.proximasFases !== undefined && (!Array.isArray(x.proximasFases) || x.proximasFases.length > 10 || !x.proximasFases.every(faseValida))))
      || new Set(c.combatentes.map((x) => x.id)).size !== c.combatentes.length
      || c.combatentes.filter((x) => x.lado === "jogador").length !== 1
      || !c.ordem.every((id) => c.combatentes.some((x) => x.id === id))) {
      throw new Error("Os dados do combate são inválidos.");
    }
    return c;
  }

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

  // jogador e inimigos: { nome, vida, vidaMaxima, defesa, nivel, iniciativa, [movimento], [base], [fase], [proximasFases] }.
  function iniciar({ jogador, inimigos }) {
    if (!jogador || !Array.isArray(inimigos) || !inimigos.length || inimigos.length >= maxCombatentes) {
      throw new Error("O combate precisa do personagem e de 1 a 29 inimigos.");
    }
    const ocupadas = new Set();
    const posicionar = (x, y) => {
      const p = celulaLivre(ocupadas, x, y);
      ocupadas.add(`${p.x},${p.y}`);
      return p;
    };
    const combatentes = [{ ...jogador, id: "jogador", lado: "jogador", movimento: jogador.movimento ?? movimentoPadrao,
      ...posicionar(1, Math.floor(altura / 2)) }];
    inimigos.forEach((inimigo, i) => {
      combatentes.push({ ...inimigo, id: `inimigo-${i + 1}`, lado: "inimigo", movimento: inimigo.movimento ?? movimentoPadrao,
        ...posicionar(largura - 2 - (i % 2), Math.min(altura - 1, Math.floor(((i + 0.5) * altura) / inimigos.length))) });
    });
    const ordem = [...combatentes].sort((a, b) => (b.iniciativa || 0) - (a.iniciativa || 0) || (a.lado === "jogador" ? -1 : 1)).map((x) => x.id);
    const c = { versao: 1, rodada: 1, turno: 0, movido: 0, agiu: false, ordem, combatentes,
      historico: [`Iniciativa: ${ordem.map((id) => combatentes.find((x) => x.id === id)).map((x) => `${x.nome} (${x.iniciativa || 0})`).join(", ")}.`],
      estatisticas: { danoCausado: 0, danoSofrido: 0, derrotados: [], fases: [] } };
    return validar(c);
  }

  const registrar = (c, texto) => ({ ...c, historico: [...c.historico, texto].slice(-maxHistorico) });

  function mover(c, x, y) {
    validar(c);
    const eu = atual(c);
    if (!dentro(x, y)) throw new Error("Essa casa está fora da grade.");
    if (ocupada(c, x, y, eu.id)) throw new Error("Essa casa está ocupada.");
    const custo = distancia(eu, { x, y });
    if (!custo) throw new Error("O combatente já está nessa casa.");
    if (custo > eu.movimento - c.movido) throw new Error(`Movimento insuficiente: restam ${eu.movimento - c.movido} casa(s).`);
    return registrar({ ...c, movido: c.movido + custo, combatentes: c.combatentes.map((o) => o.id === eu.id ? { ...o, x, y } : o) },
      `${eu.nome} se move ${custo} casa(s).`);
  }

  // Aplica o resultado de uma rolagem (efeitos de `simulacaoCombate.resolver`) a um alvo. Cura vai para quem agiu quando a ação também causa dano.
  function usarAcao(c, alvoId, acao, resolucao) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (!alvo || alvo.vida <= 0) throw new Error("Escolha um alvo em pé.");
    const alcanceAcao = alcance(acao);
    if (alcanceAcao === 0 && alvo.id !== eu.id) throw new Error("Essa ação só vale para quem a usa.");
    if (distancia(eu, alvo) > alcanceAcao) throw new Error(`Alvo fora de alcance (${alcanceAcao} casa(s)).`);
    const efeitos = resolucao.efeitos || [];
    const temDano = efeitos.some((e) => e.tipo === "dano");
    let combatentes = c.combatentes;
    let estatisticas = c.estatisticas;
    const eventos = [];
    for (const efeito of efeitos) {
      const destinoId = efeito.tipo === "cura" && temDano ? eu.id : alvo.id;
      const destino = combatentes.find((x) => x.id === destinoId);
      if (efeito.tipo === "dano") {
        const efetivo = Math.min(destino.vida, Math.max(0, efeito.valor - destino.defesa));
        const vida = destino.vida - efetivo;
        eventos.push(`${eu.nome} usa ${acao.nome}${resolucao.critico ? " (crítico)" : ""} em ${destino.nome}: ${efeito.valor} de dano${destino.defesa ? `, −${destino.defesa} de armadura` : ""} = ${efetivo} PV.`);
        estatisticas = { ...estatisticas, [destino.lado === "jogador" ? "danoSofrido" : "danoCausado"]: estatisticas[destino.lado === "jogador" ? "danoSofrido" : "danoCausado"] + efetivo };
        const proxima = vida === 0 && destino.proximasFases?.length ? destino.proximasFases[0] : null;
        if (proxima) {
          const { proximasFases: [, ...restantes], ...base } = destino;
          combatentes = combatentes.map((x) => x.id === destino.id ? { ...base, nome: proxima.nome, vida: proxima.vidaMaxima, vidaMaxima: proxima.vidaMaxima,
            defesa: proxima.defesa, nivel: proxima.nivel, dados: proxima.dados, imagem: proxima.imagem, fase: (destino.fase || 1) + 1, ...(restantes.length ? { proximasFases: restantes } : {}) } : x);
          estatisticas = { ...estatisticas, fases: [...estatisticas.fases, `${destino.nome} → ${proxima.nome}`] };
          eventos.push(`${destino.nome} cai e ${proxima.nome} entra em cena.`);
        } else {
          combatentes = combatentes.map((x) => x.id === destino.id ? { ...x, vida } : x);
          if (vida === 0) {
            estatisticas = { ...estatisticas, derrotados: [...estatisticas.derrotados, destino.nome] };
            eventos.push(`${destino.nome} foi derrotado.`);
          }
        }
      } else {
        const vida = Math.min(destino.vidaMaxima, destino.vida + efeito.valor);
        eventos.push(`${eu.nome} usa ${acao.nome}: ${destino.nome} recupera ${vida - destino.vida} PV.`);
        combatentes = combatentes.map((x) => x.id === destino.id ? { ...x, vida } : x);
      }
    }
    if (!efeitos.length) eventos.push(`${eu.nome} usa ${acao.nome} em ${alvo.nome}, sem efeito.`);
    return validar({ ...c, agiu: true, combatentes, estatisticas, historico: [...c.historico, ...eventos].slice(-maxHistorico) });
  }

  function resultado(c) {
    if (c.combatentes.find((x) => x.lado === "jogador").vida <= 0) return "derrota";
    return vivos(c, "inimigo").length ? null : "vitoria";
  }

  function finalizarTurno(c) {
    validar(c);
    let turno = c.turno;
    let rodada = c.rodada;
    for (let i = 0; i < c.ordem.length; i++) {
      turno = (turno + 1) % c.ordem.length;
      if (turno === 0) rodada++;
      if (c.combatentes.find((x) => x.id === c.ordem[turno]).vida > 0) break;
    }
    return validar({ ...c, turno, rodada, movido: 0, agiu: false });
  }

  // Melhor casa alcançável para chegar ao alcance do alvo; sem casa que alcance, a que fica mais perto.
  function casaDeAproximacao(c, eu, alvo, alcanceAcao) {
    const restante = eu.movimento - c.movido;
    let melhor = null;
    for (let x = Math.max(0, eu.x - restante); x <= Math.min(largura - 1, eu.x + restante); x++) {
      for (let y = Math.max(0, eu.y - restante); y <= Math.min(altura - 1, eu.y + restante); y++) {
        if (ocupada(c, x, y, eu.id)) continue;
        const d = distancia({ x, y }, alvo);
        const custo = distancia(eu, { x, y });
        const pontos = [Math.max(0, d - alcanceAcao), custo];
        if (!melhor || pontos[0] < melhor.pontos[0] || (pontos[0] === melhor.pontos[0] && pontos[1] < melhor.pontos[1])) melhor = { x, y, pontos };
      }
    }
    return melhor;
  }

  // Instinto (d6): 1 hesita e só se move; 2 a 5 aproxima e ataca; 6 age com fúria e prefere habilidades.
  function turnoInimigo(c, { acoesDe, resolver, rng = Math.random }) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.lado === "jogador");
    const instinto = Math.floor(rng() * 6) + 1;
    const acoes = acoesDe(eu).filter((a) => ofensiva(a) && alcance(a) > 0);
    if (!acoes.length) return registrar(c, `${eu.nome} não tem ação ofensiva e observa.`);
    const furia = instinto === 6 && acoes.some((a) => a.tipo === "Habilidade");
    const candidatas = furia ? acoes.filter((a) => a.tipo === "Habilidade") : acoes;
    const acao = candidatas[Math.min(candidatas.length - 1, Math.floor(rng() * candidatas.length))];
    let proximo = c;
    if (distancia(eu, alvo) > alcance(acao)) {
      const casa = casaDeAproximacao(c, eu, alvo, alcance(acao));
      if (casa && (casa.x !== eu.x || casa.y !== eu.y)) proximo = mover(c, casa.x, casa.y);
    }
    if (instinto === 1) return registrar(proximo, `${eu.nome} hesita e não ataca.`);
    const eleAgora = atual(proximo);
    if (distancia(eleAgora, alvo) > alcance(acao)) return registrar(proximo, `${eu.nome} não alcança o alvo neste turno.`);
    return usarAcao(proximo, alvo.id, acao, resolver(eleAgora, acao));
  }

  function resumo(c) {
    const fim = resultado(c);
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    const linhas = [`Combate: ${fim === "vitoria" ? "vitória" : fim === "derrota" ? "derrota" : "encerrado antes do fim"} em ${c.rodada} rodada(s).`,
      `${jogador.nome} causou ${c.estatisticas.danoCausado} PV de dano e sofreu ${c.estatisticas.danoSofrido} PV (restam ${jogador.vida} de ${jogador.vidaMaxima}).`];
    if (c.estatisticas.derrotados.length) linhas.push(`Derrotados: ${c.estatisticas.derrotados.join(", ")}.`);
    if (c.estatisticas.fases.length) linhas.push(`Fases do chefe: ${c.estatisticas.fases.join("; ")}.`);
    const foragidos = vivos(c, "inimigo").map((x) => x.nome);
    if (foragidos.length) linhas.push(`Ainda em pé: ${foragidos.join(", ")}.`);
    return linhas.join(" ");
  }

  return { largura, altura, movimentoPadrao, alcance, distancia, validar, iniciar, mover, usarAcao, finalizarTurno, turnoInimigo, resultado, resumo, atual, vivos };
})();

if (typeof module !== "undefined" && module.exports) module.exports = combateSolo;
