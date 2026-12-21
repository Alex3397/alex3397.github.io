const interfaceMundoSolo = (() => {
  const chave = "solo-mundo-v1";

  function ligar({ $, tabelas, caos, registrar, aviso, baixar, aoMudar = () => {}, aoEncontrar = async () => {}, aoExplorar = async () => {} }) {
    let mundo = null;
    try {
      const salvo = localStorage.getItem(chave);
      if (salvo) mundo = mundoSolo.importar(salvo);
    } catch { mundo = null; }

    const botoes = ["mundo-1", "mundo-7", "mundo-30", "mundo-exportar", "mundo-sonhar"];
    const contexto = () => ({ geradores: geradoresSolo, tabelas });

    function desenhar() {
      for (const id of botoes) $(id).disabled = !mundo;
      const conhecidas = mundo?.monista ? mundo.nhps.filter((n) => n.descoberta) : [];
      opcoesSelect.atualizar($("mundo-nhp"), [...conhecidas.map((n) => new Option(n.nome, n.id))]);
      for (const id of ["mundo-nhp", "mundo-impedir", "mundo-apoiar"]) $(id).disabled = !conhecidas.length;
      const faccoes = mundo ? mundo.faccoes.filter((f) => f.ativa) : [];
      opcoesSelect.atualizar($("mundo-faccao"), [...faccoes.map((f) => new Option(`${f.nome} (${mundo.reputacao?.[f.id] || 0})`, f.id))]);
      for (const id of ["mundo-faccao", "mundo-ajudar", "mundo-prejudicar"]) $(id).disabled = !faccoes.length;
      const livres = mundo ? mundo.npcs.filter((n) => n.vivo && !n.encontrado && n.papel !== "Criança") : [];
      opcoesSelect.atualizar($("mundo-npc"), [...livres.map((n) => new Option(`${n.nome} (${n.papel})`, n.id))]);
      for (const id of ["mundo-npc", "mundo-encontrar"]) $(id).disabled = !livres.length;
      const ruinas = mundo ? mundo.localidades.filter((l) => l.estado === "em ruínas" && !l.explorada) : [];
      opcoesSelect.atualizar($("mundo-ruina"), [...ruinas.map((l) => new Option(l.nome, l.id))]);
      for (const id of ["mundo-ruina", "mundo-explorar"]) $(id).disabled = !ruinas.length;
      aoMudar();
      if (!mundo) { $("mundo-resumo").textContent = "Nenhum mundo criado."; return; }
      const r = mundoSolo.resumo(mundo);
      const c = r.localidades;
      $("mundo-resumo").textContent = `${r.texto} (${r.dataUniversal.texto}). Localidades: ${c["florescendo"]} florescendo, ${c["estável"]} estáveis, ${c["em crise"]} em crise, ${c["em ruínas"]} em ruínas. NHPs: ${r.nhps}. NPCs vivos: ${r.npcsVivos}. Facções ativas: ${r.faccoesAtivas}. ${r.monista ? "O MONISTA-1 já se criou: rituais liberados." : `Faltam ${r.diasParaMonista} dia(s) para o MONISTA-1 se criar; antes disso não há rituais.`}`;
    }

    function guardar() {
      try { localStorage.setItem(chave, mundoSolo.exportar(mundo)); } catch { aviso("Não foi possível salvar o mundo neste navegador."); }
    }

    $("mundo-criar").addEventListener("click", () => {
      if (mundo && !confirm("Já existe um mundo. Criar outro substitui o atual.")) return;
      try {
        mundo = mundoSolo.novoMundo({ semente: Math.floor(Math.random() * 2 ** 32), ...contexto() });
        guardar();
        desenhar();
        registrar([{ tipo: "nota", texto: `Um novo mundo começa: ${mundoSolo.textoRelogio(mundo.dia)}.` }]);
      } catch (erro) { aviso(`Não foi possível criar o mundo: ${erro.message}`); }
    });

    for (const [id, dias] of [["mundo-1", 1], ["mundo-7", 7], ["mundo-30", 30]]) {
      $(id).addEventListener("click", () => {
        try {
          const r = mundoSolo.avancar(mundo, dias, { caos: caos(), ...contexto() });
          mundo = r.mundo;
          guardar();
          desenhar();
          registrar(mundoSolo.paraDiario(r.eventos));
          aviso(`${dias} dia(s) se passaram. ${r.eventos.length ? `${r.eventos.length} acontecimento(s) no diário.` : "Nada de notável aconteceu."}`);
        } catch (erro) { aviso(`Não foi possível avançar o mundo: ${erro.message}`); }
      });
    }

    // Descansos e viagens passam horas; ao fechar um dia o mundo age e o diário recebe o resultado.
    function passarHoras(horas) {
      if (!mundo) return;
      try {
        const r = mundoSolo.passarHoras(mundo, horas, { caos: caos(), ...contexto() });
        mundo = r.mundo;
        guardar();
        desenhar();
        if (r.eventos.length) registrar(mundoSolo.paraDiario(r.eventos));
      } catch (erro) { aviso(`Não foi possível avançar o mundo: ${erro.message}`); }
    }

    // Devolve o texto do sonho e já grava as visões no diário.
    function sonhar() {
      const sonho = mundoSolo.sonhar(mundo, { tabelas });
      registrar([{ tipo: "sonho", texto: `Sonho do dia ${sonho.dia}: ${sonho.camada} Símbolo: ${sonho.simbolo} Guardião: ${sonho.guardiao}` }, ...sonho.visoes.map((v) => ({ tipo: "sonho", texto: v.texto }))]);
      return "Você sonhou; as visões estão no diário.";
    }
    $("mundo-sonhar").addEventListener("click", () => {
      try { aviso(sonhar()); } catch (erro) { aviso(`Não foi possível sonhar: ${erro.message}`); }
    });

    function agirFaccao(acao) {
      mundo = mundoSolo.agirFaccao(mundo, $("mundo-faccao").value, acao);
      guardar();
      desenhar();
      const texto = mundo.historico.at(-1).texto;
      registrar([{ tipo: "nota", texto }]);
      return texto;
    }

    // Um acontecimento recente do mundo, para os rumores colhidos no downtime.
    function rumor(rng = Math.random) {
      const lista = (mundo?.historico || []).slice(-10);
      return lista.length ? lista[Math.floor(rng() * lista.length)].texto : "";
    }

    for (const [id, acao] of [["mundo-impedir", "impedir"], ["mundo-apoiar", "apoiar"]]) {
      $(id).addEventListener("click", () => {
        try {
          mundo = mundoSolo.intervir(mundo, $("mundo-nhp").value, acao);
          guardar();
          desenhar();
          registrar([{ tipo: "nota", texto: mundo.historico.at(-1).texto }]);
        } catch (erro) { aviso(erro.message); }
      });
    }

    for (const [id, acao] of [["mundo-ajudar", "ajudar"], ["mundo-prejudicar", "prejudicar"]]) {
      $(id).addEventListener("click", () => {
        try {
          mundo = mundoSolo.agirFaccao(mundo, $("mundo-faccao").value, acao);
          guardar();
          desenhar();
          registrar([{ tipo: "nota", texto: mundo.historico.at(-1).texto }]);
        } catch (erro) { aviso(erro.message); }
      });
    }

    $("mundo-encontrar").addEventListener("click", async () => {
      try {
        const npc = mundo.npcs.find((n) => n.id === $("mundo-npc").value);
        const novo = mundoSolo.marcarEncontrado(mundo, npc.id);
        await aoEncontrar(npc, mundo.semente);
        mundo = novo;
        guardar();
        desenhar();
        aviso(`${npc.nome} agora tem ficha no menu de fichas.`);
      } catch (erro) { aviso(erro.message); }
    });

    $("mundo-explorar").addEventListener("click", async () => {
      try {
        const r = mundoSolo.explorarRuina(mundo, $("mundo-ruina").value);
        await aoExplorar(r);
        mundo = r.mundo;
        guardar();
        desenhar();
        passarHoras(4);
      } catch (erro) { aviso(erro.message); }
    });

    $("mundo-exportar").addEventListener("click", () => baixar(`mundo-solo-dia-${mundo.dia}.json`, "application/json", mundoSolo.exportar(mundo)));
    $("mundo-importar").addEventListener("change", async (evento) => {
      const arquivo = evento.target.files[0];
      evento.target.value = "";
      if (!arquivo) return;
      try {
        mundo = mundoSolo.importar(await arquivo.text());
        guardar();
        desenhar();
        aviso("Mundo importado.");
      } catch (erro) { aviso(erro.message); }
    });
    // A morte do personagem fica no histórico do mundo e muda o que os NPCs conhecidos querem.
    function registrarMorte(info) {
      if (!mundo) return;
      try {
        const r = mundoSolo.registrarMorteDoJogador(mundo, info);
        mundo = r.mundo;
        guardar();
        desenhar();
        registrar(mundoSolo.paraDiario(r.eventos));
      } catch (erro) { aviso(`Não foi possível registrar a morte no mundo: ${erro.message}`); }
    }
    desenhar();
    return { passarHoras, registrarMorte, sonhar, agirFaccao, rumor, rituaisLiberados: () => mundoSolo.rituaisLiberados(mundo), obterMundo: () => mundo, definirMundo: (novo) => { mundo = novo; guardar(); desenhar(); } };
  }

  return { ligar };
})();
