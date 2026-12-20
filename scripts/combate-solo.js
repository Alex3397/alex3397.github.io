// Combate do modo solo: rodadas por iniciativa numa grade tática, com movimento, alcance e uma ação por turno.
// Os valores de grade, movimento, alcance e dificuldade de convencer são sugestões para playtest. O módulo é puro: as rolagens chegam prontas.
// Criaturas e NPCs jogam sozinhos; só NPCs hesitam, e o jogador pode convencer um NPC inimigo a se voltar contra os seus.
const combateSolo = (() => {
  const largura = 10;
  const altura = 8;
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

  const ofensiva = (acao) => Boolean(acao.dano || acao.ataque || acao.bonusDano);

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
        || !["jogador", "aliado", "inimigo"].includes(x.lado) || !dentro(x.x, x.y)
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

  // jogador, aliados e inimigos: { nome, vida, vidaMaxima, defesa, nivel, iniciativa, [tipo: "criatura" | "npc"], [movimento], [fase], [proximasFases] }.
  function iniciar({ jogador, aliados = [], inimigos }) {
    if (!jogador || !Array.isArray(aliados) || !Array.isArray(inimigos) || !inimigos.length || inimigos.length + aliados.length >= maxCombatentes) {
      throw new Error("O combate precisa do personagem e de inimigos (no máximo 30 combatentes).");
    }
    const ocupadas = new Set();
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
    const c = { versao: 1, rodada: 1, turno: 0, movido: 0, agiu: false, ordem, combatentes,
      historico: [`Iniciativa: ${ordem.map((id) => combatentes.find((x) => x.id === id)).map((x) => `${x.nome} (${x.iniciativa || 0})`).join(", ")}.`],
      estatisticas: { danoCausado: 0, danoSofrido: 0, derrotados: [], fases: [], convencidos: [] } };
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
    if (alcanceAcao === null) throw new Error("Esta ação não tem alcance definido: defina o alcance no equipamento ou no ritual.");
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
        estatisticas = { ...estatisticas, [destino.lado === "inimigo" ? "danoCausado" : "danoSofrido"]: estatisticas[destino.lado === "inimigo" ? "danoCausado" : "danoSofrido"] + efetivo };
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

  const oponentes = (c, eu) => c.combatentes.filter((x) => x.vida > 0 && (eu.lado === "inimigo" ? x.lado !== "inimigo" : x.lado === "inimigo"));

  // Convencer um NPC inimigo: o teste do jogador (Carisma, por exemplo) precisa alcançar 12 + nível do NPC, 4 a menos se ele hesitou.
  function convencer(c, alvoId, total) {
    validar(c);
    const eu = atual(c);
    const alvo = c.combatentes.find((x) => x.id === alvoId);
    if (eu.lado !== "jogador") throw new Error("Só o personagem pode convencer.");
    if (c.agiu) throw new Error("A ação deste turno já foi usada.");
    if (!alvo || alvo.vida <= 0 || alvo.tipo !== "npc" || alvo.lado !== "inimigo") throw new Error("Só dá para convencer um NPC inimigo em pé.");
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
  function turnoAutomatico(c, { acoesDe, resolver, rng = Math.random }) {
    validar(c);
    const eu = atual(c);
    const alvos = oponentes(c, eu);
    if (!alvos.length) return c;
    const alvo = alvos.reduce((melhor, x) => (distancia(eu, x) < distancia(eu, melhor) ? x : melhor));
    const instinto = Math.floor(rng() * 6) + 1;
    if (eu.tipo === "npc" && instinto === 1) {
      return registrar({ ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: true } : x) },
        `${eu.nome} hesita e baixa a guarda: talvez dê para convencê-lo.`);
    }
    const base = eu.hesitou ? { ...c, combatentes: c.combatentes.map((x) => x.id === eu.id ? { ...x, hesitou: false } : x) } : c;
    const acoes = acoesDe(eu).filter((a) => ofensiva(a) && alcance(a) > 0);
    const furia = instinto === 6 && acoes.some((a) => a.tipo === "Habilidade");
    const candidatas = furia ? acoes.filter((a) => a.tipo === "Habilidade") : acoes;
    const acao = candidatas.length ? candidatas[Math.min(candidatas.length - 1, Math.floor(rng() * candidatas.length))] : null;
    const alcanceAcao = acao ? alcance(acao) : 1;
    let proximo = base;
    if (distancia(eu, alvo) > alcanceAcao) {
      const casa = casaDeAproximacao(base, eu, alvo, alcanceAcao);
      if (casa && (casa.x !== eu.x || casa.y !== eu.y)) proximo = mover(base, casa.x, casa.y);
    }
    const agora = atual(proximo);
    if (!acao) return registrar(proximo, `${eu.nome} não tem ação ofensiva utilizável e se aproxima.`);
    if (distancia(agora, alvo) > alcanceAcao) return registrar(proximo, `${eu.nome} não alcança ${alvo.nome} neste turno.`);
    return usarAcao(proximo, alvo.id, acao, resolver(agora, acao));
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

  return { largura, altura, movimentoPadrao, alcance, distancia, validar, iniciar, mover, usarAcao, finalizarTurno, turnoAutomatico, convencer, resultado, resumo, atual, vivos };
})();

if (typeof module !== "undefined" && module.exports) module.exports = combateSolo;
