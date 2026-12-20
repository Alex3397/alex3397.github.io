(() => {
  const $ = (id) => document.getElementById(id);
  const arquivosCenarios = ["1000409281.jpg", "1000409282.jpg", "1000409293.jpg", "1000409302.jpg",
    "1000409728.jpg", "1000409781.jpg", "1000409782.jpg", "1000410980.jpg",
    "1000411232.jpg", "1000411233.jpg", "1000411234.jpg", "1000411235.jpg", "1000411236.jpg", "1000411237.jpg"];
  const fontes = new Map();
  const fontesFase = new Map();
  let preparados = [];
  let atual;
  let ocupado = false;
  let acoes = [];
  let cancelarAnimacao = null;
  let ultimoAutor = "";

  const fonteDe = (id) => fontes.get(id) || fontesFase.get(id);
  function aviso(texto) { $("status-cena").textContent = texto; }
  function imagemLocal(imagem) {
    if (typeof imagem !== "string") return "";
    if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\r\n]+$/i.test(imagem)) return imagem;
    if (/^(?:imagensPersonagens|imagens\/(?:personagens|npcs|bestiario))\/[a-z0-9_-]+\.(?:png|jpe?g|webp|gif)$/i.test(imagem)) {
      return imagem.replace(/^imagensPersonagens\//i, "imagens/npcs/");
    }
    return "";
  }
  function desenharImagem(elemento, participante) {
    const inicial = participante.nome.slice(0, 1).toLocaleUpperCase("pt-BR");
    const imagem = imagemLocal(participante.imagem);
    if (!imagem) {
      elemento.textContent = inicial;
      return;
    }
    const img = document.createElement("img");
    img.alt = "";
    img.addEventListener("error", () => { elemento.textContent = inicial; });
    img.src = imagem;
    elemento.append(img);
  }
  function numero(valor, campo) {
    const n = Number(valor);
    if (!Number.isSafeInteger(n) || n < 0 || valor === "" || valor == null) throw new Error(`${campo} inválida na ficha.`);
    return n;
  }
  function adicionarFonte(id, nome, dados, tipo) {
    if (!nome || !nome.trim() || fontes.has(id)) return;
    fontes.set(id, { id, nome, dados, tipo });
  }
  async function carregarFontes() {
    const fichas = await armazenamentoFichas.listar();
    for (const ficha of fichas) {
      const dados = await armazenamentoFichas.ler(ficha.id);
      if (!dados?.identificacao?.nome) throw new Error(`Não foi possível ler a ficha ${ficha.nome || ficha.id}.`);
      adicionarFonte(`local:${ficha.id}`, dados.identificacao.nome, dados, ficha.npc ? "NPC" : "Personagem");
    }
    if ("caches" in window) {
      const meta = await caches.open("fichas-meta-v1");
      const resposta = await meta.match(new URL("../snapshot-fichas", location.href).href);
      if (resposta) {
        const snapshot = await resposta.json();
        if (!Array.isArray(snapshot.tree) || typeof snapshot.cache !== "string") throw new Error("A cópia offline das fichas é inválida.");
        const cache = await caches.open(snapshot.cache);
        for (const item of snapshot.tree) {
          if (item.type !== "blob" || !/^rpg\/(personagens|npcs)\/ficha-[a-z0-9-]+\.json$/i.test(item.path)) continue;
          const npc = item.path.startsWith("rpg/npcs/");
          const arquivo = item.path.split("/").pop();
          if (fichas.some((f) => f.id === `remoto:${npc ? "npc:" : ""}${arquivo}`)) continue;
          const salvo = await cache.match(`https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/${item.path}`);
          if (!salvo) throw new Error(`A ficha ${arquivo} está ausente da cópia offline.`);
          const dados = await salvo.json();
          if (!dados?.identificacao?.nome) throw new Error(`A ficha ${arquivo} está inválida.`);
          adicionarFonte(`snapshot:${item.path}`, dados.identificacao.nome, dados, npc ? "NPC" : "Personagem");
        }
      }
    }
    const resposta = await fetch("bestiario/criaturas.json");
    if (!resposta.ok) throw new Error("Não foi possível carregar o bestiário disponível no site.");
    const criaturas = await resposta.json();
    if (!Array.isArray(criaturas)) throw new Error("O bestiário está inválido.");
    for (const criatura of criaturas) {
      adicionarFonte(`criatura:${criatura.id}`, criatura.nome, criatura, "Criatura");
      // As fases do chefe só entram na batalha pelo chefe, então não aparecem na lista de origens.
      (criatura.fases || []).forEach((fase, indice) => fontesFase.set(`criatura:${criatura.id}#${indice + 2}`, { id: `criatura:${criatura.id}#${indice + 2}`, nome: fase.nome, dados: fase, tipo: "Criatura" }));
    }
    const seletor = $("origem");
    seletor.replaceChildren(new Option("Selecione...", ""), ...[...fontes.values()]
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((f) => new Option(`${f.nome} · ${f.tipo}`, f.id)));
    $("cenario").append(...arquivosCenarios.map((arquivo, i) => new Option(`Cenário ${i + 1}`, arquivo)));
  }
  function desenharPreparados() {
    $("preparados").replaceChildren(...preparados.map((p, i) => {
      const li = document.createElement("li");
      const texto = document.createElement("span");
      texto.textContent = `${p.nome} · ${p.lado === "aliado" ? "Aliado" : "Inimigo"}`;
      const subir = document.createElement("button");
      subir.type = "button";
      subir.textContent = "↑";
      subir.setAttribute("aria-label", `Subir ${p.nome} na iniciativa`);
      subir.disabled = i === 0;
      subir.addEventListener("click", () => {
        [preparados[i - 1], preparados[i]] = [preparados[i], preparados[i - 1]];
        desenharPreparados();
      });
      const remover = document.createElement("button");
      remover.type = "button";
      remover.textContent = "Remover";
      remover.setAttribute("aria-label", `Remover ${p.nome}`);
      remover.addEventListener("click", () => { preparados.splice(i, 1); desenharPreparados(); });
      li.append(texto, subir, remover);
      return li;
    }));
  }
  function curaApenas(acao) { return Boolean(acao && !acao.dano && !acao.bonusDano && (acao.cura || acao.bonusCura)); }
  function escolherAlvoAutomatico(cena) {
    const autor = cena.participantes[cena.turno];
    const acao = acoes.find((a) => a.id === $("acao-auto").value);
    const opcoes = cena.participantes.filter((p) => curaApenas(acao) ? p.id === autor.id
      : p.lado !== autor.lado && p.vida > 0);
    const alvo = opcoes[0] || autor;
    $("alvo-auto").value = alvo.id;
  }
  function atualizarAcoes(cena) {
    const autor = cena.participantes[cena.turno];
    const fonte = fonteDe(autor.fonte);
    const anterior = $("acao-auto").value;
    try {
      acoes = fonte && typeof simulacaoCombate !== "undefined" ? simulacaoCombate.listarAcoes(fonte) : [];
    } catch (erro) {
      acoes = [];
      aviso(`Não foi possível ler as ações de ${autor.nome}: ${erro.message}`);
    }
    $("acao-auto").replaceChildren(...acoes.map((a) => new Option(`${a.tipo}: ${a.nome}`, a.id)));
    if (acoes.some((a) => a.id === anterior)) $("acao-auto").value = anterior;
    const alvoAnterior = $("alvo-auto").value;
    $("alvo-auto").replaceChildren(...cena.participantes.map((p) => new Option(`${p.nome} · ${p.lado}`, p.id)));
    $("rolar-auto").disabled = !acoes.length;
    $("resumo-auto").textContent = acoes.length ? "" : `${autor.nome} não tem ações automáticas; use o resultado manual.`;
    if (cena.participantes.some((p) => p.id === alvoAnterior) && anterior === $("acao-auto").value && autor.id === ultimoAutor) {
      $("alvo-auto").value = alvoAnterior;
    } else escolherAlvoAutomatico(cena);
    ultimoAutor = autor.id;
  }
  function item(texto, classe) {
    const p = document.createElement("p");
    p.textContent = texto;
    if (classe) p.className = classe;
    return p;
  }
  function mostrarRolagem(r, alvoNome) {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
    const conteudo = [];
    const titulo = document.createElement("h3");
    titulo.textContent = `${r.autor}: ${r.acao.nome} → ${alvoNome}`;
    conteudo.push(titulo);
    if (r.teste) {
      const extra = r.teste.bonusPoder ? ` + ${r.teste.bonusPoder} (habilidade)` : "";
      const partes = `${r.teste.soma} (dados) + ${r.teste.bonusPasso} (passo)${extra}`;
      conteudo.push(item(`Teste: ${r.teste.critico ? `(${partes}) × 2 (crítico)` : partes} = ${r.teste.total}`, "total"));
    }
    if (r.ataque) {
      const base = `${r.ataque.somaDados} (dados) + ${r.ataque.bonusNivel} (nível)${r.ataque.bonusEquipamento ? ` + ${r.ataque.bonusEquipamento} (arma)` : ""}`;
      conteudo.push(item(`Ataque: ${r.ataque.criticos.length ? `(${base}) × 2 (crítico)` : base} = ${r.ataque.total}`, "total dano"));
    }
    for (const parte of r.partes) {
      const lista = parte.dados.map((d) => d.valor).join(" + ") || "0";
      const soma = parte.criticos.length ? `(${lista}) × 2 (crítico)` : lista;
      const teste = parte.teste ? ` + ${parte.teste} (teste)` : "";
      conteudo.push(item(`${parte.rotulo}: ${soma} + ${parte.bonus} (bônus)${teste} = ${parte.total}`, `total ${parte.tipo}`));
    }
    conteudo.push(item(r.efeitos.length ? `Resultado: ${r.efeitos.map((e) => `${e.tipo === "dano" ? "dano" : "cura"} ${e.valor}`).join(" · ")}` : "Sem dano ou cura."));
    const lista = document.createElement("ul");
    const cenas = r.dados.map((dado) => {
      const li = document.createElement("li");
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 120;
      canvas.setAttribute("aria-hidden", "true");
      const texto = document.createElement("span");
      texto.textContent = `${dado.rotulo}: ${dado.valor}${dado.critico ? " (crítico)" : ""}`;
      if (dado.critico) li.className = "dado-critico";
      li.append(canvas, texto);
      lista.append(li);
      return { canvas, lados: dado.lados, valor: dado.valor, critico: dado.critico, dano: dado.tipo === "dano", cura: dado.tipo === "cura" };
    });
    conteudo.push(lista);
    $("resultado-dados").replaceChildren(...conteudo);
    $("painel-dados").hidden = false;
    if (typeof window.animarDados3D === "function" && cenas.length) {
      const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      cancelarAnimacao = window.animarDados3D(cenas, !reduzido, { ficha: $("batalha"), painel: $("painel-dados"), area: $("area-dados") });
    }
  }
  async function rolarAutomatico() {
    try {
      const cena = cenaCombate.validar(atual);
      const autor = cena.participantes[cena.turno];
      const fonte = fonteDe(autor.fonte);
      const acao = acoes.find((a) => a.id === $("acao-auto").value);
      const alvo = cena.participantes.find((p) => p.id === $("alvo-auto").value);
      if (!fonte || !acao) throw new Error("Selecione uma ação da ficha.");
      if (!alvo) throw new Error("Selecione um alvo válido.");
      const r = simulacaoCombate.resolver(fonte, acao);
      mostrarRolagem(r, alvo.nome);
      const comando = acao.tipo === "Habilidade" ? "Habilidade" : "Ataque";
      const detalhe = `${acao.nome}${r.critico ? ", crítico" : ""}`;
      const temDano = r.efeitos.some((e) => e.tipo === "dano");
      let proxima = cena;
      if (!r.efeitos.length) proxima = cenaCombate.aplicar(proxima, alvo.id, "acao", 0, comando, detalhe);
      for (const efeito of r.efeitos) {
        // Quando a ação causa dano e cura, a cura beneficia quem agiu.
        const destino = efeito.tipo === "cura" && temDano ? autor.id : alvo.id;
        proxima = cenaCombate.aplicar(proxima, destino, efeito.tipo, efeito.valor, comando, detalhe);
      }
      await salvar(proxima);
      $("resumo-auto").textContent = proxima.historico[proxima.historico.length - 1] || "";
    } catch (erro) { aviso(erro.message); }
  }
  function desenhar() {
    const cena = cenaCombate.validar(atual);
    $("preparacao").hidden = true;
    $("batalha").hidden = false;
    $("rodada").textContent = `Rodada ${cena.rodada}`;
    $("turno").textContent = `Turno de ${cena.participantes[cena.turno].nome}`;
    $("arena").style.backgroundImage = arquivosCenarios.includes(cena.cenario)
      ? `linear-gradient(180deg, rgba(7,8,19,.3), rgba(7,8,19,.8)), url("imagens/cenarios/${cena.cenario}")` : "";
    for (const lado of ["aliado", "inimigo"]) {
      $(lado === "aliado" ? "aliados" : "inimigos").replaceChildren(...cena.participantes.filter((p) => p.lado === lado).map((p) => {
        const card = document.createElement("article");
        card.className = "combatente";
        if (p.id === cena.participantes[cena.turno].id) card.classList.add("combatente-atual");
        const figura = document.createElement("div");
        figura.className = "combatente-figura";
        desenharImagem(figura, p);
        const nome = document.createElement("strong");
        nome.textContent = p.nome;
        card.append(figura, nome);
        return card;
      }));
    }
    const fila = [...cena.participantes.slice(cena.turno), ...cena.participantes.slice(0, cena.turno)];
    $("ordem").replaceChildren(...fila.map((p, i) => {
      const li = document.createElement("li");
      const icone = document.createElement("span");
      icone.className = "iniciativa-icone";
      desenharImagem(icone, p);
      const nome = document.createElement("span");
      nome.textContent = p.nome;
      li.append(icone, nome);
      if (i === 0) li.setAttribute("aria-current", "true");
      return li;
    }));
    $("status-combatentes").replaceChildren(...cena.participantes.map((p) => {
      const card = document.createElement("div");
      card.className = "status-combatente";
      if (p.id === cena.participantes[cena.turno].id) card.classList.add("status-atual");
      const nome = document.createElement("strong");
      nome.textContent = p.nome;
      const vida = document.createElement("span");
      vida.textContent = `PV ${p.vida} / ${p.vidaMaxima}`;
      const barra = document.createElement("progress");
      barra.max = p.vidaMaxima || 1;
      barra.value = p.vida;
      barra.setAttribute("aria-label", `Vida de ${p.nome}`);
      card.append(nome, vida, barra);
      return card;
    }));
    const alvoAnterior = $("alvo").value;
    $("alvo").replaceChildren(...cena.participantes.map((p) => new Option(`${p.nome} · ${p.lado}`, p.id)));
    if (cena.participantes.some((p) => p.id === alvoAnterior)) $("alvo").value = alvoAnterior;
    atualizarAcoes(cena);
    $("historico").replaceChildren(...cena.historico.slice().reverse().map((texto) => {
      const li = document.createElement("li");
      li.textContent = texto;
      return li;
    }));
  }
  async function salvar(proxima) {
    if (ocupado) return;
    ocupado = true;
    try {
      cenaCombate.validar(proxima);
      await armazenamentoFichas.salvar(cenaCombate.chave, proxima);
      atual = proxima;
      desenhar();
      aviso("Batalha salva neste navegador.");
    } catch (erro) {
      aviso(`Não foi possível salvar a batalha: ${erro.message}`);
    } finally { ocupado = false; }
  }
  $("adicionar").addEventListener("click", () => {
    try {
      const fonte = fontes.get($("origem").value);
      if (!fonte) throw new Error("Selecione um participante.");
      if (preparados.length >= 50) throw new Error("A batalha aceita até 50 participantes.");
      const recursos = fonte.dados.recursos;
      const maxima = numero(fonte.tipo === "Criatura" ? fonte.dados.vida : recursos?.["vida-maxima"], "Vida máxima");
      const vida = fonte.tipo === "Criatura" ? maxima : numero(recursos?.["vida-atual"], "Vida atual");
      if (vida > maxima) throw new Error("A vida atual da ficha excede a vida máxima.");
      const proximasFases = fonte.tipo === "Criatura" && fonte.dados.chefe
        ? (fonte.dados.fases || []).map((fase, indice) => ({ nome: fase.nome, fonte: `${fonte.id}#${indice + 2}`,
          vidaMaxima: numero(fase.vida, "Vida da fase"), imagem: imagemLocal(fase.imagem) })).filter((f) => f.vidaMaxima > 0) : [];
      preparados.push({ id: armazenamentoFichas.novoId(), nome: fonte.nome, lado: $("lado").value,
        fonte: fonte.id, vida, vidaMaxima: maxima, imagem: imagemLocal(fonte.tipo === "Criatura" ? fonte.dados.imagem : fonte.dados.retrato),
        ...(proximasFases.length ? { proximasFases } : {}) });
      desenharPreparados();
      aviso("");
    } catch (erro) { aviso(erro.message); }
  });
  $("iniciar").addEventListener("click", () => {
    if (!preparados.length) { aviso("Adicione pelo menos um participante."); return; }
    salvar({ versao: 2, participantes: preparados, turno: 0, rodada: 1, cenario: $("cenario").value, historico: [] });
  });
  $("aplicar").addEventListener("click", () => {
    try {
      if ($("tipo-acao").value !== "acao" && $("valor").value === "") throw new Error("Informe o valor de PV.");
      salvar(cenaCombate.aplicar(atual, $("alvo").value, $("tipo-acao").value,
        $("tipo-acao").value === "acao" ? 0 : Number($("valor").value), $("comando").value));
    } catch (erro) { aviso(erro.message); }
  });
  $("rolar-auto").addEventListener("click", rolarAutomatico);
  $("acao-auto").addEventListener("change", () => { if (atual) escolherAlvoAutomatico(atual); });
  $("fechar-dados").addEventListener("click", () => {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
    $("painel-dados").hidden = true;
  });
  $("avancar").addEventListener("click", () => salvar(cenaCombate.avancar(atual)));
  $("encerrar").addEventListener("click", async () => {
    if (ocupado || !confirm("Encerrar a batalha local? O histórico e a vida da batalha serão apagados; as fichas não serão alteradas.")) return;
    ocupado = true;
    try {
      await armazenamentoFichas.remover(cenaCombate.chave);
      atual = null;
      preparados = [];
      desenharPreparados();
      $("batalha").hidden = true;
      $("painel-dados").hidden = true;
      $("preparacao").hidden = false;
      aviso("Batalha encerrada.");
    } catch (erro) { aviso(`Não foi possível encerrar a batalha: ${erro.message}`); }
    finally { ocupado = false; }
  });
  (async () => {
    try {
      const salva = await armazenamentoFichas.ler(cenaCombate.chave);
      if (typeof progressaoClasses !== "undefined") await Promise.resolve(progressaoClasses.carregar()).catch(() => {});
      try { await carregarFontes(); } finally { if (salva) { atual = cenaCombate.validar(salva); desenhar(); } }
    } catch (erro) { aviso(`Não foi possível preparar a batalha: ${erro.message}`); }
  })();
})();
