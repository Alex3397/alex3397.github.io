// Interface do assistente da ficha editável. As regras, textos e sorteios ficam em assistente-ficha-dados.js.
function criarAssistenteFicha({ formulario, botao, obterDados, aplicarDados, carregarCatalogo, armazenamento = localStorage }) {
  const D = assistenteFichaDados;
  const chavePreferencias = "assistente-ficha-preferencias-v1";
  const preferencias = { icones: true, destaques: true, ...JSON.parse(armazenamento.getItem(chavePreferencias) || "{}") };
  const passos = ["Início", "Identidade", "Atributos", "Perícias", "Habilidades", "Armas e rituais", "Revisão"];
  const valoresPar = Array.from({ length: 10 }, (_, i) => (i + 1) * 2);
  let passo = 0;
  let rascunho = null;
  let tema = "";
  let catalogo = {};

  function el(tag, props = {}, ...filhos) {
    const e = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => { if (k === "texto") e.textContent = v; else if (k in e) e[k] = v; else e.setAttribute(k, v); });
    e.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
    return e;
  }
  const botaoAcao = (texto, aoClicar, classe = "") => el("button", { type: "button", className: `assistente-botao ${classe}`.trim(), texto, onclick: aoClicar });
  const salvarPreferencias = () => armazenamento.setItem(chavePreferencias, JSON.stringify(preferencias));
  const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];
  const nomeTema = () => tema || sortear(Object.keys(D.TEMAS));

  // ---------- Explicações ----------
  function conteudoAjuda(chave) {
    const a = D.ajudaDe(chave);
    if (!a) return el("p", { texto: "Sem explicação disponível para este campo." });
    const linhas = [["O que é", a.resumo], ["Para que serve", a.serve], ["O que faz na ficha", a.naFicha], ["O que influencia", a.influencia]];
    return el("div", { className: "assistente-ajuda-conteudo" },
      el("h3", { texto: a.titulo }),
      linhas.map(([rotulo, texto]) => el("p", {}, el("strong", { texto: `${rotulo}: ` }), texto)),
      a.sugestoes && a.sugestoes.length ? el("p", {}, el("strong", { texto: "Sugestões: " }), a.sugestoes.join(" · ")) : null);
  }

  function botaoAjuda(chave, rotulo) {
    const painel = el("div", { className: "assistente-ajuda-inline", hidden: true }, conteudoAjuda(chave));
    const b = el("button", {
      type: "button", className: "assistente-ajuda-botao", texto: "?",
      title: `Explicar: ${rotulo}`, "aria-label": `Explicar ${rotulo}`, "aria-expanded": "false"
    });
    b.addEventListener("click", () => { painel.hidden = !painel.hidden; b.setAttribute("aria-expanded", String(!painel.hidden)); });
    return { botao: b, painel };
  }

  function campo(rotulo, chaveAjuda, controle, ...extras) {
    const { botao: b, painel } = botaoAjuda(chaveAjuda, rotulo);
    return el("div", { className: "assistente-campo" },
      el("div", { className: "assistente-campo-linha" }, el("label", {}, el("span", { texto: rotulo }), controle), b, extras),
      painel);
  }

  function selecao(opcoes, valor, aoMudar) {
    const s = el("select");
    opcoes.forEach(([v, t]) => s.append(new Option(t, v)));
    s.value = String(valor);
    s.addEventListener("change", () => aoMudar(s.value));
    return s;
  }

  // ---------- Rascunho ----------
  function iniciarRascunho() {
    const dados = obterDados();
    const num = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Number(v) || 2]));
    rascunho = {
      nome: dados.identificacao.nome, nivel: Number(dados.identificacao.nivel) || 1,
      classe: dados.identificacao.classe, subclasse: dados.identificacao.subclasse,
      atributos: num(dados.atributos), pericias: num(dados.pericias),
      habilidades: dados.habilidades.map((h) => ({ nome: h.nome, custo: h.custo, descricao: h.descricao, detalhes: h.detalhes, ativa: h.ativa, risco: "nenhum", tipo: "dano" })),
      armas: [], rituais: []
    };
  }

  const arquetipo = () => D.arquetipoDaClasse(rascunho.classe) || undefined;

  function habilidadeDoPoder(poder) {
    return { nome: poder.nome, custo: String(poder.custo), descricao: poder.descricao, detalhes: poder, risco: "nenhum", tipo: "dano" };
  }

  function sortearTudo() {
    const p = D.sortearPersonagem({ nivel: rascunho.nivel, tema: nomeTema() });
    Object.assign(rascunho, {
      nome: p.nome, classe: p.classe, subclasse: p.subclasse, atributos: p.atributos, pericias: p.pericias,
      habilidades: p.habilidades.map(habilidadeDoPoder), armas: p.armas, rituais: p.rituais
    });
  }

  // ---------- Passos ----------
  function passoInicio() {
    return el("div", {},
      el("p", { texto: "Escolha como preencher: sorteie um personagem completo ou siga passo a passo, com explicações de cada campo." }),
      el("label", { className: "assistente-tema" }, el("span", { texto: "Tema dos nomes e descrições" }), selecao([["", "Qualquer tema (aleatório)"], ...Object.entries(D.TEMAS)], tema, (v) => { tema = v; })),
      el("p", { className: "assistente-nota", texto: `Nível atual: ${rascunho.nivel}. Os valores seguem os pontos disponíveis nesse nível.` }),
      botaoAcao("Sortear personagem completo", () => { sortearTudo(); passo = 6; renderizar(); }, "assistente-primario"),
      el("label", { className: "assistente-opcao" }, el("input", { type: "checkbox", checked: preferencias.icones, onchange: (e) => { preferencias.icones = e.target.checked; salvarPreferencias(); atualizarSobreposicao(); } }), " Mostrar ícones “?” na ficha"),
      el("label", { className: "assistente-opcao" }, el("input", { type: "checkbox", checked: preferencias.destaques, onchange: (e) => { preferencias.destaques = e.target.checked; salvarPreferencias(); atualizarSobreposicao(); } }), " Destacar campos que faltam preencher"));
  }

  function passoIdentidade() {
    const classe = D.CLASSES.find((c) => c.nome === rascunho.classe);
    const subclasses = classe ? classe.subclasses : [];
    const nome = el("input", { type: "text", value: rascunho.nome, maxLength: 80, oninput: (e) => { rascunho.nome = e.target.value; } });
    return el("div", {},
      campo("Nome", "nome", nome, botaoAcao("Sortear", () => { rascunho.nome = D.sortearNome(nomeTema()); renderizar(); })),
      campo("Classe", "classe", selecao([["", "— escolher —"], ...D.CLASSES.map((c) => [c.nome, c.nome])], rascunho.classe,
        (v) => { rascunho.classe = v; rascunho.subclasse = ""; renderizar(); })),
      campo("Subclasse", "subclasse", selecao([["", "— escolher —"], ...subclasses.map((s) => [s, s])], rascunho.subclasse, (v) => { rascunho.subclasse = v; })),
      botaoAcao("Sortear classe e subclasse", () => {
        const c = sortear(D.CLASSES);
        rascunho.classe = c.nome; rascunho.subclasse = sortear(c.subclasses); renderizar();
      }),
      el("p", { className: "assistente-nota", texto: "O retrato é enviado pela própria ficha (clique na moldura de retrato)." }));
  }

  function situacao() {
    return progressaoFicha.analisar(rascunho.nivel, rascunho.atributos, rascunho.pericias);
  }

  function linhaValor(grupo, chave, nomeCampo, chaveAjuda) {
    const valor = rascunho[grupo][chave];
    const s = selecao(valoresPar.map((v) => [v, `${v} (${D.dadosDoValor(v).texto})`]), valor, (v) => { rascunho[grupo][chave] = Number(v); renderizar(); });
    return campo(nomeCampo, chaveAjuda, s);
  }

  function avisoPassos(grupo) {
    const s = situacao()[grupo];
    const ok = s.restantes === 0;
    return el("p", { className: `assistente-saldo ${ok ? "ok" : "alerta"}`, role: "status",
      texto: ok ? "Todos os passos foram usados." : s.restantes > 0 ? `Sobram ${s.restantes} passos (cada passo = +2).` : `Passou ${-s.restantes} passos do permitido.` });
  }

  function passoAtributos() {
    return el("div", {},
      avisoPassos("atributos"),
      D.ATRIBUTOS.map((a) => linhaValor("atributos", a.chave, a.nome, a.chave)),
      botaoAcao("Sortear atributos", () => { rascunho.atributos = D.sortearAtributos(rascunho.nivel, Math.random, arquetipo()); renderizar(); }));
  }

  function passoPericias() {
    const r = D.resumoRecursos(rascunho.nivel, rascunho.atributos, rascunho.pericias);
    return el("div", {},
      avisoPassos("pericias"),
      el("p", { className: "assistente-nota", texto: `Vida máxima: ${r.vida} · Determinação máxima: ${r.determinacao} · Defesa: 0 (sem armadura).` }),
      el("div", { className: "assistente-grade-pericias" }, D.PERICIAS.map((p) => linhaValor("pericias", p.chave, p.nome, `pericia:${p.chave}`))),
      botaoAcao("Sortear perícias", () => { rascunho.pericias = D.sortearPericias(rascunho.nivel, Math.random, arquetipo()); renderizar(); }));
  }

  function textoPoder(d) {
    if (!d) return "Sem detalhes mecânicos: apenas texto.";
    const partes = [];
    if (d.isDano) partes.push(`Dano ${d.quantidadeDadosDano}${d.tipoDados}${d.bonusDano ? `+${d.bonusDano}` : ""}`);
    if (d.isCura) partes.push(`Cura ${d.quantidadeDadosCura}${d.tipoDadosCura || d.tipoDados}${d.bonusCura ? `+${d.bonusCura}` : ""}`);
    if (d.bonusArmadura) partes.push(`Armadura +${d.bonusArmadura}`);
    if (d.bonusPericia && d.bonusPericia.bonus) partes.push(`${d.bonusPericia.nome} +${d.bonusPericia.bonus}`);
    if (d.bonusAtributo && d.bonusAtributo.bonus) partes.push(`${d.bonusAtributo.nome} +${d.bonusAtributo.bonus}`);
    if (d.resistencia && d.resistencia.teste) partes.push(`Resistência: ${d.resistencia.teste} ${d.resistencia.dificuldade}`);
    if (d.duracao) partes.push(d.duracao);
    if (d.persistente) partes.push("Persistente");
    return partes.join(" · ") || "Sem números.";
  }

  function cartaoHabilidade(h, indice) {
    const avaliacao = h.detalhes ? D.aplicarRisco(h.detalhes, h.risco) : null;
    const risco = h.risco;
    const nome = el("input", { type: "text", value: h.nome, oninput: (e) => { h.nome = e.target.value; if (h.detalhes) h.detalhes.nome = e.target.value; } });
    const custo = el("input", { type: "text", value: h.custo, size: 4, oninput: (e) => { h.custo = e.target.value; } });
    const descricao = el("textarea", { rows: 3, value: h.descricao, oninput: (e) => { h.descricao = e.target.value; if (h.detalhes) h.detalhes.descricao = e.target.value; } });
    const tipo = selecao(Object.entries(D.TIPOS_PODER).map(([k, v]) => [k, v.nome]), h.tipo, (v) => { h.tipo = v; });
    const riscoSel = selecao([["nenhum", "Sem risco"], ["moderado", "Risco moderado (−25% custo)"], ["alto", "Risco alto (−50% custo)"]], risco, (v) => {
      h.risco = v;
      const r = D.aplicarRisco(h.detalhes, v);
      h.custo = String(r.custo);
      h.consequencia = r.consequencia;
      if (v === "nenhum") h.consequencia = "";
      renderizar();
    });
    const consequencia = h.consequencia && risco !== "nenhum" ? el("p", { className: "assistente-nota", texto: `Se falhar: ${h.consequencia}` }) : null;
    return el("section", { className: "assistente-cartao" },
      el("h3", { texto: `Habilidade ${indice + 1}` }),
      campo("Nome", "habilidade-nome", nome),
      campo("Descrição", "habilidade-descricao", descricao),
      campo("Custo", "habilidade-custo", custo),
      avaliacao ? el("p", { className: "assistente-nota" },
        `${textoPoder(h.detalhes)}. Poder ${avaliacao.pontos} (${avaliacao.nivelRisco}) → custo base ${avaliacao.custoBase}`,
        avaliacao.partes.length ? ` [${avaliacao.partes.map((p) => `${p.rotulo} ${p.pontos}`).join(", ")}]` : "") : null,
      avaliacao ? campo("Aceitar risco", "habilidade-custo", riscoSel) : null,
      consequencia,
      el("div", { className: "assistente-linha-botoes" },
        campo("Tipo", "habilidades", tipo),
        botaoAcao("Sortear habilidade", () => {
          const novo = habilidadeDoPoder(D.sortearPoder({ tipo: h.tipo, tema: nomeTema(), arquetipo: arquetipo() }).detalhes);
          Object.assign(h, novo, { tipo: h.tipo });
          renderizar();
        })));
  }

  function passoHabilidades() {
    return el("div", {},
      el("p", { className: "assistente-nota", texto: "Quanto mais a habilidade faz, maior o custo. Aceitar risco baixa o custo, mas traz uma consequência se der errado." }),
      rascunho.habilidades.map(cartaoHabilidade),
      botaoAcao("Adicionar habilidade", () => {
        rascunho.habilidades.push(habilidadeDoPoder(D.sortearPoder({ tema: nomeTema(), arquetipo: arquetipo() }).detalhes)); renderizar();
      }),
      botaoAcao("Sortear todas", () => {
        rascunho.habilidades = rascunho.habilidades.map(() => habilidadeDoPoder(D.sortearPoder({ tema: nomeTema(), arquetipo: arquetipo() }).detalhes)); renderizar();
      }));
  }

  function cartaoEquipamento(tipo, item, indice) {
    const arma = tipo === "armas";
    const resumo = arma
      ? `${item.categoria || "Arma"} · ${item.pericia} · ${item.alcance} · ${item.dano.dados}${item.dano.bonus ? `+${item.dano.bonus}` : ""} ${item.dano.tipo}${item.propriedades.length ? ` · ${item.propriedades.join(", ")}` : ""}`
      : textoPoder(item);
    return el("section", { className: "assistente-cartao" },
      el("h3", { texto: item.nome }), el("p", { texto: item.descricao || "" }), el("p", { className: "assistente-nota", texto: resumo }),
      botaoAcao("Remover", () => { rascunho[tipo].splice(indice, 1); renderizar(); }));
  }

  async function sugerirCatalogo(tipo, destino) {
    destino.textContent = "Carregando catálogo...";
    try {
      catalogo[tipo] = catalogo[tipo] || await carregarCatalogo(tipo);
      const itens = D.sugerirDoCatalogo(catalogo[tipo], { classe: rascunho.classe, tema: nomeTema(), pericias: [] });
      destino.replaceChildren(...(itens.length
        ? [el("p", { className: "assistente-nota", texto: "Sugestões do catálogo para este personagem:" }),
          ...itens.map((item) => botaoAcao(`Adicionar ${item.nome}`, () => { rascunho[tipo].push(item); renderizar(); }))]
        : [el("p", { className: "assistente-nota", texto: `O catálogo tem ${LIMITE()} itens ou menos; use a criação de ${tipo === "armas" ? "armas" : "rituais"} do assistente.` })]));
    } catch (erro) {
      destino.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    }
  }
  const LIMITE = () => D.LIMITE_CATALOGO;

  function passoEquipamentos() {
    const sugestoes = { armas: el("div", { className: "assistente-sugestoes" }), rituais: el("div", { className: "assistente-sugestoes" }) };
    const bloco = (tipo, titulo, ajuda, sortearItem) => el("div", {},
      el("h3", { texto: titulo }),
      campo(titulo, ajuda, el("span", { className: "assistente-nota", texto: "Gere opções e mantenha as que quiser." })),
      rascunho[tipo].map((item, i) => cartaoEquipamento(tipo, item, i)),
      el("div", { className: "assistente-linha-botoes" },
        botaoAcao(`Criar ${tipo === "armas" ? "arma" : "ritual"}`, () => { rascunho[tipo].push(sortearItem()); renderizar(); }),
        botaoAcao("Sugerir do catálogo", () => sugerirCatalogo(tipo, sugestoes[tipo]))),
      sugestoes[tipo]);
    return el("div", {},
      bloco("armas", "Armas", "armas", () => D.sortearArma({ tema: nomeTema(), arquetipo: arquetipo() }).arma),
      bloco("rituais", "Rituais", "rituais", () => D.sortearRitual({ tema: nomeTema(), arquetipo: arquetipo() }).ritual));
  }

  function estadoParaPendencias() {
    return { ...rascunho, temRetrato: Boolean(obterDados().retrato) };
  }

  function passoRevisao() {
    const pendentes = D.pendencias(estadoParaPendencias());
    const r = D.resumoRecursos(rascunho.nivel, rascunho.atributos, rascunho.pericias);
    return el("div", {},
      el("h3", { texto: rascunho.nome || "(sem nome)" }),
      el("p", { texto: `${rascunho.classe || "Sem classe"} — ${rascunho.subclasse || "sem subclasse"} · nível ${rascunho.nivel}` }),
      el("p", { texto: `Vida ${r.vida} · Determinação ${r.determinacao} · Defesa 0 · ${rascunho.habilidades.length} habilidades · ${rascunho.armas.length} armas · ${rascunho.rituais.length} rituais` }),
      pendentes.length
        ? el("div", { className: "assistente-pendencias" }, el("h3", { texto: "Ainda falta" }), el("ul", {}, pendentes.map((p) => el("li", { texto: p.mensagem }))))
        : el("p", { className: "assistente-saldo ok", texto: "Nada pendente." }),
      el("p", { className: "assistente-nota", texto: "Ao aplicar, nome, classe, atributos, perícias, habilidades e equipamentos novos substituem/entram na ficha. Armas e rituais são somados aos existentes." }));
  }

  const renderizadores = [passoInicio, passoIdentidade, passoAtributos, passoPericias, passoHabilidades, passoEquipamentos, passoRevisao];

  // ---------- Diálogo ----------
  const dialogo = el("dialog", { className: "menu-ficha-dialog dialogo-assistente", "aria-labelledby": "assistente-titulo" });
  const titulo = el("h2", { id: "assistente-titulo" });
  const trilha = el("ol", { className: "assistente-trilha" });
  const corpo = el("div", { className: "assistente-corpo" });
  const status = el("p", { className: "menu-ficha-dialog-status assistente-status", role: "status", "aria-live": "polite" });
  const voltar = el("button", { type: "button", className: "menu-ficha-dialog-cancelar", texto: "Voltar", onclick: () => { passo -= 1; renderizar(); } });
  const avancar = el("button", { type: "button", className: "menu-ficha-dialog-confirmar", onclick: aoAvancar });
  const fechar = el("button", { type: "button", className: "menu-ficha-dialog-fechar", "aria-label": "Fechar assistente", texto: "×", onclick: () => dialogo.close() });
  dialogo.append(el("div", { className: "menu-ficha-dialog-conteudo" }, fechar, titulo, trilha, corpo, status,
    el("div", { className: "menu-ficha-dialog-acoes" }, voltar, avancar)));
  document.body.append(dialogo);
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
  dialogo.addEventListener("close", () => { botao.focus(); atualizarSobreposicao(); });

  async function aoAvancar() {
    if (passo < passos.length - 1) { passo += 1; renderizar(); return; }
    avancar.disabled = true;
    try {
      await aplicar();
      dialogo.close();
    } catch (erro) {
      status.textContent = `Não foi possível aplicar: ${erro.message}`;
    } finally {
      avancar.disabled = false;
    }
  }

  function renderizar() {
    const rolagem = corpo.scrollTop;
    titulo.textContent = `Assistente — ${passos[passo]}`;
    trilha.replaceChildren(...passos.map((p, i) => el("li", { texto: `${i + 1}`, title: p, className: i === passo ? "atual" : i < passo ? "feito" : "", "aria-current": i === passo ? "step" : null })));
    corpo.replaceChildren(renderizadores[passo]());
    corpo.scrollTop = rolagem;
    voltar.disabled = passo === 0;
    avancar.textContent = passo === passos.length - 1 ? "Aplicar na ficha" : "Avançar";
    status.textContent = "";
  }

  async function aplicar() {
    const s = situacao();
    if (s.irregular || s.atributos.restantes < 0 || s.pericias.restantes < 0) throw new Error("os valores passam do permitido para o nível.");
    const dados = obterDados();
    const r = D.resumoRecursos(rascunho.nivel, rascunho.atributos, rascunho.pericias);
    dados.identificacao = { nome: rascunho.nome, nivel: String(rascunho.nivel), classe: rascunho.classe, subclasse: rascunho.subclasse };
    dados.atributos = Object.fromEntries(Object.entries(dados.atributos).map(([k]) => [k, String(rascunho.atributos[k])]));
    dados.pericias = Object.fromEntries(Object.entries(dados.pericias).map(([k]) => [k, String(rascunho.pericias[k])]));
    Object.keys(dados.atributos).concat(Object.keys(dados.pericias)).forEach((k) => {
      dados.dataLados[k] = Number(dados.atributos[k] || dados.pericias[k]);
    });
    dados.recursos = { ...dados.recursos, "vida-atual": String(r.vida), "vida-maxima": String(r.vida),
      "determinacao-atual": String(r.determinacao), "determinacao-maxima": String(r.determinacao), defesa: "0" };
    dados.habilidades = rascunho.habilidades.map((h) => {
      const saida = { nome: h.nome, custo: String(h.custo), descricao: h.descricao };
      if (h.detalhes) saida.detalhes = { ...h.detalhes, nome: h.nome, descricao: h.descricao, custo: Number(h.custo) || 0 };
      if (h.ativa) saida.ativa = true;
      return saida;
    });
    if (!dados.habilidades.length) throw new Error("crie ao menos uma habilidade.");
    dados.equipamentos = { ...dados.equipamentos, armas: [...(dados.equipamentos.armas || []), ...rascunho.armas],
      rituais: [...(dados.equipamentos.rituais || []), ...rascunho.rituais] };
    await aplicarDados(dados);
    atualizarSobreposicao();
  }

  function abrir() {
    iniciarRascunho();
    passo = 0;
    catalogo = {};
    renderizar();
    dialogo.showModal();
  }
  botao.addEventListener("click", abrir);

  // ---------- Ícones "?" e destaques na ficha ----------
  const camada = el("div", { className: "assistente-icones" });
  const popover = el("div", { className: "assistente-popover", role: "dialog", hidden: true });
  document.body.append(camada, popover);
  let icones = [];

  function alvos() {
    const lista = [];
    const um = (seletor, chave, lado) => { const e = formulario.querySelector(seletor); if (e) lista.push({ e, chave, lado }); };
    um(".nome-personagem", "nome");
    um(".metadado-nivel input", "nivel");
    um(".metadado-classe input", "classe");
    um(".metadado-subclasse input", "subclasse");
    um(".moldura-retrato", "retrato");
    formulario.querySelectorAll(".atributo").forEach((e) => lista.push({ e, chave: e.querySelector("input").name }));
    formulario.querySelectorAll(".pericia").forEach((e) => lista.push({ e, chave: `pericia:${e.querySelector("input").name}`, lado: e.closest("[data-lado]").dataset.lado === "direito" ? "dir" : "esq" }));
    um(".recurso-vida", "vida", "esq");
    um(".recurso-determinacao", "determinacao", "esq");
    um(".recurso-defesa", "defesa", "esq");
    um(".lista-habilidades", "habilidades");
    return lista;
  }

  function abrirPopover(chave, ancora) {
    popover.replaceChildren(el("button", { type: "button", className: "assistente-popover-fechar", "aria-label": "Fechar explicação", texto: "×", onclick: fecharPopover }), conteudoAjuda(chave));
    popover.hidden = false;
    const r = ancora.getBoundingClientRect();
    const largura = Math.min(320, window.innerWidth - 16);
    popover.style.width = `${largura}px`;
    popover.style.left = `${Math.max(8, Math.min(window.innerWidth - largura - 8, r.left - largura / 2))}px`;
    popover.style.maxHeight = `${Math.max(120, window.innerHeight - 16)}px`;
    const altura = popover.offsetHeight;
    popover.style.top = `${Math.max(8, Math.min(window.innerHeight - altura - 8, r.bottom + 6))}px`;
    popover.focus();
  }
  function fecharPopover() { popover.hidden = true; }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharPopover(); });
  document.addEventListener("pointerdown", (e) => { if (!popover.hidden && !popover.contains(e.target) && !e.target.closest(".assistente-icone")) fecharPopover(); });

  function posicionar() {
    icones.forEach(({ b, e, lado }) => {
      const r = e.getBoundingClientRect();
      const visivel = preferencias.icones && !dialogo.open && r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
      b.hidden = !visivel;
      if (visivel) {
        const tamanho = b.offsetWidth || 18;
        const esquerda = lado === "esq" ? r.left - tamanho / 2 - 2 : lado === "dir" ? r.right - tamanho / 2 + 2 : r.right - tamanho / 2;
        b.style.left = `${Math.round(esquerda)}px`;
        b.style.top = `${Math.round(lado ? r.top + r.height / 2 - tamanho / 2 : r.top - tamanho / 2)}px`;
      }
    });
  }

  function destacar() {
    formulario.querySelectorAll(".assistente-pendente").forEach((e) => e.classList.remove("assistente-pendente"));
    if (!preferencias.destaques || dialogo.open) return;
    const dados = obterDados();
    const pend = D.pendencias({
      nome: dados.identificacao.nome, nivel: dados.identificacao.nivel, classe: dados.identificacao.classe,
      subclasse: dados.identificacao.subclasse, temRetrato: Boolean(dados.retrato),
      atributos: dados.atributos, pericias: dados.pericias, habilidades: dados.habilidades
    });
    const marcar = (e) => e && e.classList.add("assistente-pendente");
    pend.forEach(({ chave }) => {
      if (chave === "nome") marcar(formulario.querySelector(".nome-personagem"));
      else if (chave === "classe" || chave === "subclasse") marcar(formulario.querySelector(`.metadado-${chave} input`));
      else if (chave === "retrato") marcar(formulario.querySelector(".moldura-retrato"));
      else if (chave === "atributos") marcar(formulario.querySelector(".grade-atributos"));
      else if (chave === "pericias" || chave === "irregular") marcar(formulario.querySelector(".grade-pericias"));
      else if (chave.startsWith("habilidade:")) {
        const [, i, campoH] = chave.split(":");
        const poder = formulario.querySelectorAll(".lista-habilidades .poder")[Number(i)];
        marcar(poder && poder.querySelector({ nome: ".nome-habilidade input", custo: ".custo-habilidade input", descricao: ".descricao-poder textarea" }[campoH]));
      }
    });
  }

  let agendado = 0;
  function atualizarSobreposicao() {
    cancelAnimationFrame(agendado);
    agendado = requestAnimationFrame(() => { destacar(); posicionar(); });
  }

  function montarIcones() {
    camada.replaceChildren();
    icones = alvos().map(({ e, chave, lado }) => {
      const nome = (D.ajudaDe(chave) || {}).titulo || chave;
      const b = el("button", { type: "button", className: "assistente-icone", texto: "?", title: `O que é ${nome}?`, "aria-label": `Explicar ${nome}`, hidden: true });
      b.addEventListener("click", () => abrirPopover(chave, b));
      camada.append(b);
      return { b, e, lado };
    });
    atualizarSobreposicao();
  }

  montarIcones();
  ["resize", "scroll", "orientationchange"].forEach((n) => window.addEventListener(n, atualizarSobreposicao, true));
  ["input", "change", "click"].forEach((n) => formulario.addEventListener(n, atualizarSobreposicao));
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(atualizarSobreposicao).observe(formulario);
  new MutationObserver(atualizarSobreposicao).observe(formulario, { childList: true, subtree: true });

  return { abrir, atualizar: atualizarSobreposicao, remontar: montarIcones };
}
