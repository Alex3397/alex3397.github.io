// Painel do combate do modo solo: grade tática clicável, ações do personagem e turnos das criaturas.
function criarCombateSolo({ obterEstado, atualizar, obterFonte, obterAcoes, obterEncontro, aviso: avisoGeral }) {
  const $ = (id) => document.getElementById(id);
  const aviso = (texto) => { $("combate-aviso").textContent = texto; avisoGeral(texto); };
  const sim = simulacaoCombate;
  const fonteCriatura = (c) => ({ tipo: "Criatura", nome: c.nome, dados: c.dados });
  const acoesInimigo = (c) => sim.listarAcoes(fonteCriatura(c));
  const resolverInimigo = (c, acao) => sim.resolver(fonteCriatura(c), acao);
  let alvoSelecionado = null;

  const combate = () => obterEstado().combate || null;
  const gravar = (c, estadoBase = obterEstado()) => {
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    let proximo = { ...estadoBase, combate: c };
    if (proximo.personagem && proximo.personagem.vida !== jogador.vida) proximo = solo.ajustarRecurso(proximo, "vida", jogador.vida);
    atualizar(proximo);
  };

  function encerrar(c, estadoBase = obterEstado()) {
    const { combate: _, ...resto } = estadoBase;
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    let proximo = resto;
    if (proximo.personagem && proximo.personagem.vida !== jogador.vida) proximo = solo.ajustarRecurso(proximo, "vida", jogador.vida);
    atualizar(solo.registrar(proximo, "combate", combateSolo.resumo(c)));
    const fim = combateSolo.resultado(c);
    aviso(fim === "derrota" ? "O personagem caiu em combate." : fim === "vitoria" ? "Vitória! Veja o loot do chefe nos geradores." : "Combate encerrado.");
  }

  // Roda os turnos das criaturas até voltar ao personagem ou o combate acabar.
  function avancar(c) {
    let atual = combateSolo.finalizarTurno(c);
    for (let i = 0; i < 200 && !combateSolo.resultado(atual) && combateSolo.atual(atual).lado === "inimigo"; i++) {
      atual = combateSolo.turnoInimigo(atual, { acoesDe: acoesInimigo, resolver: resolverInimigo });
      if (combateSolo.resultado(atual)) break;
      atual = combateSolo.finalizarTurno(atual);
    }
    return atual;
  }

  function concluirSeFim(c) {
    if (!combateSolo.resultado(c)) return false;
    encerrar(c);
    return true;
  }

  function iniciar() {
    const fonte = obterFonte();
    const encontro = obterEncontro();
    if (!fonte || !estadoTemPersonagem()) return aviso("Escolha um personagem.");
    if (!encontro?.criaturas?.length) return aviso("Gere um encontro com criaturas do bestiário primeiro.");
    try {
      const p = obterEstado().personagem;
      const iniciativaDe = (f) => sim.resolver(f, { pericia: "acrobacia", atributo: "fisico" }).teste?.total || 0;
      const inimigos = encontro.criaturas.map((b) => ({ nome: b.nome, nivel: Number(b.nivel) || 1, vida: Number(b.vida) || 1, vidaMaxima: Number(b.vida) || 1,
        defesa: Math.max(0, Math.trunc(Number(b.armadura)) || 0), iniciativa: iniciativaDe(fonteCriatura({ nome: b.nome, dados: b })), dados: b, imagem: b.imagem,
        ...(b.fases?.length ? { proximasFases: b.fases.map((f) => ({ nome: f.nome, nivel: Number(f.nivel) || 1, vidaMaxima: Number(f.vida) || 1,
          defesa: Math.max(0, Math.trunc(Number(f.armadura)) || 0), dados: f, imagem: f.imagem })) } : {}) }));
      const jogador = { nome: p.nome, nivel: p.nivel, vida: p.vida, vidaMaxima: p.vidaMaxima,
        defesa: equipamentoSolo.armadura(fonte.dados, obterEstado().ativos || []).defesa, iniciativa: iniciativaDe(fonte) };
      if (jogador.vida <= 0) return aviso("O personagem está com 0 PV.");
      let c = combateSolo.iniciar({ jogador, inimigos });
      while (!combateSolo.resultado(c) && combateSolo.atual(c).lado === "inimigo") {
        c = combateSolo.turnoInimigo(c, { acoesDe: acoesInimigo, resolver: resolverInimigo });
        c = combateSolo.finalizarTurno(c);
      }
      alvoSelecionado = null;
      if (!concluirSeFim(c)) gravar(c);
    } catch (erro) { aviso(`Não foi possível iniciar o combate: ${erro.message}`); }
  }

  const estadoTemPersonagem = () => Boolean(obterEstado().personagem);

  function acaoEscolhida() { return obterAcoes()[Number($("combate-acao").value)]; }

  function agir(destino) {
    const c = combate();
    const fonte = obterFonte();
    $("combate-aviso").textContent = "";
    if (!c || combateSolo.atual(c).lado !== "jogador") return;
    try {
      const alvo = c.combatentes.find((x) => x.vida > 0 && x.x === destino.x && x.y === destino.y);
      if (!alvo) {
        gravar(combateSolo.mover(c, destino.x, destino.y));
        return;
      }
      const acao = acaoEscolhida();
      if (!acao) return aviso("Escolha uma ação.");
      let base = obterEstado();
      if ($("combate-pd").checked && acao.custoPD) base = solo.gastarDeterminacao(base, acao.custoPD);
      const resolucao = equipamentoSolo.resolver(fonte, acao);
      const proximo = combateSolo.usarAcao(c, alvo.id, acao, resolucao);
      alvoSelecionado = alvo.id;
      if (concluirSeFim(proximo)) return;
      gravar(proximo, base);
    } catch (erro) { aviso(erro.message); }
  }

  function terminarTurno() {
    const c = combate();
    if (!c || combateSolo.atual(c).lado !== "jogador") return;
    try {
      const proximo = avancar(c);
      if (!concluirSeFim(proximo)) gravar(proximo);
    } catch (erro) { aviso(erro.message); }
  }

  function celula(c, x, y, eu, combatentes) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "combate-celula";
    b.dataset.x = String(x);
    b.dataset.y = String(y);
    const ocupante = combatentes.find((o) => o.vida > 0 && o.x === x && o.y === y);
    const minhaVez = combateSolo.atual(c).lado === "jogador";
    if (ocupante) {
      b.classList.add(ocupante.lado === "jogador" ? "combate-jogador" : "combate-inimigo");
      if (ocupante.id === alvoSelecionado) b.classList.add("combate-alvo");
      b.textContent = ocupante.lado === "jogador" ? "★" : String(ocupante.id.split("-")[1]);
      b.setAttribute("aria-label", `${ocupante.nome}, ${ocupante.vida} de ${ocupante.vidaMaxima} PV${ocupante.lado === "inimigo" ? ", atacar" : ""}`);
    } else {
      const alcancavel = minhaVez && combateSolo.distancia(eu, { x, y }) <= eu.movimento - c.movido;
      if (alcancavel) b.classList.add("combate-alcance");
      b.setAttribute("aria-label", `Casa ${x + 1},${y + 1}${alcancavel ? ", mover" : ""}`);
    }
    b.disabled = !minhaVez;
    b.addEventListener("click", () => agir({ x, y }));
    return b;
  }

  function desenhar() {
    const c = combate();
    const painel = $("painel-combate");
    $("combate-ativo").hidden = !c;
    $("combate-iniciar").hidden = Boolean(c);
    $("combate-iniciar").disabled = !estadoTemPersonagem();
    if (!c) return;
    const eu = combateSolo.atual(c);
    const jogador = c.combatentes.find((x) => x.lado === "jogador");
    const minhaVez = eu.lado === "jogador";
    const acoes = obterAcoes();
    const seletor = $("combate-acao");
    const anterior = seletor.value;
    seletor.replaceChildren(...acoes.map((a, i) => new Option(`${a.nome}${a.custoPD ? ` (${a.custoPD} PD)` : ""} · alcance ${combateSolo.alcance(a)}`, String(i))));
    if (acoes[Number(anterior)]) seletor.value = anterior;
    $("combate-status").textContent = `Rodada ${c.rodada} · vez de ${eu.nome} · ${jogador.nome}: ${jogador.vida}/${jogador.vidaMaxima} PV`
      + (minhaVez ? ` · movimento restante ${jogador.movimento - c.movido} · ${c.agiu ? "ação usada" : "ação disponível"}` : "");
    const grade = $("combate-grade");
    grade.style.setProperty("--colunas", combateSolo.largura);
    const celulas = [];
    for (let y = 0; y < combateSolo.altura; y++) for (let x = 0; x < combateSolo.largura; x++) celulas.push(celula(c, x, y, jogador, c.combatentes));
    grade.replaceChildren(...celulas);
    $("combate-turno").disabled = !minhaVez;
    $("combate-inimigos").replaceChildren(...c.combatentes.filter((x) => x.lado === "inimigo").map((x) => {
      const li = document.createElement("li");
      li.textContent = `${x.id.split("-")[1]}. ${x.nome}${x.fase ? ` (fase ${x.fase})` : ""} — ${x.vida}/${x.vidaMaxima} PV`;
      if (x.vida <= 0) li.className = "combate-caido";
      return li;
    }));
    const log = $("combate-log");
    log.replaceChildren(...c.historico.slice(-12).map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    painel.dataset.rodada = String(c.rodada);
  }

  function ligar() {
    $("combate-iniciar").addEventListener("click", iniciar);
    $("combate-turno").addEventListener("click", terminarTurno);
    $("combate-fugir").addEventListener("click", () => {
      const c = combate();
      if (c && confirm("Encerrar o combate agora? O resumo vai para o diário.")) encerrar(c);
    });
  }

  return { ligar, desenhar };
}
