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
    e.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false));
    return e;
  }
  const botaoAcao = (texto, aoClicar, classe = "") => el("button", { type: "button", className: `assistente-botao ${classe}`.trim(), texto, onclick: aoClicar });
  const chaveRascunho = "assistente-ficha-rascunho-v1";
  function salvarRascunho() {
    try { armazenamento.setItem(chaveRascunho, JSON.stringify({ rascunho, passo, tema })); } catch (e) { /* armazenamento cheio ou indisponível */ }
  }
  function limparRascunho() {
    try { armazenamento.removeItem(chaveRascunho); } catch (e) { /* ignora */ }
  }
  function restaurarRascunho() {
    try {
      const salvo = JSON.parse(armazenamento.getItem(chaveRascunho) || "null");
      const r = salvo && salvo.rascunho;
      if (!r || typeof r.atributos !== "object" || typeof r.pericias !== "object" || !Array.isArray(r.habilidades) || !Array.isArray(r.armas) || !Array.isArray(r.rituais)) return false;
      const base = rascunho;
      if (Object.keys(base.atributos).some((k) => !(k in r.atributos)) || Object.keys(base.pericias).some((k) => !(k in r.pericias))) return false;
      rascunho = { ...base, ...r };
      passo = Number.isInteger(salvo.passo) && salvo.passo >= 0 && salvo.passo < passos.length ? salvo.passo : 0;
      tema = typeof salvo.tema === "string" ? salvo.tema : "";
      return true;
    } catch (e) { return false; }
  }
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
      el("div", { className: "assistente-campo-linha" }, el(controle.tagName === "DIV" ? "div" : "label", { className: "assistente-rotulo" }, el("span", { texto: rotulo }), controle), b, extras),
      painel);
  }

  // ---------- Editor de campos (habilidades, armas e rituais) ----------
  const custoManual = new WeakSet();
  let seqLista = 0;

  function acessoHabilidade(h) {
    const topo = ["nome", "descricao", "custo"];
    return {
      get base() { return h.detalhes || {}; },
      ler: (c) => (topo.includes(c) ? h[c] : D.lerCaminho(h.detalhes, c)),
      escrever: (c, v) => {
        if (topo.includes(c)) {
          h[c] = c === "custo" ? String(v) : v;
          if (h.detalhes) h.detalhes[c] = c === "custo" ? Number(v) || 0 : v;
        } else D.definirCaminho(h.detalhes, c, v);
      }
    };
  }
  const acessoItem = (item) => ({ base: item, ler: (c) => D.lerCaminho(item, c), escrever: (c, v) => D.definirCaminho(item, c, v) });

  function recalcularCusto(tipo, dono, acesso) {
    if (!acesso.base) return;
    if (tipo === "habilidade") {
      if (!dono.detalhes) return;
      dono.detalhes.riscoCusto = dono.risco || "nenhum";
      const custoInformado = String(dono.custo || "").trim() || dono.detalhes.custo;
      const custoAnterior = /^\s*(\d+)/.exec(String(custoInformado ?? ""));
      if (!dono.detalhes.tipoCusto) {
        dono.detalhes.tipoCusto = /^\s*(?:0(?:\s*pd)?|passiv[ao])\s*$/i.test(String(custoInformado)) ? "passivo" : "ativo";
      }
      const custo = progressaoClasses.calcularCustoPD({ ...dono.detalhes, custo: custoAnterior ? Number(custoAnterior[1]) : custoInformado });
      dono.custo = String(custo);
      dono.detalhes.custo = custo;
    } else if (tipo === "ritual" && !custoManual.has(dono)) dono.custo = D.avaliarPoder(dono).custoBase;
  }

  function controleDoCampo(def, acesso, aoGravar) {
    const valor = acesso.ler(def.caminho);
    const gravar = (v, final) => { acesso.escrever(def.caminho, v); if (final) aoGravar(def.caminho); };
    if (def.tipo === "booleano") {
      return el("input", { type: "checkbox", checked: Boolean(valor), onchange: (e) => gravar(e.target.checked, true) });
    }
    if (def.tipo === "inteiro" || def.tipo === "decimal") {
      const e = el("input", { type: "number", value: valor === undefined || valor === null ? "" : valor, min: def.minimo ?? 0, ...(def.maximo !== undefined ? { max: def.maximo } : {}), step: def.tipo === "decimal" ? "0.1" : "1", inputMode: "decimal" });
      e.addEventListener("input", () => { if (e.value !== "") gravar(Number(e.value), false); });
      e.addEventListener("change", () => gravar(e.value === "" ? 0 : Math.min(def.maximo ?? Infinity, Math.max(def.minimo ?? 0, Number(e.value))), true));
      return e;
    }
    if (def.tipo === "opcoes") {
      const atual = valor === undefined || valor === null ? "" : String(valor);
      const lista = def.opcoes.includes(atual) || atual === "" ? def.opcoes : [...def.opcoes, atual];
      const sel = selecao([["", def.vazio || "— escolher —"], ...lista.map((o) => [o, o])], atual, (v) => gravar(v, true));
      return sel;
    }
    if (def.tipo === "multi") {
      const atuais = Array.isArray(valor) ? valor : [];
      const todas = [...def.opcoes, ...atuais.filter((x) => !def.opcoes.includes(x))];
      return el("div", { className: "assistente-opcoes-multi" }, todas.map((o) => el("label", { className: "assistente-chip" },
        el("input", { type: "checkbox", checked: atuais.includes(o), onchange: (ev) => {
          gravar(ev.target.checked ? [...atuais, o] : atuais.filter((x) => x !== o), true);
        } }), o)));
    }
    const comum = { value: valor === undefined || valor === null ? "" : String(valor) };
    const e = def.tipo === "area" ? el("textarea", { rows: 3, ...comum }) : el("input", { type: "text", ...comum });
    if (def.sugestoes) {
      seqLista += 1;
      const id = `assistente-sugestoes-${seqLista}`;
      e.setAttribute("list", id);
      return el("span", { className: "assistente-com-lista" }, e, el("datalist", { id }, def.sugestoes.map((o) => el("option", { value: o }))));
    }
    e.addEventListener("input", () => gravar(e.value, false));
    e.addEventListener("change", () => gravar(e.value, true));
    return e;
  }

  // Cada campo tem explicação (?) e um botão para sortear só aquele valor.
  function linhasDeCampos(tipo, dono, acesso, filtro) {
    return D.CAMPOS[tipo].filter((def) => filtro(def.caminho)).map((def) => {
      const aoGravar = (caminho) => {
        if (caminho === "custo") custoManual.add(dono);
        else if (!["nome", "descricao"].includes(caminho)) recalcularCusto(tipo, dono, acesso);
        renderizar();
      };
      let controle = controleDoCampo(def, acesso, aoGravar);
      const automatico = tipo === "habilidade" && def.caminho === "custo" && progressaoClasses.possuiPoderEstruturado(dono.detalhes);
      if (automatico) controle.readOnly = true;
      if (controle.classList && controle.classList.contains("assistente-com-lista")) {
        const interno = controle.querySelector("input, textarea");
        interno.addEventListener("input", () => acesso.escrever(def.caminho, interno.value));
        interno.addEventListener("change", () => { acesso.escrever(def.caminho, interno.value); aoGravar(def.caminho); });
      }
      const sortearCampo = botaoAcao("Sortear", () => {
        acesso.escrever(def.caminho, def.sorteio({ tema: nomeTema(), arquetipo: arquetipo(), risco: dono.risco }, Math.random, acesso.base));
        aoGravar(def.caminho);
      }, "assistente-sortear-campo");
      sortearCampo.title = `Sortear ${def.rotulo}`;
      sortearCampo.setAttribute("aria-label", `Sortear ${def.rotulo}`);
      return campo(def.rotulo, def.ajuda, controle, automatico ? null : sortearCampo);
    });
  }

  const CAMPOS_PRINCIPAIS = ["nome", "descricao", "custo"];
  // Guarda por item se os detalhes foram recolhidos, pois cada renderização recria o DOM.
  const detalhesRecolhidos = new WeakSet();
  function editorDeCampos(tipo, dono, acesso, resumo) {
    const principais = linhasDeCampos(tipo, dono, acesso, (c) => CAMPOS_PRINCIPAIS.includes(c));
    const detalhes = linhasDeCampos(tipo, dono, acesso, (c) => !CAMPOS_PRINCIPAIS.includes(c));
    const painel = el("details", { className: "assistente-detalhes", open: !detalhesRecolhidos.has(dono) },
      el("summary", { texto: tipo === "arma" ? "Detalhes da arma" : tipo === "ritual" ? "Detalhes do ritual" : "Detalhes da habilidade" }), detalhes);
    painel.addEventListener("toggle", () => {
      if (painel.open) detalhesRecolhidos.delete(dono);
      else detalhesRecolhidos.add(dono);
    });
    return [principais, resumo, painel];
  }

  function selecao(opcoes, valor, aoMudar) {
    const s = el("select");
    opcoes.forEach(([v, t]) => s.append(new Option(t, v)));
    s.value = String(valor);
    s.addEventListener("change", () => aoMudar(s.value));
    return s;
  }

  // ---------- Rascunho ----------
  const clonar = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  function iniciarRascunho() {
    const dados = obterDados();
    const num = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Number(v) || 2]));
    rascunho = {
      nome: dados.identificacao.nome, nivel: Number(dados.identificacao.nivel) || 1,
      classe: dados.identificacao.classe, subclasse: dados.identificacao.subclasse,
      atributos: num(dados.atributos), pericias: num(dados.pericias),
      habilidades: dados.habilidades.map((h) => ({ nome: h.nome, custo: h.custo, descricao: h.descricao, detalhes: clonar(h.detalhes), ativa: h.ativa, risco: h.detalhes?.riscoCusto || "nenhum", tipo: "dano" })),
      armas: clonar((dados.equipamentos && dados.equipamentos.armas) || []),
      rituais: clonar((dados.equipamentos && dados.equipamentos.rituais) || [])
    };
    rascunho.habilidades.forEach((h) => recalcularCusto("habilidade", h, acessoHabilidade(h)));
  }

  function limparRascunhoAssistente() {
    iniciarRascunho();
    const zerar = (obj) => Object.fromEntries(Object.keys(obj).map((k) => [k, 2]));
    Object.assign(rascunho, { nome: "", classe: "", subclasse: "", atributos: zerar(rascunho.atributos), pericias: zerar(rascunho.pericias), habilidades: [], armas: [], rituais: [] });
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
      botaoAcao("Importar dados da ficha", () => { limparRascunho(); iniciarRascunho(); renderizar(); }),
      botaoAcao("Limpar dados do assistente", () => { limparRascunho(); limparRascunhoAssistente(); tema = ""; renderizar(); }),
      el("label", { className: "assistente-opcao" }, el("input", { type: "checkbox", checked: preferencias.icones, onchange: (e) => { preferencias.icones = e.target.checked; salvarPreferencias(); atualizarSobreposicao(); } }), " Mostrar ícones “?” na ficha"),
      el("label", { className: "assistente-opcao" }, el("input", { type: "checkbox", checked: preferencias.destaques, onchange: (e) => { preferencias.destaques = e.target.checked; salvarPreferencias(); atualizarSobreposicao(); } }), " Destacar campos que faltam preencher"));
  }

  function passoIdentidade() {
    const nome = el("input", { type: "text", value: rascunho.nome, maxLength: 80, oninput: (e) => { rascunho.nome = e.target.value; } });
    return el("div", {},
      campo("Nome", "nome", nome, botaoAcao("Sortear", () => { rascunho.nome = D.sortearNome(nomeTema()); renderizar(); })),
      campo("Classe", "classe", el("input", { type: "text", value: rascunho.classe, maxLength: 80, oninput: (e) => { rascunho.classe = e.target.value; } })),
      campo("Subclasse", "subclasse", el("input", { type: "text", value: rascunho.subclasse, maxLength: 80, oninput: (e) => { rascunho.subclasse = e.target.value; } })),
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
    const testeRes = [d.resistencia?.atributo, d.resistencia?.pericia || d.resistencia?.teste].filter(Boolean).join(" + ");
    if (testeRes) partes.push(`Resistência: ${testeRes} ${d.resistencia.dificuldade}`);
    if (d.duracaoRodadas) partes.push(`${d.duracaoRodadas} rodada(s)`);
    if (d.duracao) partes.push(d.duracao);
    if (d.persistente) partes.push("Persistente");
    return partes.join(" · ") || "Sem números.";
  }

  function cartaoHabilidade(h, indice) {
    const avaliacao = h.detalhes ? D.aplicarRisco(h.detalhes, h.risco) : null;
    const risco = h.risco;
    const tipo = selecao(Object.entries(D.TIPOS_PODER).map(([k, v]) => [k, v.nome]), h.tipo, (v) => { h.tipo = v; });
    const riscoSel = selecao([["nenhum", "Sem risco"], ["moderado", "Risco moderado (−25% custo)"], ["alto", "Risco alto (−50% custo)"]], risco, (v) => {
      h.risco = v;
      const r = D.aplicarRisco(h.detalhes, v);
      recalcularCusto("habilidade", h, acessoHabilidade(h));
      h.consequencia = r.consequencia;
      if (v === "nenhum") h.consequencia = "";
      custoManual.delete(h);
      renderizar();
    });
    const tipoCusto = h.detalhes ? selecao([["ativo", "Ativa (custo automático)"], ["passivo", "Passiva (0 PD)"]],
      h.detalhes.tipoCusto || (/^\s*(?:0(?:\s*pd)?|passiv[ao])\s*$/i.test(h.custo) ? "passivo" : "ativo"), (v) => {
        h.detalhes.tipoCusto = v;
        recalcularCusto("habilidade", h, acessoHabilidade(h));
        renderizar();
      }) : null;
    const consequencia = h.consequencia && risco !== "nenhum" ? el("p", { className: "assistente-nota", texto: `Se falhar: ${h.consequencia}` }) : null;
    const resumo = avaliacao ? el("p", { className: "assistente-nota" },
      `${textoPoder(h.detalhes)}. Poder ${avaliacao.pontos} (${avaliacao.nivelRisco}) → custo base ${avaliacao.custoBase}`,
      avaliacao.partes.length ? ` [${avaliacao.partes.map((p) => `${p.rotulo} ${p.pontos}`).join(", ")}]` : "") : null;
    const acesso = acessoHabilidade(h);
    const corpo = h.detalhes ? editorDeCampos("habilidade", h, acesso, resumo)
      : [linhasDeCampos("habilidade", h, acesso, (c) => CAMPOS_PRINCIPAIS.includes(c)),
        el("p", { className: "assistente-nota", texto: "Esta habilidade não tem detalhes de poder (dados, bônus, resistência)." }),
        botaoAcao("Criar detalhes de poder", () => { h.detalhes = D.sortearPoder({ tipo: h.tipo, tema: nomeTema(), arquetipo: arquetipo() }).detalhes; Object.assign(h.detalhes, { nome: h.nome, descricao: h.descricao, custo: Number(h.custo) || 0 }); renderizar(); })];
    return el("section", { className: "assistente-cartao" },
      el("h3", { texto: `Habilidade ${indice + 1}` }),
      corpo,
      tipoCusto ? campo("Tipo de custo", "habilidade-custo", tipoCusto) : null,
      avaliacao ? campo("Aceitar risco", "habilidade-custo", riscoSel) : null,
      consequencia,
      el("div", { className: "assistente-linha-botoes" },
        campo("Tipo", "habilidades", tipo),
        botaoAcao("Sortear habilidade", () => {
          const novo = habilidadeDoPoder(D.sortearPoder({ tipo: h.tipo, tema: nomeTema(), arquetipo: arquetipo() }).detalhes);
          Object.assign(h, novo, { tipo: h.tipo });
          custoManual.delete(h);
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
    const resumoTexto = arma
      ? `${item.categoria || "Arma"} · ${item.pericia} · ${item.alcance} · ${item.dano.dados}${item.dano.bonus ? `+${item.dano.bonus}` : ""} ${item.dano.tipo}${item.propriedades.length ? ` · ${item.propriedades.join(", ")}` : ""}`
      : textoPoder(item);
    const resumo = el("p", { className: "assistente-nota", texto: resumoTexto });
    const sortearInteiro = () => {
      rascunho[tipo][indice] = arma
        ? D.sortearArma({ tema: nomeTema(), arquetipo: arquetipo() }).arma
        : D.sortearRitual({ tema: nomeTema(), arquetipo: arquetipo() }).ritual;
      renderizar();
    };
    return el("section", { className: "assistente-cartao" },
      el("h3", { texto: item.nome || (arma ? "Nova arma" : "Novo ritual") }),
      editorDeCampos(arma ? "arma" : "ritual", item, acessoItem(item), resumo),
      el("div", { className: "assistente-linha-botoes" },
        botaoAcao(arma ? "Sortear arma inteira" : "Sortear ritual inteiro", sortearInteiro),
        botaoAcao("Remover", () => { rascunho[tipo].splice(indice, 1); renderizar(); })));
  }

  function itemEmBranco(tipo) {
    return tipo === "armas"
      ? { nome: "", descricao: "", categoria: "", pericia: "", alcance: 1, dano: { dados: "", tipo: "", bonus: 0 }, propriedades: [], porcentagemRouboVida: 0, peso: 0, largura: 1, altura: 1 }
      : { nome: "", custo: 0, resistencia: null, descricao: "", isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
        tipoDados: "", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "",
        bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 } };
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
        botaoAcao(`Criar ${tipo === "armas" ? "arma" : "ritual"} sorteado`, () => { rascunho[tipo].push(sortearItem()); renderizar(); }),
        botaoAcao(`Criar ${tipo === "armas" ? "arma" : "ritual"} do meu jeito`, () => { rascunho[tipo].push(itemEmBranco(tipo)); renderizar(); }),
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
      el("p", { className: "assistente-nota", texto: "Ao aplicar, nome, classe, atributos, perícias, habilidades e equipamentos novos substituem/entram na ficha. Habilidades, armas e rituais da ficha são importados para o assistente e substituídos pelo resultado." }));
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
    salvarRascunho();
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
    if ([...rascunho.armas, ...rascunho.rituais].some((item) => !String(item.nome || "").trim())) throw new Error("dê um nome a todas as armas e rituais.");
    dados.equipamentos = { ...dados.equipamentos, armas: rascunho.armas, rituais: rascunho.rituais };
    await aplicarDados(dados);
    limparRascunho();
    atualizarSobreposicao();
  }

  function abrir() {
    iniciarRascunho();
    passo = 0;
    if (!restaurarRascunho()) tema = "";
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
    const um = (seletor, chave) => { const e = formulario.querySelector(seletor); if (e) lista.push({ e, chave }); };
    um(".nome-personagem", "nome");
    um(".metadado-nivel input", "nivel");
    um(".metadado-classe input", "classe");
    um(".metadado-subclasse input", "subclasse");
    um(".moldura-retrato", "retrato");
    formulario.querySelectorAll(".atributo").forEach((e) => lista.push({ e, chave: e.querySelector("input").name }));
    formulario.querySelectorAll(".pericia").forEach((e) => lista.push({ e, chave: `pericia:${e.querySelector("input").name}` }));
    um(".recurso-vida", "vida");
    um(".recurso-determinacao", "determinacao");
    um(".recurso-defesa", "defesa");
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
    icones.forEach(({ b, e }) => {
      const r = e.getBoundingClientRect();
      const visivel = preferencias.icones && !dialogo.open && r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
      b.hidden = !visivel;
      if (visivel) {
        const tamanho = b.offsetWidth || 18;
        b.style.left = `${Math.round(r.right - tamanho / 2 + 2)}px`;
        b.style.top = `${Math.round(r.height <= 80 ? r.top + r.height / 2 - tamanho / 2 : r.top + 2)}px`;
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
    icones = alvos().map(({ e, chave }) => {
      const nome = (D.ajudaDe(chave) || {}).titulo || chave;
      const b = el("button", { type: "button", className: "assistente-icone", texto: "?", title: `O que é ${nome}?`, "aria-label": `Explicar ${nome}`, hidden: true });
      b.addEventListener("click", () => abrirPopover(chave, b));
      camada.append(b);
      return { b, e };
    });
    atualizarSobreposicao();
  }

  montarIcones();
  ["resize", "scroll", "orientationchange"].forEach((n) => window.addEventListener(n, atualizarSobreposicao, true));
  ["input", "change", "click"].forEach((n) => formulario.addEventListener(n, atualizarSobreposicao));
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(atualizarSobreposicao).observe(formulario);
  new MutationObserver(atualizarSobreposicao).observe(formulario, { childList: true, subtree: true });

  return { abrir, atualizar: atualizarSobreposicao, remontar: montarIcones, limparRascunho };
}
