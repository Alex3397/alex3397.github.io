(() => {
  const $ = (id) => document.getElementById(id);
  const arquivosCenarios = ["1000409281.jpg", "1000409282.jpg", "1000409293.jpg", "1000409302.jpg",
    "1000409728.jpg", "1000409781.jpg", "1000409782.jpg", "1000410980.jpg",
    "1000411232.jpg", "1000411233.jpg", "1000411234.jpg", "1000411235.jpg", "1000411236.jpg", "1000411237.jpg"];
  const fontes = new Map();
  let preparados = [];
  let atual;
  let ocupado = false;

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
    for (const criatura of criaturas) adicionarFonte(`criatura:${criatura.id}`, criatura.nome, criatura, "Criatura");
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
      preparados.push({ id: armazenamentoFichas.novoId(), nome: fonte.nome, lado: $("lado").value,
        vida, vidaMaxima: maxima, imagem: imagemLocal(fonte.tipo === "Criatura" ? fonte.dados.imagem : fonte.dados.retrato) });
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
      $("preparacao").hidden = false;
      aviso("Batalha encerrada.");
    } catch (erro) { aviso(`Não foi possível encerrar a batalha: ${erro.message}`); }
    finally { ocupado = false; }
  });
  (async () => {
    try {
      const salva = await armazenamentoFichas.ler(cenaCombate.chave);
      if (salva) { atual = cenaCombate.validar(salva); desenhar(); }
      await carregarFontes();
    } catch (erro) { aviso(`Não foi possível preparar a batalha: ${erro.message}`); }
  })();
})();
