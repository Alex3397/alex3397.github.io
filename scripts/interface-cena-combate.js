(() => {
  const $ = (id) => document.getElementById(id);
  const arquivosCenarios = ["1000409281.jpg", "1000409282.jpg", "1000409293.jpg", "1000409302.jpg",
    "1000409728.jpg", "1000409781.jpg", "1000409782.jpg", "1000410980.jpg",
    "1000411232.jpg", "1000411233.jpg", "1000411234.jpg", "1000411235.jpg", "1000411236.jpg", "1000411237.jpg"];
  const fontes = new Map();
  let preparados = [];
  let equipes = ["Aliados", "Inimigos"];
  let atual;
  let ocupado = false;
  let timerObservador = null;
  let previaObservador = null;
  let quadroVisual = null;
  let pendente = null;
  let escolhaManual = null;
  let pincelAtivo = false;
  let heroi = null;
  let cancelarAnimacao = null;
  let exibirDados = true;
  const eventosVisuais = [];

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
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").trim();
  const chavesFontes = new Set();
  // A mesma ficha pode vir do navegador e da cópia offline; só a primeira (a do navegador) entra na lista.
  function adicionarFonte(id, nome, dados, tipo) {
    if (!nome || !nome.trim() || fontes.has(id)) return;
    const chave = `${tipo}|${normalizar(nome)}`;
    if (chavesFontes.has(chave)) return;
    chavesFontes.add(chave);
    fontes.set(id, { id, nome, dados, tipo });
  }
  let filtroTipo = "";
  function descricaoFonte(f) {
    if (f.tipo === "Criatura") return `Criatura · nível ${Number(f.dados.nivel) || 1} · ${Number(f.dados.vida) || 0} PV`;
    const id = f.dados.identificacao || {};
    return [f.tipo, id.classe, `nível ${inteiroSeguro(id.nivel) || 1}`].filter(Boolean).join(" · ");
  }
  function selecionarFonte(id) {
    $("origem").value = id;
    for (const card of $("lista-fontes").children) card.setAttribute("aria-selected", String(card.dataset.id === id));
  }
  function desenharFontes() {
    const termo = normalizar($("busca").value);
    const lista = [...fontes.values()].filter((f) => (!filtroTipo || f.tipo === filtroTipo) && (!termo || normalizar(f.nome).includes(termo)))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    $("contagem-fontes").textContent = lista.length ? `${lista.length} participante(s) disponíveis.` : "Nenhum participante encontrado.";
    $("lista-fontes").replaceChildren(...lista.map((f) => {
      const card = document.createElement("li");
      card.className = `fonte-card fonte-tipo-${f.tipo}`;
      card.dataset.id = f.id;
      card.tabIndex = 0;
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", String($("origem").value === f.id));
      const retrato = document.createElement("span");
      retrato.className = "fonte-retrato";
      desenharImagem(retrato, { nome: f.nome, imagem: f.tipo === "Criatura" ? f.dados.imagem : f.dados.retrato });
      const nome = document.createElement("span");
      nome.className = "fonte-nome";
      nome.textContent = f.nome;
      const info = document.createElement("span");
      info.className = "fonte-info";
      info.textContent = descricaoFonte(f);
      const acoes = document.createElement("span");
      acoes.className = "fonte-acoes";
      for (const [lado, rotulo] of [["aliado", "+ Aliado"], ["inimigo", "+ Inimigo"], ["independente", "+ Independente"]]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = rotulo;
        b.setAttribute("aria-label", `Adicionar ${f.nome} como ${lado}`);
        b.addEventListener("click", (evento) => { evento.stopPropagation(); selecionarFonte(f.id); adicionarPreparado(f.id, lado); });
        acoes.append(b);
      }
      card.append(retrato, nome, info, acoes);
      card.addEventListener("click", () => selecionarFonte(f.id));
      card.addEventListener("keydown", (evento) => { if (evento.target === card && (evento.key === "Enter" || evento.key === " ")) { evento.preventDefault(); selecionarFonte(f.id); } });
      return card;
    }));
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
    }
    desenharFontes();
    $("cenario").append(...arquivosCenarios.map((arquivo, i) => new Option(`Cenário ${i + 1}`, arquivo)));
  }
  function item(texto, classe) {
    const p = document.createElement("p");
    p.textContent = texto;
    if (classe) p.className = classe;
    return p;
  }
  function caixaTotal(rotulo, classe, operacao, valor) {
    const caixa = elemento("div", `caixa-total ${classe}`);
    caixa.append(elemento("span", "rotulo-total", rotulo), elemento("span", "operacao-total", operacao), elemento("strong", "", String(valor)));
    return caixa;
  }
  const textoDados = (dados) => dados.map((d) => d.valor).join(" + ") || "0";
  function detalhesDaAcao(acao) {
    const campos = [["Descrição", acao.descricao], ["Alcance", acao.alcanceTexto], ["Custo", acao.custoPD ? `${acao.custoPD} PD` : ""],
      ["Resistência", acao.resistencia ? `${[acao.resistencia.atributo, acao.resistencia.pericia].filter(Boolean).join(" + ")} · dificuldade ${acao.resistencia.dificuldade ?? ""}` : ""],
      ["Duração", acao.duracao ? `${acao.duracao} rodada(s)` : ""],
      ["Efeitos do item", acao.tipo === "Item" ? itensCombate.resumo(acao) : ""]].filter(([, valor]) => valor);
    if (!campos.length) return null;
    const lista = elemento("dl");
    for (const [rotulo, valor] of campos) {
      const linha = elemento("div");
      linha.append(elemento("dt", "", rotulo), elemento("dd", "", String(valor)));
      lista.append(linha);
    }
    const caixa = elemento("div", "detalhes-ritual");
    caixa.append(lista);
    return caixa;
  }
  // `aplicado` traz as linhas do registro com o valor que realmente foi descontado (após armadura, resistência e reações).
  function mostrarRolagem(r, alvoNome, aplicado = []) {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
    const conteudo = [];
    conteudo.push(elemento("h3", "", `${r.autor}: ${r.acao.nome}${alvoNome ? ` → ${alvoNome}` : ""}`));
    const totais = elemento("div", "totais-rolagem");
    const dadosTeste = r.dados.filter((d) => d.tipo === "teste");
    if (r.teste) {
      const extra = r.teste.bonusPoder ? ` + ${r.teste.bonusPoder} (habilidade)` : "";
      const partes = `${r.teste.soma} (dados) + ${r.teste.bonusPasso} (passo)${extra}`;
      totais.append(caixaTotal("Resultado do teste", `total-teste${r.teste.sucesso ? " sucesso" : ""}`, `${r.teste.critico ? `(${partes}) × 2 (crítico)` : partes} =`, r.teste.total));
    }
    const partesDano = r.partes.filter((p) => p.tipo === "dano");
    const danoFinal = r.efeitos.filter((e) => e.tipo === "dano").reduce((soma, e) => soma + e.valor, 0);
    if (r.ataque || partesDano.length) {
      const parcelas = [];
      if (r.ataque) {
        const base = `${r.ataque.somaDados} (dados) + ${r.ataque.bonusNivel} (nível)${r.ataque.bonusEquipamento ? ` + ${r.ataque.bonusEquipamento} (arma)` : ""}`;
        parcelas.push(r.ataque.criticos.length ? `(${base}) × 2 (crítico)` : base);
      }
      if (r.bonusFurtivo) parcelas.push(`${r.bonusFurtivo} (furtividade)`);
      for (const p of partesDano) parcelas.push(`${p.total} (${p.rotulo})`);
      totais.append(caixaTotal("Dano total", "total-dano", `${parcelas.join(" + ")} =`, danoFinal));
    }
    for (const [tipo, rotulo] of [["sanidade", "Sanidade"], ["cura", "Cura"], ["curaSanidade", "Cura de sanidade"]]) {
      const partes = r.partes.filter((p) => p.tipo === tipo);
      if (!partes.length) continue;
      totais.append(caixaTotal(rotulo === "Cura" ? "Cura total" : rotulo === "Cura de sanidade" ? "Cura de sanidade total" : "Dano de sanidade", tipo !== "sanidade" ? "total-cura" : "total-dano",
        `${partes.map((p) => `${p.total} (${p.rotulo})`).join(" + ")} =`, partes.reduce((soma, p) => soma + p.total, 0)));
    }
    if (totais.children.length) conteudo.push(totais);
    const cenas = [];
    const criarLista = (dados) => {
      const lista = document.createElement("ul");
      for (const dado of dados) {
        const li = document.createElement("li");
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 120;
        canvas.setAttribute("aria-hidden", "true");
        const texto = document.createElement("span");
        texto.textContent = `${dado.rotulo}: ${dado.invalido ? `${dado.original} (anulado pelo medo; vale 0)` : dado.valor}${dado.critico ? " (crítico)" : ""}`;
        if (dado.critico) li.className = dado.tipo === "cura" ? "dado-critico-cura" : dado.tipo === "teste" ? "dado-critico" : "dado-critico-dano";
        li.classList.toggle("dado-invalido", Boolean(dado.invalido));
        li.append(canvas, texto);
        lista.append(li);
        cenas.push({ canvas, lados: dado.lados, valor: dado.invalido ? dado.original : dado.valor, critico: dado.critico, dano: dado.tipo === "dano" || dado.tipo === "sanidade", cura: dado.tipo === "cura" || dado.tipo === "curaSanidade" });
      }
      return lista;
    };
    if (r.teste) {
      const considerados = new Set(r.teste.indices || []);
      const maior = Math.max(...dadosTeste.map((d) => d.lados));
      const escolhidos = [...considerados].map((i) => dadosTeste[i]).filter(Boolean);
      conteudo.push(item(`Maiores dados: ${escolhidos.map((d) => `${d.valor} (${d.rotulo.replace(/ \(d\d+\)$/, "")}, d${d.lados})`).join(" + ")} = ${r.teste.soma} · Bônus do maior passo d${maior}: +${r.teste.bonusPasso}`));
    }
    if (dadosTeste.length) {
      const lista = criarLista(dadosTeste);
      const considerados = new Set(r.teste?.indices || []);
      [...lista.children].forEach((li, i) => {
        if (!considerados.has(i) || dadosTeste[i].invalido) return;
        li.classList.add("dado-contabilizado");
        li.querySelector("span").textContent += " (considerado)";
      });
      conteudo.push(lista);
    }
    const secao = elemento("details", "resultado-dano");
    secao.open = true;
    secao.append(elemento("summary", "", r.critico ? (r.ataque ? "Ataque crítico!" : "Teste crítico!") : r.acao.nome));
    const detalhes = detalhesDaAcao(r.acao);
    if (detalhes) secao.append(detalhes);
    if (r.medo) secao.append(item(`Dado de medo: ${r.medo.valor}`));
    conteudo.push(secao);
    for (const parte of r.partes) {
      const bloco = elemento("details", "resultado-dano");
      bloco.open = true;
      bloco.append(elemento("summary", "", parte.rotulo));
      const bonus = `${parte.bonus} (bônus${parte.tipo === "cura" ? " fixo" : ""})`;
      const soma = parte.criticos.length ? `(${textoDados(parte.dados)}) × 2 (crítico)` : `(${textoDados(parte.dados)})`;
      const teste = parte.teste ? ` + ${parte.teste} (teste)` : "";
      bloco.append(caixaTotal(`${parte.tipo === "cura" ? "Cura" : parte.tipo === "curaSanidade" ? "Cura de sanidade" : parte.tipo === "sanidade" ? "Sanidade" : "Dano"} da habilidade`, parte.tipo === "cura" || parte.tipo === "curaSanidade" ? "total-cura" : "total-dano", `${soma} + ${bonus}${teste} =`, parte.total));
      bloco.append(criarLista(r.dados.filter((d) => d.tipo === parte.tipo && d.rotulo.startsWith(`${parte.rotulo} (d`))));
      conteudo.push(bloco);
    }
    if (r.medo) conteudo.push(criarLista(r.dados.filter((d) => d.tipo === "medo")));
    conteudo.push(item(r.efeitos.length ? `Resultado: ${r.efeitos.map((e) => `${e.tipo === "dano" ? "dano" : e.tipo === "sanidade" ? "sanidade" : e.tipo === "curaSanidade" ? "cura de sanidade" : "cura"} ${e.valor}`).join(" · ")}` : "Sem dano ou cura."));
    for (const linha of aplicado) conteudo.push(item(linha, "total aplicado"));
    $("resultado-dados").replaceChildren(...conteudo);
    $("painel-dados").hidden = !exibirDados;
    $("painel-dados").scrollTop = 0;
    if (exibirDados && typeof window.animarDados3D === "function" && cenas.length) {
      const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      cancelarAnimacao = window.animarDados3D(cenas, !reduzido, {
        ficha: $("batalha"), painel: $("painel-dados"), area: $("area-dados"), observarConteudo: false, duracao: atual?.observador ? 3000 : 1800,
        tamanhoMaximo: () => window.matchMedia?.("(max-width: 1024px), (pointer: coarse)").matches ? 76 : 120
      });
    }
  }
  const sim = () => simulacaoCombate;
  const sorteio = (fonte) => (sim().resolver(fonte, { pericia: "aptidao", atributo: "emocao" }).teste?.total || 0) + equipamentoSolo.bonusIniciativa(fonte);
  const inteiroSeguro = (v) => Math.max(0, Math.trunc(Number(v)) || 0);

  // Combatente sem iniciativa: ela só é rolada quando a batalha começa.
  function construir(fonte) {
    if (fonte.tipo === "Criatura") {
      const d = fonte.dados;
      const vidaMaxima = numero(d.vida, "Vida máxima");
      const fases = d.chefe ? (d.fases || []).map((f) => ({ nome: f.nome, nivel: Number(f.nivel) || 1, vidaMaxima: numero(f.vida, "Vida da fase"),
        defesa: inteiroSeguro(f.armadura), dados: f, imagem: imagemLocal(f.imagem) })).filter((f) => f.vidaMaxima > 0) : [];
      return { tipo: "criatura", nome: fonte.nome, tamanho: Number(d.tamanho ?? 1), nivel: Number(d.nivel) || 1, vida: vidaMaxima, vidaMaxima, defesa: inteiroSeguro(d.armadura),
        dados: d, imagem: imagemLocal(d.imagem), ...(fases.length ? { proximasFases: fases } : {}) };
    }
    const recursos = fonte.dados.recursos;
    const vidaMaxima = numero(recursos?.["vida-maxima"], "Vida máxima");
    const vida = numero(recursos?.["vida-atual"], "Vida atual");
    if (vida > vidaMaxima) throw new Error("A vida atual da ficha excede a vida máxima.");
    const { passivas, imunidades, efeitos } = equipamentoSolo.efeitosArmadura(fonte.dados);
    const morto = fonte.dados.consequencias?.condicoes?.some((c) => c.tipo === "vida" && c.valor <= 2);
    const estabilizado = vida === 0 && !morto && fonte.dados.consequencias?.estabilizado === true;
    return { tipo: "npc", fonteId: fonte.id, nome: fonte.nome, tamanho: Number(fonte.dados.identificacao?.tamanho ?? 0.5), nivel: Math.max(1, inteiroSeguro(fonte.dados.identificacao?.nivel)), vida, vidaMaxima,
      ...(estabilizado ? { estabilizado: true } : vida === 0 && !morto ? { morrendo: true } : {}),
      defesa: equipamentoSolo.armadura(fonte.dados, []).defesa, imagem: imagemLocal(fonte.dados.retrato),
      ...(fonte.dados.consequencias ? { consequencias: structuredClone(fonte.dados.consequencias) } : {}),
      ...(fonte.dados.consequencias?.efeitosAplicados?.length ? {
        condicoes: fonte.dados.consequencias.efeitosAplicados.map((c) => ({ ...c, origem: "Ficha" }))
      } : {}),
      determinacaoMaxima: inteiroSeguro(recursos?.["determinacao-maxima"]),
      determinacao: Math.min(inteiroSeguro(recursos?.["determinacao-maxima"]), inteiroSeguro(recursos?.["determinacao-atual"])),
      ...(efeitos.length ? { efeitosArmadura: efeitos } : {}),
      ...(passivas.length ? { passivas } : {}), ...(imunidades.length ? { imunidades } : {}),
      ...(combateSolo.iaDe(fonte.dados) ? { ia: combateSolo.iaDe(fonte.dados) } : {}) };
  }

  const rotuloEquipe = (p) => p.independente ? "Independente"
    : p.equipe ? equipes[Number(p.equipe.slice(7)) - 1] : p.lado === "inimigo" ? "Inimigos" : "Aliados";
  const corEquipe = (p) => p.independente ? "#d598ee" : p.equipe
    ? ["#f3bf5a", "#aaef73", "#ec9a52", "#81b8fb", "#f49ac4", "#b3a5ff", "#82e3c9", "#d4d274"][(Number(p.equipe.slice(7)) - 3) % 8] : "";
  function desenharEquipes(selecionada = $("lado").value) {
    const opcoes = [new Option("Aliados", "aliado"), new Option("Inimigos", "inimigo"),
      new Option("Independente", "independente"), ...equipes.slice(2).map((nome, i) => new Option(nome, `equipe-${i + 3}`))];
    $("lado").replaceChildren(...opcoes);
    if (opcoes.some((opcao) => opcao.value === selecionada)) $("lado").value = selecionada;
  }
  function controladoId() {
    return preparados.some((p) => p.id === heroi && p.lado === "aliado") ? heroi : preparados.find((p) => p.lado === "aliado")?.id;
  }
  function desenharPreparados() {
    const controlado = controladoId();
    $("preparados").replaceChildren(...preparados.map((p, i) => {
      const li = document.createElement("li");
      const texto = document.createElement("span");
      texto.textContent = `${p.nome} · ${rotuloEquipe(p)}${p.id === controlado ? " · você controla" : ""}`;
      li.append(texto);
      if (p.lado === "aliado" && p.id !== controlado) {
        const controlar = document.createElement("button");
        controlar.type = "button";
        controlar.textContent = "Controlar";
        controlar.setAttribute("aria-label", `Controlar ${p.nome}`);
        controlar.addEventListener("click", () => { heroi = p.id; desenharPreparados(); });
        li.append(controlar);
      }
      const remover = document.createElement("button");
      remover.type = "button";
      remover.textContent = "Remover";
      remover.setAttribute("aria-label", `Remover ${p.nome}`);
      remover.addEventListener("click", () => { preparados.splice(i, 1); desenharPreparados(); });
      li.append(remover);
      return li;
    }));
  }

  const combate = () => atual?.combate || null;
  const jogadorDe = (c) => c.combatentes.find((x) => x.lado === "jogador");
  const ocupante = (c, x, y) => combateSolo.ocupanteEm(c, x, y);
  const alvoNaSelecao = (c, p, eu) => {
    const alvo = ocupante(c, p.x, p.y);
    return alvo?.id === eu.id && (p.x !== eu.x || p.y !== eu.y) ? null : alvo;
  };
  const ativosEfetivos = (c, ativos = c.ativos || []) => {
    const pendente = c.concentracao?.acao;
    return pendente?.aura && pendente.persistente ? ativos.filter((nome) => nome !== pendente.nome) : ativos;
  };
  const fonteDe = (c) => (c.tipo === "npc"
    ? c.dadosInvocado ? { tipo: "NPC", nome: c.nome, dados: c.dadosInvocado, ativos: ativosEfetivos(c) }
      : { ...fontes.get(c.fonteId), ativos: ativosEfetivos(c) }
    : { tipo: "Criatura", nome: c.nome, dados: c.dados, ativos: ativosEfetivos(c) });
  const fonteDasAcoes = (c) => c.dadosCriaturaInvocada
    ? { tipo: "Criatura", nome: c.nome, dados: c.dadosCriaturaInvocada, ativos: ativosEfetivos(c) }
    : fonteDe(c);
  const restosUsaveis = (c, eu, alcance) => combateSolo.restosDisponiveis(c)
    .filter((r) => !ocupante(c, r.x, r.y) && combateSolo.obstaculoEm(c, r.x, r.y) !== "parede"
      && combateSolo.distancia(eu, r) <= alcance && combateSolo.linhaLivre(c, eu, r, alcance))
    .sort((a, b) => combateSolo.distancia(eu, a) - combateSolo.distancia(eu, b) || a.y - b.y || a.x - b.x);
  function manutencaoDe(config) {
    const campos = ["manutencaoAtributo1", "manutencaoPericia1", "manutencaoDificuldade1",
      "manutencaoAtributo2", "manutencaoPericia2", "manutencaoDificuldade2", "aoFalharManutencao"];
    if (!config || !campos.some((campo) => config[campo] !== undefined)) return undefined;
    const testes = [1, 2].map((n) => ({
      atributo: config[`manutencaoAtributo${n}`] || "",
      pericia: config[`manutencaoPericia${n}`] || "",
      dificuldade: config[`manutencaoDificuldade${n}`]
    })).filter((teste) => teste.atributo || teste.pericia || teste.dificuldade !== undefined);
    if (!testes.length || !["permanece", "aliado", "inimigo", "desaparece"].includes(config.aoFalharManutencao)
      || testes.some((teste) => (!teste.atributo && !teste.pericia)
        || (teste.atributo && !equipamentosFicha.atributosResistencia.some(([valor]) => valor === teste.atributo))
        || (teste.pericia && !equipamentosFicha.periciasResistencia.some(([valor]) => valor === teste.pericia))
        || !Number.isSafeInteger(teste.dificuldade) || teste.dificuldade < 1 || teste.dificuldade > 100)) return false;
    return { testes, aoFalhar: config.aoFalharManutencao };
  }
  function motivoBloqueioInvocacao(eu, acao, c) {
    const config = acao.invocacao;
    const fonteClone = config?.modelo === "clone" ? fonteDasAcoes(eu) : null;
    if (!config || !["bestiario", "clone"].includes(config.modelo)
      || !Number.isSafeInteger(config.quantidade) || config.quantidade < 1 || config.quantidade > 10
      || !Number.isSafeInteger(config.alcance) || config.alcance < 0 || config.alcance > 100
      || !Number.isSafeInteger(config.limite) || config.limite < 1 || config.limite > 30
      || !Number.isSafeInteger(config.porResultado) || config.porResultado < 0
      || (config.porResultado > 0 && (!acao.pericia || !acao.atributo))
      || (config.vidaFixa !== undefined && (!Number.isSafeInteger(config.vidaFixa) || config.vidaFixa < 1))
      || (config.percentualVida !== undefined && (!Number.isSafeInteger(config.percentualVida) || config.percentualVida < 1 || config.percentualVida > 100))
      || (config.vidaFixa === undefined && config.percentualVida === undefined)
      || (config.duracaoTurnos !== undefined && (!Number.isSafeInteger(config.duracaoTurnos) || config.duracaoTurnos < 0 || config.duracaoTurnos > 100))
      || (config.aoMorrerInvocador !== undefined && !["permanece", "desaparece"].includes(config.aoMorrerInvocador))
      || (config.equipamentosClone !== undefined && !["todos", "armaPrincipal", "nenhum"].includes(config.equipamentosClone))
      || (config.habilidadesClone !== undefined && !["copiar", "nenhuma"].includes(config.habilidadesClone))
      || (config.materialInvocacao !== undefined && config.materialInvocacao !== "restos")
      || (config.vinculoRitual !== undefined && config.vinculoRitual !== "proprio")
      || (config.vinculoRitual === "proprio" && config.aoMorrerInvocador === "permanece")
      || (config.gatilho !== undefined && config.gatilho !== "primeiroDano")
      || (config.materialInvocacao === "restos" && config.quantidade !== 1)
      || manutencaoDe(config) === false
      || (config.modelo === "clone" && (!fonteClone?.dados
        || (fonteClone.tipo !== "Criatura" && (!fonteClone.dados.identificacao || !fonteClone.dados.recursos))))) return "configuração inválida";
    if (config.modelo === "bestiario" && !fontes.has(`criatura:${config.criaturaId}`)) return `criatura "${config.criaturaId || "(não selecionada)"}" indisponível no bestiário da cena`;
    if (combateSolo.usosInvocacaoRestantes(eu, acao) <= 0) return "limite de usos atingido";
    if (combateSolo.vivos(c).length >= combateSolo.maxCombatentes
      || c.combatentes.length >= combateSolo.maxRegistros) return "limite de participantes atingido";
    if (!combateSolo.casasInvocacao(c, eu, eu, config.alcance).length) return "não há espaço disponível no alcance";
    if (config.materialInvocacao === "restos" && !restosUsaveis(c, eu, config.alcance).length) return "não há restos disponíveis no alcance";
    if (c.combatentes.filter((x) => x.vida > 0 && x.invocadorId === eu.id && x.origemInvocacao === acao.nome).length >= config.limite) return "limite de invocados atingido";
    return "";
  }
  const podeInvocar = (eu, acao, c) => !motivoBloqueioInvocacao(eu, acao, c);
  function executarInvocacao(c, eu, acao, resolucao, centro, permitirInvocadorMorto = false) {
    const bloqueio = motivoBloqueioInvocacao(eu, acao, c);
    if (bloqueio) throw new Error(bloqueio);
    const config = acao.invocacao;
    if (config.materialInvocacao === "restos"
      && !restosUsaveis(c, eu, config.alcance).some((r) => r.x === centro.x && r.y === centro.y)) {
      throw new Error("Escolha um cadáver ou restos orgânicos disponíveis dentro do alcance.");
    }
    const ativos = c.combatentes.filter((x) => x.vida > 0 && x.invocadorId === eu.id && x.origemInvocacao === acao.nome).length;
    const resultado = config.porResultado ? Math.floor((resolucao.teste?.total || 0) / config.porResultado) : config.quantidade;
    const desejada = Math.min(config.quantidade, resultado, config.limite - ativos);
    if (!desejada) return registrarHistorico(c, `${eu.nome} não obteve resultado suficiente para ${acao.nome}.`);
    const quantidade = Math.min(desejada, combateSolo.maxCombatentes - combateSolo.vivos(c).length,
      combateSolo.maxRegistros - c.combatentes.length, combateSolo.casasInvocacao(c, eu, centro, config.alcance).length);
    if (!quantidade) throw new Error("Não há espaço suficiente dentro do alcance da invocação.");
    const fonte = config.modelo === "bestiario" ? fontes.get(`criatura:${config.criaturaId}`) : fonteDasAcoes(eu);
    const origem = fonte.dados;
    const origemCriatura = fonte.tipo === "Criatura";
    const copiar = (objeto) => JSON.parse(JSON.stringify(objeto));
    const dados = origemCriatura
      ? { identificacao: { nome: fonte.nome, nivel: String(origem.nivel || 1), tamanho: String(origem.tamanho ?? 1), classe: "", subclasse: "" },
        atributos: copiar(origem.atributos || {}), pericias: copiar(origem.pericias || {}),
        recursos: { "vida-maxima": String(origem.vida), "vida-atual": String(origem.vida), defesa: String(origem.armadura || 0),
          "determinacao-atual": "0", "determinacao-maxima": "0" },
        habilidades: copiar(origem.habilidades || []), equipamentos: { armas: [], armaduras: [], rituais: [] },
        retrato: origem.imagem }
      : copiar(origem);
    const baseVida = config.modelo === "clone" ? eu.vidaMaxima : Number(dados.recursos["vida-maxima"]);
    const vida = config.vidaFixa ?? Math.floor(baseVida * config.percentualVida / 100);
    if (!Number.isSafeInteger(vida) || vida < 1) throw new Error("A vida do invocado é inválida.");
    dados.recursos["vida-maxima"] = String(vida);
    dados.recursos["vida-atual"] = String(vida);
    if (config.modelo === "clone") {
      dados.identificacao.nome = `${eu.nome} (cópia)`;
      dados.recursos.defesa = String(eu.defesa);
      dados.habilidades = config.habilidadesClone === "nenhuma" ? []
        : (dados.habilidades || []).filter((poder) => !poder.detalhes?.invocacao);
      if (config.equipamentosClone === "armaPrincipal" || config.equipamentosClone === "nenhum") {
        const equipamentos = dados.equipamentos || {};
        dados.equipamentos = { ...equipamentos, armas: config.equipamentosClone === "armaPrincipal" ? (equipamentos.armas || []).slice(0, 1) : [],
          armaduras: [], rituais: [], armaduraEquipada: null, armadurasEquipadas: { cabeca: null, tronco: null, pernas: null },
          defesaSemArmadura: String(eu.defesa) };
      }
      delete dados.inventario;
    }
    const fichas = Array.from({ length: quantidade }, () => {
      const fonteInvocada = { tipo: "NPC", nome: dados.identificacao.nome, dados };
      return { nome: dados.identificacao.nome, tamanho: config.modelo === "clone" ? combateSolo.tamanhoDe(eu) : Number(dados.identificacao.tamanho ?? 0.5), nivel: Math.max(1, inteiroSeguro(dados.identificacao.nivel)),
        vida, vidaMaxima: vida, defesa: inteiroSeguro(dados.recursos.defesa), dadosInvocado: copiar(dados),
        ...(origemCriatura ? { dadosCriaturaInvocada: { ...copiar(origem), habilidades: copiar(dados.habilidades) },
          ...(combateSolo.iaDe(origem) ? { ia: copiar(combateSolo.iaDe(origem)) } : {}) } : {}),
        imagem: imagemLocal(dados.retrato), iniciativa: sorteio(fonteInvocada),
        determinacao: inteiroSeguro(dados.recursos["determinacao-atual"]),
        determinacaoMaxima: inteiroSeguro(dados.recursos["determinacao-maxima"]) };
    });
    const base = quantidade < desejada ? registrarHistorico(c, `${eu.nome} só consegue invocar ${quantidade} de ${desejada}: espaço insuficiente.`) : c;
    const invocado = combateSolo.invocar(base, { invocadorId: eu.id, fichas, centro, limite: config.limite, origem: acao.nome, alcance: config.alcance,
      duracaoTurnos: config.duracaoTurnos ?? 0, aoMorrerInvocador: config.aoMorrerInvocador,
      manutencao: manutencaoDe(config), permitirInvocadorMorto, vinculoRitual: config.vinculoRitual });
    return config.materialInvocacao === "restos" ? combateSolo.consumirRestos(invocado, centro.x, centro.y) : invocado;
  }
  const todasAcoesDe = (c) => {
    const fonte = fonteDasAcoes(c);
    if (!fonte) return [];
    return c.tipo === "npc" ? equipamentoSolo.acoes(fonte) : sim().listarAcoes(fonte);
  };
  const acoesDe = (c) => todasAcoesDe(c).filter((acao) => !acao.invocacao?.gatilho);
  const itensDe = (c) => {
    const fonte = c.tipo === "npc" ? fonteDe(c) : null;
    return fonte?.dados ? itensCombate.acoes(equipamentoSolo.containers(fonte.dados, c.usados || {})) : [];
  };
  const comPenalidades = (fonte, c) => ({ ...fonte,
    ...(fonte.dados && c.consequencias ? { dados: { ...fonte.dados, consequencias: c.consequencias } } : {}),
    penalidades: combateSolo.penalidadesDe(c) });
  const resolverDe = (c, acao) => equipamentoSolo.resolver(comPenalidades(fonteDasAcoes(c), c), acao);
  // O alvo rola sozinho o teste de resistência da ação (atributo + perícia) contra a dificuldade.
  const resistirAlvo = (alvo, acao) => {
    const fonte = comPenalidades(fonteDasAcoes(alvo), alvo);
    return sim().resistir(fonte, acao.resistencia, undefined, (f, a, rng) => equipamentoSolo.resolver(f, a, rng));
  };
  const resolverEfeitosArmadura = (alvo) => (alvo.efeitosArmadura || []).map((acao) => ({ acao, resolucao: resolverDe(alvo, acao) }));
  const testarConcentracao = (alvo, dano) => {
    const atributos = sim().perfil(fonteDe(alvo)).atributos;
    const atributo = Number(atributos.mente) >= Number(atributos.emocao) ? "mente" : "emocao";
    const resultado = resolverDe(alvo, { tipo: "Teste", atributo, pericia: "disciplina", ataque: false });
    const teste = resultado.teste;
    return { total: teste?.total || 0, dificuldade: dano, sucesso: (teste?.total || 0) >= dano,
      ...(resultado.medo ? { medo: resultado.medo } : {}) };
  };
  const testarManutencaoInvocacao = (invocador, teste) => {
    const resultado = resolverDe(invocador, { tipo: "Teste", atributo: teste.atributo, pericia: teste.pericia, ataque: false }).teste;
    if (!resultado) throw new Error("Não foi possível rolar o teste de manutenção da invocação.");
    return resultado;
  };
  let rolagemAutomatica = null;
  const turnoAutomatico = (c, observar, extrasVisuais) => {
    const etapas = [];
    const gatilhos = [];
    let inicio = c;
    const eu = combateSolo.atual(c);
    if (eu.manutencaoPersistentesRodada !== c.rodada) {
      const poderes = poderesDe(eu);
      const resultado = persistentesCombate.automatizar({ ativos: eu.ativos || [], determinacao: eu.determinacao || 0 }, poderes,
        eu.ia?.acoes || combateSolo.iaDe(eu.dados)?.acoes, !c.agiu && !combateSolo.motivoBloqueio(eu, { tipo: "Habilidade" }));
      inicio = combateSolo.limparAurasPersistentes(mudar(c, eu.id, (x) => ({ ativos: resultado.ativos, determinacao: resultado.determinacao,
        manutencaoPersistentesRodada: c.rodada, ...defesaCom(x, resultado.ativos) })));
      if (resultado.mantidas.length || resultado.encerradas.length) {
        inicio = registrarHistorico(inicio, `${eu.nome} mantém ${resultado.mantidas.join(", ") || "nenhuma"}${resultado.encerradas.length ? `; encerra ${resultado.encerradas.join(", ")}` : ""}.`);
      }
      if (resultado.ativadas.length) inicio = registrarHistorico(inicio, `${eu.nome} ativa ${resultado.ativadas.join(", ")}.`);
      if (resultado.conjuracao && !combateSolo.motivoBloqueio(eu, { tipo: "Habilidade" })) {
        inicio = combateSolo.iniciarPersistenteAutomatica(inicio, resultado.conjuracao);
      }
    }
    let proximo = resolverGatilhos(combateSolo.turnoAutomatico(inicio, {
      acoesDe, itensDe, resistir: resistirAlvo, testarConcentracao, resolverEfeitosArmadura, reagir: !atual?.observador, zonaAmeaca: alcanceAmeaca,
      executarInvocacao, podeInvocar, observar: (etapa) => etapas.push(etapa),
      centroInvocacao: (eu, acao, estado) => acao.invocacao.materialInvocacao === "restos"
        ? restosUsaveis(estado, eu, acao.invocacao.alcance)[0] : undefined,
      resolver: (x, acao) => { const r = resolverDe(x, acao); if (r.dados?.length) rolagemAutomatica = r; return r; }
    }), gatilhos);
    proximo = mudar(proximo, eu.id, (x) => defesaCom(x, x.ativos || []));
    const realizadas = proximo.avisoAtaquePendente ? etapas.filter((etapa) => etapa.tipo !== "acao") : etapas;
    if (observar) { etapas.forEach(observar); extrasVisuais.push(...gatilhos); }
    else eventosVisuais.push(...realizadas, ...gatilhos);
    return proximo;
  };
  const novasLinhas = (antes, depois) => depois.historico.slice(antes.historico.length);
  const linhasRolagem = (antes, depois) => novasLinhas(antes, depois).flatMap((linha) => {
    if (linha.includes("começa a conjurar")) return [`${linha} Os efeitos da rolagem só serão aplicados ao concluir a conjuração.`];
    return /PV|dano/.test(linha) ? [linha] : [];
  });
  const iaLigada = () => atual?.ia !== false;
  const ator = (c) => combateSolo.atual(c);
  const minhaVezEm = (c) => !combateSolo.resultado(c) && !c.manutencao && !c.reacaoPendente
    && !c.avisoAtaquePendente && !c.reacaoMovimentoPendente && !atual?.observador && (!iaLigada() || ator(c).lado === "jogador" || ator(c).morrendo || ator(c).estabilizado);
  const mudar = (c, id, mudanca) => ({ ...c, combatentes: c.combatentes.map((x) => (x.id === id ? { ...x, ...mudanca(x) } : x)) });
  function resolverGatilhos(c, visuais = eventosVisuais) {
    let estado = c;
    for (const participante of c.combatentes.filter((x) => x.eventoPrimeiroDano)) {
      const { eventoPrimeiroDano: _, fontePrimeiroDano, ...limpo } = participante;
      estado = { ...estado, combatentes: estado.combatentes.map((x) => x.id === participante.id ? limpo : x) };
      const eu = fontePrimeiroDano ? { ...limpo, tipo: "criatura", nome: fontePrimeiroDano.nome,
        dados: fontePrimeiroDano.dados, vidaMaxima: fontePrimeiroDano.vidaMaxima,
        defesa: fontePrimeiroDano.defesa, nivel: fontePrimeiroDano.nivel, dadosCriaturaInvocada: undefined } : limpo;
      for (const acao of todasAcoesDe(eu).filter((a) => a.invocacao?.gatilho === "primeiroDano")) {
        const custo = eu.tipo === "npc" ? acao.custoPD || 0 : 0;
        const determinacaoAtual = estado.combatentes.find((x) => x.id === eu.id).determinacao || 0;
        if (acao.tempoAtivacao > 0 || !podeInvocar(eu, acao, estado) || custo > determinacaoAtual
          || (eu.vida <= 0 && (acao.invocacao.aoMorrerInvocador === "desaparece" || acao.invocacao.vinculoRitual === "proprio"))) {
          estado = registrarHistorico(estado, `${eu.nome} não consegue ativar ${acao.nome} no primeiro dano: verifique a configuração, o custo e o espaço disponível.`);
          continue;
        }
        const centro = acao.invocacao.materialInvocacao === "restos"
          ? restosUsaveis(estado, eu, acao.invocacao.alcance)[0] : { x: eu.x, y: eu.y };
        estado = combateSolo.executarInvocacaoLimitada(estado, eu, acao,
          () => executarInvocacao(estado, eu, acao, resolverDe(eu, acao), centro, true),
          resistirAlvo, testarConcentracao, resolverEfeitosArmadura);
        visuais.push({ tipo: "acao", estado: c, atorId: eu.id, centro, acao });
        if (custo) estado = mudar(estado, eu.id, (x) => ({ determinacao: x.determinacao - custo }));
      }
    }
    return estado;
  }
  // Itens, munição e PD gastos ficam só no combatente, dentro da batalha: a ficha e o repositório não mudam.
  const acoesDoTurno = (c) => {
    const eu = ator(c);
    const base = acoesDe(eu);
    const fonte = eu.tipo === "npc" ? fonteDe(eu) : null;
    if (!fonte?.dados) return base;
    const containers = equipamentoSolo.containers(fonte.dados, eu.usados || {});
    return [...itensCombate.comMunicao(base, containers, Boolean(eu.municaoGasta)), ...itensCombate.acoes(containers)];
  };
  const acaoEscolhida = (c) => (escolhaManual === null || escolhaManual === "convencer" ? null : acoesDoTurno(c)[Number(escolhaManual)]);

  // Roda os turnos automáticos até voltar ao personagem controlado, uma reação pendente ou o fim da batalha.
  const poderesDe = (x) => {
    if (x.tipo === "npc") {
      const dados = fonteDe(x)?.dados;
      return dados ? equipamentoSolo.persistentes(dados) : [];
    }
    const dados = x.dadosCriaturaInvocada || x.dados;
    return dados ? equipamentoSolo.persistentes(dados).map((p) => ({ ...p, custo: 0 })) : [];
  };
  // A defesa inclui o bônus de armadura das persistentes ativas; recalcula sempre que a lista de ativas muda.
  const defesaCom = (x, ativos) => {
    ativos = ativosEfetivos(x, ativos);
    const dados = x.tipo === "npc" ? fonteDe(x)?.dados : null;
    if (dados) return { defesa: equipamentoSolo.armadura(dados, ativos).defesa };
    const criatura = x.dadosCriaturaInvocada || x.dados;
    return criatura ? { defesa: inteiroSeguro(criatura.armadura) + poderesDe(x).filter((p) => ativos.includes(p.nome))
      .reduce((soma, p) => soma + p.bonusArmadura, 0) } : {};
  };
  // No início do turno de quem é controlado à mão, as persistentes que custam PD esperam a decisão de mantê-las.
  function marcarManutencao(c) {
    const { manutencao: _, ...livre } = c;
    if (combateSolo.resultado(livre) || livre.reacaoPendente || livre.avisoAtaquePendente || livre.reacaoMovimentoPendente) return livre;
    const eu = ator(livre);
    const vez = !atual?.observador && (!iaLigada() || eu.lado === "jogador");
    return vez && eu.vida > 0 && eu.manutencaoPersistentesRodada !== livre.rodada
      && persistentesCombate.pendentes(eu.ativos, poderesDe(eu)).length ? { ...livre, manutencao: eu.id } : livre;
  }
  function ate(c) {
    return marcarManutencao(rodarIa(c));
  }
  function rodarIa(c) {
    if (atual?.observador) return c;
    let proximo = c;
    for (let i = 0; i < 200 && iaLigada() && !combateSolo.resultado(proximo) && combateSolo.atual(proximo).lado !== "jogador"; i++) {
      const jogador = jogadorDe(proximo);
      if (atual && jogador.vida <= 0 && !jogador.morrendo) {
        atual = { ...atual, observador: true };
        break;
      }
      if (ator(proximo).morrendo || ator(proximo).estabilizado) break;
      rolagemAutomatica = null;
      const antes = proximo;
      proximo = turnoAutomatico(proximo);
      if (rolagemAutomatica) mostrarRolagem(rolagemAutomatica, "", linhasRolagem(antes, proximo));
      if (combateSolo.resultado(proximo) || proximo.reacaoPendente || proximo.avisoAtaquePendente || proximo.reacaoMovimentoPendente) break;
      proximo = finalizarTurnoComAnimacao(proximo);
    }
    return proximo;
  }
  function finalizarTurnoComAnimacao(c, visuais = eventosVisuais) {
    const eu = ator(c);
    const proximo = combateSolo.finalizarTurno(c, resistirAlvo, testarConcentracao, resolverEfeitosArmadura,
      executarInvocacao, testarManutencaoInvocacao, (estado) => resolverGatilhos(estado, visuais),
      (estado, id) => mudar(estado, id, (x) => defesaCom(x, x.ativos || [])));
    const ultimoAnterior = proximo.historico.lastIndexOf(c.historico[c.historico.length - 1]);
    const novas = ultimoAnterior < 0 ? proximo.historico : proximo.historico.slice(ultimoAnterior + 1);
    if (eu.concentracao && novas.includes(`${eu.nome} conclui a conjuração de ${eu.concentracao.acao.nome}.`)) {
      visuais.push({ tipo: "acao", estado: c, atorId: eu.id, alvoId: eu.concentracao.alvoId,
        centro: Number.isSafeInteger(eu.concentracao.x) ? { x: eu.concentracao.x, y: eu.concentracao.y } : undefined,
        acao: eu.concentracao.acao });
    }
    return proximo;
  }
  const avancar = (c) => ate(finalizarTurnoComAnimacao(c));

  // Aplica de uma vez as habilidades persistentes escolhidas no menu do personagem; ativar custa PD e não gasta a ação.
  function aplicarPersistentes({ ativar, desativar }) {
    const c = combate();
    if (!c || ocupado || !minhaVezEm(c)) return;
    try {
      const eu = ator(c);
      let estado = { ativos: eu.ativos || [], determinacao: eu.determinacao || 0 };
      for (const nome of desativar) estado = persistentesCombate.desativar(estado, nome);
      for (const poder of ativar) estado = persistentesCombate.ativar(estado, poder);
      let proximo = combateSolo.limparAurasPersistentes(mudar(c, eu.id, (x) => ({ ...estado,
        manutencaoPersistentesRodada: c.rodada, ...defesaCom(x, estado.ativos) })));
      for (const poder of ativar) {
        const acao = todasAcoesDe(eu).find((a) => a.nome === poder.nome && a.aura);
        if (!acao) continue;
        if (proximo.agiu && (acao.tempoAtivacao || acao.invocacao)) throw new Error("A ação deste turno já foi usada.");
        const resolucao = resolverDe(eu, acao);
        const agiu = proximo.agiu;
        proximo = acao.invocacao
          ? combateSolo.usarInvocacao({ ...proximo, agiu: false }, acao, resolucao, executarInvocacao, { x: eu.x, y: eu.y },
            resistirAlvo, testarConcentracao, resolverEfeitosArmadura)
          : combateSolo.usarAcao({ ...proximo, agiu: false }, eu.id, acao, resolucao, resistirAlvo, testarConcentracao, resolverEfeitosArmadura);
        if (!acao.tempoAtivacao && !acao.invocacao) proximo = { ...proximo, agiu };
        mostrarRolagem(resolucao, eu.nome, linhasRolagem(c, proximo));
      }
      proximo = mudar(proximo, eu.id, (x) => defesaCom(x, x.ativos || []));
      for (const nome of desativar) proximo = registrarHistorico(proximo, `${eu.nome} encerrou ${nome}.`);
      for (const poder of ativar) proximo = registrarHistorico(proximo, `${eu.nome} ativou ${poder.nome}${poder.custo ? ` (−${poder.custo} PD)` : ""}.`);
      eventosVisuais.push({ tipo: "acao", estado: c, acao: { tipo: "Habilidade" }, alvoId: eu.id });
      ativacao = null;
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function confirmarManutencao(mantidos) {
    const c = combate();
    if (!c?.manutencao) return;
    try {
      const eu = ator(c);
      const r = persistentesCombate.manter({ ativos: eu.ativos || [], determinacao: eu.determinacao || 0 }, poderesDe(eu), mantidos);
      const { manutencao: _, ...resto } = mudar(c, eu.id, (x) => ({ ativos: r.ativos, determinacao: r.determinacao,
        manutencaoPersistentesRodada: c.rodada, ...defesaCom(x, r.ativos) }));
      const partes = [r.mantidas.length && `mantidas: ${r.mantidas.join(", ")}`, r.encerradas.length && `encerradas: ${r.encerradas.join(", ")}`].filter(Boolean);
      gravar(registrarHistorico(combateSolo.limparAurasPersistentes(resto), `${eu.nome} — habilidades persistentes (${partes.join("; ")}).`));
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function desenharManutencao(c) {
    let janela = $("combate-manutencao");
    if (!c?.manutencao) { janela?.remove(); return; }
    if (janela) return;
    const eu = ator(c);
    const poderes = persistentesCombate.pendentes(eu.ativos, poderesDe(eu));
    janela = document.createElement("div");
    janela.id = "combate-manutencao";
    janela.className = "combate-manutencao-janela";
    janela.setAttribute("role", "alertdialog");
    janela.setAttribute("aria-modal", "true");
    const caixa = document.createElement("div");
    caixa.className = "combate-reacao-caixa";
    const titulo = document.createElement("h3");
    titulo.textContent = `${eu.nome}: manter habilidades persistentes?`;
    const info = document.createElement("p");
    let disponivel = eu.determinacao || 0;
    const caixas = poderes.map((p) => {
      const marca = document.createElement("input");
      marca.type = "checkbox";
      marca.value = p.nome;
      marca.checked = p.custo <= disponivel;
      if (marca.checked) disponivel -= p.custo;
      marca.addEventListener("change", resumo);
      return { marca, p };
    });
    function resumo() {
      const total = caixas.filter(({ marca }) => marca.checked).reduce((soma, { p }) => soma + p.custo, 0);
      info.textContent = `Cada habilidade mantida cobra os PD de novo: ${total} PD de ${eu.determinacao || 0} disponíveis.`;
    }
    resumo();
    const confirmar = document.createElement("button");
    confirmar.type = "button";
    confirmar.textContent = "Confirmar";
    confirmar.addEventListener("click", () => confirmarManutencao(caixas.filter(({ marca }) => marca.checked).map(({ p }) => p.nome)));
    caixa.append(titulo, info, ...caixas.map(({ marca, p }) => {
      const rotulo = document.createElement("label");
      rotulo.append(marca, ` ${p.nome} (${p.custo} PD para manter)`);
      return rotulo;
    }), confirmar);
    janela.append(caixa);
    document.body.append(janela);
  }

  // Clicar no próprio personagem abre o menu de ações pessoais.
  let menuEu = null;
  // Ativação aguardando confirmação (balão abaixo do personagem).
  let ativacao = null;
  const elemento = (tag, classe, texto) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto) e.textContent = texto;
    return e;
  };

  function abrirMenuEu(c) {
    const eu = ator(c);
    menuEu = { id: eu.id, aba: null, marcados: new Set(eu.ativos || []) };
    ativacao = null;
    pendente = null;
    escolhaManual = null;
    desenhar();
  }
  function fecharMenuEu() {
    if (!menuEu) return;
    menuEu = null;
    desenhar();
  }

  function mudancasDoMenu(eu) {
    const ativosAgora = eu.ativos || [];
    const poderes = poderesDe(eu);
    return {
      ativar: poderes.filter((p) => menuEu.marcados.has(p.nome) && !ativosAgora.includes(p.nome)),
      desativar: poderes.filter((p) => !menuEu.marcados.has(p.nome) && ativosAgora.includes(p.nome)).map((p) => p.nome)
    };
  }

  function desenharMenuEu(c, eu, minhaVez) {
    let janela = $("combate-menu-eu");
    const aberta = Boolean(janela);
    const abaAnterior = janela?.dataset.aba;
    if (menuEu && (!minhaVez || menuEu.id !== eu.id || ocupado)) menuEu = null;
    if (!menuEu) { janela?.remove(); return; }
    janela?.remove();
    janela = elemento("div", "balao-menu-personagem");
    janela.id = "combate-menu-eu";
    janela.dataset.aba = menuEu.aba || "";
    if (!aberta) janela.classList.add("anima-entrada");
    janela.setAttribute("role", "group");
    janela.setAttribute("aria-label", `Menu de ${eu.nome}`);
    const abas = elemento("div", "menu-personagem-abas");
    for (const [chave, rotulo, icone] of [["itens", "Itens", "⚗"], ["invocacoes", "Invocações", "✦"], ["persistentes", "Habilidades persistentes", "◈"]]) {
      const aba = elemento("button", "", icone);
      aba.type = "button";
      aba.dataset.aba = chave;
      aba.setAttribute("aria-label", rotulo);
      aba.title = rotulo;
      aba.setAttribute("aria-expanded", String(menuEu.aba === chave));
      aba.setAttribute("aria-controls", "combate-menu-eu-painel");
      aba.addEventListener("click", () => {
        menuEu.aba = menuEu.aba === chave ? null : chave;
        desenhar();
        $("combate-menu-eu")?.querySelector(`[data-aba="${chave}"]`)?.focus();
      });
      abas.append(aba);
    }
    const fechar = elemento("button", "", "×");
    fechar.type = "button";
    fechar.setAttribute("aria-label", "Fechar menu");
    fechar.title = "Fechar menu";
    fechar.addEventListener("click", fecharMenuEu);
    abas.append(fechar);
    const painel = elemento("div", "menu-personagem-painel");
    if (menuEu.aba && abaAnterior !== menuEu.aba) painel.classList.add("anima-entrada");
    painel.id = "combate-menu-eu-painel";
    painel.setAttribute("role", "region");
    painel.setAttribute("aria-label", { itens: "Itens", invocacoes: "Invocações", persistentes: "Habilidades persistentes" }[menuEu.aba] || "Ações");
    painel.hidden = !menuEu.aba;
    if (menuEu.aba === "itens") {
      const itens = acoesDoTurno(c).map((acao, indice) => ({ acao, indice })).filter(({ acao }) => acao.tipo === "Item");
      if (!itens.length) painel.append(elemento("p", "", "Nenhum item utilizável equipado."));
      for (const { acao, indice } of itens) {
        const bloqueio = c.agiu ? "ação do turno já usada" : combateSolo.motivoBloqueio(eu, acao)?.split(":")[0];
        const botao = elemento("button", "", `${acao.nome}${itensCombate.resumo(acao) ? ` · ${itensCombate.resumo(acao)}` : ""}${acao.totalItem ? ` (${Math.max(0, acao.totalItem - (eu.usados?.[acao.chaveItem] || 0))} restante(s))` : ""}${bloqueio ? ` · ${bloqueio}` : ""}`);
        botao.type = "button";
        botao.disabled = Boolean(bloqueio);
        botao.addEventListener("click", () => {
          escolhaManual = String(indice);
          pendente = { x: eu.x, y: eu.y };
          menuEu = null;
          desenhar();
        });
        painel.append(botao);
      }
      painel.append(elemento("p", "dica-menu", "Escolha o item, selecione o alvo no mapa e confirme no balão."));
    } else if (menuEu.aba === "invocacoes") {
      const invocacoes = acoesDoTurno(c).map((acao, indice) => ({ acao, indice })).filter(({ acao }) => acao.invocacao);
      if (!invocacoes.length) painel.append(elemento("p", "", "Nenhuma invocação disponível."));
      for (const { acao, indice } of invocacoes) {
        const restantes = combateSolo.usosInvocacaoRestantes(eu, acao);
        const bloqueio = c.agiu ? "ação do turno já usada" : motivoBloqueioInvocacao(eu, acao, c);
        const botao = elemento("button", "", `${acao.nome} (${restantes} uso(s) restante(s))${bloqueio ? ` · ${bloqueio}` : ""}`);
        botao.type = "button";
        botao.disabled = Boolean(bloqueio);
        botao.addEventListener("click", () => {
          escolhaManual = String(indice);
          pendente = { x: eu.x, y: eu.y };
          menuEu = null;
          desenhar();
        });
        painel.append(botao);
      }
    } else if (menuEu.aba === "persistentes") {
      const poderes = poderesDe(eu);
      const resumo = elemento("p", "dica-menu");
      const revisar = elemento("button", "principal", "Revisar ativação");
      revisar.type = "button";
      const atualizar = () => {
        const { ativar, desativar } = mudancasDoMenu(eu);
        const custo = ativar.reduce((soma, p) => soma + p.custo, 0);
        resumo.textContent = `Custo: ${custo} PD de ${eu.determinacao || 0} disponíveis. Ativar não gasta a ação.`;
        revisar.disabled = !ativar.length && !desativar.length;
      };
      if (!poderes.length) painel.append(elemento("p", "", "Este personagem não tem habilidades persistentes."));
      for (const p of poderes) {
        const rotulo = elemento("label", "marca");
        const marca = document.createElement("input");
        marca.type = "checkbox";
        marca.checked = menuEu.marcados.has(p.nome);
        marca.addEventListener("change", () => { if (marca.checked) menuEu.marcados.add(p.nome); else menuEu.marcados.delete(p.nome); atualizar(); });
        const estado = eu.concentracao?.acao?.nome === p.nome ? " · em conjuração"
          : (eu.ativos || []).includes(p.nome) ? " · ativa" : "";
        rotulo.append(marca, ` ${p.nome} (${p.custo} PD${estado})`);
        painel.append(rotulo);
      }
      revisar.addEventListener("click", () => {
        ativacao = { id: eu.id, ...mudancasDoMenu(eu) };
        menuEu = null;
        desenhar();
      });
      atualizar();
      painel.append(resumo, revisar);
    }
    janela.append(abas, painel);
    document.querySelector(".equipes").append(janela);
    posicionarBalao(janela, eu.x, eu.y);
  }

  // Os balões acompanham a câmera e escolhem o lado com mais espaço na área do mapa.
  function posicionarBalao(balao, x, y) {
    const area = document.querySelector(".equipes");
    const hex = balao && document.querySelector(`#combate-grade .combate-hex[data-x="${x}"][data-y="${y}"]`);
    if (!balao || !area || !hex) return;
    const r = hex.getBoundingClientRect();
    const a = area.getBoundingClientRect();
    const g = $("combate-grade").getBoundingClientRect();
    const dentro = g.width === 0 || (r.left + r.width / 2 >= g.left && r.left + r.width / 2 <= g.right && r.top + r.height / 2 >= g.top && r.top + r.height / 2 <= g.bottom);
    balao.hidden = !dentro;
    const meio = r.left - a.left + r.width / 2;
    const metade = balao.offsetWidth / 2;
    balao.style.left = `${Math.max(metade, Math.min(a.width - metade, meio))}px`;
    if (balao.id !== "combate-menu-eu") {
      balao.style.maxHeight = `${a.height}px`;
      balao.style.overflowY = "auto";
      const altura = Math.min(balao.offsetHeight, a.height);
      const abaixo = r.top + r.height - a.top + 6;
      const acima = r.top - a.top - altura - 6;
      const topo = abaixo + altura <= a.height || acima < 0 ? abaixo : acima;
      balao.style.top = `${Math.max(0, Math.min(a.height - altura, topo))}px`;
    }
    if (balao.id === "combate-menu-eu") {
      balao.style.width = `${r.width}px`;
      balao.style.height = `${r.height}px`;
      balao.style.setProperty("--menu-largura", `${r.width}px`);
      const centro = Math.max(r.width / 2, Math.min(a.width - r.width / 2, meio));
      const topo = Math.max(0, Math.min(a.height - r.height, r.bottom - a.top + 6));
      balao.style.left = `${centro}px`;
      balao.style.top = `${topo}px`;
      const painel = balao.querySelector(".menu-personagem-painel");
      if (painel && !painel.hidden) {
        const largura = painel.offsetWidth;
        painel.style.left = `${r.width / 2 + Math.max(largura / 2, Math.min(a.width - largura / 2, centro)) - centro}px`;
        const espacoAbaixo = Math.max(0, a.height - topo - r.height - 6);
        const espacoAcima = Math.max(0, topo - 6);
        const acima = espacoAbaixo < painel.scrollHeight && espacoAcima > espacoAbaixo;
        painel.style.maxHeight = `${acima ? espacoAcima : espacoAbaixo}px`;
        painel.classList.toggle("menu-painel-acima", acima);
      }
    }
  }
  function posicionarBalaos() {
    const c = combate();
    if (!c) return;
    if (menuEu) { const eu = ator(c); posicionarBalao($("combate-menu-eu"), eu.x, eu.y); }
    if (ativacao) { const eu = ator(c); posicionarBalao($("combate-confirmar-ativacao"), eu.x, eu.y); }
    if (pendente) posicionarBalao($("combate-balao-alvo"), pendente.x, pendente.y);
    if (pendente) posicionarBalao($("combate-balao-movimento"), pendente.x, pendente.y);
    if (c.avisoAtaquePendente) {
      const atacante = c.combatentes.find((x) => x.id === c.avisoAtaquePendente.atacanteId);
      if (atacante) posicionarBalao($("combate-aviso-ataque"), atacante.x, atacante.y);
    }
    if (c.reacaoMovimentoPendente) {
      const jogador = jogadorDe(c);
      posicionarBalao($("combate-reacao"), jogador.x, jogador.y);
    } else if (c.reacaoPendente) {
      const jogador = jogadorDe(c);
      posicionarBalao($("combate-reacao"), jogador.x, jogador.y);
    }
  }

  function desenharAtivacao(c, eu, minhaVez) {
    const aberta = Boolean($("combate-confirmar-ativacao"));
    $("combate-confirmar-ativacao")?.remove();
    if (ativacao && (!minhaVez || ativacao.id !== eu.id || ocupado)) ativacao = null;
    if (!ativacao) return;
    const custo = ativacao.ativar.reduce((soma, p) => soma + p.custo, 0);
    const balao = elemento("div", "balao-ativacao");
    if (!aberta) balao.classList.add("anima-entrada");
    balao.id = "combate-confirmar-ativacao";
    balao.setAttribute("role", "alertdialog");
    balao.setAttribute("aria-label", "Confirmar ativação das habilidades");
    const lista = elemento("ul");
    for (const p of ativacao.ativar) lista.append(elemento("li", "", `Ativar ${p.nome}${p.custo ? ` (−${p.custo} PD)` : ""}`));
    for (const nome of ativacao.desativar) lista.append(elemento("li", "", `Encerrar ${nome}`));
    const confirmar = elemento("button", "principal", "Confirmar");
    confirmar.type = "button";
    confirmar.addEventListener("click", () => aplicarPersistentes(ativacao));
    const cancelar = elemento("button", "secundario", "Cancelar");
    cancelar.type = "button";
    cancelar.addEventListener("click", () => { ativacao = null; desenhar(); });
    const botoes = elemento("div", "botoes");
    botoes.append(confirmar, cancelar);
    balao.append(elemento("strong", "", "Confirmar ativação?"), lista, elemento("small", "", `Custo total: ${custo} PD de ${eu.determinacao || 0}.`), botoes);
    document.querySelector(".equipes").append(balao);
    posicionarBalaos();
  }

  // Tocar num alvo abre, logo abaixo dele, as ações possíveis contra ele.
  function desenharBalaoAlvo(c, eu, minhaVez) {
    const alvoAnterior = $("combate-balao-alvo")?.dataset.alvoId;
    $("combate-balao-alvo")?.remove();
    const alvo = pendente && minhaVez && !ocupado ? ocupante(c, pendente.x, pendente.y) : null;
    if (!alvo || alvo.id === eu.id) return;
    const distancia = combateSolo.distancia(eu, alvo);
    const balao = elemento("div", "balao-ativacao balao-alvo");
    balao.dataset.alvoId = alvo.id;
    if (alvoAnterior !== alvo.id) balao.classList.add("anima-entrada");
    balao.id = "combate-balao-alvo";
    balao.setAttribute("role", "dialog");
    balao.setAttribute("aria-label", `Ações contra ${alvo.nome}`);
    const fechar = elemento("button", "balao-fechar", "×");
    fechar.type = "button";
    fechar.setAttribute("aria-label", "Fechar");
    fechar.addEventListener("click", () => { pendente = null; escolhaManual = null; desenhar(); });
    const selecionada = acaoEscolhida(c);
    if (selecionada?.tipo === "Item") {
      balao.append(elemento("strong", "", `Usar ${selecionada.nome.replace(/^Usar /, "")} em ${alvo.nome}?`));
      const confirmar = elemento("button", "principal", "Confirmar uso");
      confirmar.type = "button";
      confirmar.addEventListener("click", confirmarAcao);
      const cancelar = elemento("button", "secundario", "Cancelar");
      cancelar.type = "button";
      cancelar.addEventListener("click", () => { pendente = null; escolhaManual = null; desenhar(); });
      balao.append(confirmar, cancelar);
      document.querySelector(".equipes").append(balao);
      posicionarBalaos();
      return;
    }
    const escolher = (valor) => {
      escolhaManual = valor;
      $("combate-acao").value = valor;
      const acao = acoesDoTurno(c)[Number(valor)];
      if (acao?.tipo === "Item") desenhar();
      else confirmarAcao();
    };
    const adicionarControlePD = (acoes) => {
      if (!acoes.some((a) => a.custoPD > 0)) return;
      const rotulo = elemento("label", "marca");
      const entrada = document.createElement("input");
      entrada.type = "checkbox";
      entrada.checked = $("combate-pd").checked;
      entrada.addEventListener("change", () => { $("combate-pd").checked = entrada.checked; });
      rotulo.append(entrada, " Gastar PD ao usar");
      balao.append(rotulo);
    };
    const botoes = elemento("div", "balao-acoes");
    const acoes = acoesDoTurno(c);
    acoes.forEach((acao, indice) => {
      if (acao.invocacao) return;
      const alcance = combateSolo.alcanceEfetivo(eu, acao);
      const bloqueio = c.agiu ? "ação já usada" : combateSolo.motivoBloqueio(eu, acao)?.split(":")[0]
        || (alcance === null || alcance === undefined ? "sem alcance definido" : distancia > alcance ? `fora de alcance (${distancia}/${alcance})` : !combateSolo.linhaLivre(c, eu, alvo, alcance) ? "linha bloqueada" : "");
      const b = elemento("button", "", `${acao.nome}${acao.custoPD ? ` (${acao.custoPD} PD)` : ""}${bloqueio ? ` · ${bloqueio}` : ""}`);
      b.type = "button";
      b.disabled = Boolean(bloqueio);
      b.addEventListener("click", () => escolher(String(indice)));
      botoes.append(b);
    });
    if (eu.lado === "jogador" && alvo.tipo === "npc" && alvo.lado === "inimigo" && !alvo.independente) {
      const b = elemento("button", "", "Convencer (Carisma + Emoção)");
      b.type = "button";
      b.disabled = c.agiu;
      b.addEventListener("click", () => escolher("convencer"));
      botoes.append(b);
    }
    const cabecalho = elemento("div", "balao-cabecalho");
    cabecalho.append(elemento("strong", "", `${alvo.nome} · PV ${alvo.vida}/${alvo.vidaMaxima}`), fechar);
    balao.append(cabecalho, elemento("small", "", `Distância ${distancia}. Escolha a ação:`));
    adicionarControlePD(acoes);
    balao.append(botoes);
    document.querySelector(".equipes").append(balao);
    posicionarBalaos();
  }

  function desenharBalaoMovimento(c, eu, minhaVez) {
    const destinoAnterior = $("combate-balao-movimento")?.dataset.destino;
    $("combate-balao-movimento")?.remove();
    const selecionada = acaoEscolhida(c);
    const propriaCasa = selecionada?.invocacao && pendente?.x === eu.x && pendente?.y === eu.y;
    const destino = pendente && minhaVez && (!alvoNaSelecao(c, pendente, eu) || propriaCasa) ? pendente : null;
    if (!destino) return;
    const prepararBalao = (balao) => {
      balao.dataset.destino = `${destino.x},${destino.y}`;
      if (destinoAnterior !== balao.dataset.destino) balao.classList.add("anima-entrada");
    };
    const acao = acaoEscolhida(c);
    if (acao?.invocacao) {
      const bloqueio = (c.agiu ? "ação já usada" : motivoBloqueioInvocacao(eu, acao, c))
        || (combateSolo.distancia(eu, destino) > acao.invocacao.alcance ? "fora de alcance"
          : !combateSolo.linhaLivre(c, eu, destino, acao.invocacao.alcance) ? "parede bloqueia a visão"
            : acao.invocacao.materialInvocacao === "restos" && !restosUsaveis(c, eu, acao.invocacao.alcance).some((r) => r.x === destino.x && r.y === destino.y)
              ? "escolha um cadáver ou restos orgânicos" : "");
      const balao = elemento("div", "balao-ativacao balao-movimento");
      prepararBalao(balao);
      balao.id = "combate-balao-movimento";
      balao.setAttribute("role", "alertdialog");
      balao.setAttribute("aria-label", "Confirmar invocação");
      balao.append(elemento("small", "", bloqueio || `Usar ${acao.nome} nesta posição${acao.custoPD ? ` (${acao.custoPD} PD)` : ""}?`));
      const confirmar = elemento("button", "principal", "Confirmar invocação");
      confirmar.type = "button";
      confirmar.disabled = Boolean(bloqueio);
      confirmar.addEventListener("click", confirmarAcao);
      const cancelar = elemento("button", "secundario", "Cancelar");
      cancelar.type = "button";
      cancelar.addEventListener("click", () => { pendente = null; escolhaManual = null; desenhar(); });
      balao.append(confirmar, cancelar);
      const custoMovimento = custosDoJogador(c, eu).get(`${destino.x},${destino.y}`);
      if (custoMovimento > 0 && custoMovimento <= combateSolo.movimentoDe(eu) - c.movido
        && combateSolo.posicaoPermitida(c, eu, destino.x, destino.y)) {
        const mover = elemento("button", "secundario", "Mover para cá");
        mover.type = "button";
        mover.addEventListener("click", confirmarMovimento);
        balao.append(mover);
      }
      document.querySelector(".equipes").append(balao);
      posicionarBalaos();
      return;
    }
    if (acao && Number.isSafeInteger(acao.area) && acao.area > 1) {
      const alcance = combateSolo.alcanceEfetivo(eu, acao);
      const distancia = combateSolo.distancia(eu, destino);
      const bloqueio = c.agiu ? "ação já usada" : combateSolo.motivoBloqueio(eu, acao)?.split(":")[0]
        || (alcance === null || alcance === 0 ? "não pode ser apontada para o chão"
          : distancia > alcance ? `fora de alcance (${distancia}/${alcance})`
            : combateSolo.obstaculoEm(c, destino.x, destino.y) === "parede" ? "parede no centro da área"
              : !combateSolo.linhaLivre(c, eu, destino, alcance) ? "parede bloqueia a visão" : "");
      const balao = elemento("div", "balao-ativacao balao-movimento");
      prepararBalao(balao);
      balao.id = "combate-balao-movimento";
      balao.setAttribute("role", "alertdialog");
      balao.setAttribute("aria-label", "Confirmar ação em área");
      balao.append(elemento("small", "", bloqueio
        ? `Centro em ${destino.x + 1},${destino.y + 1}: ${bloqueio}.`
        : `${acao.tipo === "Item" ? "Usar item" : "Usar ação"} ${acao.nome.replace(/^Usar /, "")} nesta área de ${acao.area} casas?`));
      const botoes = elemento("div", "botoes");
      if (acao.custoPD > 0) {
        const rotuloPD = elemento("label", "marca");
        const entradaPD = document.createElement("input");
        entradaPD.type = "checkbox";
        entradaPD.checked = $("combate-pd").checked;
        entradaPD.addEventListener("change", () => { $("combate-pd").checked = entradaPD.checked; });
        rotuloPD.append(entradaPD, " Gastar PD ao usar");
        balao.append(rotuloPD);
      }
      const confirmar = elemento("button", "principal", acao.tipo === "Item" ? "Confirmar uso" : "Confirmar ação");
      confirmar.type = "button";
      confirmar.disabled = Boolean(bloqueio);
      confirmar.addEventListener("click", confirmarAcao);
      const cancelar = elemento("button", "secundario", "Cancelar");
      cancelar.type = "button";
      cancelar.addEventListener("click", () => { pendente = null; escolhaManual = null; desenhar(); });
      botoes.append(confirmar, cancelar);
      balao.append(botoes);
      document.querySelector(".equipes").append(balao);
      posicionarBalaos();
      return;
    }
    const custo = custosDoJogador(c, eu).get(`${destino.x},${destino.y}`) ?? Infinity;
    const restante = combateSolo.movimentoDe(eu) - c.movido;
    if (custo < 1 || custo > restante || !combateSolo.posicaoPermitida(c, eu, destino.x, destino.y)) return;
    const balao = elemento("div", "balao-ativacao balao-movimento");
    prepararBalao(balao);
    balao.id = "combate-balao-movimento";
    balao.setAttribute("role", "dialog");
    balao.setAttribute("aria-label", "Confirmar movimento");
    const texto = elemento("small", "", `Mover para ${destino.x + 1},${destino.y + 1}? Custo: ${custo} hex.`);
    const botoes = elemento("div", "botoes");
    const confirmar = elemento("button", "principal", "Confirmar movimento");
    confirmar.type = "button";
    confirmar.addEventListener("click", confirmarMovimento);
    const cancelar = elemento("button", "secundario", "Cancelar");
    cancelar.type = "button";
    cancelar.addEventListener("click", () => { pendente = null; desenhar(); });
    botoes.append(confirmar, cancelar);
    balao.append(texto);
    const acoesArea = acoesDoTurno(c).map((acao, indice) => ({ acao, indice }))
      .filter(({ acao }) => Number.isSafeInteger(acao.area) && acao.area > 1);
    if (acoesArea.length) {
      balao.append(elemento("strong", "", "Ou escolha uma ação de área:"));
      const listaArea = elemento("div", "balao-acoes");
      for (const { acao, indice } of acoesArea) {
        const alcance = combateSolo.alcanceEfetivo(eu, acao);
        const distancia = combateSolo.distancia(eu, destino);
        const bloqueio = c.agiu ? "ação já usada" : combateSolo.motivoBloqueio(eu, acao)?.split(":")[0]
          || (alcance === null || alcance === 0 ? "não pode ser apontada para o chão"
            : distancia > alcance ? `fora de alcance (${distancia}/${alcance})`
              : combateSolo.obstaculoEm(c, destino.x, destino.y) === "parede" ? "parede no centro da área"
                : !combateSolo.linhaLivre(c, eu, destino, alcance) ? "parede bloqueia a visão" : "");
        const botao = elemento("button", "", `${acao.nome}${bloqueio ? ` · ${bloqueio}` : ""}`);
        botao.type = "button";
        botao.disabled = Boolean(bloqueio);
        botao.addEventListener("click", () => {
          escolhaManual = String(indice);
          $("combate-acao").value = String(indice);
          desenhar();
        });
        listaArea.append(botao);
      }
      balao.append(listaArea);
    }
    const invocacoes = acoesDoTurno(c).map((poder, indice) => ({ poder, indice })).filter(({ poder }) => poder.invocacao);
    if (invocacoes.length) {
      balao.append(elemento("strong", "", "Ou escolha uma invocação:"));
      for (const { poder, indice } of invocacoes) {
        const botao = elemento("button", "", poder.nome);
        botao.type = "button";
        botao.disabled = c.agiu || !podeInvocar(eu, poder, c) || combateSolo.distancia(eu, destino) > poder.invocacao.alcance;
        botao.addEventListener("click", () => { escolhaManual = String(indice); $("combate-acao").value = String(indice); desenhar(); });
        balao.append(botao);
      }
    }
    balao.append(botoes);
    document.querySelector(".equipes").append(balao);
    posicionarBalaos();
  }

  function desenharAvisoAtaque(c) {
    const aberta = Boolean($("combate-aviso-ataque"));
    $("combate-aviso-ataque")?.remove();
    const pendencia = c?.avisoAtaquePendente;
    if (!pendencia) return;
    const atacante = c.combatentes.find((x) => x.id === pendencia.atacanteId);
    const alvo = c.combatentes.find((x) => x.id === (pendencia.reacaoAlvoId || pendencia.alvoId));
    if (!atacante || !alvo) return;
    const balao = elemento("div", "balao-ativacao balao-aviso-ataque");
    if (!aberta) balao.classList.add("anima-entrada");
    balao.id = "combate-aviso-ataque";
    balao.setAttribute("role", "group");
    balao.setAttribute("aria-label", "Escolher reação antes do ataque");
    balao.append(elemento("strong", "aviso-ataque", `${atacante.nome} vai atacar ${alvo.nome}.`));
    const botoes = elemento("div", "balao-acoes");
    const arma = equipamentoSolo.armaPrincipal(acoesDe(alvo));
    const podeContraAtacar = arma && combateSolo.distancia(alvo, atacante) <= (combateSolo.alcanceEfetivo(alvo, arma) || 0)
      && combateSolo.linhaLivre(c, alvo, atacante, combateSolo.alcanceEfetivo(alvo, arma) || 0);
    for (const [chave, reacao] of Object.entries(reacoes)) {
      if (chave === "contra-atacar" && !podeContraAtacar) continue;
      const botao = elemento("button", "", reacao.rotulo);
      botao.type = "button";
      botao.addEventListener("click", () => confirmarAtaqueAvisado(chave));
      botoes.append(botao);
    }
    const nenhuma = elemento("button", "", "Não reagir");
    nenhuma.type = "button";
    nenhuma.addEventListener("click", () => confirmarAtaqueAvisado("nenhuma"));
    botoes.append(nenhuma);
    balao.append(botoes);
    document.querySelector(".equipes").append(balao);
    posicionarBalaos();
  }

  function responderReacaoMovimento(escolha) {
    const c = combate();
    if (!c?.reacaoMovimentoPendente) return;
    try {
      const jogador = jogadorDe(c);
      const arma = equipamentoSolo.armaPrincipal(acoesDe(jogador));
      if (escolha === "atacar" && !arma) throw new Error("O personagem não tem uma arma para usar nesta reação.");
      let resolucao;
      if (escolha === "atacar") resolucao = resolverDe(jogador, arma);
      let proximo = resolverGatilhos(combateSolo.resolverReacaoMovimento(c, escolha, arma, () => resolucao, resistirAlvo, testarConcentracao, resolverEfeitosArmadura));
      if (escolha === "atacar") eventosVisuais.push({ tipo: "acao", estado: c, atorId: jogador.id, alvoId: ator(c).id, acao: arma });
      if (resolucao) mostrarRolagem(resolucao, ator(c).nome);
      if (!combateSolo.resultado(proximo)) proximo = ator(proximo).vida <= 0 ? avancar(proximo) : ate(proximo);
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function confirmarAtaqueAvisado(escolha = "nenhuma") {
    const c = combate();
    if (!c?.avisoAtaquePendente || ocupado) return;
    try {
      rolagemAutomatica = null;
      let proximo = combateSolo.resolverAtaqueAvisado(c, (x, acao) => {
        const resolucao = resolverDe(x, acao);
        if (resolucao.dados?.length) rolagemAutomatica = resolucao;
        return resolucao;
      }, resistirAlvo, testarConcentracao, resolverEfeitosArmadura);
      eventosVisuais.push({ tipo: "acao", estado: c, atorId: c.avisoAtaquePendente.atacanteId,
        alvoId: c.avisoAtaquePendente.alvoId, acao: c.avisoAtaquePendente.acao });
      if (rolagemAutomatica) mostrarRolagem(rolagemAutomatica, "", linhasRolagem(c, proximo));
      if (proximo.reacaoPendente) {
        const { total, danoContra, naturezaContra, medo } = rolarReacao(proximo, escolha);
        proximo = combateSolo.resolverReacao(proximo, escolha, total, resistirAlvo, danoContra, testarConcentracao, resolverEfeitosArmadura, naturezaContra);
        if (medo) proximo = registrarHistorico(proximo, `${jogadorDe(proximo).nome}: dado de medo ${medo.valor}, ${medo.invalidados} dado(s) invalidado(s) na reação.`);
        const reagenteId = c.avisoAtaquePendente.reacaoAlvoId || c.avisoAtaquePendente.alvoId;
        if (escolha !== "nenhuma") eventosVisuais.push({ tipo: "acao", estado: c, atorId: reagenteId,
          alvoId: escolha === "contra-atacar" ? c.avisoAtaquePendente.atacanteId : reagenteId, acao: { tipo: "Reação" } });
      }
      proximo = resolverGatilhos(proximo);
      proximo = mudar(proximo, c.avisoAtaquePendente.atacanteId, (x) => defesaCom(x, x.ativos || []));
      if (!proximo.reacaoPendente && !combateSolo.resultado(proximo)) proximo = avancar(proximo);
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function selecionar(x, y) {
    const c = combate();
    if (c && pincelAtivo && !ocupado) {
      try { gravar(cenaCombate.pintarTerreno(c, x, y, $("tipo-terreno").value,
        $("tamanho-parede").value === "" ? undefined : Number($("tamanho-parede").value))); }
      catch (erro) { aviso(erro.message); }
      return;
    }
    if (!c || ocupado || !minhaVezEm(c)) return;
    const eu = ator(c);
    if (eu.vida > 0 && !eu.concentracao && eu.x === x && eu.y === y && (poderesDe(eu).length || acoesDoTurno(c).some((a) => a.tipo === "Item" || a.invocacao))) { abrirMenuEu(c); return; }
    pendente = pendente && pendente.x === x && pendente.y === y ? null : { x, y };
    aviso("");
    desenhar();
  }

  function gravar(c, grade = atual.grade) {
    c = resolverGatilhos(c);
    return salvar({ ...atual, ...(grade ? { grade } : {}), combate: c }).then(() => {
      const resultado = combateSolo.resultado(c);
      if (resultado === "derrota") aviso("");
      else if (resultado === "vitoria") aviso("Vitória! Os inimigos foram derrotados.");
    });
  }

  function testarMorte(id) {
    const c = combate();
    if (!c || ocupado || atual.observador || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente || c.manutencao) return;
    try {
      const alvo = c.combatentes.find((x) => x.id === id);
      if (!alvo?.morrendo) throw new Error("O participante não está morrendo.");
      if (!fonteDe(alvo).dados) throw new Error(`A ficha de ${alvo.nome} não está disponível para o teste de morte.`);
      const rolagem = resolverDe(alvo, { nome: "Teste de morte", tipo: "Teste", atributo: "fisico", pericia: "vigor", dano: "", cura: "", ataque: false });
      if (!rolagem.teste) throw new Error(`Não foi possível rolar Físico + Vigor para ${alvo.nome}.`);
      let proximo = combateSolo.sortearTesteMorte(c, id, rolagem);
      mostrarRolagem(rolagem, alvo.nome, [proximo.historico.at(-1)]);
      if (ator(proximo).id === id && !proximo.combatentes.find((x) => x.id === id).morrendo
        && !proximo.combatentes.find((x) => x.id === id).estabilizado && proximo.combatentes.find((x) => x.id === id).vida === 0
        && !combateSolo.resultado(proximo)) proximo = avancar(proximo);
      $("teste-morte").disabled = true;
      $("status-combatentes").querySelectorAll("button").forEach((botao) => { botao.disabled = true; });
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); }
  }

  function confirmarMovimento() {
    const c = combate();
    if (!c || !pendente || alvoNaSelecao(c, pendente, ator(c))) return;
    try {
      const destino = pendente;
      pendente = null;
      escolhaManual = null;
      const proximo = resolverGatilhos(combateSolo.mover(c, destino.x, destino.y, resistirAlvo, testarConcentracao, resolverEfeitosArmadura));
      const posicao = proximo.combatentes.find((x) => x.id === ator(c).id);
      eventosVisuais.push({ tipo: "movimento", estado: c, destino: { x: posicao.x, y: posicao.y } });
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function confirmarAcao() {
    const c = combate();
    const alvo = c && pendente ? alvoNaSelecao(c, pendente, ator(c)) : null;
    if (!c || !pendente || !minhaVezEm(c)) return;
    try {
      const eu = ator(c);
      let proximo;
      if (escolhaManual === "convencer" && alvo) {
        const teste = resolverDe(eu, { pericia: "carisma", atributo: "emocao" }).teste;
        proximo = combateSolo.convencer(c, alvo.id, teste?.total || 0);
        eventosVisuais.push({ tipo: "acao", estado: c, alvoId: alvo.id, acao: { tipo: "Teste" } });
      } else {
        const acao = acaoEscolhida(c);
        if (!acao) return aviso("Escolha uma ação.");
        if (!alvo && !acao.invocacao && (!Number.isSafeInteger(acao.area) || acao.area <= 1)) return;
        const custo = acao.invocacao || $("combate-pd").checked ? acao.custoPD || 0 : 0;
        if (custo > (eu.determinacao || 0)) throw new Error(`Determinação insuficiente: ${eu.determinacao || 0} PD para um custo de ${custo}.`);
        if (acao.chaveItem && (eu.usados?.[acao.chaveItem] || 0) >= acao.totalItem) throw new Error("Não há mais unidades deste item.");
        const resolucao = resolverDe(eu, acao);
        proximo = acao.invocacao
          ? combateSolo.usarInvocacao(c, acao, resolucao, executarInvocacao, pendente, resistirAlvo, testarConcentracao, resolverEfeitosArmadura)
          : alvo
          ? combateSolo.usarAcao(c, alvo.id, acao, resolucao, resistirAlvo, testarConcentracao, resolverEfeitosArmadura)
          : combateSolo.usarAcaoNoChao(c, pendente.x, pendente.y, acao, resolucao, resistirAlvo, testarConcentracao, resolverEfeitosArmadura);
        eventosVisuais.push({ tipo: "acao", estado: c, alvoId: alvo?.id, centro: { ...pendente }, acao });
        mostrarRolagem(resolucao, alvo?.nome || `área ${pendente.x + 1},${pendente.y + 1}`, linhasRolagem(c, proximo));
        proximo = mudar(proximo, eu.id, (x) => ({
          ...(custo ? { determinacao: x.determinacao - custo } : {}),
          ...(acao.chaveItem ? { usados: { ...x.usados, [acao.chaveItem]: (x.usados?.[acao.chaveItem] || 0) + 1 } } : {}),
          ...(acao.precisaMunicao && acao.chaveItem ? { municaoGasta: true } : {})
        }));
        if (acao.chaveItem && !acao.precisaMunicao) proximo = registrarHistorico(proximo, `${eu.nome} usou ${acao.nome.replace(/^Usar /, "")}.`);
      }
      pendente = null;
      escolhaManual = null;
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }
  const registrarHistorico = (c, texto) => ({ ...c, historico: [...c.historico, texto].slice(-200) });

  function terminarTurno() {
    const c = combate();
    if (!c || !minhaVezEm(c)) return;
    try {
      pendente = null;
      escolhaManual = null;
      gravar(avancar(c));
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); }
  }

  // Com a IA desligada, o mestre decide o que cada aliado e inimigo faz; ao religar, a IA retoma a partir do turno atual.
  function alternarIa() {
    if (!atual || atual.observador || ocupado || combate()?.reacaoPendente || combate()?.avisoAtaquePendente
      || combate()?.reacaoMovimentoPendente || combate()?.manutencao) return;
    try {
      const ia = !iaLigada();
      atual = { ...atual, ia };
      pendente = null;
      gravar(ia ? ate(combate()) : combate());
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }
  function alternarObservador() {
    const c = combate();
    if (!atual || ocupado || !c || c.reacaoPendente || c.avisoAtaquePendente
      || c.reacaoMovimentoPendente || c.manutencao || combateSolo.resultado(c)) return;
    if (timerObservador !== null) {
      window.clearTimeout(timerObservador);
      timerObservador = null;
    }
    previaObservador = null;
    const jogador = jogadorDe(c);
    atual = { ...atual, observador: !atual.observador,
      ...(atual.observador && jogador.vida <= 0 && !jogador.morrendo ? { ia: false } : {}) };
    pendente = null;
    gravar(ate(combate()));
  }

  const reacoes = {
    defender: { rotulo: "Defender", dica: "Se vencer, sofre metade do dano.", acao: { pericia: "atletismo", atributo: "fisico" } },
    esquivar: { rotulo: "Esquivar", dica: "Se vencer, evita o ataque.", acao: { pericia: "acrobacia", atributo: "fisico" } },
    "contra-atacar": { rotulo: "Contra-atacar", dica: "Se vencer, evita o ataque e revida.", acao: { pericia: "luta", atributo: "fisico" } }
  };

  function rolarReacao(c, escolhaReacao) {
    let total = 0;
    let medo;
    if (escolhaReacao !== "nenhuma") {
      const heroiC = jogadorDe(c);
      if (escolhaReacao === "contra-atacar") {
        const atacante = c.combatentes.find((x) => x.id === c.reacaoPendente.atacanteId);
        const arma = equipamentoSolo.armaPrincipal(acoesDe(heroiC));
        if (!arma || !atacante || combateSolo.distancia(heroiC, atacante) > (combateSolo.alcanceEfetivo(heroiC, arma) || 0)
          || !combateSolo.linhaLivre(c, heroiC, atacante, combateSolo.alcanceEfetivo(heroiC, arma) || 0)) throw new Error("O atacante está fora da zona de ameaça.");
      }
      const base = fonteDe(heroiC);
      const fonte = { ...base, penalidades: { ...combateSolo.penalidadesDe(heroiC), passosDado: combateSolo.passosDeReacao(c) } };
      const resultado = equipamentoSolo.resolver(fonte, reacoes[escolhaReacao].acao);
      total = resultado.teste?.total || 0;
      medo = resultado.medo;
    }
    let danoContra;
    let naturezaContra;
    if (escolhaReacao === "contra-atacar" && total >= c.reacaoPendente.resolucao.teste.total) {
      const heroiC = jogadorDe(c);
      const arma = equipamentoSolo.armaPrincipal(acoesDe(heroiC));
      if (arma) {
        naturezaContra = arma.natureza;
        const revide = resolverDe(heroiC, arma);
        mostrarRolagem(revide, ator(c).nome);
        danoContra = equipamentoSolo.danoCausado(revide);
      }
    }
    return { total, danoContra, naturezaContra, medo };
  }

  // A reação pode ser uma só por golpe; cada reação do round tira um passo dos dados.
  function reagir(escolhaReacao) {
    const c = combate();
    if (!c?.reacaoPendente) return;
    try {
      const { total, danoContra, naturezaContra, medo } = rolarReacao(c, escolhaReacao);
      let proximo = resolverGatilhos(combateSolo.resolverReacao(c, escolhaReacao, total, resistirAlvo, danoContra, testarConcentracao, resolverEfeitosArmadura, naturezaContra));
      if (medo) proximo = registrarHistorico(proximo, `${jogadorDe(proximo).nome}: dado de medo ${medo.valor}, ${medo.invalidados} dado(s) invalidado(s) na reação.`);
      if (escolhaReacao !== "nenhuma") eventosVisuais.push({ tipo: "acao", estado: c, atorId: jogadorDe(c).id,
        alvoId: escolhaReacao === "contra-atacar" ? c.reacaoPendente.atacanteId : jogadorDe(c).id, acao: { tipo: "Reação" } });
      if (!combateSolo.resultado(proximo)) proximo = avancar(proximo);
      gravar(proximo);
    } catch (erro) { eventosVisuais.length = 0; aviso(erro.message); desenhar(); }
  }

  function desenharReacao(c) {
    let janela = $("combate-reacao");
    const aberta = Boolean(janela);
    if (!c?.reacaoPendente && !c?.reacaoMovimentoPendente) { janela?.remove(); return; }
    if (janela) janela.remove();
    janela = elemento("div", "combate-reacao");
    if (!aberta) janela.classList.add("anima-entrada");
    janela.id = "combate-reacao";
    janela.setAttribute("role", "group");
    const caixa = elemento("div", "combate-reacao-caixa");
    if (c.reacaoMovimentoPendente) {
      const jogador = jogadorDe(c);
      const arma = equipamentoSolo.armaPrincipal(acoesDe(jogador));
      if (arma) {
        const atacar = elemento("button", "", "Atacar");
        atacar.type = "button";
        atacar.addEventListener("click", () => responderReacaoMovimento("atacar"));
        caixa.append(atacar);
      }
      const ignorar = elemento("button", "", "Não reagir");
      ignorar.type = "button";
      ignorar.addEventListener("click", () => responderReacaoMovimento("nenhuma"));
      caixa.append(ignorar);
      janela.append(caixa);
      document.querySelector(".equipes").append(janela);
      posicionarBalaos();
      return;
    }
    const { atacanteId } = c.reacaoPendente;
    const atacante = c.combatentes.find((x) => x.id === atacanteId);
    janela.setAttribute("aria-label", "Escolher reação");
    const jogador = jogadorDe(c);
    const arma = equipamentoSolo.armaPrincipal(acoesDe(jogador));
    const podeContraAtacar = arma && atacante
      && combateSolo.distancia(jogador, atacante) <= (combateSolo.alcanceEfetivo(jogador, arma) || 0)
      && combateSolo.linhaLivre(c, jogador, atacante, combateSolo.alcanceEfetivo(jogador, arma) || 0);
    const botoes = Object.entries(reacoes).map(([chave, r]) => {
      if (chave === "contra-atacar" && !podeContraAtacar) return null;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = r.rotulo;
      b.addEventListener("click", () => reagir(chave));
      return b;
    }).filter(Boolean);
    const nenhuma = document.createElement("button");
    nenhuma.type = "button";
    nenhuma.textContent = "Não reagir";
    nenhuma.addEventListener("click", () => reagir("nenhuma"));
    caixa.append(...botoes, nenhuma);
    janela.append(caixa);
    document.querySelector(".equipes").append(janela);
    posicionarBalaos();
  }

  let custosCache = null;
  const custosDoJogador = (c, jogador) => {
    if (custosCache?.c !== c) custosCache = { c, mapa: combateSolo.custosDe(c, jogador, Math.max(0, combateSolo.movimentoDe(jogador) - c.movido)) };
    return custosCache.mapa;
  };
  const numeroNoMapa = (o) => (o.lado === "jogador" ? "★" : o.id.split("-")[1]);
  const tamanhoNoMapa = (o) => {
    const valor = Number(o.tamanho ?? o.dados?.tamanho ?? o.dadosInvocado?.identificacao?.tamanho
      ?? fontes.get(o.fonteId)?.dados?.identificacao?.tamanho ?? 1);
    return [0.5, 1, 2, 3, 4].includes(valor) ? valor : 1;
  };

  function hexagono(c, x, y, jogador, minhaVez, copias, dadosMapa, anterior) {
    const chave = `${x},${y}`;
    const terreno = cenaCombate.terrenoEm(c, x, y, dadosMapa.terrenos);
    const o = dadosMapa.ocupantes.get(chave);
    const dadosObstaculo = dadosMapa.obstaculos.get(chave);
    const obstaculo = dadosObstaculo?.tipo;
    const restos = dadosMapa.restos.get(chave) || 0;
    const auras = dadosMapa.auras.filter(({ origem, raio }) => combateSolo.distancia(origem, { x, y }) <= raio)
      .map(({ nome }) => nome);
    const custoCandidato = (minhaVez || previaObservador?.tipo === "movimento")
      && (!o || (o.id === jogador.id && (x !== jogador.x || y !== jogador.y))) && obstaculo !== "parede"
      ? custosDoJogador(c, jogador).get(chave) : undefined;
    const custo = custoCandidato !== undefined && combateSolo.posicaoPermitida(c, jogador, x, y) ? custoCandidato : undefined;
    const alcancavel = custo !== undefined && custo > 0 && custo <= combateSolo.movimentoDe(jogador) - c.movido;
    const ameaca = !o && !alcancavel && alcanceAmeaca > 0 && !obstaculo && minhaVez
      && combateSolo.distancia(jogadorDe(c), { x, y }) <= alcanceAmeaca;
    const selecionado = Boolean((pendente && pendente.x === x && pendente.y === y)
      || (previaObservador?.tipo === "movimento" && previaObservador.destino.x === x && previaObservador.destino.y === y));
    const desabilitado = (!minhaVez && !pincelAtivo) || ocupado;
    const assinatura = JSON.stringify([terreno, obstaculo, dadosObstaculo?.tamanho, restos, o && [o.id, o.nome, o.lado, o.independente, o.equipe, o.estabilizado, rotuloEquipe(o), o.vida,
      o.vidaMaxima, o.imagem, o.efeitos, o.condicoes, o.passivas, tamanhoNoMapa(o), copias.get(o.id), o.id === jogador.id],
    alcancavel, alcancavel ? custo : null, ameaca, selecionado, desabilitado, auras]);
    if (anterior?.assinaturaHex === assinatura) return anterior;
    const b = document.createElement("button");
    b.assinaturaHex = assinatura;
    b.type = "button";
    b.className = "combate-hex";
    b.dataset.x = String(x);
    b.dataset.y = String(y);
    b.dataset.terreno = terreno;
    if (auras.length) b.classList.add("combate-aura");
    if (obstaculo) b.classList.add(`combate-${obstaculo}`);
    if (o) {
      const tamanho = tamanhoNoMapa(o);
      b.dataset.combatenteId = o.id;
      b.dataset.tamanho = String(tamanho);
      b.classList.add(o.lado === "jogador" ? "combate-jogador" : o.lado === "aliado" && !o.independente ? "combate-aliado" : "combate-inimigo");
      if (corEquipe(o)) {
        b.classList.add("combate-outra-equipe");
        b.style.setProperty("--cor-equipe", corEquipe(o));
      }
      if (o.id === jogador.id) b.classList.add("combate-ativo");
      const identificador = copias.get(o.id) || numeroNoMapa(o);
      const mini = imagemLocal(o.imagem);
      if (mini && o.x === x && o.y === y) {
        const img = document.createElement("img");
        img.className = "tu-mini";
        img.src = mini;
        img.alt = "";
        img.draggable = false;
        const numero = document.createElement("span");
        numero.className = "tu-mini-numero";
        numero.textContent = identificador;
        b.append(img, numero);
      } else if (!mini && o.x === x && o.y === y) b.append(elemento("span", "combate-simbolo", identificador));
      if (alcancavel) b.classList.add("combate-alcance");
      const ativos = [...(o.efeitos || []).map((e) => `${e.nome} (${e.rodadas})`), ...(o.condicoes || []).map((k) => `${k.tipo} (${k.rodadas})`), ...(o.passivas || []).map((t) => `${t} (armadura)`)].join(", ");
      b.setAttribute("aria-label", `${o.nome}, ${rotuloEquipe(o)}, tamanho ${tamanho}, ${o.vida} de ${o.vidaMaxima} PV${o.morrendo ? ", morrendo" : o.estabilizado ? ", estabilizado" : ""}${ativos ? `, efeitos: ${ativos}` : ""}${restos ? `, ${restos} cadáver(es) ou resto(s)` : ""}`);
      if (o.morrendo || o.estabilizado) b.classList.add("combate-caido");
      b.title = `${o.nome} · ${rotuloEquipe(o)}${o.morrendo ? " · morrendo" : o.estabilizado ? " · estabilizado" : ""}${ativos ? ` · ${ativos}` : ""}`;
      if (restos) b.title += ` · ${restos} cadáver(es) ou resto(s)`;
    } else {
      if (alcancavel) b.classList.add("combate-alcance");
      else if (ameaca) b.classList.add("combate-ameaca");
      if (restos) b.classList.add("combate-restos");
      b.textContent = restos ? "☠" : "";
      b.setAttribute("aria-label", `Hexágono ${x + 1},${y + 1}, ${cenaCombate.terrenos[terreno]}${restos ? `, ${restos} cadáver(es) ou resto(s)` : ""}${obstaculo === "parede" ? `, parede${dadosObstaculo.tamanho === undefined ? " sem limite de tamanho" : ` de tamanho ${dadosObstaculo.tamanho}`}` : obstaculo === "dificil" ? ", terreno difícil (custa 2)" : obstaculo === "cobertura" ? `, cobertura (+2 de armadura)${dadosObstaculo.tamanho === undefined ? " sem limite de tamanho" : ` de tamanho ${dadosObstaculo.tamanho}`}` : ""}${alcancavel ? `, ao alcance do movimento, custo ${custo}` : ""}`);
      if (alcancavel) b.title = `Ao alcance do movimento · custo ${custo}`;
      else if (obstaculo === "parede") b.title = dadosObstaculo.tamanho === undefined ? "Parede sem limite de tamanho" : `Parede de tamanho ${dadosObstaculo.tamanho}`;
    }
    if (selecionado) b.classList.add("combate-pendente");
    if (auras.length) {
      const texto = `Aura: ${auras.join(", ")}`;
      b.title = b.title ? `${b.title} · ${texto}` : texto;
      b.setAttribute("aria-label", `${b.getAttribute("aria-label")}, ${texto}`);
    }
    b.disabled = desabilitado;
    b.addEventListener("click", () => selecionar(x, y));
    return b;
  }

  // Só o botão da seleção atual aparece (mover ou atacar); sem seleção ambos ficam ocultos.
  function destacarAcoes(mover, agir) {
    $("combate-confirmar-acao").hidden = !agir;
  }

  function desenharPendente(c, jogador, minhaVez) {
    // `jogador` aqui é quem age no turno (o personagem controlado ou, sem IA, qualquer combatente).
    const alvo = pendente ? alvoNaSelecao(c, pendente, jogador) : null;
    const agir = $("combate-confirmar-acao");
    const info = $("combate-pendente");
    agir.disabled = $("combate-cancelar").disabled = true;
    destacarAcoes(false, false);
    if (jogador.concentracao) {
      info.textContent = `Concentrando em ${jogador.concentracao.acao.nome}: faltam ${jogador.concentracao.turnosRestantes} turno(s). O personagem não pode se mover ou agir.`;
      return;
    }
    if (jogador.morrendo) {
      info.textContent = `${jogador.nome} está morrendo. Role Físico + Vigor antes de encerrar o turno.`;
      return;
    }
    if (jogador.estabilizado) {
      info.textContent = `${jogador.nome} está estabilizado e não pode agir até recuperar PV.`;
      return;
    }
    if (!minhaVez || !pendente) {
      info.textContent = minhaVez ? "Escolha um hexágono ou um alvo." : combateSolo.resultado(c) ? "A batalha terminou." : "Aguarde os turnos automáticos.";
      destacarAcoes(false, false);
      return;
    }
    $("combate-cancelar").disabled = false;
    if (!alvo) {
      const custo = custosDoJogador(c, jogador).get(`${pendente.x},${pendente.y}`) ?? Infinity;
      const restante = combateSolo.movimentoDe(jogador) - c.movido;
      info.textContent = combateSolo.obstaculoEm(c, pendente.x, pendente.y) === "parede" ? "Essa casa é uma parede."
        : custo === Infinity ? "Sem caminho até aqui." : `Custo: ${custo} hex (restam ${restante}).`;
      destacarAcoes(false, false);
      return;
    }
    const acao = acaoEscolhida(c);
    const distancia = combateSolo.distancia(jogador, alvo);
    const alcanceAcao = acao ? combateSolo.alcanceEfetivo(jogador, acao) : null;
    if ($("combate-acao").value === "convencer") info.textContent = alvo.tipo === "npc" && alvo.lado === "inimigo" ? `Convencer ${alvo.nome} (distância ${distancia}).` : "Só vale para NPC inimigo.";
    else if (alcanceAcao === null || alcanceAcao === undefined) info.textContent = `${alvo.nome}: distância ${distancia}.`;
    else info.textContent = distancia <= alcanceAcao ? `Alcance OK (${distancia}/${alcanceAcao} hex).` : `Fora de alcance (${distancia}/${alcanceAcao} hex).`;
    agir.disabled = c.agiu || !combateSolo.linhaLivre(c, jogador, alvo);
    if (!combateSolo.linhaLivre(c, jogador, alvo)) info.textContent = "Uma parede bloqueia a visão.";
    destacarAcoes(false, true);
  }

  function desenharAcoes(c, eu) {
    const seletor = $("combate-acao");
    const anterior = escolhaManual;
    const opcoes = acoesDoTurno(c).map((a, i) => {
      const alcance = a.invocacao ? a.invocacao.alcance : combateSolo.alcance(a);
      const o = new Option(`${a.nome}${a.custoPD ? ` (${a.custoPD} PD)` : ""} · ${alcance === null ? "sem alcance definido" : alcance === 0 ? "pessoal" : `alcance ${alcance}`}${a.duracao ? ` · ${a.duracao} rodada(s)` : ""}${a.resistencia ? ` · resistência ${a.resistencia.dificuldade ?? ""}` : ""}${a.tipo === "Item" && a.area > 1 ? ` · área ${a.area}` : ""}${a.negacao ? ` · negação ${a.negacao.dificuldade}` : ""}`, String(i));
      const bloqueio = combateSolo.motivoBloqueio(eu, a);
      const esgotada = a.invocacao && !combateSolo.usosInvocacaoRestantes(eu, a);
      if (bloqueio) o.textContent += ` · ${bloqueio.split(":")[0]}`;
      if (esgotada) o.textContent += " · limite de usos atingido";
      o.disabled = alcance === null || Boolean(bloqueio) || Boolean(esgotada);
      return o;
    });
    if (eu.lado === "jogador") opcoes.push(new Option("Convencer NPC (Carisma + Emoção)", "convencer"));
    seletor.replaceChildren(...opcoes);
    if ([...seletor.options].some((o) => o.value === anterior && !o.disabled)) seletor.value = anterior;
    else if (opcoes.length) seletor.value = (opcoes.find((o) => !o.disabled) || opcoes.at(-1)).value;
  }

  const tipoEvento = (texto) => {
    if (/recupera|cura /i.test(texto)) return "cura";
    if (/de dano|PV\.|PV de|derrotado|cai e/.test(texto)) return "dano";
    if (/fica |imune|persistent|ativou|continua|resiste|amedrontado|deixa de estar|perde o turno/.test(texto)) return "condicao";
    if (/move|desloc|movimento/i.test(texto)) return "movimento";
    return "geral";
  };

  function barra(rotulo, atualValor, maximo, classe) {
    const linha = document.createElement("div");
    linha.className = `barra-resumo ${classe}`;
    const texto = document.createElement("span");
    texto.textContent = `${rotulo} ${atualValor} / ${maximo}`;
    const trilho = document.createElement("div");
    trilho.className = "barra-trilho";
    trilho.setAttribute("role", "progressbar");
    trilho.setAttribute("aria-label", rotulo);
    trilho.setAttribute("aria-valuemin", "0");
    trilho.setAttribute("aria-valuemax", String(maximo));
    trilho.setAttribute("aria-valuenow", String(atualValor));
    const nivel = document.createElement("i");
    nivel.style.width = `${maximo > 0 ? Math.max(0, Math.min(100, Math.round((atualValor / maximo) * 100))) : 0}%`;
    trilho.append(nivel);
    linha.append(texto, trilho);
    return linha;
  }

  function desenharResumo(eu) {
    const retrato = document.createElement("span");
    retrato.className = `resumo-retrato turno-${eu.lado}`;
    desenharImagem(retrato, eu);
    const nome = document.createElement("strong");
    nome.textContent = eu.concentracao ? `Concentrando: ${eu.nome}` : `Vez de ${eu.nome}`;
    const defesa = document.createElement("small");
    defesa.textContent = `Armadura ${combateSolo.defesaDe(eu)} · Movimento ${combateSolo.movimentoDe(eu)}`;
    const cabecalho = document.createElement("div");
    cabecalho.className = "resumo-nome";
    cabecalho.append(nome, defesa);
    const barras = [barra("PV", eu.vida, eu.vidaMaxima, "barra-pv")];
    if (Number.isSafeInteger(eu.determinacaoMaxima) && eu.determinacaoMaxima > 0) barras.push(barra("PD", eu.determinacao || 0, eu.determinacaoMaxima, "barra-pd"));
    const topo = document.createElement("div");
    topo.className = "resumo-topo";
    topo.append(retrato, cabecalho);
    $("combate-resumo").replaceChildren(topo, ...barras);
  }

  function desenharBadges(eu) {
    const lista = [
      ...(eu.condicoes || []).map((k) => ({ texto: `${k.tipo} (${k.rodadas})`, classe: "condicao" })),
      ...(eu.efeitos || []).map((e) => ({ texto: `${e.nome} (${e.rodadas})`, classe: e.tipo === "dano" ? "dano" : "bonus" })),
      ...(eu.ativos || []).map((nome) => ({ texto: nome, classe: "bonus" })),
      ...(eu.passivas || []).map((t) => ({ texto: t, classe: "bonus" }))
    ];
    $("combate-badges").replaceChildren(...lista.map(({ texto, classe }) => {
      const li = document.createElement("li");
      li.className = `badge-${classe}`;
      li.textContent = texto;
      return li;
    }));
  }

  // Câmera do mapa: a grade é um quadro fixo e o mapa (ampliado) desliza dentro dele por arrasto, pinça, roda do mouse ou botões.
  combateSolo.definirGrade(16, 12);
  const camera = { zoom: 1, x: 0, y: 0, iniciada: false };
  const zoomMax = 5;
  let cameraAutomatica = false;
  let geracaoCamera = 0;
  let cancelarQuadroCamera = null;
  function interromperCameraAutomatica() {
    cameraAutomatica = false;
    geracaoCamera++;
    cancelarQuadroCamera?.();
  }
  function zoomMinimo() {
    const grade = $("combate-grade");
    if (!grade.clientWidth || !grade.clientHeight) return 1;
    const altura = grade.clientWidth * (combateSolo.altura * 0.866 + 0.289) / (combateSolo.largura + 0.5);
    return Math.max(1, grade.clientHeight / altura);
  }
  function aplicarCamera() {
    const grade = $("combate-grade");
    const mundo = $("combate-mundo");
    const minimo = zoomMinimo();
    if (camera.zoom < minimo) {
      const razao = minimo / camera.zoom;
      camera.x = grade.clientWidth / 2 - (grade.clientWidth / 2 - camera.x) * razao;
      camera.y = grade.clientHeight / 2 - (grade.clientHeight / 2 - camera.y) * razao;
      camera.zoom = minimo;
    }
    const limitar = (valor, visivel, total) => (total <= visivel ? (visivel - total) / 2 : Math.min(0, Math.max(visivel - total, valor)));
    camera.x = limitar(camera.x, grade.clientWidth, mundo.offsetWidth * camera.zoom);
    camera.y = limitar(camera.y, grade.clientHeight, mundo.offsetHeight * camera.zoom);
    mundo.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
    posicionarBalaos();
  }
  function zoomPara(zoom, cx, cy) {
    const minimo = zoomMinimo();
    const novo = Math.max(minimo, Math.min(Math.max(zoomMax, minimo), zoom));
    const razao = novo / camera.zoom;
    camera.x = cx - (cx - camera.x) * razao;
    camera.y = cy - (cy - camera.y) * razao;
    camera.zoom = novo;
    aplicarCamera();
  }
  function centralizarCamera(x, y) {
    const grade = $("combate-grade");
    const lado = $("combate-mundo").offsetWidth * camera.zoom;
    camera.x = grade.clientWidth / 2 - ((x + 0.5 + (y % 2) * 0.5) / (combateSolo.largura + 0.5)) * lado;
    camera.y = grade.clientHeight / 2 - ((y * 0.866 + 0.5774) / (combateSolo.largura + 0.5)) * lado;
    aplicarCamera();
  }
  const centroHex = ({ x, y }) => ({
    x: (x + 0.5 + (y % 2) * 0.5) / (combateSolo.largura + 0.5),
    y: (y * 0.866 + 0.5774) / (combateSolo.largura + 0.5)
  });
  function enquadrarCentro(centro) {
    const grade = $("combate-grade");
    const largura = grade.clientWidth * camera.zoom;
    camera.x = grade.clientWidth / 2 - centro.x * largura;
    camera.y = grade.clientHeight / 2 - centro.y * largura;
    aplicarCamera();
  }
  function animarCamera(duracao, atualizar) {
    if (!cameraAutomatica) return Promise.resolve();
    const geracao = geracaoCamera;
    return new Promise((resolver, rejeitar) => {
      let inicio;
      let quadroPendente;
      function concluir(erro) {
        window.cancelAnimationFrame(quadroPendente);
        document.removeEventListener("visibilitychange", aoMudarVisibilidade);
        if (cancelarQuadroCamera === concluir) cancelarQuadroCamera = null;
        if (erro) rejeitar(erro);
        else resolver();
      }
      function aoMudarVisibilidade() {
        if (document.hidden) {
          interromperCameraAutomatica();
          concluir();
        }
      }
      function quadro(agora) {
        if (!cameraAutomatica || geracao !== geracaoCamera || document.hidden) { concluir(); return; }
        if (inicio === undefined) inicio = agora;
        const progresso = Math.min(1, (agora - inicio) / duracao);
        try { atualizar(progresso); } catch (erro) { concluir(erro); return; }
        if (progresso < 1) quadroPendente = window.requestAnimationFrame(quadro);
        else concluir();
      }
      cancelarQuadroCamera = concluir;
      document.addEventListener("visibilitychange", aoMudarVisibilidade);
      quadroPendente = window.requestAnimationFrame(quadro);
    });
  }
  function transicionarCamera(centro, zoom) {
    const grade = $("combate-grade");
    const inicial = { x: camera.x, y: camera.y, zoom: camera.zoom };
    const destino = {
      x: grade.clientWidth / 2 - centro.x * grade.clientWidth * zoom,
      y: grade.clientHeight / 2 - centro.y * grade.clientWidth * zoom
    };
    return animarCamera(650, (progresso) => {
      const suave = progresso * progresso * (3 - 2 * progresso);
      camera.zoom = inicial.zoom + (zoom - inicial.zoom) * suave;
      camera.x = inicial.x + (destino.x - inicial.x) * suave;
      camera.y = inicial.y + (destino.y - inicial.y) * suave;
      aplicarCamera();
    });
  }
  function focarCamera(posicao) {
    if (!cameraAutomatica) return Promise.resolve();
    const grade = $("combate-grade");
    const minimo = zoomMinimo();
    const tamanhoHex = Math.max(56, Math.min(104, grade.clientWidth * 0.11));
    const zoom = Math.min(Math.max(zoomMax, minimo),
      Math.max(minimo * 1.3, tamanhoHex * (combateSolo.largura + 0.5) / grade.clientWidth));
    return transicionarCamera(centroHex(posicao), zoom);
  }
  function afastarCamera() {
    if (!cameraAutomatica) return Promise.resolve();
    const centro = { x: 0.5, y: (combateSolo.altura * 0.866 + 0.289) / (2 * (combateSolo.largura + 0.5)) };
    return transicionarCamera(centro, zoomMinimo());
  }
  function acompanharCamera(posicoes, duracao) {
    if (posicoes.length < 2) return Promise.resolve();
    const centros = posicoes.map(centroHex);
    return animarCamera(duracao, (progresso) => {
      const indice = Math.min(centros.length - 2, Math.floor(progresso * (centros.length - 1)));
      const parte = progresso * (centros.length - 1) - indice;
      const a = centros[indice];
      const b = centros[indice + 1];
      enquadrarCentro({ x: a.x + (b.x - a.x) * parte, y: a.y + (b.y - a.y) * parte });
    });
  }
  function iniciarCamera() {
    const grade = $("combate-grade");
    const ponteiros = new Map();
    let base = null;
    let distanciaPinca = 0;
    let moveu = false;
    let suprimir = false;
    const medida = () => { const [a, b] = [...ponteiros.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    let pintura = null;
    function pintarPonto(elemento) {
      const hex = elemento?.closest(".combate-hex");
      if (!hex || !pintura) return;
      const x = Number(hex.dataset.x);
      const y = Number(hex.dataset.y);
      try {
        pintura = cenaCombate.pintarTerreno(pintura, x, y, $("tipo-terreno").value,
          $("tamanho-parede").value === "" ? undefined : Number($("tamanho-parede").value));
        hex.dataset.terreno = cenaCombate.terrenoEm(pintura, x, y);
        const obstaculo = combateSolo.obstaculoEm(pintura, x, y);
        hex.classList.remove("combate-parede", "combate-dificil", "combate-cobertura");
        if (obstaculo) hex.classList.add(`combate-${obstaculo}`);
      } catch (erro) { aviso(erro.message); }
    }
    grade.addEventListener("pointerdown", (evento) => {
      if (evento.target.closest(".combate-camera")) return;
      if (pincelAtivo && !ocupado && evento.target.closest(".combate-hex")) {
        pintura = combate();
        pintarPonto(evento.target);
        grade.setPointerCapture(evento.pointerId);
        evento.preventDefault();
        return;
      }
      ponteiros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      if (ponteiros.size === 1) moveu = false;
      if (ponteiros.size === 2) { distanciaPinca = medida().d; moveu = true; }
      base = { x: evento.clientX, y: evento.clientY, cx: camera.x, cy: camera.y };
    });
    grade.addEventListener("pointermove", (evento) => {
      if (pintura) {
        pintarPonto(document.elementFromPoint(evento.clientX, evento.clientY));
        return;
      }
      if (!ponteiros.has(evento.pointerId)) return;
      ponteiros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
      const caixa = grade.getBoundingClientRect();
      if (ponteiros.size >= 2) {
        interromperCameraAutomatica();
        const m = medida();
        if (distanciaPinca > 0) zoomPara(camera.zoom * (m.d / distanciaPinca), m.x - caixa.left, m.y - caixa.top);
        distanciaPinca = m.d;
        return;
      }
      if (!base) return;
      const dx = evento.clientX - base.x;
      const dy = evento.clientY - base.y;
      if (!moveu && Math.hypot(dx, dy) > 8) {
        moveu = true;
        try { grade.setPointerCapture(evento.pointerId); } catch { /* sem captura, o arrasto continua dentro da grade */ }
      }
      if (!moveu) return;
      interromperCameraAutomatica();
      camera.x = base.cx + dx;
      camera.y = base.cy + dy;
      aplicarCamera();
    });
    const soltar = (evento) => {
      if (pintura) {
        const resultado = pintura;
        pintura = null;
        suprimir = true;
        setTimeout(() => { suprimir = false; }, 0);
        if (evento.type === "pointercancel") desenhar();
        else gravar(resultado);
        return;
      }
      if (!ponteiros.delete(evento.pointerId)) return;
      if (moveu) { suprimir = true; setTimeout(() => { suprimir = false; }, 0); }
      const [restante] = [...ponteiros.values()];
      base = restante ? { x: restante.x, y: restante.y, cx: camera.x, cy: camera.y } : null;
    };
    grade.addEventListener("pointerup", soltar);
    grade.addEventListener("pointercancel", soltar);
    // Depois de arrastar, o toque que termina o gesto não deve selecionar um hexágono.
    grade.addEventListener("click", (evento) => { if (suprimir) { evento.stopPropagation(); evento.preventDefault(); } }, true);
    grade.addEventListener("wheel", (evento) => {
      evento.preventDefault();
      interromperCameraAutomatica();
      const caixa = grade.getBoundingClientRect();
      zoomPara(camera.zoom * (evento.deltaY < 0 ? 1.15 : 1 / 1.15), evento.clientX - caixa.left, evento.clientY - caixa.top);
    }, { passive: false });
    const centro = () => zoomPara(camera.zoom, grade.clientWidth / 2, grade.clientHeight / 2);
    $("camera-mais").addEventListener("click", () => { interromperCameraAutomatica(); zoomPara(camera.zoom * 1.25, grade.clientWidth / 2, grade.clientHeight / 2); });
    $("camera-menos").addEventListener("click", () => { interromperCameraAutomatica(); zoomPara(camera.zoom / 1.25, grade.clientWidth / 2, grade.clientHeight / 2); });
    $("camera-centro").addEventListener("click", () => { interromperCameraAutomatica(); const c = combate(); if (c) { const eu = ator(c); centralizarCamera(eu.x, eu.y); } else centro(); });
    window.addEventListener("resize", aplicarCamera);
  }

  // Tela cheia: só aparece quando o navegador oferece a API.
  function iniciarTelaCheia() {
    const botao = $("tela-cheia");
    const alvo = document.documentElement;
    if (!alvo.requestFullscreen || !document.exitFullscreen) return;
    botao.hidden = false;
    const atualizar = () => {
      const ativa = Boolean(document.fullscreenElement);
      botao.textContent = ativa ? "Sair da tela cheia" : "Tela cheia";
      botao.setAttribute("aria-pressed", String(ativa));
    };
    botao.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await alvo.requestFullscreen();
      } catch (erro) { aviso(`Não foi possível alternar a tela cheia: ${erro.message}`); }
    });
    document.addEventListener("fullscreenchange", atualizar);
    document.addEventListener("fullscreenchange", () => requestAnimationFrame(() => {
      const c = combate();
      if (c) { const eu = ator(c); centralizarCamera(eu.x, eu.y); }
    }));
    atualizar();
  }

  const alcanceZonaAmeaca = (c) => {
    const jogador = jogadorDe(c);
    const arma = equipamentoSolo.armaPrincipal(acoesDe(jogador));
    return arma ? combateSolo.alcanceEfetivo(jogador, arma) || 0 : 0;
  };
  let alcanceAmeaca = 0;
  function desenharPreviaObservador(c, eu) {
    $("combate-previa-observador")?.remove();
    if (!previaObservador) return;
    const previa = previaObservador;
    const alvo = c.combatentes.find((x) => x.id === previa.alvoId);
    const posicao = previa.tipo === "movimento" ? previa.destino : previa.centro || alvo || eu;
    const balao = elemento("div", `balao-ativacao ${previa.tipo === "movimento" ? "balao-movimento" : "balao-alvo"}`);
    balao.id = "combate-previa-observador";
    balao.setAttribute("role", "status");
    if (previa.tipo === "movimento") {
      balao.append(elemento("strong", "", `${eu.nome} escolhe mover`),
        elemento("small", "", `Destino: ${posicao.x + 1},${posicao.y + 1}.`));
    } else {
      balao.append(elemento("strong", "", alvo && alvo.id !== eu.id ? `${alvo.nome} · PV ${alvo.vida}/${alvo.vidaMaxima}` : eu.nome),
        elemento("small", "", "Escolha da IA:"));
      const opcoes = elemento("div", "balao-acoes");
      const acoes = acoesDoTurno(c).filter((acao) => Boolean(acao.invocacao) === Boolean(previa.acao.invocacao));
      for (const acao of acoes) {
        const selecionada = acao.id === previa.acao.id && acao.nome === previa.acao.nome;
        const botao = elemento("button", selecionada ? "observador-escolhida" : "", acao.nome);
        botao.type = "button";
        botao.disabled = true;
        opcoes.append(botao);
      }
      balao.append(opcoes);
    }
    document.querySelector(".equipes").append(balao);
    posicionarBalao(balao, posicao.x, posicao.y);
  }

  function desenhar() {
    const cena = cenaCombate.validar(atual);
    const c = quadroVisual || previaObservador?.estado || cena.combate;
    const eu = combateSolo.atual(c);
    alcanceAmeaca = alcanceZonaAmeaca(c);
    const minhaVez = minhaVezEm(c);
    const bloquearPincel = Boolean(atual.observador || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente || c.manutencao);
    if (bloquearPincel) pincelAtivo = false;
    $("editar-terreno").disabled = bloquearPincel || ocupado;
    $("editar-terreno").setAttribute("aria-expanded", String(pincelAtivo));
    $("pincel-terreno").hidden = !pincelAtivo;
    $("campo-tamanho-parede").hidden = !pincelAtivo || !["parede", "cobertura"].includes($("tipo-terreno").value);
    $("combate-grade").classList.toggle("pintando", pincelAtivo);
    const reforco = combateSolo.resultado(c) === "vitoria";
    $("preparacao").hidden = !reforco;
    $("titulo-preparacao").textContent = reforco ? "Chamar reforços" : "Preparar batalha";
    $("texto-preparacao").textContent = reforco ? "Vitória! Se a luta continua, escolha mais aliados e inimigos: eles entram na batalha atual, com a vida dos demais preservada." : "Escolha fichas salvas neste navegador ou disponíveis na cópia offline e criaturas do bestiário. A ordem abaixo define os turnos.";
    $("campo-cenario").hidden = $("iniciar").hidden = reforco;
    $("reforcos").hidden = !reforco;
    $("batalha").hidden = false;
    $("rodada").textContent = `Rodada ${c.rodada}`;
    $("turno").textContent = eu.concentracao ? `${eu.nome} está concentrando em ${eu.concentracao.acao.nome}` : `Turno de ${eu.nome}`;
    $("combate-vez").textContent = eu.concentracao ? `Concentração · ${eu.concentracao.turnosRestantes} turno(s) restante(s)` : `Vez de ${eu.nome}`;
    $("combate-ia").hidden = false;
    $("combate-observador").hidden = false;
    $("alternar-equipe").hidden = $("alternar-registro").hidden = false;
    $("combate-ia").textContent = iaLigada() ? "IA Ativa" : "Controlar Todos";
    $("combate-ia").setAttribute("aria-pressed", String(!iaLigada()));
    $("combate-ia").disabled = Boolean(atual.observador) || Boolean(c.reacaoPendente) || Boolean(c.avisoAtaquePendente)
      || Boolean(c.reacaoMovimentoPendente) || Boolean(combateSolo.resultado(c)) || ocupado;
    $("combate-observador").setAttribute("aria-pressed", String(Boolean(atual.observador)));
    $("combate-observador").textContent = atual.observador ? "Encerrar observação" : "Modo observador";
    $("combate-observador").disabled = Boolean(c.reacaoPendente) || Boolean(c.avisoAtaquePendente)
      || Boolean(c.reacaoMovimentoPendente) || Boolean(c.manutencao) || Boolean(combateSolo.resultado(c)) || ocupado;
    $("teste-morte").hidden = !eu.morrendo;
    const bloqueiaTesteMorte = ocupado || Boolean(atual.observador || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente || c.manutencao);
    $("teste-morte").disabled = bloqueiaTesteMorte;
    $("arena").classList.toggle("com-cenario", arquivosCenarios.includes(cena.cenario));
    $("arena").style.backgroundImage = arquivosCenarios.includes(cena.cenario)
      ? `linear-gradient(180deg, rgba(7,8,19,.3), rgba(7,8,19,.8)), url("imagens/cenarios/${cena.cenario}")` : "";
    desenharManutencao(ocupado ? null : c);
    const grupos = new Map();
    for (const participante of c.combatentes) {
      const nome = participante.nome.trim().toLocaleLowerCase("pt-BR");
      if (!grupos.has(nome)) grupos.set(nome, []);
      grupos.get(nome).push(participante.id);
    }
    const copias = new Map();
    for (const ids of grupos.values()) if (ids.length > 1) ids.forEach((id, i) => copias.set(id, `#${i + 1}`));
    const fila = [...c.ordem.slice(c.turno), ...c.ordem.slice(0, c.turno)].map((id) => c.combatentes.find((x) => x.id === id)).filter((x) => x.vida > 0 || x.morrendo || x.estabilizado);
    $("ordem").replaceChildren(...fila.map((p, i) => {
      const li = document.createElement("li");
      li.className = `turno-${p.lado}`;
      if (corEquipe(p)) li.style.setProperty("--equipe", corEquipe(p));
      const icone = document.createElement("span");
      icone.className = "iniciativa-icone";
      desenharImagem(icone, p);
      const nome = document.createElement("span");
      nome.className = "iniciativa-nome";
      nome.textContent = p.nome;
      li.title = `${p.nome}${copias.has(p.id) ? ` ${copias.get(p.id)}` : ""} · ${rotuloEquipe(p)}`;
      const pv = document.createElement("span");
      pv.className = "iniciativa-pv";
      pv.title = `${p.vida} / ${p.vidaMaxima} PV`;
      const nivel = document.createElement("i");
      nivel.style.width = `${Math.max(0, Math.min(100, Math.round((p.vida / (p.vidaMaxima || 1)) * 100)))}%`;
      pv.append(nivel);
      li.append(icone, nome, pv);
      if (copias.has(p.id)) li.append(elemento("span", "iniciativa-copia", copias.get(p.id)));
      if (i === 0) li.setAttribute("aria-current", "true");
      return li;
    }));
    $("status-combatentes").replaceChildren(...c.combatentes.map((p) => {
      const card = document.createElement("div");
      card.className = "status-combatente";
      if (p.id === eu.id) card.classList.add("status-atual");
      if (p.vida <= 0) card.classList.add("combate-caido");
      const nome = document.createElement("strong");
      nome.textContent = `${numeroNoMapa(p)} · ${p.nome} (${rotuloEquipe(p)}${p.tipo === "npc" ? ", NPC" : ""})${p.fase ? ` · fase ${p.fase}` : ""}${p.morrendo ? " · morrendo" : p.estabilizado ? " · estabilizado" : ""}`;
      const vida = document.createElement("span");
      vida.textContent = `PV ${p.vida} / ${p.vidaMaxima}${Number.isSafeInteger(p.determinacaoMaxima) && p.determinacaoMaxima > 0 ? ` · PD ${p.determinacao} / ${p.determinacaoMaxima}` : ""}`;
      const barra = document.createElement("progress");
      barra.max = p.vidaMaxima || 1;
      barra.value = p.vida;
      barra.setAttribute("aria-label", `Vida de ${p.nome}`);
      card.append(nome, vida, barra);
      if (p.morrendo) {
        const testar = elemento("button", "", "Rolar teste de morte");
        testar.type = "button";
        testar.disabled = bloqueiaTesteMorte;
        testar.setAttribute("aria-label", `Rolar teste de morte de ${p.nome}`);
        testar.addEventListener("click", () => testarMorte(p.id));
        card.append(testar);
      }
      return card;
    }));
    desenharResumo(eu);
    desenharBadges(eu);
    desenharAcoes(c, eu);
    const mundo = $("combate-mundo");
    $("combate-grade").style.setProperty("--colunas", String(combateSolo.largura + 0.5));
    const chaveCasa = (p) => `${p.x},${p.y}`;
    const primeirosPorCasa = (lista) => {
      const resultado = new Map();
      for (const item of lista) {
        const chave = chaveCasa(item);
        if (!resultado.has(chave)) resultado.set(chave, item);
      }
      return resultado;
    };
    const dadosMapa = {
      ocupantes: new Map(c.combatentes.filter((p) => p.vida > 0 || p.morrendo || p.estabilizado).flatMap((p) =>
        combateSolo.casasOcupadas(p).map((casa) => [`${casa.x},${casa.y}`, p]))),
      obstaculos: primeirosPorCasa(c.obstaculos || []),
      terrenos: primeirosPorCasa(c.terrenos || []),
      auras: (c.auras || []).map((a) => ({ origem: c.combatentes.find((p) => p.id === a.origemId && p.vida > 0),
        raio: a.acao.area - 1, nome: a.acao.nome })).filter((a) => a.origem),
      restos: new Map()
    };
    for (const resto of combateSolo.restosDisponiveis(c)) {
      const chave = chaveCasa(resto);
      dadosMapa.restos.set(chave, (dadosMapa.restos.get(chave) || 0) + 1);
    }
    if (mundo.dataset.largura !== String(combateSolo.largura) || mundo.dataset.altura !== String(combateSolo.altura)) {
      const linhas = [];
      for (let y = 0; y < combateSolo.altura; y++) {
        const linha = document.createElement("div");
        linha.className = `combate-linha${y % 2 ? " combate-impar" : ""}`;
        linhas.push(linha);
      }
      mundo.replaceChildren(...linhas);
      if (typeof criarEnfeitesHex === "function") mundo.append(criarEnfeitesHex(combateSolo));
      mundo.dataset.largura = String(combateSolo.largura);
      mundo.dataset.altura = String(combateSolo.altura);
    }
    for (let y = 0; y < combateSolo.altura; y++) {
      const linha = mundo.children[y];
      for (let x = 0; x < combateSolo.largura; x++) {
        const anterior = linha.children[x];
        const proximo = hexagono(c, x, y, eu, minhaVez, copias, dadosMapa, anterior);
        if (!anterior) linha.append(proximo);
        else if (anterior !== proximo) anterior.replaceWith(proximo);
      }
    }
    let camada = mundo.querySelector(".combate-miniaturas-grandes");
    if (!camada) {
      camada = elemento("div", "combate-miniaturas-grandes");
      camada.setAttribute("aria-hidden", "true");
      mundo.append(camada);
    }
    const grandes = c.combatentes.filter((o) => (o.vida > 0 || o.morrendo || o.estabilizado) && tamanhoNoMapa(o) > 1 && imagemLocal(o.imagem));
    const assinaturaGrandes = JSON.stringify(grandes.map((o) => [o.id, o.x, o.y, o.imagem, tamanhoNoMapa(o), copias.get(o.id)]));
    if (camada.dataset.assinatura !== assinaturaGrandes) {
      camada.replaceChildren(...grandes.map((o) => {
        const mini = elemento("div", "combate-miniatura-grande");
        mini.dataset.id = o.id;
        const casas = combateSolo.casasOcupadas(o);
        mini.style.setProperty("--x", casas.reduce((soma, p) => soma + p.x + (p.y % 2) * 0.5, 0) / casas.length);
        mini.style.setProperty("--y", casas.reduce((soma, p) => soma + p.y, 0) / casas.length);
        mini.style.setProperty("--impar", 0);
        mini.style.setProperty("--tamanho", tamanhoNoMapa(o));
        const imagem = document.createElement("img");
        imagem.src = imagemLocal(o.imagem);
        imagem.alt = "";
        imagem.draggable = false;
        mini.append(imagem, elemento("span", "", `${copias.get(o.id) || numeroNoMapa(o)} · T${tamanhoNoMapa(o)}`));
        return mini;
      }));
      camada.dataset.assinatura = assinaturaGrandes;
    }
    if (!camera.iniciada && $("combate-grade").clientWidth > 0) { camera.iniciada = true; centralizarCamera(eu.x, eu.y); } else aplicarCamera();
    desenharPendente(c, eu, minhaVez && !ocupado);
    desenharMenuEu(c, eu, minhaVez);
    desenharAtivacao(c, eu, minhaVez);
    desenharBalaoAlvo(c, eu, minhaVez);
    desenharBalaoMovimento(c, eu, minhaVez && !ocupado);
    desenharPreviaObservador(c, eu);
    desenharAvisoAtaque(ocupado ? null : c);
    desenharReacao(ocupado ? null : c);
    posicionarBalaos();
    $("combate-turno").disabled = !minhaVez || ocupado;
    $("historico").replaceChildren(...c.historico.slice(-30).reverse().map((texto) => {
      const li = document.createElement("li");
      li.className = `evento-${tipoEvento(texto)}`;
      li.textContent = texto;
      return li;
    }));
    animarEventos(c);
  }

  // Animação de combate: cada linha nova do registro surge como um aviso flutuante sobre o mapa e some sozinha.
  let historicoVisto = null;
  function animarEventos(c) {
    const feed = $("feed-combate");
    const anterior = historicoVisto;
    historicoVisto = { id: c.historico[0], ultimo: c.historico[c.historico.length - 1] };
    if (!anterior || anterior.id !== historicoVisto.id) return;
    const pos = c.historico.lastIndexOf(anterior.ultimo);
    const novas = pos >= 0 ? c.historico.slice(pos + 1) : [];
    for (const texto of novas.slice(-4)) {
      const tipo = tipoEvento(texto);
      const aviso = document.createElement("div");
      aviso.className = `feed-evento feed-${tipo}`;
      aviso.textContent = texto;
      feed.append(aviso);
      if (tipo === "dano") { const g = $("combate-grade"); g.classList.remove("impacto"); void g.offsetWidth; g.classList.add("impacto"); }
      setTimeout(() => aviso.remove(), 3600);
    }
    while (feed.children.length > 5) feed.firstElementChild.remove();
  }

  function caminhoVisual(c, eu, destino) {
    return combateSolo.caminhoDe(c, eu, destino);
  }

  function retanguloVisual(posicao) {
    const hex = $("combate-mundo").querySelector(`[data-x="${posicao.x}"][data-y="${posicao.y}"]`);
    if (!hex) throw new Error("Não foi possível localizar o hexágono da animação.");
    const mapa = $("combate-mundo").getBoundingClientRect();
    const r = hex.getBoundingClientRect();
    return { x: r.left - mapa.left + r.width / 2, y: r.top - mapa.top + r.height / 2, largura: r.width, altura: r.height };
  }

  async function esperarAnimacao(animacao, acompanhamento) {
    let aoOcultar;
    const oculta = new Promise((resolver) => {
      aoOcultar = () => { if (document.hidden) resolver(); };
      document.addEventListener("visibilitychange", aoOcultar);
      aoOcultar();
    });
    try { await Promise.race([Promise.all([animacao.finished, acompanhamento]), oculta]); }
    finally { document.removeEventListener("visibilitychange", aoOcultar); }
  }

  async function reproduzirEventoVisual(evento) {
    const c = evento.estado;
    const eu = evento.atorId ? c.combatentes.find((x) => x.id === evento.atorId) : ator(c);
    if (!eu) throw new Error("Não foi possível localizar o combatente da animação.");
    const mundo = $("combate-mundo");
    const origem = retanguloVisual(eu);
    const retanguloMundo = mundo.getBoundingClientRect();
    const horizontal = (valor) => mundo.offsetWidth ? `${valor / retanguloMundo.width * 100}%` : `${valor}px`;
    const vertical = (valor) => mundo.offsetHeight ? `${valor / retanguloMundo.height * 100}%` : `${valor}px`;
    if (evento.tipo === "movimento") {
      const posicoes = caminhoVisual(c, eu, evento.destino);
      const caminho = posicoes.map(retanguloVisual);
      const mini = elemento("div", `animacao-miniatura animacao-${eu.lado}`);
      mini.style.left = horizontal(origem.x);
      mini.style.top = vertical(origem.y);
      mini.style.width = horizontal(origem.largura * .8 * Math.max(1, tamanhoNoMapa(eu)));
      mini.style.height = vertical(origem.altura * .8 * Math.max(1, tamanhoNoMapa(eu)));
      desenharImagem(mini, eu);
      mini.setAttribute("aria-hidden", "true");
      const hexAtual = [...$("combate-mundo").querySelectorAll("[data-combatente-id]")]
        .find((hex) => hex.dataset.combatenteId === eu.id);
      const miniGrande = [...mundo.querySelectorAll(".combate-miniatura-grande")].find((item) => item.dataset.id === eu.id);
      hexAtual?.classList.add("animacao-oculta-miniatura");
      if (miniGrande) miniGrande.hidden = true;
      mundo.append(mini);
      try {
        const quadros = caminho.map((p) => ({ transform: `translate(-50%, -50%) translate(${(p.x - origem.x) / camera.zoom}px, ${(p.y - origem.y) / camera.zoom}px)` }));
        const duracao = Math.min(4000, 420 + 240 * (caminho.length - 1));
        await esperarAnimacao(mini.animate(quadros, { duration: duracao, easing: "linear" }),
          acompanharCamera(posicoes, duracao));
      } finally {
        mini.remove();
        hexAtual?.classList.remove("animacao-oculta-miniatura");
        if (miniGrande) miniGrande.hidden = false;
      }
      return;
    }
    const alvo = evento.centro || c.combatentes.find((x) => x.id === evento.alvoId) || eu;
    const destino = retanguloVisual(alvo);
    const acao = evento.acao || {};
    const tipo = acao.invocacao ? "invocacao" : acao.cura || acao.curaSanidade ? "cura" : "acao";
    const efeito = elemento("div", `animacao-efeito animacao-${tipo}`);
    efeito.setAttribute("aria-hidden", "true");
    efeito.style.left = horizontal(origem.x);
    efeito.style.top = vertical(origem.y);
    const tamanho = Math.max(12, Math.min(38, origem.largura * .7));
    efeito.style.width = efeito.style.height = `${tamanho / camera.zoom}px`;
    mundo.append(efeito);
    try {
      const dx = destino.x - origem.x;
      const dy = destino.y - origem.y;
      const duracao = 1000;
      await esperarAnimacao(
        efeito.animate([
          { opacity: 0, transform: "translate(-50%, -50%) scale(.3)" },
          { opacity: 1, transform: `translate(-50%, -50%) translate(${dx * .8 / camera.zoom}px, ${dy * .8 / camera.zoom}px) scale(.8)`, offset: .7 },
          { opacity: 0, transform: `translate(-50%, -50%) translate(${dx / camera.zoom}px, ${dy / camera.zoom}px) scale(2)` }
        ], { duration: duracao, easing: "linear" }),
        acompanharCamera([eu, alvo], duracao));
    } finally { efeito.remove(); }
  }

  async function reproduzirEventosVisuais(eventos) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      || typeof window.Element.prototype.animate !== "function" || document.hidden) return;
    const grade = $("combate-grade");
    cameraAutomatica = Boolean(grade.clientWidth && grade.clientHeight && !document.hidden
      && typeof window.requestAnimationFrame === "function");
    const pausa = (tempo) => cameraAutomatica ? new Promise((resolver) => window.setTimeout(resolver, tempo)) : Promise.resolve();
    let grupoAnterior = null;
    for (let i = 0; i < eventos.length; i++) {
      const evento = eventos[i];
      const eu = evento.atorId ? evento.estado.combatentes.find((x) => x.id === evento.atorId) : ator(evento.estado);
      if (!eu) throw new Error("Não foi possível localizar o combatente da animação.");
      const grupo = `${evento.estado.rodada}:${evento.estado.turno}:${eu.id}`;
      if (quadroVisual !== evento.estado) {
        quadroVisual = evento.estado;
        desenhar();
      }
      if (grupo !== grupoAnterior) {
        if (grupoAnterior !== null) {
          await afastarCamera();
          await pausa(400);
        }
        await focarCamera(eu);
        await pausa(200);
      }
      await reproduzirEventoVisual(evento);
      const proximoQuadro = eventos[i + 1]?.estado || null;
      if (quadroVisual !== proximoQuadro) {
        quadroVisual = proximoQuadro;
        desenhar();
      }
      await pausa(300);
      grupoAnterior = grupo;
    }
    await afastarCamera();
    await pausa(400);
  }

  async function salvar(proxima) {
    if (ocupado) return;
    ocupado = true;
    const eventos = eventosVisuais.splice(0);
    let salva = false;
    try {
      cenaCombate.validar(proxima);
      await armazenamentoFichas.salvar(cenaCombate.chave, proxima);
      atual = proxima;
      salva = true;
      if (eventos.length) {
        await reproduzirEventosVisuais(eventos);
      }
    } catch (erro) {
      if (!salva) cenaCombate.configurarGrade(atual?.grade);
      aviso(salva ? `Batalha salva, mas a animação falhou: ${erro.message}` : `Não foi possível salvar a batalha: ${erro.message}`);
    } finally {
      quadroVisual = null;
      interromperCameraAutomatica();
      ocupado = false;
      if (atual) desenhar();
      if (atual?.observador) agendarObservador();
    }
  }
  function agendarObservador() {
    if (timerObservador !== null || !atual?.observador) return;
    const c = combate();
    if (!c || combateSolo.resultado(c) || c.reacaoPendente || c.avisoAtaquePendente || c.reacaoMovimentoPendente || c.manutencao) return;
    if (ator(c).morrendo) {
      aviso(`${ator(c).nome} está morrendo. Desative o modo observador e role Físico + Vigor manualmente.`);
      return;
    }
    if (!c.combatentes.some((a) => a.vida > 0 && c.combatentes.some((b) => b.vida > 0 && combateSolo.hostis(a, b)))) {
      aviso("A batalha automática pausou: não há adversários em pé. Desative a observação para decidir o próximo passo.");
      return;
    }
    const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const falhar = (erro) => {
      eventosVisuais.length = 0;
      previaObservador = null;
      try { desenhar(); } catch (erroDesenho) {
        aviso(`A batalha automática parou: ${erro.message}. Não foi possível atualizar o mapa: ${erroDesenho.message}`);
        return;
      }
      aviso(`A batalha automática parou: ${erro.message}`);
    };
    timerObservador = window.setTimeout(() => {
      timerObservador = null;
      const estado = combate();
      if (!atual?.observador || ocupado || !estado || combateSolo.resultado(estado)) return;
      try {
        rolagemAutomatica = null;
        const etapas = [];
        const extrasVisuais = [];
        let proximo = turnoAutomatico(estado, (etapa) => etapas.push(etapa), extrasVisuais);
        if (!proximo.reacaoPendente && !proximo.avisoAtaquePendente && !proximo.reacaoMovimentoPendente
          && !combateSolo.resultado(proximo)) {
          proximo = finalizarTurnoComAnimacao(proximo, extrasVisuais);
        }
        const rolagem = rolagemAutomatica;
        const visuais = [...(proximo.avisoAtaquePendente ? etapas.filter((etapa) => etapa.tipo !== "acao") : etapas), ...extrasVisuais];
        const exibirEtapa = () => {
          timerObservador = null;
          if (!atual?.observador || ocupado || combate() !== estado) return;
          try {
            previaObservador = etapas.shift() || null;
            if (previaObservador) {
              desenhar();
              timerObservador = window.setTimeout(exibirEtapa, reduzido ? 400 : 1200);
            } else {
              if (rolagem) mostrarRolagem(rolagem, "", linhasRolagem(estado, proximo));
              eventosVisuais.push(...visuais);
              gravar(proximo);
            }
          } catch (erro) { falhar(erro); }
        };
        exibirEtapa();
      } catch (erro) { falhar(erro); }
    }, reduzido ? 400 : 800);
  }
  function adicionarPreparado(idFonte, lado) {
    try {
      const fonte = fontes.get(idFonte);
      if (!fonte) throw new Error("Selecione um participante.");
      if (!["aliado", "inimigo", "independente", ...equipes.slice(2).map((_, i) => `equipe-${i + 3}`)].includes(lado)) throw new Error("Selecione uma equipe válida.");
      const estado = combate();
      if (preparados.length + (estado ? combateSolo.vivos(estado).length : 0) >= combateSolo.maxCombatentes
        || preparados.length + (estado?.combatentes.length || 0) >= combateSolo.maxRegistros) {
        throw new Error("Limite de participantes atingido.");
      }
      preparados.push({ id: armazenamentoFichas.novoId(), lado: lado === "aliado" ? "aliado" : "inimigo",
        ...(lado === "independente" ? { independente: true } : lado.startsWith("equipe-") ? { equipe: lado } : {}),
        fonte: fonte.id, nome: fonte.nome, ...construir(fonte) });
      desenharPreparados();
      aviso(`${fonte.nome} adicionado: ${rotuloEquipe(preparados.at(-1))}.`);
    } catch (erro) { aviso(erro.message); }
  }
  $("adicionar").addEventListener("click", () => adicionarPreparado($("origem").value, $("lado").value));
  $("criar-equipe").addEventListener("click", async () => {
    const nome = $("nome-equipe").value.trim();
    if (!nome || nome.length > 60) return aviso("Informe um nome de equipe com até 60 caracteres.");
    if (equipes.length >= combateSolo.maxCombatentes) return aviso("Limite de equipes atingido.");
    if (equipes.some((existente) => existente.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR"))
      || nome.toLocaleLowerCase("pt-BR") === "independente") return aviso("Já existe uma equipe com esse nome.");
    const novas = [...equipes, nome];
    if (atual) {
      if (ocupado) return aviso("Aguarde a batalha terminar de salvar.");
      await salvar({ ...atual, equipes: novas });
      if (atual.equipes !== novas) return;
    }
    equipes = novas;
    $("nome-equipe").value = "";
    desenharEquipes(`equipe-${equipes.length}`);
    aviso(`Equipe ${nome} criada.`);
  });
  $("busca").addEventListener("input", desenharFontes);
  $("filtros").addEventListener("click", (evento) => {
    const botao = evento.target.closest("button[data-tipo]");
    if (!botao) return;
    filtroTipo = botao.dataset.tipo;
    for (const b of $("filtros").children) b.setAttribute("aria-pressed", String(b === botao));
    desenharFontes();
  });
  function prontoParaBatalha(p) {
    const { id: _, lado: __, fonte: ___, ...combatente } = p;
    const fonte = fontes.get(p.fonte);
    return { ...combatente, iniciativa: sorteio(p.tipo === "npc" ? fonte : { tipo: "Criatura", nome: p.nome, dados: p.dados }) };
  }
  $("iniciar").addEventListener("click", () => {
    try {
      const controlado = controladoId();
      if (!controlado) throw new Error("Adicione pelo menos um aliado para você controlar.");
      if (!preparados.some((p) => p.lado === "inimigo")) throw new Error("Adicione pelo menos um inimigo.");
      const pronto = prontoParaBatalha;
      const jogador = pronto(preparados.find((p) => p.id === controlado));
      const aliados = preparados.filter((p) => p.lado === "aliado" && p.id !== controlado).map(pronto);
      const inimigos = preparados.filter((p) => p.lado === "inimigo").map(pronto);
      const proporcao = window.innerWidth / Math.max(1, window.innerHeight * 0.84);
      const grade = cenaCombate.gradeParaParticipantes(preparados.length, proporcao);
      cenaCombate.configurarGrade(grade);
      let c = { ...combateSolo.iniciar({ jogador, aliados, inimigos, obstaculos: combateSolo.gerarObstaculos() }),
        sementeTerreno: Math.floor(Math.random() * 0x100000000) };
      alcanceAmeaca = alcanceZonaAmeaca(c);
      pendente = null;
      const observador = jogador.vida <= 0 && !jogador.morrendo && !combateSolo.resultado(c);
      if (!observador) c = ate(c);
      salvar({ versao: 3, cenario: $("cenario").value, ia: true, ...(observador ? { observador: true } : {}),
        equipes: [...equipes], rituais: cenaCombate.sortearRituais(), grade, combate: c });
    } catch (erro) { eventosVisuais.length = 0; cenaCombate.configurarGrade(atual?.grade); aviso(erro.message); }
  });
  $("reforcos").addEventListener("click", () => {
    try {
      const c = combate();
      if (!c || ocupado) return;
      const novos = preparados.map((p) => ({ lado: p.lado, ...prontoParaBatalha(p) }));
      if (!novos.length) throw new Error("Adicione pelo menos um aliado ou inimigo.");
      const comLado = (lado) => novos.filter((p) => p.lado === lado).map(({ lado: _, ...resto }) => resto);
      const proporcao = window.innerWidth / Math.max(1, window.innerHeight * 0.84);
      const tamanho = cenaCombate.gradeParaParticipantes(combateSolo.vivos(c).length + novos.length, proporcao);
      const anterior = atual.grade || { largura: 16, altura: 12 };
      const grade = { largura: Math.max(anterior.largura, tamanho.largura), altura: Math.max(anterior.altura, tamanho.altura) };
      cenaCombate.configurarGrade(grade);
      const novosObstaculos = combateSolo.gerarObstaculos().filter((o) => o.x >= anterior.largura || o.y >= anterior.altura);
      const expandido = novosObstaculos.length ? { ...c, obstaculos: [...(c.obstaculos || []), ...novosObstaculos] } : c;
      const reforcado = combateSolo.adicionarCombatentes(expandido, { aliados: comLado("aliado"), inimigos: comLado("inimigo") });
      preparados = [];
      desenharPreparados();
      pendente = null;
      gravar(ate(reforcado), grade);
    } catch (erro) { eventosVisuais.length = 0; cenaCombate.configurarGrade(atual?.grade); aviso(erro.message); }
  });
  $("combate-turno").addEventListener("click", terminarTurno);
  $("teste-morte").addEventListener("click", () => { const c = combate(); if (c) testarMorte(ator(c).id); });
  $("editar-terreno").addEventListener("click", () => {
    pincelAtivo = !pincelAtivo;
    pendente = null;
    desenhar();
  });
  $("tipo-terreno").addEventListener("change", () => {
    $("campo-tamanho-parede").hidden = !pincelAtivo || !["parede", "cobertura"].includes($("tipo-terreno").value);
  });
  $("combate-ia").addEventListener("click", alternarIa);
  $("combate-observador").addEventListener("click", alternarObservador);
  $("combate-acao").addEventListener("change", () => { escolhaManual = $("combate-acao").value; if (atual) desenhar(); });
  $("combate-confirmar-acao").addEventListener("click", confirmarAcao);
  $("combate-cancelar").addEventListener("click", () => { pendente = null; desenhar(); });
  function fecharDados() {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
    $("painel-dados").hidden = true;
  }
  $("alternar-dados").addEventListener("click", () => {
    exibirDados = !exibirDados;
    $("alternar-dados").setAttribute("aria-pressed", String(exibirDados));
    $("alternar-dados").textContent = exibirDados ? "Esconder dados" : "Mostrar dados";
    if (!exibirDados) fecharDados();
    else if ($("resultado-dados").hasChildNodes()) $("painel-dados").hidden = false;
  });
  $("fechar-dados").addEventListener("click", fecharDados);
  document.addEventListener("keydown", (evento) => { if (evento.key === "Escape" && !$("painel-dados").hidden) fecharDados(); });
  document.addEventListener("pointerdown", (evento) => {
    if (!$("painel-dados").hidden && !$("painel-dados").contains(evento.target) && !evento.target.closest?.("#combate-grade, .comandos")) fecharDados();
  });
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    if (menuEu) fecharMenuEu();
    else if (ativacao) { ativacao = null; desenhar(); }
  });
  iniciarCamera();
  iniciarTelaCheia();
  for (const [botao, painel] of [["alternar-equipe", "painel-equipe"], ["alternar-registro", "registro-batalha"]]) {
    $(botao).addEventListener("click", () => {
      const aberto = $(painel).hidden;
      $(painel).hidden = !aberto;
      $(botao).setAttribute("aria-pressed", String(aberto));
    });
  }
  $("combate-ajuda").addEventListener("click", () => {
    const aberta = $("combate-ajuda-texto").hidden;
    $("combate-ajuda-texto").hidden = !aberta;
    $("combate-ajuda").setAttribute("aria-expanded", String(aberta));
  });
  $("encerrar").addEventListener("click", async () => {
    if (ocupado || !confirm("Encerrar a batalha local? O registro e a vida da batalha serão apagados; as fichas não serão alteradas.")) return;
    ocupado = true;
    try {
      await armazenamentoFichas.remover(cenaCombate.chave);
      atual = null;
      equipes = ["Aliados", "Inimigos"];
      desenharEquipes();
      preparados = [];
      pendente = null;
      desenharPreparados();
      desenharReacao(null);
      $("batalha").hidden = true;
      $("combate-ia").hidden = true;
      $("painel-dados").hidden = true;
      $("preparacao").hidden = false;
      $("titulo-preparacao").textContent = "Preparar batalha";
      $("campo-cenario").hidden = $("iniciar").hidden = false;
      $("reforcos").hidden = true;
      aviso("Batalha encerrada.");
    } catch (erro) { aviso(`Não foi possível encerrar a batalha: ${erro.message}`); }
    finally { ocupado = false; }
  });
  (async () => {
    try {
      if (typeof configuracoesMestre !== "undefined") await configuracoesMestre.pronto();
      const salva = await armazenamentoFichas.ler(cenaCombate.chave);
      if (typeof progressaoClasses !== "undefined") await Promise.resolve(progressaoClasses.carregar()).catch(() => {});
      try { await carregarFontes(); } finally {
        if (salva) {
          cenaCombate.configurarGrade(salva.grade);
          atual = cenaCombate.validar(salva);
          equipes = [...(salva.equipes || ["Aliados", "Inimigos"])];
          desenharEquipes();
          const anterior = salva.grade || { largura: 16, altura: 12 };
          const proporcao = document.documentElement.clientWidth > 0 ? window.innerWidth / Math.max(1, window.innerHeight * 0.84) : 0;
          const grade = cenaCombate.ampliarGrade(anterior, proporcao);
          const gradeAmpliada = grade.largura > anterior.largura || grade.altura > anterior.altura;
          cenaCombate.configurarGrade(grade);
          let combateRecuperado = combateSolo.migrarTamanhos(salva.combate, (p) => p.tamanho ?? p.dados?.tamanho
            ?? p.dadosInvocado?.identificacao?.tamanho ?? fontes.get(p.fonteId)?.dados?.identificacao?.tamanho
            ?? (p.tipo === "criatura" ? 1 : 0.5));
          combateRecuperado = combateSolo.migrarMorrendo(combateRecuperado);
          const avisoMigracao = combateRecuperado !== salva.combate && /^(Tamanhos atualizados;|Morrendo reposicionados:)/.test(combateRecuperado.historico.at(-1) || "")
            ? combateRecuperado.historico.at(-1) : "";
          for (const chave of ["avisoAtaquePendente", "reacaoPendente", "reacaoMovimentoPendente"]) {
            const pendencia = combateRecuperado[chave];
            const atacante = pendencia && combateRecuperado.combatentes.find((x) => x.id === pendencia.atacanteId);
            if (atacante && atacante.vida <= 0) {
              const { [chave]: removida, ...restante } = combateRecuperado;
              combateRecuperado = registrarHistorico(restante, `A ação de ${atacante.nome} foi cancelada porque ele foi derrotado.`);
            }
          }
          if (ator(combateRecuperado).vida <= 0 && !ator(combateRecuperado).morrendo && !ator(combateRecuperado).estabilizado && !combateSolo.resultado(combateRecuperado)
            && !combateRecuperado.avisoAtaquePendente && !combateRecuperado.reacaoPendente && !combateRecuperado.reacaoMovimentoPendente) {
            combateRecuperado = combateSolo.finalizarTurno(combateRecuperado, resistirAlvo, testarConcentracao,
              resolverEfeitosArmadura, executarInvocacao, testarManutencaoInvocacao, resolverGatilhos);
          }
          if (gradeAmpliada || !salva.rituais || combateRecuperado !== salva.combate) {
            try {
              cenaCombate.configurarGrade(grade);
              const atualizada = { ...salva, combate: combateRecuperado, ...(gradeAmpliada ? { grade } : {}),
                rituais: salva.rituais || cenaCombate.sortearRituais() };
              cenaCombate.validar(atualizada);
              await armazenamentoFichas.salvar(cenaCombate.chave, atualizada);
              atual = atualizada;
            } catch (erro) {
              cenaCombate.configurarGrade(anterior);
              aviso(`Não foi possível atualizar o mapa salvo: ${erro.message}`);
            }
          }
          desenhar();
          if (avisoMigracao) aviso(avisoMigracao);
          if (atual?.observador) agendarObservador();
        }
      }
    } catch (erro) { aviso(`Não foi possível preparar a batalha: ${erro.message}`); }
  })();
})();
