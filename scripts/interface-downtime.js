// Painel de downtime dentro do modo solo: resumo, ações (catálogo e livres), NPCs, missões e dados.
const interfaceDowntime = (() => {
  const sis = downtimeSistema;
  const dados = downtimeDados;

  const el = (tag, props = {}, ...filhos) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== false) n[k] = v;
    }
    n.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
    return n;
  };
  const opcoes = (lista) => lista.map(([valor, texto]) => el("option", { value: valor, textContent: texto }));
  const botao = (texto, aoClicar, extra = {}) => el("button", { type: "button", textContent: texto, onclick: aoClicar, ...extra });
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // ganchos: { raiz, obterSolo, atualizarSolo, testar(teste, dificuldade) -> {sucesso,texto}|null, passarHoras(h), aviso, baixar, lerArquivo }
  function criar(ganchos) {
    const { raiz, aviso } = ganchos;
    let catalogo = null;
    let estado = null;
    let personagemAtual = null;
    let aba = "resumo";
    let filtros = { categoria: "", tempo: "" };
    let complicacoes = true;
    const abas = [["resumo", "Resumo"], ["acoes", "Ações"], ["npcs", "NPCs"], ["missoes", "Missões"], ["calendario", "Calendário"], ["dados", "Dados"]];

    const nomesRecursos = () => catalogo.config.recursos;
    const executa = (fn) => {
      try { fn(); } catch (erro) { aviso(erro.message); }
    };
    const guardar = (novo) => { estado = novo; dados.salvarEstado(estado); desenhar(); };

    // Aplica no personagem do solo o PV/PD ganho pelas tarefas.
    const aplicarEfeitos = ({ pv, pd }) => {
      const solo = ganchos.obterSolo();
      const p = solo.personagem;
      if (!p || (!pv && !pd)) return;
      let novo = solo;
      const mudar = (recurso, ganho) => {
        if (!ganho) return;
        const max = p[`${recurso}Maxima`];
        novo = ganchos.ajustarRecurso(novo, recurso, ganho === "max" ? max : Math.min(max, novo.personagem[recurso] + ganho));
      };
      mudar("vida", pv);
      mudar("determinacao", pd);
      ganchos.atualizarSolo(novo);
    };

    const painel = () => ganchos.mundo?.() || null;
    const obterMundo = () => painel()?.obterMundo() || null;
    const mundoCtx = () => {
      const g = painel();
      if (!g) return undefined;
      return {
        rumor: () => { const t = g.rumor(); return t ? `Rumor colhido: ${t}` : "Ninguém tem nada novo a contar."; },
        sonhar: () => g.sonhar(),
        faccao: (efeito) => g.agirFaccao(efeito.acao)
      };
    };
    const contexto = () => ({ config: catalogo.config, eventos: catalogo.eventos, rng: Math.random, complicacoes, mundo: mundoCtx(),
      testar: (teste, tarefa) => ganchos.testar(teste, teste.dificuldade || catalogo.config.complexidades[tarefa.complexidade].dificuldade) });

    // Avança o relógio e leva o resultado para o diário do solo e para o relógio do mundo.
    const passar = (minutos) => executa(() => {
      const dia = (e) => Math.floor(e.relogioMin / sis.minutosDia);
      const r = sis.avancar(estado, minutos, contexto());
      const textos = r.ocorrencias.map((o) => o.texto);
      let novo = r.estado;
      let ataque = null;
      // Cada dia que fecha faz um teste de caos: pode trazer uma oportunidade (vira missão) ou um ataque (abre combate).
      for (let d = dia(estado) + 1; ganchos.eventoDia && d <= dia(novo) && d - dia(estado) <= 30; d += 1) {
        const ev = ganchos.eventoDia(d);
        textos.push(`Dia ${d}: ${ev.texto}`);
        if (ev.tipo === "oportunidade") novo = sis.criarMissao(novo, { titulo: ev.texto.replace(/\.$/, "").slice(0, 80), objetivo: ev.texto, complexidade: "simples", prazoDias: 5 }, catalogo.config);
        else if (ev.tipo.startsWith("ataque")) ataque = ataque || ev;
      }
      novo = sis.sincronizarMundo(novo, obterMundo());
      guardar(novo);
      ganchos.passarHoras(minutos / 60);
      aplicarEfeitos(r);
      if (textos.length) ganchos.registrar(textos.join(" "));
      aviso(textos.length ? textos.join(" ") : `Passaram ${sis.formatarTempo(minutos)}.`);
      if (ataque) ganchos.combate(ataque);
    });

    const rotuloExecutor = (id) => (id === "jogador" ? "Você" : (estado.npcs.find((n) => n.id === id)?.nome || id));

    // Resumo
    function desenharResumo() {
      const dia = Math.floor(estado.relogioMin / sis.minutosDia);
      const hora = Math.floor((estado.relogioMin % sis.minutosDia) / 60);
      const quantidade = el("input", { type: "number", min: 1, value: 1, id: "dt-qtd" });
      const unidade = el("select", { id: "dt-unidade" }, opcoes(Object.keys(catalogo.config.unidades).map((u) => [u, u])));
      unidade.value = "horas";
      const novoRecurso = el("input", { type: "text", placeholder: "Novo recurso (ex.: racao)", id: "dt-novo-recurso" });
      return el("div", {},
        el("p", { class: "solo-resultado", textContent: `Tempo de downtime: dia ${dia}, ${hora} h.` }),
        el("h3", { textContent: "Estoque (sem dinheiro)" }),
        el("ul", { class: "dt-lista" }, Object.entries(estado.estoque).map(([r, q]) => el("li", {},
          el("span", { textContent: `${nomesRecursos()[r] || r}: ${q}` }),
          botao("−", () => executa(() => guardar(sis.ajustarEstoque(estado, r, -1))), { ariaLabel: `Gastar ${r}` }),
          botao("+", () => executa(() => guardar(sis.ajustarEstoque(estado, r, 1))), { ariaLabel: `Adicionar ${r}` })))),
        el("div", { class: "solo-linha" }, novoRecurso, botao("Adicionar recurso", () => executa(() => {
          const id = dados.idSeguro(novoRecurso.value);
          if (!novoRecurso.value.trim()) throw new Error("Informe o nome do recurso.");
          guardar(sis.definirEstoque(estado, id, estado.estoque[id] || 0));
        }))),
        el("h3", { textContent: "Tarefas" }),
        el("ul", { class: "dt-lista", id: "dt-tarefas" }, estado.tarefas.filter((t) => ["andamento", "pausada"].includes(t.status)).map((t) => el("li", {},
          el("strong", { textContent: t.nome }),
          el("span", { textContent: ` — ${rotuloExecutor(t.executor)}${t.auxiliares.length ? ` + ${t.auxiliares.map(rotuloExecutor).join(", ")}` : ""} · etapa ${t.etapa}/${t.etapas} · restam ${sis.formatarTempo(t.minutosTotais - t.minutosGastos)} · ${t.status}` }),
          el("progress", { max: t.minutosTotais, value: t.minutosGastos }),
          t.status === "andamento" ? botao("Pausar", () => executa(() => guardar(sis.pausarTarefa(estado, t.id)))) : botao("Retomar", () => executa(() => guardar(sis.retomarTarefa(estado, t.id)))),
          botao("Cancelar", () => executa(() => guardar(sis.cancelarTarefa(estado, t.id))))))),
        estado.tarefas.some((t) => ["andamento", "pausada"].includes(t.status)) ? null : el("p", { textContent: "Nenhuma tarefa em andamento." }),
        el("div", { class: "solo-linha" }, el("label", { for: "dt-qtd", textContent: "Passar tempo" }), quantidade, unidade,
          botao("Avançar", () => passar(Number(quantidade.value) * catalogo.config.unidades[unidade.value]), { id: "dt-avancar" }),
          botao("Até a próxima conclusão", () => { const m = sis.proximaConclusao(estado); if (!m) aviso("Nenhuma tarefa em andamento."); else passar(m); })),
        el("label", {}, el("input", { type: "checkbox", checked: complicacoes, onchange: (e) => { complicacoes = e.target.checked; } }), " Complicações aleatórias"),
        el("h3", { textContent: "Registro" }),
        el("ul", { class: "dt-lista" }, estado.diario.slice(-8).reverse().map((d) => el("li", { textContent: `${sis.formatarTempo(d.min)} — ${d.texto}` }))));
    }

    // Ações
    const faixaTempo = (a) => {
      const m = sis.minutos(a.tempo || catalogo.config.complexidades[a.complexidade].tempo, catalogo.config.unidades);
      return m <= 60 ? "ate-1h" : m <= sis.minutosDia ? "ate-1d" : "mais";
    };
    const cabecalhoAcao = (a) => {
      const tempo = a.tempo || catalogo.config.complexidades[a.complexidade].tempo;
      return `${a.nome} · ${catalogo.config.complexidades[a.complexidade].nome} · ${sis.formatarTempo(sis.minutos(tempo, catalogo.config.unidades))} · ${sis.formatarCusto(a.custo, nomesRecursos())}${a.teste ? ` · ${cap(a.teste.pericia)} + ${cap(a.teste.atributo)}` : ""}`;
    };
    const parseCusto = (texto) => {
      const custo = {};
      for (const parte of String(texto || "").split(",").map((p) => p.trim()).filter(Boolean)) {
        const [r, q] = parte.split(/[:=]/).map((x) => x.trim());
        if (!r || !Number.isInteger(Number(q)) || Number(q) < 0) throw new Error(`Custo inválido: "${parte}". Use recurso:quantidade.`);
        custo[dados.idSeguro(r)] = Number(q);
      }
      return custo;
    };

    function desenharAcoes() {
      const cats = catalogo.config.categorias;
      const executor = el("select", { id: "dt-executor" }, opcoes([["jogador", "Eu"], ...estado.npcs.filter((n) => n.status === "disponivel").map((n) => [n.id, n.nome])]));
      const auxiliares = el("select", { id: "dt-auxiliares", multiple: true, size: 3 }, opcoes(estado.npcs.filter((n) => n.status === "disponivel").map((n) => [n.id, `${n.nome} (ajuda)`])));
      const iniciar = (acao, custoPago) => executa(() => {
        const aux = [...auxiliares.selectedOptions].map((o) => o.value).filter((id) => id !== executor.value);
        guardar(sis.iniciarTarefa(estado, acao, { executor: executor.value, auxiliares: aux, custoPago, rituaisLiberados: painel()?.rituaisLiberados() ?? true }, catalogo.config));
        aviso(`Iniciada: ${acao.nome}. Use "Passar tempo" no Resumo.`);
      });
      const lista = catalogo.acoes.filter((a) => (!filtros.categoria || a.categoria === filtros.categoria) && (!filtros.tempo || faixaTempo(a) === filtros.tempo));

      const f = { nome: el("input", { id: "dt-livre-nome", type: "text", placeholder: "O que o personagem vai fazer?", maxLength: 120 }),
        categoria: el("select", {}, opcoes(cats.map((c) => [c.id, c.nome]))), complexidade: el("select", {}, opcoes(Object.entries(catalogo.config.complexidades).map(([id, c]) => [id, c.nome]))),
        tempoValor: el("input", { type: "number", min: 1, placeholder: "Tempo (opcional)" }), tempoUnidade: el("select", {}, opcoes(Object.keys(catalogo.config.unidades).map((u) => [u, u]))),
        custo: el("input", { type: "text", placeholder: "Custo: racao:2, pecas:1" }),
        atributo: el("select", {}, opcoes([["", "Sem teste"], ...catalogo.config.atributos.map((a) => [a, cap(a)])])),
        pericia: el("select", {}, opcoes(catalogo.config.pericias.map((p) => [p, cap(p)]))), salvar: el("input", { type: "checkbox" }) };
      f.categoria.value = "livre";
      f.complexidade.value = "simples";
      const iniciarLivre = () => executa(() => {
        const tempo = f.tempoValor.value ? { valor: Number(f.tempoValor.value), unidade: f.tempoUnidade.value } : undefined;
        let acao = sis.acaoLivre({ nome: f.nome.value, categoria: f.categoria.value, complexidade: f.complexidade.value, tempo, custo: parseCusto(f.custo.value),
          teste: f.atributo.value ? { atributo: f.atributo.value, pericia: f.pericia.value } : undefined }, catalogo.config);
        if (f.salvar.checked) {
          const r = sis.salvarNoCatalogo(catalogo.acoes, acao, catalogo.config);
          catalogo = { ...catalogo, acoes: r.catalogo };
          acao = r.acao;
          dados.guardarAcaoLocal(acao);
        }
        iniciar(acao);
        f.nome.value = "";
      });

      return el("div", {},
        el("div", { class: "solo-linha" },
          el("label", { textContent: "Categoria" }), el("select", { id: "dt-filtro-categoria", onchange: (e) => { filtros.categoria = e.target.value; desenhar(); } }, opcoes([["", "Todas"], ...cats.map((c) => [c.id, c.nome])])),
          el("label", { textContent: "Tempo" }), el("select", { id: "dt-filtro-tempo", onchange: (e) => { filtros.tempo = e.target.value; desenhar(); } }, opcoes([["", "Qualquer"], ["ate-1h", "Até 1 hora"], ["ate-1d", "Até 1 dia"], ["mais", "Mais de 1 dia"]]))),
        el("div", { class: "solo-linha" }, el("label", { textContent: "Quem faz" }), executor, el("label", { textContent: "Ajudantes" }), auxiliares),
        el("ul", { class: "dt-lista", id: "dt-acoes" }, lista.map((a) => el("li", {}, el("span", { textContent: cabecalhoAcao(a) }),
          a.efeito?.texto ? el("small", { textContent: ` — ${a.efeito.texto}` }) : null, botao("Iniciar", () => iniciar(a), { class: "dt-iniciar" })))),
        lista.length ? null : el("p", { textContent: "Nenhuma ação neste filtro." }),
        el("h3", { textContent: "Ação livre" }),
        el("div", { class: "dt-form" }, f.nome, el("label", { textContent: "Categoria" }), f.categoria, el("label", { textContent: "Complexidade" }), f.complexidade,
          f.tempoValor, f.tempoUnidade, f.custo, el("label", { textContent: "Atributo" }), f.atributo, el("label", { textContent: "Perícia" }), f.pericia,
          el("label", {}, f.salvar, " Salvar no catálogo"), botao("Iniciar ação livre", iniciarLivre, { id: "dt-iniciar-livre", class: "principal" })));
    }

    // NPCs do mundo vivo que ainda não estão no grupo podem ser recrutados.
    function desenharRecrutaDoMundo() {
      const mundo = obterMundo();
      const candidatos = (mundo?.npcs || []).filter((n) => n.vivo && n.papel !== "Criança" && !estado.npcs.some((x) => x.mundoId === n.id));
      if (!candidatos.length) return null;
      const escolha = el("select", { id: "dt-mundo-npc" }, opcoes(candidatos.map((n) => [n.id, `${n.nome} (${n.papel})`])));
      return el("div", {}, el("h3", { textContent: "Recrutar alguém do mundo" }),
        el("div", { class: "solo-linha" }, escolha, botao("Recrutar do mundo", () => executa(() => {
          const n = candidatos.find((x) => x.id === escolha.value);
          guardar(sis.recrutarNpc(estado, { nome: n.nome, funcao: n.papel, mundoId: n.id, lealdade: 3 }));
        }), { id: "dt-mundo-recrutar" })));
    }

    // NPCs
    function desenharNpcs() {
      const tipo = el("select", { id: "dt-tipo-interacao" }, opcoes(catalogo.config.interacoes.map((i) => [i.id, `${i.nome} (${sis.formatarTempo(sis.minutos(i.tempo, catalogo.config.unidades))})`])));
      const f = { nome: el("input", { id: "dt-npc-nome", type: "text", placeholder: "Nome" }), funcao: el("input", { type: "text", placeholder: "Função" }),
        esp: el("input", { type: "text", placeholder: "Especialidades (perícias, vírgula)" }), racao: el("input", { type: "number", min: 0, value: 1 }) };
      return el("div", {},
        el("div", { class: "solo-linha" }, el("label", { textContent: "Interação" }), tipo,
          botao("Recrutar (ver ações)", () => { aba = "acoes"; filtros = { categoria: "recrutamento", tempo: "" }; desenhar(); })),
        el("ul", { class: "dt-lista", id: "dt-npcs" }, estado.npcs.map((n) => el("li", {},
          el("strong", { textContent: n.nome }), el("span", { textContent: ` — ${n.funcao}${n.especialidades.length ? ` (${n.especialidades.join(", ")})` : ""} · lealdade ${n.lealdade}/10 · manutenção ${n.manutencao.racao} ração/${n.manutencao.periodo === "semanas" ? "semana" : "dia"}` }),
          el("select", { ariaLabel: `Status de ${n.nome}`, onchange: (e) => executa(() => guardar(sis.editarNpc(estado, n.id, { status: e.target.value }))) }, opcoes(sis.statusNpc.map((s) => [s, cap(s)]))),
          botao("Interagir", () => executa(() => {
            const r = sis.interagir(estado, n.id, tipo.value, { ...contexto(), testar: (teste) => ganchos.testar(teste, teste.dificuldade) });
            guardar(r.estado);
            ganchos.passarHoras(sis.minutos(catalogo.config.interacoes.find((i) => i.id === tipo.value).tempo, catalogo.config.unidades) / 60);
            aplicarEfeitos(r);
            ganchos.registrar(r.ocorrencias.map((o) => o.texto).join(" "));
            aviso(r.texto);
          })),
          botao("Remover", () => executa(() => guardar(sis.removerNpc(estado, n.id))))))),
        estado.npcs.length ? null : el("p", { textContent: "Nenhum NPC recrutado." }),
        desenharRecrutaDoMundo(),
        el("h3", { textContent: "Adicionar NPC" }),
        el("div", { class: "dt-form" }, f.nome, f.funcao, f.esp, el("label", { textContent: "Ração por dia" }), f.racao,
          botao("Adicionar NPC", () => executa(() => {
            guardar(sis.recrutarNpc(estado, { nome: f.nome.value, funcao: f.funcao.value || "Ajudante", especialidades: f.esp.value.split(",").map((s) => s.trim()).filter(Boolean),
              manutencao: { racao: Number(f.racao.value), periodo: "dias" } }));
          }), { id: "dt-npc-adicionar" })));
    }

    // Missões
    function desenharMissoes() {
      const executor = el("select", { id: "dt-delegar" }, opcoes(estado.npcs.filter((n) => n.status === "disponivel").map((n) => [n.id, n.nome])));
      const f = { titulo: el("input", { id: "dt-missao-titulo", type: "text", placeholder: "Título" }), objetivo: el("input", { type: "text", placeholder: "Objetivo" }),
        complexidade: el("select", {}, opcoes(Object.entries(catalogo.config.complexidades).map(([id, c]) => [id, c.nome]))), custo: el("input", { type: "text", placeholder: "Custo: racao:1" }),
        prazo: el("input", { type: "number", min: 1, placeholder: "Prazo (dias)" }) };
      const secao = (titulo, status, acoes) => {
        const lista = estado.missoes.filter((m) => status.includes(m.status));
        return el("div", {}, el("h3", { textContent: titulo }), lista.length ? el("ul", { class: "dt-lista" }, lista.map((m) => el("li", {},
          el("strong", { textContent: m.titulo }),
          el("span", { textContent: ` — ${m.origem?.tipo === "npc" ? `de ${rotuloExecutor(m.origem.id)} · ` : ""}${catalogo.config.complexidades[m.complexidade].nome} · custo ${sis.formatarCusto(m.custo, nomesRecursos())}${m.prazoMin != null ? ` · prazo em ${sis.formatarTempo(Math.max(0, m.prazoMin - estado.relogioMin))}` : ""}${m.delegadaA ? ` · com ${rotuloExecutor(m.delegadaA)}` : ""}` }),
          el("small", { textContent: ` ${m.objetivo} Recompensa: ${sis.formatarCusto(m.recompensas?.recursos, nomesRecursos())}${m.recompensas?.lealdade ? `, lealdade +${m.recompensas.lealdade}` : ""}. Se falhar: ${m.consequencia?.texto || "nada"}` }),
          acoes(m)))) : el("p", { textContent: "Nenhuma." }));
      };
      const A = (txt, fn) => botao(txt, () => executa(() => fn()));
      return el("div", {},
        el("div", { class: "solo-linha" }, el("label", { textContent: "Delegar para" }), executor),
        secao("Quadro (ofertas)", ["oferecida"], (m) => [A("Aceitar", () => guardar(sis.aceitarMissao(estado, m.id, catalogo.config))), A("Delegar", () => guardar(sis.delegarMissao(estado, m.id, executor.value, catalogo.config))), A("Recusar", () => guardar(sis.recusarMissao(estado, m.id)))]),
        secao("Ativas", ["aceita", "delegada", "pausada"], (m) => [m.status === "pausada" ? A("Retomar", () => guardar(sis.retomarMissao(estado, m.id))) : A("Pausar", () => guardar(sis.pausarMissao(estado, m.id))),
          A("Concluir", () => { const r = sis.concluirMissao(estado, m.id); guardar(r.estado); aplicarEfeitos(r); }), A("Recusar", () => guardar(sis.recusarMissao(estado, m.id)))]),
        secao("Encerradas", ["concluida", "falhou", "recusada", "expirada"], (m) => [el("em", { textContent: ` (${m.status})` })]),
        el("h3", { textContent: "Nova missão" }),
        el("div", { class: "dt-form" }, f.titulo, f.objetivo, f.complexidade, f.custo, f.prazo,
          botao("Criar missão", () => executa(() => {
            guardar(sis.criarMissao(estado, { titulo: f.titulo.value, objetivo: f.objetivo.value, complexidade: f.complexidade.value, custo: parseCusto(f.custo.value), prazoDias: f.prazo.value ? Number(f.prazo.value) : 0 }, catalogo.config));
          }), { id: "dt-missao-criar" })));
    }

    // Calendário: prazos, conclusões e manutenção em ordem de tempo
    function desenharCalendario() {
      const cal = calendarioDowntime.montar(estado);
      const grupos = calendarioDowntime.porDia(cal);
      const rotulos = { prazo: "Prazo", tarefa: "Conclusão", manutencao: "Manutenção" };
      return el("div", { id: "dt-calendario" },
        el("p", { class: "solo-resultado", textContent: `Hoje: dia ${cal.agora.dia}, ${cal.agora.hora} h.` }),
        grupos.length ? grupos.map((g) => el("div", {}, el("h3", { textContent: g.dia === cal.agora.dia ? `Dia ${g.dia} (hoje)` : `Dia ${g.dia} (em ${g.dia - cal.agora.dia} dia(s))` }),
          el("ul", { class: "dt-lista" }, g.itens.map((i) => el("li", { class: i.urgente ? "dt-urgente" : "" },
            el("strong", { textContent: `${String(i.hora).padStart(2, "0")} h · ${rotulos[i.tipo]}: ` }),
            el("span", { textContent: `${i.titulo} (em ${sis.formatarTempo(i.restaMin || 1)})${i.urgente ? " — urgente" : ""}${i.consequencia ? `. Se falhar: ${i.consequencia}` : ""}` })))))) : el("p", { textContent: "Nada marcado: sem prazos, tarefas em andamento ou manutenção." }),
        cal.semData.length ? el("div", {}, el("h3", { textContent: "Pausadas (sem data)" }),
          el("ul", { class: "dt-lista" }, cal.semData.map((i) => el("li", { textContent: `${i.titulo}: restam ${sis.formatarTempo(i.restaMin)}` })))) : null);
    }

    // Dados
    function desenharDados() {
      const arquivo = el("input", { type: "file", accept: "application/json", id: "dt-importar" });
      const id = dados.idSeguro(estado.personagem);
      return el("div", {},
        el("p", { textContent: `Estado salvo neste navegador e em rpg/downtime/estado/${id}.json (quando salvo no repositório). Os catálogos ficam em rpg/downtime/*.json e podem ser editados direto.` }),
        el("div", { class: "solo-linha" },
          botao("Exportar estado", () => ganchos.baixar(`downtime-${id}.json`, "application/json", JSON.stringify(estado, null, 2))),
          botao("Exportar catálogo de ações", () => ganchos.baixar("acoes.json", "application/json", JSON.stringify({ versao: 1, acoes: catalogo.acoes }, null, 2))),
          botao("Salvar estado no repositório", async () => { try { await dados.salvarNoRepositorio(`downtime/estado/${id}.json`, estado, `Downtime: estado de ${id}`); aviso("Estado salvo no repositório."); } catch (erro) { aviso(erro.message); } }),
          botao("Salvar ações no repositório", async () => { try { await dados.salvarNoRepositorio("downtime/acoes.json", { versao: 1, acoes: catalogo.acoes }, "Downtime: catálogo de ações"); aviso("Catálogo salvo no repositório."); } catch (erro) { aviso(erro.message); } })),
        el("div", { class: "solo-linha" }, el("label", { for: "dt-importar", textContent: "Importar estado" }), arquivo,
          botao("Carregar arquivo", async () => {
            const f = arquivo.files[0];
            if (!f) return aviso("Escolha um arquivo.");
            try { guardar(sis.validarEstado({ ...JSON.parse(await f.text()), personagem: estado.personagem })); aviso("Estado importado."); } catch (erro) { aviso(`Arquivo inválido: ${erro.message}`); }
          })),
        botao("Zerar downtime deste personagem", () => { if (confirm("Apagar o estado de downtime deste personagem?")) guardar(sis.novoEstado(estado.personagem, catalogo.config)); }));
    }

    function desenhar() {
      if (!catalogo || !estado) return;
      const conteudo = { resumo: desenharResumo, acoes: desenharAcoes, npcs: desenharNpcs, missoes: desenharMissoes, calendario: desenharCalendario, dados: desenharDados }[aba]();
      raiz.replaceChildren(
        el("div", { class: "dt-abas", role: "tablist" }, abas.map(([id, nome]) => el("button", { type: "button", role: "tab", ariaSelected: String(id === aba), class: id === aba ? "dt-aba ativa" : "dt-aba", textContent: nome, id: `dt-aba-${id}`,
          onclick: () => { aba = id; desenhar(); } }))),
        conteudo);
      const f = { categoria: raiz.querySelector("#dt-filtro-categoria"), tempo: raiz.querySelector("#dt-filtro-tempo") };
      if (f.categoria) f.categoria.value = filtros.categoria;
      if (f.tempo) f.tempo.value = filtros.tempo;
    }

    // Chamado quando o personagem do solo muda: cada personagem tem o seu estado.
    async function aoMudarPersonagem() {
      const p = ganchos.obterSolo().personagem;
      const chave = p ? p.fonte || p.nome : null;
      if (chave === personagemAtual) return;
      personagemAtual = chave;
      if (!chave) { estado = null; raiz.replaceChildren(el("p", { textContent: "Escolha uma ficha para usar o downtime." })); return; }
      try {
        catalogo = catalogo || await dados.carregarCatalogo();
        estado = sis.sincronizarMundo(await dados.carregarEstado(chave, catalogo.config, sis), obterMundo());
        desenhar();
      } catch (erro) { raiz.replaceChildren(el("p", { textContent: `Downtime indisponível: ${erro.message}` })); }
    }

    return { aoMudarPersonagem };
  }

  return { criar };
})();
