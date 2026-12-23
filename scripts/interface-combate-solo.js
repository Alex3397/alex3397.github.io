// Painel do combate do modo solo: grade hexagonal clicável, confirmação de movimento e ação, e turnos automáticos de criaturas e NPCs.
function criarCombateSolo({ obterEstado, atualizar, obterFonte, obterFontes, obterAcoes, obterEncontro, aviso: avisoGeral, aoVencer, aoTerminar = () => {}, levarLoot, rituaisLiberados = () => true, miniatura = () => null }) {
  const $ = (id) => document.getElementById(id);
  const sim = simulacaoCombate;
  const ativosEfetivos = (c, ativos = c.ativos || []) => {
    const pendente = c.concentracao?.acao;
    return pendente?.aura && pendente.persistente ? ativos.filter((nome) => nome !== pendente.nome) : ativos;
  };
  const fonteDe = (c) => (c.tipo === "npc"
    ? { ...obterFontes().get(c.fonteId), ativos: ativosEfetivos(c) }
    : { tipo: "Criatura", nome: c.nome, dados: c.dados, ativos: ativosEfetivos(c) });
  const acoesAutomaticas = (c) => (c.tipo === "npc" ? equipamentoSolo.acoes(fonteDe(c)).filter((a) => rituaisLiberados() || a.grupo !== "Rituais") : sim.listarAcoes(fonteDe(c)));
  const comPenalidades = (fonte, c) => ({ ...fonte,
    ...(fonte.dados && c.consequencias ? { dados: { ...fonte.dados, consequencias: c.consequencias } } : {}),
    penalidades: combateSolo.penalidadesDe(c) });
  const resolverAutomatico = (c, acao) => equipamentoSolo.resolver(comPenalidades(fonteDe(c), c), acao);
  const resolverEfeitosArmadura = (alvo) => (alvo.efeitosArmadura || []).map((acao) => ({
    acao, resolucao: alvo.lado === "jogador"
      ? equipamentoSolo.resolver(comPenalidades(obterFonte(), alvo), acao)
      : resolverAutomatico(alvo, acao)
  }));
  // O alvo rola sozinho o teste de resistência da ação (atributo + perícia) contra a dificuldade.
  const resistirAlvo = (alvo, acao) => {
    const fonte = comPenalidades(alvo.lado === "jogador" ? obterFonte() : fonteDe(alvo), alvo);
    return sim.resistir(fonte, acao.resistencia, undefined, (f, a, rng) => equipamentoSolo.resolver(f, a, rng));
  };
  const defesaCom = (x, dados, ativos) => x.tipo === "npc"
    ? equipamentoSolo.armadura(dados, ativosEfetivos(x, ativos)).defesa
    : Math.max(0, Math.trunc(Number(dados.armadura)) || 0)
      + equipamentoSolo.persistentes(dados).filter((p) => ativosEfetivos(x, ativos).includes(p.nome)).reduce((soma, p) => soma + p.bonusArmadura, 0);
  const testarConcentracao = (alvo, dano) => {
    const fonte = alvo.lado === "jogador" ? obterFonte() : fonteDe(alvo);
    const atributos = sim.perfil(fonte).atributos;
    const atributo = Number(atributos.mente) >= Number(atributos.emocao) ? "mente" : "emocao";
    const acao = { tipo: "Teste", atributo, pericia: "disciplina", ataque: false };
    const resultado = alvo.lado === "jogador" ? equipamentoSolo.resolver(comPenalidades(fonte, alvo), acao) : resolverAutomatico(alvo, acao);
    const teste = resultado.teste;
    return { total: teste?.total || 0, dificuldade: dano, sucesso: (teste?.total || 0) >= dano,
      ...(resultado.medo ? { medo: resultado.medo } : {}) };
  };
  const finalizarTurno = (c) => combateSolo.finalizarTurno(c, resistirAlvo, testarConcentracao, resolverEfeitosArmadura,
    undefined, undefined, undefined, (estado, id) => ({ ...estado, combatentes: estado.combatentes.map((x) => {
      const dados = x.id === id && x.lado !== "jogador" ? fonteDe(x)?.dados : null;
      return dados ? { ...x, defesa: defesaCom(x, dados, x.ativos || []) } : x;
    }) }));
  const aviso = (texto) => { $("combate-aviso").textContent = texto; avisoGeral(texto); };
  const rolagemIniciativa = (fonte) => (sim.resolver(fonte, { pericia: "aptidao", atributo: "emocao" }).teste?.total || 0) + equipamentoSolo.bonusIniciativa(fonte);
  let pendente = null;
  let npcsEscolhidos = [];
  let escolhaManual = null;
  let lootPendente = [];

  const combate = () => obterEstado().combate || null;
  const jogadorDe = (c) => c.combatentes.find((x) => x.lado === "jogador");
  const comVida = (estadoBase, c) => {
    const jogador = jogadorDe(c);
    let atualizado = estadoBase;
    if (atualizado.personagem && atualizado.personagem.vida !== jogador.vida) atualizado = solo.ajustarRecurso(atualizado, "vida", jogador.vida);
    if (atualizado.personagem && Number.isSafeInteger(jogador.determinacao) && atualizado.personagem.determinacao !== jogador.determinacao) atualizado = solo.ajustarRecurso(atualizado, "determinacao", jogador.determinacao);
    return atualizado;
  };
  const turnoDosInimigos = (c) => {
    const eu = combateSolo.atual(c);
    let inicio = c;
    if (eu.manutencaoPersistentesRodada !== c.rodada) {
      const dados = fonteDe(eu)?.dados;
      const poderes = dados ? equipamentoSolo.persistentes(dados).map((p) => eu.tipo === "npc" ? p : { ...p, custo: 0 }) : [];
      const r = persistentesCombate.automatizar({ ativos: eu.ativos || [], determinacao: eu.determinacao || 0 }, poderes,
        eu.ia?.acoes || combateSolo.iaDe(eu.dados)?.acoes, !c.agiu && !combateSolo.motivoBloqueio(eu, { tipo: "Habilidade" }));
      inicio = combateSolo.limparAurasPersistentes({ ...c, combatentes: c.combatentes.map((x) => x.id === eu.id
        ? { ...x, ativos: r.ativos, determinacao: r.determinacao, manutencaoPersistentesRodada: c.rodada,
          ...(dados ? { defesa: defesaCom(x, dados, r.ativos) } : {}) } : x),
      historico: [...c.historico, ...r.mantidas.map((nome) => `${eu.nome} mantém ${nome}.`),
        ...r.encerradas.map((nome) => `${eu.nome} encerra ${nome}.`), ...r.ativadas.map((nome) => `${eu.nome} ativa ${nome}.`)].slice(-100) });
      if (r.conjuracao && !combateSolo.motivoBloqueio(eu, { tipo: "Habilidade" })) {
        inicio = combateSolo.iniciarPersistenteAutomatica(inicio, r.conjuracao);
      }
    }
    let proximo = combateSolo.turnoAutomatico(inicio, {
      acoesDe: acoesAutomaticas,
      itensDe: (ator) => ator.tipo === "npc" && fonteDe(ator)?.dados
        ? itensCombate.acoes(equipamentoSolo.containers(fonteDe(ator).dados, ator.usados || {})) : [],
      resolver: resolverAutomatico, resistir: resistirAlvo, testarConcentracao, resolverEfeitosArmadura, reagir: true
    });
    proximo = { ...proximo, combatentes: proximo.combatentes.map((x) => {
      const dados = x.id === eu.id ? fonteDe(x)?.dados : null;
      return dados ? { ...x, defesa: defesaCom(x, dados, x.ativos || []) } : x;
    }) };
    return proximo;
  };
  const gravar = (c, estadoBase = obterEstado()) => atualizar(comVida({ ...estadoBase, combate: c }, c));

  function encerrar(c, estadoBase = obterEstado()) {
    const { combate: _, ...resto } = estadoBase;
    atualizar(solo.registrar(comVida(resto, c), "combate", combateSolo.resumo(c)));
    pendente = null;
    const fim = combateSolo.resultado(c);
    if (fim === "vitoria" && c.estatisticas.fases.length && !obterEstado().calabouco) atualizar(solo.registrarMarco(obterEstado(), `Chefe derrotado: ${c.estatisticas.fases.at(-1).split(" → ").at(-1)}.`));
    // Cada rodada dura 6 segundos; mesmo um combate longo passa no máximo 10 minutos.
    aoTerminar(Math.min(600, c.rodada * 6));
    if (fim === "vitoria") {
      lootPendente = obterEncontro()?.itens || [];
      aoVencer();
      desenhar();
    }
    aviso(fim === "derrota" ? "O personagem caiu em combate." : fim === "vitoria" ? "Vitória!" : "Combate encerrado.");
  }

  const poderesDoJogador = () => {
    const fonte = obterFonte();
    return fonte?.dados ? equipamentoSolo.persistentes(fonte.dados) : [];
  };
  // Mantém PD, habilidades ativas e Defesa do combatente iguais aos do estado do solo.
  const sincronizar = (c, base) => ({ ...c, combatentes: c.combatentes.map((x) => (x.lado === "jogador"
    ? { ...x, determinacao: base.personagem.determinacao, defesa: equipamentoSolo.armadura(obterFonte().dados, base.ativos || []).defesa } : x)) });
  // No início do turno do personagem, as persistentes que custam PD esperam a decisão de mantê-las.
  function marcarManutencao(c) {
    if (combateSolo.resultado(c) || c.reacaoPendente || c.avisoAtaquePendente || combateSolo.atual(c).lado !== "jogador" || combateSolo.atual(c).vida <= 0) return c;
    const nomes = persistentesCombate.pendentes(obterEstado().ativos, poderesDoJogador()).map((p) => p.nome);
    return nomes.length ? { ...c, manutencao: nomes } : c;
  }

  // Roda os turnos automáticos até voltar ao personagem ou o combate acabar.
  function avancar(c) {
    let atual = finalizarTurno(c);
    for (let i = 0; i < 200 && !combateSolo.resultado(atual) && combateSolo.atual(atual).lado !== "jogador"; i++) {
      if (combateSolo.atual(atual).morrendo) break;
      atual = turnoDosInimigos(atual);
      if (combateSolo.resultado(atual) || atual.reacaoPendente || atual.avisoAtaquePendente) break;
      atual = finalizarTurno(atual);
    }
    return marcarManutencao(atual);
  }

  function concluirSeFim(c) {
    if (!combateSolo.resultado(c)) return false;
    encerrar(c);
    return true;
  }

  const efeitosDeArmadura = (fonte) => {
    const { passivas, imunidades, efeitos } = equipamentoSolo.efeitosArmadura(fonte.dados);
    return { ...(passivas.length ? { passivas } : {}), ...(imunidades.length ? { imunidades } : {}),
      ...(efeitos.length ? { efeitosArmadura: efeitos } : {}) };
  };

  function combatenteNpc(fonte) {
    const r = solo.resumoPersonagem(fonte.id, fonte.dados);
    const vidaMaxima = r.vidaMaxima || 1;
    const morto = fonte.dados.consequencias?.condicoes?.some((c) => c.tipo === "vida" && c.valor <= 2);
    const estabilizado = r.vida === 0 && !morto && fonte.dados.consequencias?.estabilizado === true;
    return { tipo: "npc", fonteId: fonte.id, nome: fonte.nome, tamanho: Number(fonte.dados.identificacao?.tamanho ?? 0.5), nivel: r.nivel, vida: r.vida, vidaMaxima,
      ...(estabilizado ? { estabilizado: true } : r.vida === 0 && !morto ? { morrendo: true } : {}),
      defesa: equipamentoSolo.armadura(fonte.dados, []).defesa, determinacao: r.determinacao, determinacaoMaxima: r.determinacaoMaxima,
      iniciativa: rolagemIniciativa(fonte), ...efeitosDeArmadura(fonte),
      ...(fonte.dados.consequencias ? { consequencias: structuredClone(fonte.dados.consequencias) } : {}),
      ...(fonte.dados.consequencias?.efeitosAplicados?.length ? {
        condicoes: fonte.dados.consequencias.efeitosAplicados.map((c) => ({ ...c, origem: "Ficha" }))
      } : {}),
      ...(combateSolo.iaDe(fonte.dados) ? { ia: combateSolo.iaDe(fonte.dados) } : {}) };
  }

  function iniciar() {
    const fonte = obterFonte();
    const encontro = obterEncontro();
    if (!fonte || !obterEstado().personagem) return aviso("Escolha um personagem.");
    lootPendente = [];
    if (!encontro?.criaturas?.length && !npcsEscolhidos.some((n) => n.lado === "inimigo")) return aviso("Gere um encontro ou adicione um NPC inimigo.");
    try {
      const p = obterEstado().personagem;
      const bestiario = (encontro?.criaturas || []).map((b) => ({ tipo: "criatura", nome: b.nome, tamanho: Number(b.tamanho ?? 1), nivel: Number(b.nivel) || 1, vida: Number(b.vida) || 1, vidaMaxima: Number(b.vida) || 1,
        defesa: Math.max(0, Math.trunc(Number(b.armadura)) || 0), iniciativa: rolagemIniciativa({ tipo: "Criatura", nome: b.nome, dados: b }), dados: b, imagem: b.imagem,
        ...(b.fases?.length ? { proximasFases: b.fases.map((f) => ({ nome: f.nome, nivel: Number(f.nivel) || 1, vidaMaxima: Number(f.vida) || 1,
          defesa: Math.max(0, Math.trunc(Number(f.armadura)) || 0), dados: f, imagem: f.imagem })) } : {}) }));
      const npcs = (lado) => npcsEscolhidos.filter((n) => n.lado === lado).map((n) => obterFontes().get(n.id)).filter(Boolean).map(combatenteNpc);
      const jogador = { nome: p.nome, tamanho: Number(fonte.dados.identificacao?.tamanho ?? 0.5), nivel: p.nivel, vida: p.vida, vidaMaxima: p.vidaMaxima,
        defesa: equipamentoSolo.armadura(fonte.dados, obterEstado().ativos || []).defesa, iniciativa: rolagemIniciativa(fonte), ...efeitosDeArmadura(fonte),
        ...(fonte.dados.consequencias ? { consequencias: structuredClone(fonte.dados.consequencias) } : {}),
        ...(fonte.dados.consequencias?.efeitosAplicados?.length ? {
          condicoes: fonte.dados.consequencias.efeitosAplicados.map((c) => ({ ...c, origem: "Ficha" }))
        } : {}),
        determinacao: p.determinacao, determinacaoMaxima: p.determinacaoMaxima };
      if (jogador.vida <= 0) return aviso("O personagem está com 0 PV.");
      let c = combateSolo.iniciar({ jogador, aliados: npcs("aliado"), inimigos: [...npcs("inimigo"), ...bestiario], obstaculos: combateSolo.gerarObstaculos() });
      while (!combateSolo.resultado(c) && !c.reacaoPendente && !c.avisoAtaquePendente && combateSolo.atual(c).lado !== "jogador") {
        if (combateSolo.atual(c).morrendo) break;
        c = turnoDosInimigos(c);
        if (c.reacaoPendente || c.avisoAtaquePendente) break;
        c = finalizarTurno(c);
      }
      pendente = null;
      if (!concluirSeFim(c)) gravar(c);
    } catch (erro) { aviso(`Não foi possível iniciar o combate: ${erro.message}`); }
  }

  const escolha = () => $("combate-acao").value;
  const itensDoCombate = () => {
    const fonte = obterFonte();
    return fonte?.dados ? itensCombate.acoes(equipamentoSolo.containers(fonte.dados, obterEstado().usados || {})) : [];
  };
  const todasAcoes = () => {
    const fonte = obterFonte();
    const acoes = fonte?.dados ? itensCombate.comMunicao(obterAcoes(), equipamentoSolo.containers(fonte.dados, obterEstado().usados || {}), Boolean(combate()?.municaoGasta)) : obterAcoes();
    return [...acoes, ...itensDoCombate()];
  };
  const acaoEscolhida = () => (escolha() === "convencer" ? null : todasAcoes()[Number(escolha())]);
  const ocupante = (c, x, y) => combateSolo.ocupanteEm(c, x, y);
  const alvoNaSelecao = (c, p) => {
    const alvo = ocupante(c, p.x, p.y);
    const jogador = jogadorDe(c);
    return alvo?.id === jogador.id && (p.x !== jogador.x || p.y !== jogador.y) ? null : alvo;
  };

  function selecionar(x, y) {
    const c = combate();
    if (!c || c.manutencao || combateSolo.atual(c).lado !== "jogador") return;
    pendente = pendente && pendente.x === x && pendente.y === y ? null : { x, y };
    $("combate-aviso").textContent = "";
    desenhar();
  }

  function confirmarMovimento() {
    const c = combate();
    if (!c || !pendente || alvoNaSelecao(c, pendente)) return;
    try {
      const destino = pendente;
      pendente = null;
      gravar(combateSolo.mover(c, destino.x, destino.y, resistirAlvo, testarConcentracao, resolverEfeitosArmadura));
    } catch (erro) { aviso(erro.message); desenhar(); }
  }

  function confirmarAcao() {
    const c = combate();
    const fonte = obterFonte();
    const alvo = c && pendente ? alvoNaSelecao(c, pendente) : null;
    if (!c || !alvo) return;
    try {
      let proximo;
      let base = obterEstado();
      if (escolha() === "convencer") {
        const teste = equipamentoSolo.resolver(comPenalidades(fonte, jogadorDe(c)), { pericia: "carisma", atributo: "emocao" }).teste;
        proximo = combateSolo.convencer(c, alvo.id, teste?.total || 0);
      } else {
        const acao = acaoEscolhida();
        if (!acao) return aviso("Escolha uma ação.");
        if ($("combate-pd").checked && acao.custoPD) base = solo.gastarDeterminacao(base, acao.custoPD);
        if (acao.chaveItem) base = solo.registrar(solo.usarItem(base, acao.chaveItem, acao.totalItem), "item", `Usou ${acao.rotuloItem || acao.nome.replace(/^Usar /, "")} em combate.`);
        const resolucao = equipamentoSolo.resolver(comPenalidades(fonte, jogadorDe(c)), { ...acao, ...solo.modificadoresRolagem(base, acao) });
        base = solo.concluirRolagem(base, resolucao);
        proximo = combateSolo.usarAcao(c, alvo.id, acao, resolucao, resistirAlvo, testarConcentracao, resolverEfeitosArmadura);
        if (acao.precisaMunicao && acao.chaveItem) proximo = { ...proximo, municaoGasta: true };
        const causado = alvo.vida - (proximo.combatentes.find((o) => o.id === alvo.id)?.vida ?? alvo.vida);
        base = solo.rouboDeVida(base, acao, causado);
      }
      pendente = null;
      if (!concluirSeFim(proximo)) gravar(proximo, base);
    } catch (erro) { aviso(erro.message); desenhar(); }
  }

  function alternarPersistente(poder, ligar) {
    const c = combate();
    if (!c || c.manutencao || combateSolo.atual(c).lado !== "jogador") return;
    try {
      let base = obterEstado();
      if (ligar) {
        persistentesCombate.ativar({ ativos: base.ativos || [], determinacao: base.personagem.determinacao }, poder);
        if (poder.custo) base = solo.gastarDeterminacao(base, poder.custo);
        base = solo.registrar(solo.alternarAtivo(base, poder.nome, poder.duracao), "acao", `${poder.nome} ativada em combate${poder.custo ? ` (−${poder.custo} PD)` : ""}.`);
      } else base = solo.alternarAtivo(base, poder.nome);
      gravar(sincronizar(c, base), base);
    } catch (erro) { aviso(erro.message); desenhar(); }
  }

  function confirmarManutencao(mantidos) {
    const c = combate();
    if (!c?.manutencao) return;
    try {
      let base = obterEstado();
      const poderes = poderesDoJogador();
      const r = persistentesCombate.manter({ ativos: base.ativos || [], determinacao: base.personagem.determinacao }, poderes, mantidos);
      for (const p of poderes) {
        if (r.mantidas.includes(p.nome)) base = solo.gastarDeterminacao(base, p.custo);
        if (r.encerradas.includes(p.nome)) base = solo.alternarAtivo(base, p.nome);
      }
      const partes = [r.mantidas.length && `mantidas: ${r.mantidas.join(", ")}`, r.encerradas.length && `encerradas: ${r.encerradas.join(", ")}`].filter(Boolean);
      base = solo.registrar(base, "acao", `Habilidades persistentes no início do turno (${partes.join("; ")}).`);
      const { manutencao: _, ...resto } = c;
      gravar(sincronizar(resto, base), base);
    } catch (erro) { aviso(erro.message); desenhar(); }
  }

  function desenharManutencao(c) {
    let janela = $("combate-manutencao");
    if (!c?.manutencao) { janela?.remove(); return; }
    const poderes = poderesDoJogador().filter((p) => c.manutencao.includes(p.nome));
    if (janela) return;
    janela = document.createElement("div");
    janela.id = "combate-manutencao";
    janela.className = "combate-reacao";
    janela.setAttribute("role", "alertdialog");
    janela.setAttribute("aria-modal", "true");
    const caixa = document.createElement("div");
    caixa.className = "combate-reacao-caixa";
    const titulo = document.createElement("h3");
    titulo.textContent = "Manter habilidades persistentes?";
    const info = document.createElement("p");
    const caixas = [];
    let disponivel = obterEstado().personagem.determinacao;
    const lista = poderes.map((p) => {
      const rotulo = document.createElement("label");
      const marca = document.createElement("input");
      marca.type = "checkbox";
      marca.value = p.nome;
      marca.checked = p.custo <= disponivel;
      if (marca.checked) disponivel -= p.custo;
      marca.addEventListener("change", resumo);
      caixas.push({ marca, p });
      rotulo.append(marca, ` ${p.nome} (${p.custo} PD para manter)`);
      return rotulo;
    });
    function resumo() {
      const total = caixas.filter(({ marca }) => marca.checked).reduce((soma, { p }) => soma + p.custo, 0);
      info.textContent = `Cada habilidade mantida cobra os PD de novo: ${total} PD de ${obterEstado().personagem.determinacao} disponíveis.`;
    }
    resumo();
    const confirmar = document.createElement("button");
    confirmar.type = "button";
    confirmar.className = "principal";
    confirmar.textContent = "Confirmar";
    confirmar.addEventListener("click", () => confirmarManutencao(caixas.filter(({ marca }) => marca.checked).map(({ p }) => p.nome)));
    caixa.append(titulo, info, ...lista, confirmar);
    janela.append(caixa);
    document.body.append(janela);
  }

  function desenharPersistentes(c, minhaVez) {
    const campo = $("combate-persistentes");
    const poderes = poderesDoJogador();
    campo.hidden = !poderes.length;
    const ativos = obterEstado().ativos || [];
    campo.replaceChildren(Object.assign(document.createElement("legend"), { textContent: "Habilidades persistentes (ativar não gasta a ação)" }), ...poderes.map((p) => {
      const rotulo = document.createElement("label");
      rotulo.className = "solo-marca";
      const marca = document.createElement("input");
      marca.type = "checkbox";
      marca.checked = ativos.includes(p.nome);
      marca.disabled = !minhaVez || Boolean(c.manutencao);
      marca.addEventListener("change", () => alternarPersistente(p, marca.checked));
      rotulo.append(marca, ` ${p.nome} (${p.custo} PD ao ativar e a cada turno mantida)`);
      return rotulo;
    }));
  }

  function terminarTurno() {
    const c = combate();
    if (!c || c.manutencao || (combateSolo.atual(c).lado !== "jogador" && !combateSolo.atual(c).morrendo)) return;
    try {
      pendente = null;
      const proximo = avancar(c);
      if (!concluirSeFim(proximo)) gravar(proximo);
    } catch (erro) { aviso(erro.message); }
  }

  function testarMorte(id) {
    const c = combate();
    if (!c || c.manutencao || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente) return;
    try {
      const alvo = c.combatentes.find((x) => x.id === id);
      if (!alvo?.morrendo) throw new Error("O participante não está morrendo.");
      const fonte = alvo.lado === "jogador" ? obterFonte() : fonteDe(alvo);
      if (!fonte?.dados) throw new Error(`A ficha de ${alvo.nome} não está disponível para o teste de morte.`);
      const rolagem = equipamentoSolo.resolver(comPenalidades(fonte, alvo),
        { nome: "Teste de morte", tipo: "Teste", atributo: "fisico", pericia: "vigor", dano: "", cura: "", ataque: false });
      if (!rolagem.teste) throw new Error(`Não foi possível rolar Físico + Vigor para ${alvo.nome}.`);
      let proximo = combateSolo.sortearTesteMorte(c, id, rolagem);
      const mensagem = proximo.historico.at(-1);
      const depois = proximo.combatentes.find((x) => x.id === id);
      if (combateSolo.atual(proximo).id === id && depois.vida === 0 && !depois.morrendo && !depois.estabilizado
        && !combateSolo.resultado(proximo)) proximo = avancar(proximo);
      if (!concluirSeFim(proximo)) gravar(proximo);
      aviso(mensagem);
    } catch (erro) { aviso(erro.message); }
  }

  const reacoes = {
    defender: { rotulo: "Defender", dica: "Se vencer, sofre metade do dano.", acao: { pericia: "atletismo", atributo: "fisico" } },
    esquivar: { rotulo: "Esquivar", dica: "Se vencer, evita o ataque.", acao: { pericia: "acrobacia", atributo: "fisico" } },
    "contra-atacar": { rotulo: "Contra-atacar", dica: "Se vencer, evita o ataque e revida.", acao: { pericia: "luta", atributo: "fisico" } }
  };

  // A reação pode ser uma só por golpe; cada reação do round tira um passo dos dados.
  function reagir(escolhaReacao) {
    const c = combate();
    if (!c?.reacaoPendente && !c?.avisoAtaquePendente) return;
    try {
      let proximo = c.avisoAtaquePendente
        ? combateSolo.resolverAtaqueAvisado(c, resolverAutomatico, resistirAlvo, testarConcentracao, resolverEfeitosArmadura) : c;
      let total = 0;
      let medo;
      if (proximo.reacaoPendente && escolhaReacao !== "nenhuma") {
        const fonte = { ...obterFonte(), penalidades: { ...combateSolo.penalidadesDe(jogadorDe(proximo)), passosDado: combateSolo.passosDeReacao(proximo) } };
        const resultado = equipamentoSolo.resolver(fonte, reacoes[escolhaReacao].acao);
        total = resultado.teste?.total || 0;
        medo = resultado.medo;
      }
      let danoContra;
      if (proximo.reacaoPendente && escolhaReacao === "contra-atacar" && total >= proximo.reacaoPendente.resolucao.teste.total) {
        const arma = equipamentoSolo.armaPrincipal(equipamentoSolo.acoes(obterFonte()));
        if (arma) danoContra = equipamentoSolo.danoCausado(equipamentoSolo.resolver(comPenalidades(obterFonte(), jogadorDe(proximo)), arma));
      }
      if (proximo.reacaoPendente) proximo = combateSolo.resolverReacao(proximo, escolhaReacao, total, resistirAlvo, danoContra, testarConcentracao, resolverEfeitosArmadura);
      if (medo) proximo = { ...proximo, historico: [...proximo.historico,
        `${jogadorDe(proximo).nome}: dado de medo ${medo.valor}, ${medo.invalidados} dado(s) invalidado(s) na reação.`].slice(-100) };
      const atacanteId = c.avisoAtaquePendente?.atacanteId || c.reacaoPendente?.atacanteId;
      proximo = { ...proximo, combatentes: proximo.combatentes.map((x) => {
        const dados = x.id === atacanteId ? fonteDe(x)?.dados : null;
        return dados ? { ...x, defesa: defesaCom(x, dados, x.ativos || []) } : x;
      }) };
      if (!combateSolo.resultado(proximo)) proximo = avancar(proximo);
      if (!concluirSeFim(proximo)) gravar(proximo);
    } catch (erro) { aviso(erro.message); desenhar(); }
  }

  function desenharReacao(c) {
    let janela = $("combate-reacao");
    const pendencia = c?.reacaoPendente || c?.avisoAtaquePendente;
    if (!pendencia) { janela?.remove(); return; }
    const { atacanteId, acao, resolucao } = pendencia;
    const atacante = c.combatentes.find((x) => x.id === atacanteId);
    const passos = combateSolo.passosDeReacao(c);
    if (!janela) {
      janela = document.createElement("div");
      janela.id = "combate-reacao";
      janela.className = "combate-reacao";
      janela.setAttribute("role", "alertdialog");
      janela.setAttribute("aria-modal", "true");
      document.body.append(janela);
    }
    const caixa = document.createElement("div");
    caixa.className = "combate-reacao-caixa";
    const titulo = document.createElement("h3");
    titulo.textContent = `${atacante?.nome || "Inimigo"} ${resolucao ? "ataca" : "vai atacar"} com ${acao.nome}!`;
    const info = document.createElement("p");
    const efeitos = (resolucao?.efeitos || []).map((e) => `${e.valor} de ${e.tipo === "sanidade" ? "sanidade" : "dano"}`).join(" e ");
    info.textContent = `${resolucao ? `Teste do ataque: ${resolucao.teste.total}. Golpe: ${efeitos}. ` : ""}${passos ? `Você já reagiu ${passos} vez(es) neste round: dados ${passos} passo(s) menores (mínimo d2).` : "Primeira reação do round: sem penalidade."}`;
    const arma = equipamentoSolo.armaPrincipal(equipamentoSolo.acoes(obterFonte()));
    const podeContraAtacar = atacante && arma && combateSolo.distancia(jogadorDe(c), atacante) <= (combateSolo.alcanceEfetivo(jogadorDe(c), arma) || 0)
      && combateSolo.linhaLivre(c, jogadorDe(c), atacante, combateSolo.alcanceEfetivo(jogadorDe(c), arma) || 0);
    const botoes = Object.entries(reacoes).filter(([chave]) => chave !== "contra-atacar" || podeContraAtacar).map(([chave, r]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = r.rotulo;
      b.title = r.dica;
      b.addEventListener("click", () => reagir(chave));
      return b;
    });
    const nenhuma = document.createElement("button");
    nenhuma.type = "button";
    nenhuma.textContent = "Não reagir";
    nenhuma.addEventListener("click", () => reagir("nenhuma"));
    const dicas = document.createElement("ul");
    dicas.append(...Object.values(reacoes).map((r) => Object.assign(document.createElement("li"), { textContent: `${r.rotulo}: ${r.dica}` })));
    caixa.append(titulo, info, dicas, ...botoes, nenhuma);
    janela.replaceChildren(caixa);
  }

  let custosCache = null;
  const custosDoJogador = (c, jogador) => {
    if (custosCache?.c !== c) custosCache = { c, mapa: combateSolo.custosDe(c, jogador, Math.max(0, combateSolo.movimentoDe(jogador) - c.movido)) };
    return custosCache.mapa;
  };

  function hexagono(c, x, y, jogador, minhaVez) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "combate-hex";
    const o = ocupante(c, x, y);
    if (o) {
      b.classList.add(o.lado === "jogador" ? "combate-jogador" : o.lado === "aliado" ? "combate-aliado" : "combate-inimigo");
      const mini = miniatura(o);
      if (mini && o.x === x && o.y === y) {
        const img = document.createElement("img");
        img.className = "tu-mini";
        img.src = mini;
        img.alt = "";
        img.draggable = false;
        const numero = document.createElement("span");
        numero.className = "tu-mini-numero";
        numero.textContent = o.lado === "jogador" ? "★" : o.id.split("-")[1];
        b.append(img, numero);
      } else if (!mini && o.x === x && o.y === y) b.textContent = o.lado === "jogador" ? "★" : o.id.split("-")[1];
      const ativos = [...(o.efeitos || []).map((e) => `${e.nome} (${e.rodadas})`), ...(o.condicoes || []).map((k) => `${k.tipo} (${k.rodadas})`), ...(o.passivas || []).map((t) => `${t} (armadura)`)].join(", ");
      b.setAttribute("aria-label", `${o.nome}, ${o.vida} de ${o.vidaMaxima} PV${o.morrendo ? ", morrendo" : o.estabilizado ? ", estabilizado" : ""}${ativos ? `, efeitos: ${ativos}` : ""}`);
      if (o.morrendo || o.estabilizado) b.classList.add("combate-caido");
      b.title = `${o.nome}${o.morrendo ? " · morrendo" : o.estabilizado ? " · estabilizado" : ""}${ativos ? ` · ${ativos}` : ""}`;
    } else {
      const obstaculo = combateSolo.obstaculoEm(c, x, y);
      const custo = minhaVez && !obstaculo ? custosDoJogador(c, jogador).get(`${x},${y}`) : undefined;
      const alcancavel = custo !== undefined && custo > 0 && custo <= combateSolo.movimentoDe(jogador) - c.movido;
      if (alcancavel) b.classList.add("combate-alcance");
      if (obstaculo) b.classList.add(`combate-${obstaculo}`);
      b.textContent = obstaculo === "parede" ? "▓" : obstaculo === "dificil" ? "≈" : obstaculo === "cobertura" ? "◈" : "";
      b.setAttribute("aria-label", `Hexágono ${x + 1},${y + 1}${obstaculo === "parede" ? ", parede" : obstaculo === "dificil" ? ", terreno difícil (custa 2)" : obstaculo === "cobertura" ? ", cobertura (+2 de armadura)" : ""}${alcancavel ? ", ao alcance do movimento" : ""}`);
    }
    if (pendente && pendente.x === x && pendente.y === y) b.classList.add("combate-pendente");
    b.disabled = !minhaVez;
    b.addEventListener("click", () => selecionar(x, y));
    return b;
  }

  function desenharPendente(c, jogador, minhaVez) {
    const alvo = pendente ? alvoNaSelecao(c, pendente) : null;
    const mover = $("combate-confirmar-mover");
    const agir = $("combate-confirmar-acao");
    const info = $("combate-pendente");
    mover.disabled = agir.disabled = $("combate-cancelar").disabled = true;
    if (!minhaVez || !pendente) {
      info.textContent = minhaVez ? "Toque num hexágono livre para mover ou numa criatura para agir." : "Aguarde os turnos automáticos.";
      return;
    }
    $("combate-cancelar").disabled = false;
    if (!alvo) {
      const custo = custosDoJogador(c, jogador).get(`${pendente.x},${pendente.y}`) ?? Infinity;
      const restante = combateSolo.movimentoDe(jogador) - c.movido;
      info.textContent = combateSolo.obstaculoEm(c, pendente.x, pendente.y) === "parede" ? "Essa casa é uma parede."
        : custo === Infinity ? "Não há caminho até essa casa." : `Mover ${custo} de movimento (restam ${restante}).`;
      mover.disabled = custo < 1 || custo > restante || !combateSolo.posicaoPermitida(c, jogador, pendente.x, pendente.y);
      return;
    }
    const acao = acaoEscolhida();
    const distancia = combateSolo.distancia(jogador, alvo);
    if (escolha() === "convencer") info.textContent = `Convencer ${alvo.nome} (distância ${distancia}; ${alvo.tipo === "npc" && alvo.lado === "inimigo" ? "NPC inimigo" : "só vale para NPC inimigo"}).`;
    else info.textContent = `Usar ${acao?.nome || "—"} em ${alvo.nome} (distância ${distancia}${acao ? `; alcance ${combateSolo.alcance(acao) ?? "indefinido"}` : ""}).`;
    agir.disabled = c.agiu || jogador.vida <= 0 || !combateSolo.linhaLivre(c, jogador, alvo);
    if (!combateSolo.linhaLivre(c, jogador, alvo)) info.textContent += " Uma parede bloqueia a linha de visão.";
  }

  function desenharPreparacao() {
    const seletor = $("combate-npc");
    const fontes = [...obterFontes().values()].filter((f) => f.id !== obterEstado().personagem?.fonte);
    opcoesSelect.atualizar(seletor, fontes.map((f) => new Option(f.nome, f.id)));
    $("combate-npc-aliado").disabled = $("combate-npc-inimigo").disabled = !fontes.length;
    $("combate-npcs").replaceChildren(...npcsEscolhidos.map((n, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Remover";
      b.addEventListener("click", () => { npcsEscolhidos = npcsEscolhidos.filter((_, j) => j !== i); desenharPreparacao(); });
      li.append(`${obterFontes().get(n.id)?.nome || n.id} (${n.lado}) `, b);
      return li;
    }));
  }

  function desenhar() {
    const c = combate();
    $("combate-ativo").hidden = !c;
    $("combate-preparo").hidden = Boolean(c);
    $("combate-iniciar").disabled = !obterEstado().personagem;
    $("combate-loot").hidden = !lootPendente.length || Boolean(c);
    desenharReacao(c);
    desenharManutencao(c);
    if (!c) { desenharPreparacao(); return; }
    const eu = combateSolo.atual(c);
    const jogador = jogadorDe(c);
    const minhaVez = eu.lado === "jogador" && !c.manutencao;
    desenharPersistentes(c, minhaVez);
    const acoes = todasAcoes();
    const seletor = $("combate-acao");
    const anterior = escolhaManual;
    const opcoes = acoes.map((a, i) => {
      const alcance = combateSolo.alcance(a);
      const o = new Option(`${a.nome}${a.custoPD ? ` (${a.custoPD} PD)` : ""} · ${alcance === null ? "sem alcance definido" : alcance === 0 ? "pessoal" : `alcance ${alcance}`}${a.duracao ? ` · ${a.duracao} rodada(s)` : ""}${a.resistencia ? ` · resistência ${a.resistencia.dificuldade}` : ""}${a.tipo === "Item" && a.area > 1 ? ` · área ${a.area}` : ""}${a.negacao ? ` · negação ${a.negacao.dificuldade}` : ""}`, String(i));
      const bloqueio = combateSolo.motivoBloqueio(eu.lado === "jogador" ? jogador : eu, a);
      if (bloqueio) o.textContent += ` · ${bloqueio.split(":")[0]}`;
      o.disabled = alcance === null || Boolean(bloqueio);
      return o;
    });
    opcoes.push(new Option("Convencer NPC (Carisma + Emoção)", "convencer"));
    seletor.replaceChildren(...opcoes);
    if ([...seletor.options].some((o) => o.value === anterior && !o.disabled)) seletor.value = anterior;
    else seletor.value = (opcoes.find((o) => !o.disabled) || opcoes.at(-1)).value;
    $("combate-status").textContent = `Rodada ${c.rodada} · vez de ${eu.nome}${eu.morrendo ? " · morrendo: role Físico + Vigor manualmente" : ""} · ${jogador.nome}: ${jogador.vida}/${jogador.vidaMaxima} PV${Number.isSafeInteger(jogador.determinacao) ? ` · ${jogador.determinacao}/${jogador.determinacaoMaxima} PD` : ""}`
      + (minhaVez ? ` · movimento restante ${combateSolo.movimentoDe(jogador) - c.movido} · ${c.agiu ? "ação usada" : "ação disponível"}` : "");
    const grade = $("combate-grade");
    const linhas = [];
    for (let y = 0; y < combateSolo.altura; y++) {
      const linha = document.createElement("div");
      linha.className = `combate-linha${y % 2 ? " combate-impar" : ""}`;
      for (let x = 0; x < combateSolo.largura; x++) linha.append(hexagono(c, x, y, jogador, minhaVez));
      linhas.push(linha);
    }
    grade.replaceChildren(...linhas);
    if (typeof criarEnfeitesHex === "function") grade.append(criarEnfeitesHex(combateSolo));
    desenharPendente(c, jogador, minhaVez);
    $("combate-teste-morte").hidden = !eu.morrendo;
    $("combate-teste-morte").disabled = Boolean(c.manutencao || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente);
    $("combate-turno").disabled = !minhaVez && !eu.morrendo;
    $("combate-inimigos").replaceChildren(...c.combatentes.filter((x) => x.lado !== "jogador").map((x) => {
      const li = document.createElement("li");
      const mini = miniatura(x);
      if (mini) li.append(Object.assign(document.createElement("img"), { className: "tu-mini-lista", src: mini, alt: "", width: 28, height: 28 }));
      li.append(`${x.id.split("-")[1]}. ${x.nome} (${x.lado}${x.tipo === "npc" ? ", NPC" : ""})${x.fase ? ` · fase ${x.fase}` : ""} — ${x.vida}/${x.vidaMaxima} PV${x.morrendo ? " · morrendo" : x.estabilizado ? " · estabilizado" : ""}`);
      if (x.morrendo) {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = "Rolar teste de morte";
        botao.disabled = Boolean(c.manutencao || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente);
        botao.addEventListener("click", () => testarMorte(x.id));
        li.append(" ", botao);
      }
      if (x.vida <= 0) li.className = "combate-caido";
      return li;
    }));
    $("combate-log").replaceChildren(...c.historico.slice(-12).map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  }

  function ligar() {
    const adicionar = (lado) => () => {
      const id = $("combate-npc").value;
      if (id && !npcsEscolhidos.some((n) => n.id === id)) npcsEscolhidos = [...npcsEscolhidos, { id, lado }];
      desenharPreparacao();
    };
    $("combate-npc-aliado").addEventListener("click", adicionar("aliado"));
    $("combate-npc-inimigo").addEventListener("click", adicionar("inimigo"));
    $("combate-iniciar").addEventListener("click", iniciar);
    $("combate-loot").addEventListener("click", async () => {
      try {
        await levarLoot(lootPendente);
        lootPendente = [];
        desenhar();
        aviso("Loot deixado no chão.");
      } catch (erro) { aviso(`Não foi possível enviar ao chão: ${erro.message}`); }
    });
    $("combate-turno").addEventListener("click", terminarTurno);
    $("combate-teste-morte").addEventListener("click", () => { const c = combate(); if (c) testarMorte(combateSolo.atual(c).id); });
    $("combate-acao").addEventListener("change", () => { escolhaManual = escolha(); desenhar(); });
    $("combate-confirmar-mover").addEventListener("click", confirmarMovimento);
    $("combate-confirmar-acao").addEventListener("click", confirmarAcao);
    $("combate-cancelar").addEventListener("click", () => { pendente = null; desenhar(); });
    $("combate-fugir").addEventListener("click", () => {
      const c = combate();
      if (c && confirm("Encerrar o combate agora? O resumo vai para o diário.")) encerrar(c);
    });
  }

  return { ligar, desenhar };
}
