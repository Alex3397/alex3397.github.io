(() => {
  const $ = (id) => document.getElementById(id);
  const idsTabelas = ["eventos", "locais", "npcs", "reviravoltas", "ganchos", "clima", "tesouros", "perigos", "rumores",
    "sonhos", "comportamento-criaturas", "nhps", "nomes", "assimilacao-gatilhos"];
  const nomesListas = { fios: "Fios da trama", npcs: "NPCs", locais: "Locais" };
  const tabelas = new Map();
  const fontes = new Map();
  let estado = carregar();

  function aviso(texto) { $("status-solo").textContent = texto; }

  function carregar() {
    try {
      const salvo = localStorage.getItem(solo.chave);
      return salvo ? solo.validar(JSON.parse(salvo)) : solo.novoEstado();
    } catch {
      return solo.novoEstado();
    }
  }

  function salvar() {
    try { localStorage.setItem(solo.chave, JSON.stringify(estado)); }
    catch { aviso("Não foi possível salvar neste navegador."); }
  }

  function atualizar(novo) {
    estado = novo;
    salvar();
    desenhar();
  }

  function adicionarFonte(id, dados, tipo) {
    const nome = dados?.identificacao?.nome;
    if (typeof nome === "string" && nome.trim() && !fontes.has(id)) fontes.set(id, { id, nome, dados, tipo });
  }

  async function carregarFichas() {
    try {
      for (const ficha of await armazenamentoFichas.listar()) {
        adicionarFonte(`local:${ficha.id}`, await armazenamentoFichas.ler(ficha.id), ficha.npc ? "NPC" : "Personagem");
      }
      if ("caches" in window) {
        const meta = await caches.open("fichas-meta-v1");
        const resposta = await meta.match(new URL("../snapshot-fichas", location.href).href);
        const snapshot = resposta ? await resposta.json() : null;
        if (Array.isArray(snapshot?.tree) && typeof snapshot.cache === "string") {
          const cache = await caches.open(snapshot.cache);
          for (const item of snapshot.tree) {
            if (item.type !== "blob" || !/^rpg\/(personagens|npcs)\/ficha-[a-z0-9-]+\.json$/i.test(item.path)) continue;
            const npc = item.path.startsWith("rpg/npcs/");
            const arquivo = item.path.split("/").pop();
            if (fontes.has(`local:remoto:${npc ? "npc:" : ""}${arquivo}`)) continue;
            const salvo = await cache.match(`https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/${item.path}`);
            if (salvo) adicionarFonte(`snapshot:${item.path}`, await salvo.json(), npc ? "NPC" : "Personagem");
          }
        }
      }
    } catch (erro) {
      aviso(`Não foi possível ler todas as fichas: ${erro.message}`);
    }
    const atual = estado.personagem?.fonte || "";
    $("ficha").replaceChildren(new Option("Nenhum (sem ficha)", ""), ...[...fontes.values()]
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((f) => new Option(`${f.nome} · ${f.tipo}`, f.id, false, f.id === atual)));
    if (atual && !fontes.has(atual)) $("ficha").append(new Option(`${estado.personagem.nome} (ficha indisponível)`, atual, false, true));
    desenharPericias();
  }

  function desenharPericias() {
    const fonte = fontes.get(estado.personagem?.fonte);
    const select = $("pericia");
    const anterior = select.value;
    const pericias = fonte ? Object.keys(simulacaoCombate.perfil(fonte).pericias).sort((a, b) => a.localeCompare(b, "pt-BR")) : [];
    select.replaceChildren(...pericias.map((p) => new Option(p.charAt(0).toUpperCase() + p.slice(1), p)));
    if (pericias.includes(anterior)) select.value = anterior;
    select.disabled = $("testar").disabled = !fonte;
  }

  function desenhar() {
    const p = estado.personagem;
    $("resumo-personagem").textContent = p ? `${p.nome} · nível ${p.nivel}` : "Nenhum personagem escolhido.";
    $("recursos").hidden = !p;
    if (p) {
      $("vida").max = p.vidaMaxima;
      $("vida").value = p.vida;
      $("determinacao").max = p.determinacaoMaxima;
      $("determinacao").value = p.determinacao;
      $("vida").labels[0].textContent = `PV (máx. ${p.vidaMaxima})`;
      $("determinacao").labels[0].textContent = `PD (máx. ${p.determinacaoMaxima})`;
    }
    $("titulo").value = estado.titulo;
    $("objetivo").value = estado.objetivo;
    $("cena").textContent = estado.cena;
    $("caos").textContent = estado.caos;
    const diario = $("diario");
    diario.replaceChildren(...estado.entradas.map((e) => {
      const li = document.createElement("li");
      const forte = document.createElement("strong");
      forte.textContent = `Cena ${e.cena} · ${e.tipo}: `;
      li.append(forte, e.texto);
      return li;
    }));
    diario.lastElementChild?.scrollIntoView({ block: "nearest" });
    const area = $("rastreadores");
    area.replaceChildren(...Object.keys(nomesListas).map((lista) => {
      const bloco = document.createElement("div");
      const titulo = document.createElement("h3");
      titulo.textContent = nomesListas[lista];
      const ul = document.createElement("ul");
      estado[lista].forEach((item, indice) => {
        const li = document.createElement("li");
        const remover = document.createElement("button");
        remover.type = "button";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover ${item}`);
        remover.addEventListener("click", () => atualizar(solo.removerItem(estado, lista, indice)));
        li.append(item, " ", remover);
        ul.append(li);
      });
      const campo = document.createElement("input");
      campo.maxLength = 120;
      campo.setAttribute("aria-label", `Adicionar a ${nomesListas[lista]}`);
      const adicionar = document.createElement("button");
      adicionar.type = "button";
      adicionar.textContent = "Adicionar";
      adicionar.addEventListener("click", () => atualizar(solo.adicionarItem(estado, lista, campo.value)));
      campo.addEventListener("keydown", (e) => { if (e.key === "Enter") adicionar.click(); });
      bloco.append(titulo, ul, campo, adicionar);
      return bloco;
    }));
  }

  function baixar(nome, tipo, conteudo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function carregarTabelas() {
    const resultados = await Promise.allSettled(idsTabelas.map(async (id) => {
      const resposta = await fetch(`solo/tabelas/${id}.json`);
      if (!resposta.ok) throw new Error(id);
      tabelas.set(id, await resposta.json());
    }));
    const falhas = resultados.filter((r) => r.status === "rejected").length;
    if (falhas) aviso(`${falhas} tabela(s) não puderam ser carregadas.`);
    const select = $("tabela");
    select.replaceChildren(...idsTabelas.filter((id) => tabelas.has(id)).map((id) => new Option(tabelas.get(id).nome, id)));
    mostrarUso();
  }

  function mostrarUso() {
    $("uso-tabela").textContent = tabelas.get($("tabela").value)?.uso || "";
  }

  function iniciar() {
    $("chance").replaceChildren(...Object.entries(solo.chances).map(([id, c]) => new Option(c.nome, id, false, id === "cinquenta")));
    desenhar();
    $("titulo").addEventListener("change", (e) => atualizar({ ...estado, titulo: e.target.value.trim() }));
    $("objetivo").addEventListener("change", (e) => atualizar({ ...estado, objetivo: e.target.value.trim() }));
    $("tabela").addEventListener("change", mostrarUso);

    $("ficha").addEventListener("change", (e) => {
      const fonte = fontes.get(e.target.value);
      if (e.target.value && !fonte) return;
      atualizar(solo.definirPersonagem(estado, fonte ? solo.resumoPersonagem(fonte.id, fonte.dados) : null));
      desenharPericias();
    });
    for (const recurso of ["vida", "determinacao"]) {
      $(recurso).addEventListener("change", (e) => atualizar(solo.ajustarRecurso(estado, recurso, e.target.value)));
    }
    $("testar").addEventListener("click", () => {
      const fonte = fontes.get(estado.personagem?.fonte);
      const pericia = $("pericia").value;
      if (!fonte || !pericia) return aviso("Escolha uma ficha e uma perícia.");
      const atributo = $("atributo").value;
      try {
        const resolucao = simulacaoCombate.resolver(fonte, { tipo: "Teste", atributo, pericia, dano: "", bonusDano: 0,
          cura: "", bonusCura: 0, ataque: true });
        const rotulo = `${$("pericia").selectedOptions[0].textContent}${atributo ? ` + ${$("atributo").selectedOptions[0].textContent}` : ""}`;
        const texto = solo.textoTeste(resolucao, rotulo, Number($("dificuldade").value));
        $("resultado-teste").textContent = texto;
        atualizar(solo.registrar(estado, "teste", texto));
      } catch (erro) {
        aviso(`Não foi possível rolar o teste: ${erro.message}`);
      }
    });

    $("perguntar").addEventListener("click", () => {
      const r = solo.oraculo($("chance").value);
      const pergunta = $("pergunta").value.trim();
      const texto = `${pergunta ? `${pergunta} ` : ""}→ ${r.texto} (d20 ${r.d20}, d6 ${r.d6}; ${solo.chances[r.chance].nome})`;
      $("resposta-oraculo").textContent = r.texto;
      $("pergunta").value = "";
      atualizar(solo.registrar(estado, "oraculo", texto));
    });

    $("rolar-tabela").addEventListener("click", () => {
      const tabela = tabelas.get($("tabela").value);
      if (!tabela) return aviso("Tabela indisponível.");
      const r = solo.rolarTabela(tabela);
      $("resultado-tabela").textContent = r.texto;
      atualizar(solo.registrar(estado, "tabela", `${r.nome} → ${r.texto}`));
    });

    $("rolar-dados").addEventListener("click", () => {
      const lados = Number($("lados").value);
      const quantidade = Math.max(1, Math.min(20, Number($("quantidade").value) || 1));
      const valores = Array.from({ length: quantidade }, () => Math.floor(Math.random() * lados) + 1);
      const texto = `${quantidade}d${lados}: ${valores.join(", ")} (soma ${valores.reduce((a, b) => a + b, 0)})`;
      $("resultado-dados").textContent = texto;
      atualizar(solo.registrar(estado, "teste", texto));
    });

    $("testar-caos").addEventListener("click", () => {
      const r = solo.testarCaos(estado.caos);
      atualizar(solo.registrar(estado, "caos", `d10 ${r.d10} contra Fator ${estado.caos}: ${r.texto}.`));
      aviso(r.texto);
    });
    $("controle-sim").addEventListener("click", () => atualizar(solo.encerrarCena(estado, true)));
    $("controle-nao").addEventListener("click", () => atualizar(solo.encerrarCena(estado, false)));

    $("anotar").addEventListener("click", () => {
      atualizar(solo.registrar(estado, "nota", $("nota").value));
      $("nota").value = "";
    });
    $("nota").addEventListener("keydown", (e) => { if (e.key === "Enter") $("anotar").click(); });

    $("exportar-md").addEventListener("click", () => baixar("diario-solo.md", "text/markdown", solo.paraMarkdown(estado)));
    $("exportar-json").addEventListener("click", () => baixar("diario-solo.json", "application/json", JSON.stringify(estado, null, 2)));
    $("importar").addEventListener("change", async (e) => {
      const arquivo = e.target.files[0];
      e.target.value = "";
      if (!arquivo || arquivo.size > 2_000_000) return aviso("Arquivo inválido ou grande demais.");
      try {
        atualizar(solo.validar(JSON.parse(await arquivo.text())));
        aviso("Aventura importada.");
      } catch {
        aviso("O arquivo não é um diário solo válido.");
      }
    });
    $("nova").addEventListener("click", () => {
      if (confirm("Apagar a aventura atual? Exporte antes se quiser guardá-la.")) atualizar(solo.novoEstado());
    });
    carregarTabelas();
    carregarFichas();
  }

  iniciar();
})();
