const habilidadesFicha = (() => {
  // Normaliza acentos e separadores para encontrar fichas antigas pelo nome do arquivo sem exigir grafia idêntica.
  function normalizarNome(nome) {
    return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function arquivosPorNome(arquivos, nome) {
    return arquivos.filter((arquivo) => arquivo.type === "file" && /^[a-z0-9_-]+\.json$/i.test(arquivo.name)
      && normalizarNome(arquivo.name.replace(/\.json$/i, "")) === normalizarNome(nome));
  }

  async function buscarDiretamente(nome, ler) {
    const palavras = normalizarNome(nome).split(" ").filter(Boolean);
    if (!palavras.length) return [];
    const nomes = [...new Set([palavras.join("_"), palavras.join("-")])].map((arquivo) => `${arquivo}.json`);
    const resultados = await Promise.all(nomes.map(async (arquivo) => {
      const dados = await ler(arquivo, true);
      return dados ? { arquivo, dados } : null;
    }));
    return resultados.filter(Boolean);
  }

  // Uma habilidade persistente ativa só entra em rolagens ligadas ao seu bônus de perícia/atributo ou, se causar dano, a ataques.
  function persistenteCompativel(efetiva, nomesDados, ataque) {
    if (!efetiva || efetiva.persistente !== true) return false;
    const rolados = new Set(nomesDados.map(normalizarNome));
    const combina = ["bonusPericia", "bonusAtributo"].some((campo) => {
      const bonus = efetiva[campo];
      return bonus && String(bonus.nome || "").split(/\s+ou\s+/i).some((nome) => rolados.has(normalizarNome(nome)));
    });
    return combina || Boolean(ataque && efetiva.isDano);
  }

  function custoPersistente(efetiva) {
    const bruto = efetiva && efetiva.custo;
    const texto = String(bruto ?? "").trim();
    if (!/^\d+$/.test(texto) || !Number.isSafeInteger(Number(texto))) throw new Error("O custo da habilidade é inválido.");
    return Number(texto);
  }

  // Soma o bônus de armadura (já com a progressão) das habilidades ativas; valores ausentes ou inválidos são ignorados.
  function bonusArmaduraTotal(efetivas) {
    return efetivas.reduce((soma, efetiva) => {
      const bonus = Number(efetiva && efetiva.bonusArmadura);
      return Number.isSafeInteger(bonus) && bonus > 0 ? soma + bonus : soma;
    }, 0);
  }

  return { normalizarNome, arquivosPorNome, buscarDiretamente, persistenteCompativel, custoPersistente, bonusArmaduraTotal };
})();

if (typeof module !== "undefined" && module.exports) module.exports = habilidadesFicha;

function ajustarLargurasCustos(listaHabilidades, medidorTexto) {
  listaHabilidades.querySelectorAll(".custo-habilidade input, .custo-habilidade output").forEach((input) => {
    const estilo = getComputedStyle(input);
    const texto = (input.value || input.placeholder || input.dataset.placeholder || "").toLocaleUpperCase("pt-BR");
    const espacamento = parseFloat(estilo.letterSpacing) || 0;
    const padding = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
    const bordas = parseFloat(estilo.borderLeftWidth) + parseFloat(estilo.borderRightWidth);
    medidorTexto.font = `${estilo.fontStyle} ${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    const largura = medidorTexto.measureText(texto).width
      + Math.max(0, texto.length - 1) * espacamento + padding + bordas + 2;
    input.style.width = `${Math.ceil(largura)}px`;
  });
}

function criarInterfaceHabilidades(lista, jogavel) {
  // Os detalhes acompanham cada elemento sem impedir sua remoção; o resumo manual continua disponível offline.
  const detalhesPorElemento = new WeakMap();
  const detalhesConsultados = new WeakMap();
  const habilidadesAtivas = new WeakSet();
  const apiPasta = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos/Habilidades";
  const api = `${apiPasta}?ref=master`;
  const base = "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos/Habilidades/";
  const dialogo = document.createElement("dialog");
  dialogo.className = "menu-ficha-dialog dialogo-habilidade";
  dialogo.setAttribute("aria-labelledby", "titulo-detalhes-habilidade");
  dialogo.innerHTML = '<div class="menu-ficha-dialog-conteudo"><button type="button" class="menu-ficha-dialog-fechar" aria-label="Fechar">×</button><h2 id="titulo-detalhes-habilidade"></h2><div class="conteudo-habilidade"></div><p class="menu-ficha-dialog-status" role="status" aria-live="polite" tabindex="0"></p></div>';
  document.body.append(dialogo);
  const titulo = dialogo.querySelector("h2");
  const conteudo = dialogo.querySelector(".conteudo-habilidade");
  const status = dialogo.querySelector(".menu-ficha-dialog-status");
  dialogo.querySelector("button").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });
  // Uma nova abertura ou o fechamento invalida respostas atrasadas do catálogo.
  let requisicao = 0;
  dialogo.addEventListener("close", () => { requisicao += 1; });

  function campos(elemento) {
    return {
      nome: elemento.querySelector(".nome-habilidade input, .nome-habilidade textarea, .nome-habilidade output"),
      custo: elemento.querySelector(".custo-habilidade input, .custo-habilidade output"),
      descricao: elemento.querySelector(".descricao-poder textarea, .descricao-poder output")
    };
  }

  async function listar() {
    const resposta = await fetch(api, { headers: { Accept: "application/vnd.github+json" } });
    if (!resposta.ok) {
      const limiteGithub = resposta.status === 403 && resposta.headers?.get("X-RateLimit-Remaining") === "0";
      const erro = new Error(limiteGithub
        ? "O limite de consultas da API do GitHub foi atingido. Tente novamente mais tarde."
        : `O GitHub respondeu com HTTP ${resposta.status}.`);
      erro.limiteGithub = limiteGithub;
      throw erro;
    }
    const arquivos = await resposta.json();
    if (!Array.isArray(arquivos)) throw new Error("O catálogo retornou uma lista inválida.");
    return arquivos.filter((arquivo) => arquivo.type === "file" && /^[a-z0-9_-]+\.json$/i.test(arquivo.name));
  }

  async function ler(nome, aceitarAusente = false) {
    let resposta;
    try {
      resposta = await fetch(base + encodeURIComponent(nome), { cache: "no-store" });
      if (aceitarAusente && resposta.status === 404) return null;
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    } catch (erroDireto) {
      try {
        resposta = await fetch(`${apiPasta}/${encodeURIComponent(nome)}?ref=master`, {
          headers: { Accept: "application/vnd.github.raw+json" }, cache: "no-store"
        });
        if (aceitarAusente && resposta.status === 404) return null;
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      } catch (erroApi) {
        throw new Error(`Acesso direto: ${erroDireto.message}; API: ${erroApi.message}.`);
      }
    }
    const dados = await resposta.json();
    if (!dados || typeof dados !== "object" || Array.isArray(dados)
        || typeof dados.nome !== "string" || typeof dados.descricao !== "string"
        || typeof dados.custo !== "number" || !Number.isFinite(dados.custo)) {
      throw new Error("A habilidade do repositório possui formato inválido.");
    }
    return dados;
  }

  async function buscarDetalhes(nome) {
    let correspondentes;
    let erroCatalogo;
    try {
      correspondentes = habilidadesFicha.arquivosPorNome(await listar(), nome);
    } catch (erro) {
      erroCatalogo = erro;
      try {
        correspondentes = await habilidadesFicha.buscarDiretamente(nome, ler);
      } catch (erroDireto) {
        throw new Error(`Catálogo: ${erro.message} Busca direta: ${erroDireto.message}`);
      }
    }
    if (correspondentes.length !== 1) {
      throw new Error(correspondentes.length
        ? "Mais de uma habilidade corresponde ao nome. Escolha a correta ao editar o personagem."
        : erroCatalogo
          ? `${erroCatalogo.message} A busca direta não encontrou a habilidade. Exibindo os dados da ficha.`
          : "Nenhuma habilidade correspondente encontrada no catálogo. Exibindo os dados da ficha.");
    }
    const dados = erroCatalogo ? correspondentes[0].dados : await ler(correspondentes[0].name);
    const avisoNome = habilidadesFicha.normalizarNome(dados.nome) === habilidadesFicha.normalizarNome(nome)
      ? "" : `O arquivo correspondente usa o nome "${dados.nome}".`;
    const aviso = erroCatalogo
      ? `${erroCatalogo.message} Detalhes encontrados por nome de arquivo. Confirme se são da habilidade correta. ${avisoNome}`.trim()
      : avisoNome;
    return { dados, aviso };
  }

  function exibirDetalhes(dados, destino = conteudo) {
    destino.replaceChildren();
    // Para exibir um novo campo do catálogo, acrescente sua chave e seu rótulo nesta lista.
    const nomes = {
      resumo: "Resumo da ficha", descricao: "Descrição", custo: "Custo", resistencia: "Resistência", isDano: "Causa dano",
      isCura: "Cura", quantidadeDadosDano: "Dados de dano", quantidadeDadosCura: "Dados de cura",
      tipoDados: "Tipo de dado", tipoDadosCura: "Tipo de dado de cura", bonusArmadura: "Bônus de armadura", bonusDano: "Bônus de dano",
      bonusCura: "Bônus de cura", efeito: "Efeito", duracao: "Duração",
      bonusPericia: "Bônus de perícia", bonusAtributo: "Bônus de atributo", persistente: "Persistente (cena inteira)"
    };
    Object.entries(nomes).forEach(([chave, rotulo]) => {
      const valor = dados[chave];
      if (valor === undefined || valor === null || valor === "") return;
      let texto;
      if (typeof valor === "object" && ["bonusPericia", "bonusAtributo"].includes(chave)) {
        const bonus = valor.bonus === undefined || valor.bonus === null ? "" : String(valor.bonus);
        const numero = bonus && !bonus.startsWith("-") ? `+${bonus}` : bonus;
        texto = [valor.nome ? `${valor.nome}:` : "", numero].filter(Boolean).join(" ");
      } else if (typeof valor === "object" && chave === "resistencia") {
        const dificuldade = valor.dificuldade === undefined || valor.dificuldade === null ? "" : `Dificuldade: ${valor.dificuldade}`;
        texto = [valor.teste, dificuldade].filter(Boolean).join(" · ");
      } else if (typeof valor === "object") texto = Object.entries(valor).map(([nome, conteudo]) => `${nome}: ${conteudo}`).join(" · ");
      else if (typeof valor === "boolean") texto = valor ? "Sim" : "Não";
      else texto = String(valor);
      const linha = document.createElement("p");
      linha.className = "detalhe-habilidade";
      if (["resumo", "descricao", "efeito"].includes(chave)) linha.classList.add("detalhe-habilidade-amplo");
      const label = document.createElement("strong");
      label.textContent = `${rotulo}:`;
      const conteudoValor = document.createElement("span");
      conteudoValor.textContent = texto;
      linha.append(label, conteudoValor);
      destino.append(linha);
    });
  }

  function definirAtiva(elemento, ativa) {
    if (ativa) habilidadesAtivas.add(elemento);
    else habilidadesAtivas.delete(elemento);
    if (elemento.classList) elemento.classList.toggle("habilidade-ativa", ativa);
    if (elemento.dataset) elemento.dataset.ativa = String(ativa);
  }

  // Criaturas não têm classe, subclasse nem Determinação: os campos ausentes valem vazio e nenhum custo é cobrado.
  function dadosFicha(ficha) {
    return { classe: ficha.querySelector('[name="classe"]')?.value ?? "", subclasse: ficha.querySelector('[name="subclasse"]')?.value ?? "",
      nivel: ficha.querySelector('[name="nivel"]').value };
  }

  const npcOculto = () => document.body.classList.contains("ficha-npc-valores-ocultos");
  const metadadosNpcRevelados = (ficha) => ![...ficha.querySelectorAll('.metadado-nivel :is(input, output), .metadado-classe output, .metadado-subclasse output')]
    .some((campo) => !campo.classList.contains("valor-npc-revelado"));

  // Valores efetivos da habilidade: base + modificadores numéricos da classe, da subclasse e dos arquétipos até o nível.
  function efetivaProgressao(elemento, dados = {}, custoManual = "") {
    const ficha = elemento.closest(".cartao-ficha");
    const nome = campos(elemento).nome.value.trim();
    if (!ficha || !nome) return null;
    const texto = String(custoManual).trim();
    const custo = /^(\d+)\s*(?:pd)?$/i.exec(texto) ? Number(/^(\d+)/.exec(texto)[1]) : /^passiv[ao]$/i.test(texto) ? 0 : texto;
    const { classe, subclasse, nivel } = dadosFicha(ficha);
    return progressaoClasses.habilidade(nome, classe, subclasse, nivel, { ...dados, ...(custo === "" ? {} : { custo }) });
  }

  // Resumo numérico gerado em JavaScript; nada do texto vem dos arquivos JSON de progressão.
  function atualizarProgressao(elemento) {
    try {
      if (typeof progressaoClasses === "undefined" || !progressaoClasses.resumir || !elemento.querySelector) return;
      const ficha = elemento.closest(".cartao-ficha");
      let bloco = elemento.querySelector(".progressao-habilidade");
      const { classe, subclasse, nivel } = ficha ? dadosFicha(ficha) : {};
      const nomeHabilidade = campos(elemento).nome.value.trim();
      const efetiva = ficha && (classe || subclasse) && progressaoFicha.nivelValido(nivel)
        ? efetivaProgressao(elemento, detalhesParaElemento(elemento) || {}, campos(elemento).custo.value) : null;
      if (!efetiva) { if (bloco) bloco.hidden = true; return; }
      if (!bloco) {
        bloco = document.createElement("div");
        bloco.className = "progressao-habilidade";
        bloco.append(document.createElement("output"));
        elemento.append(bloco);
      }
      bloco.hidden = false;
      const saida = bloco.querySelector("output");
      saida.className = "progressao-habilidade-valores";
      saida.title = "Valores calculados pela progressão de classe";
      const ocultar = npcOculto() && (!saida.classList.contains("valor-npc-revelado") || !metadadosNpcRevelados(ficha));
      const itens = [];
      if (ocultar) itens.push(["progressao-chip", "•••"]);
      else {
        progressaoClasses.resumir(efetiva).forEach((linha) => itens.push(["progressao-chip", linha]));
        const marcos = progressaoClasses.marcosHabilidade(nomeHabilidade, classe, subclasse) || [];
        marcos.filter(([marco, modificadores]) => marco <= Number(nivel) && progressaoClasses.descrever(modificadores).length)
          .forEach(([marco, modificadores]) => itens.push(["progressao-chip progressao-marco", `Nv ${marco}`, progressaoClasses.descrever(modificadores).join(" · ")]));
      }
      const anterior = [...saida.children].map((filho) => `${filho.className}|${filho.textContent}|${filho.title}`).join("\n");
      if (anterior === itens.map(([classeChip, texto, titulo = ""]) => `${classeChip}|${texto}|${titulo}`).join("\n")) return;
      saida.replaceChildren(...itens.map(([classeChip, texto, titulo]) => {
        const chip = document.createElement("span");
        chip.className = classeChip;
        chip.textContent = texto;
        if (titulo) chip.title = titulo;
        return chip;
      }));
    } catch (erro) {
      console.warn("Não foi possível atualizar a progressão da habilidade.", erro);
    }
  }

  function atualizarTodasProgressoes() {
    if (lista.querySelectorAll) lista.querySelectorAll(".poder").forEach(atualizarProgressao);
  }

  let agendada = false;
  function agendarProgressao() {
    if (agendada) return;
    agendada = true;
    Promise.resolve().then(() => { agendada = false; atualizarTodasProgressoes(); });
  }

  // Recalcula quando nível, classe, subclasse, nome, custo ou a revelação de valores de NPC mudam.
  function observarProgressao() {
    const ficha = lista.closest && lista.closest(".cartao-ficha");
    if (!ficha || typeof MutationObserver === "undefined") return;
    const observador = new MutationObserver((mutacoes) => {
      if (mutacoes.some((mutacao) => !(mutacao.target.parentElement || mutacao.target).closest?.(".progressao-habilidade"))) agendarProgressao();
    });
    observador.observe(ficha, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    observador.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    ficha.addEventListener("input", agendarProgressao);
    ficha.addEventListener("change", agendarProgressao);
    if (typeof progressaoClasses !== "undefined" && typeof progressaoClasses.carregar === "function") {
      Promise.resolve(progressaoClasses.carregar()).then(atualizarTodasProgressoes, () => {});
    }
    agendarProgressao();
  }

  function pontosDeterminacao(elemento) {
    const ficha = elemento.closest(".cartao-ficha");
    return {
      atual: ficha.querySelector('[name="determinacao-atual"]'),
      maximo: ficha.querySelector('[name="determinacao-maxima"]')
    };
  }

  // Desconta o custo da Determinação atual; falha sem alterar nada quando faltam pontos.
  function cobrarDeterminacao(elemento, custo) {
    const { atual, maximo } = pontosDeterminacao(elemento);
    if (!atual) return null;
    progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, 0, "dano");
    if (custo > Number(atual.value)) throw new Error(`Determinação insuficiente: são necessários ${custo} PD.`);
    atual.value = String(progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, custo, "dano"));
    atual.dispatchEvent(new Event("input", { bubbles: true }));
    return Number(atual.value);
  }

  function exibirAcoesPersistente(elemento, efetiva) {
    if (!jogavel || !efetiva || efetiva.persistente !== true) return;
    const nome = campos(elemento).nome.value.trim();
    const bloco = document.createElement("div");
    bloco.className = "acoes-persistente";
    const aviso = document.createElement("p");
    aviso.className = "detalhe-habilidade detalhe-habilidade-amplo";
    aviso.setAttribute("role", "status");
    const alternar = document.createElement("button");
    const manter = document.createElement("button");
    [alternar, manter].forEach((botao) => {
      botao.type = "button";
      botao.className = "menu-ficha-dialog-confirmar";
    });
    function atualizar() {
      const ativa = habilidadesAtivas.has(elemento);
      alternar.textContent = ativa ? "Desativar na cena" : "Ativar na cena";
      manter.textContent = "Manter ativa";
      manter.hidden = !ativa;
    }
    function executar(acao) {
      try {
        const custo = pontosDeterminacao(elemento).atual ? habilidadesFicha.custoPersistente(efetiva) : 0;
        aviso.textContent = acao(custo);
      } catch (erro) {
        if (!(erro instanceof progressaoFicha.ErroRecurso) && !/^(Determinação|O custo)/.test(erro.message)) throw erro;
        aviso.textContent = `Não foi possível concluir: ${erro.message}`;
      }
      atualizar();
    }
    alternar.addEventListener("click", () => executar((custo) => {
      if (habilidadesAtivas.has(elemento)) {
        definirAtiva(elemento, false);
        elemento.dispatchEvent(new Event("input", { bubbles: true }));
        return `${nome} foi desativada.`;
      }
      const restante = cobrarDeterminacao(elemento, custo);
      // Guarda os detalhes consultados para que os bônus continuem valendo após recarregar a ficha.
      if (!detalhesPorElemento.get(elemento)) {
        const consultados = detalhesConsultados.get(elemento);
        if (consultados) detalhesPorElemento.set(elemento, structuredClone(consultados));
      }
      definirAtiva(elemento, true);
      elemento.dispatchEvent(new Event("input", { bubbles: true }));
      return restante === null ? `${nome} ativada.` : `${nome} ativada: ${custo} PD gastos. Determinação atual: ${restante}.`;
    }));
    manter.addEventListener("click", () => executar((custo) => {
      const restante = cobrarDeterminacao(elemento, custo);
      return restante === null ? `${nome} mantida.` : `${nome} mantida: ${custo} PD gastos. Determinação atual: ${restante}.`;
    }));
    atualizar();
    const custoTexto = !pontosDeterminacao(elemento).atual ? "" : (() => { try { return `${habilidadesFicha.custoPersistente(efetiva)} PD`; } catch { return "custo inválido"; } })();
    aviso.textContent = custoTexto ? `Habilidade persistente: dura a cena inteira. Ativar e manter custam ${custoTexto} cada.`
      : "Habilidade persistente: dura a cena inteira.";
    bloco.append(aviso, alternar, manter);
    conteudo.append(bloco);
  }

  async function abrirDetalhes(elemento) {
    const entradas = campos(elemento);
    if (document.body.classList.contains("ficha-npc-valores-ocultos")
        && Object.values(entradas).some((entrada) => !entrada.classList.contains("valor-npc-revelado"))) return;
    const nome = entradas.nome.value.trim();
    const manual = { nome, custo: entradas.custo.value, descricao: entradas.descricao.value };
    const aplicarProgressao = (dados) => {
      if (!jogavel) return dados;
      const ficha = elemento.closest(".cartao-ficha");
      if (document.body.classList.contains("ficha-npc-valores-ocultos")
          && [...ficha.querySelectorAll('.metadado-nivel :is(input, output), .metadado-classe output, .metadado-subclasse output')]
            .some((campo) => !campo.classList.contains("valor-npc-revelado"))) return dados;
      return efetivaProgressao(elemento, dados, manual.custo) ?? dados;
    };
    const mostrar = (efetiva) => {
      exibirDetalhes(efetiva);
      exibirAcoesPersistente(elemento, efetiva);
    };
    titulo.textContent = nome || "Habilidade";
    mostrar(aplicarProgressao(manual));
    status.textContent = "";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    const atual = ++requisicao;
    const detalhes = detalhesPorElemento.get(elemento);
    // Só reutiliza detalhes salvos quando ainda pertencem à habilidade atualmente nomeada.
    if (detalhes && habilidadesFicha.normalizarNome(detalhes.nome) === habilidadesFicha.normalizarNome(nome)) {
      mostrar(aplicarProgressao({ ...detalhes, custo: manual.custo || detalhes.custo, resumo: manual.descricao !== detalhes.descricao ? manual.descricao : "" }));
      return;
    }
    if (!nome) return;
    status.textContent = "Buscando detalhes no repositório...";
    try {
      const { dados, aviso } = await buscarDetalhes(nome);
      if (atual !== requisicao) return;
      if (habilidadesFicha.normalizarNome(dados.nome) === habilidadesFicha.normalizarNome(nome)) {
        detalhesConsultados.set(elemento, dados);
      }
      mostrar(aplicarProgressao({ ...dados, custo: manual.custo || dados.custo, resumo: manual.descricao !== dados.descricao ? manual.descricao : "" }));
      status.textContent = aviso;
    } catch (erro) {
      if (atual === requisicao) status.textContent = `Não foi possível carregar os detalhes: ${erro.message}`;
    }
  }

  async function escolher(elemento) {
    titulo.textContent = "Escolher habilidade do repositório";
    conteudo.replaceChildren();
    status.textContent = "Carregando catálogo...";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    const atual = ++requisicao;
    try {
      const arquivos = await listar();
      if (atual !== requisicao) return;
      if (!arquivos.length) {
        status.textContent = "Nenhuma habilidade disponível no catálogo.";
        return;
      }
      const seletor = document.createElement("select");
      seletor.setAttribute("aria-label", "Habilidade do repositório");
      seletor.add(new Option("Selecione uma habilidade...", ""));
      arquivos.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).forEach((arquivo) => {
        seletor.add(new Option(arquivo.name.replace(/\.json$/i, "").replace(/_/g, " "), arquivo.name));
      });
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "menu-ficha-dialog-confirmar";
      botao.textContent = "Adicionar";
      botao.disabled = true;
      const previa = document.createElement("div");
      previa.className = "previa-habilidade-repositorio";
      let geracaoSelecao = 0;
      let selecionada = null;
      seletor.addEventListener("change", async () => {
        const geracao = ++geracaoSelecao;
        const arquivo = seletor.value;
        selecionada = null;
        botao.disabled = true;
        previa.replaceChildren();
        if (!arquivos.some((entrada) => entrada.name === arquivo)) {
          status.textContent = "";
          return;
        }
        status.textContent = "Carregando detalhes da habilidade...";
        try {
          const dados = await ler(arquivo);
          if (atual !== requisicao || geracao !== geracaoSelecao) return;
          selecionada = dados;
          exibirDetalhes(dados, previa);
          status.textContent = "";
          botao.disabled = false;
        } catch (erro) {
          if (atual === requisicao && geracao === geracaoSelecao) status.textContent = `Não foi possível carregar a habilidade: ${erro.message}`;
        }
      });
      botao.addEventListener("click", () => {
        if (!selecionada) {
          status.textContent = "Selecione uma habilidade e aguarde os detalhes.";
          return;
        }
        const entradas = campos(elemento);
        entradas.nome.value = selecionada.nome;
        entradas.custo.value = `${selecionada.custo} PD`;
        entradas.descricao.value = selecionada.descricao;
        detalhesPorElemento.set(elemento, selecionada);
        preencherEditor(elemento, selecionada);
        Object.values(entradas).forEach((entrada) => entrada.dispatchEvent(new Event("input", { bubbles: true })));
        dialogo.close();
      });
      conteudo.append(seletor, previa, botao);
      status.textContent = "";
    } catch (erro) {
      if (atual === requisicao) status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    }
  }

  const camposDetalhes = [
    ["isDano", "Causa dano", "checkbox"], ["isCura", "Cura", "checkbox"],
    ["quantidadeDadosDano", "Quantidade de dados de dano", "number"],
    ["quantidadeDadosCura", "Quantidade de dados de cura", "number"],
    ["tipoDados", "Tipo de dado (ex.: d6)", "text"],
    ["tipoDadosCura", "Tipo de dado de cura (ex.: d6)", "text"],
    ["bonusArmadura", "Bônus de armadura", "number"], ["bonusDano", "Bônus de dano", "number"],
    ["bonusCura", "Bônus de cura", "number"], ["efeito", "Efeito", "text"], ["duracao", "Duração", "text"],
    ["resistencia.teste", "Teste de resistência", "text"], ["resistencia.dificuldade", "Dificuldade", "number"],
    ["bonusPericia.nome", "Perícia", "text"], ["bonusPericia.bonus", "Bônus da perícia", "number"],
    ["bonusAtributo.nome", "Atributo", "text"], ["bonusAtributo.bonus", "Bônus do atributo", "number"],
    ["persistente", "Persistente (dura a cena inteira; exige manutenção em PD)", "checkbox"]
  ];

  function preencherEditor(elemento, dados) {
    elemento.querySelectorAll(".detalhes-editaveis [data-campo]").forEach((entrada) => {
      const [chave, subchave] = entrada.dataset.campo.split(".");
      const valor = subchave ? dados[chave]?.[subchave] : dados[chave];
      if (entrada.type === "checkbox") entrada.checked = Boolean(valor);
      else entrada.value = valor ?? "";
    });
  }

  function preparar(elemento) {
    const entradas = campos(elemento);
    agendarProgressao();
    if (jogavel) {
      Object.values(entradas).forEach((entrada) => {
        entrada.title = "Clique para ver os detalhes; mantenha pressionado ou use Shift + Enter para selecionar.";
        entrada.addEventListener("click", () => abrirDetalhes(elemento));
        entrada.addEventListener("keydown", (evento) => {
          if (evento.key === "Enter" || evento.key === " ") {
            evento.preventDefault();
            abrirDetalhes(elemento);
          }
        });
      });
      elemento.addEventListener("click", (evento) => {
        if (evento.target === elemento || evento.target.classList.contains("titulo-poder")) abrirDetalhes(elemento);
      });
    } else {
      [entradas.nome, entradas.descricao].forEach((entrada) => entrada.addEventListener("input", () => {
        const detalhes = detalhesPorElemento.get(elemento);
        if (!detalhes) return;
        detalhes.nome = entradas.nome.value;
        detalhes.descricao = entradas.descricao.value;
      }));
      const detalhes = document.createElement("dialog");
      detalhes.className = "menu-ficha-dialog dialogo-habilidade detalhes-editaveis";
      detalhes.setAttribute("aria-label", "Detalhes da habilidade");
      const conteudoEditor = document.createElement("div");
      conteudoEditor.className = "menu-ficha-dialog-conteudo";
      const fechar = document.createElement("button");
      fechar.type = "button";
      fechar.className = "menu-ficha-dialog-fechar";
      fechar.setAttribute("aria-label", "Fechar detalhes da habilidade");
      fechar.textContent = "×";
      const tituloEditor = document.createElement("h2");
      tituloEditor.textContent = "Detalhes da habilidade";
      conteudoEditor.append(fechar, tituloEditor);
      detalhes.append(conteudoEditor);
      function fecharEditor() {
        const invalido = detalhes.querySelector("input:invalid");
        if (invalido) {
          invalido.reportValidity();
          return;
        }
        const dados = detalhesPorElemento.get(elemento) || {};
        dados.nome = entradas.nome.value;
        dados.descricao = entradas.descricao.value;
        detalhes.querySelectorAll("[data-campo]").forEach((entrada) => {
          const [campo, subcampo] = entrada.dataset.campo.split(".");
          const valor = entrada.type === "checkbox" ? entrada.checked
            : entrada.type === "number" ? Number(entrada.value) : entrada.value;
          if (subcampo) dados[campo] = { ...dados[campo], [subcampo]: valor };
          else dados[campo] = valor;
        });
        detalhesPorElemento.set(elemento, dados);
        if (dados.persistente !== true) definirAtiva(elemento, false);
        elemento.dispatchEvent(new Event("input", { bubbles: true }));
        detalhes.close();
      }
      fechar.addEventListener("click", fecharEditor);
      detalhes.addEventListener("cancel", (evento) => {
        evento.preventDefault();
        fecharEditor();
      });
      detalhes.addEventListener("click", (evento) => {
        if (evento.target === detalhes) fecharEditor();
      });
      camposDetalhes.forEach(([chave, rotulo, tipo]) => {
        const label = document.createElement("label");
        label.textContent = rotulo;
        const entrada = document.createElement("input");
        entrada.type = tipo;
        entrada.dataset.campo = chave;
        if (tipo === "number") {
          entrada.min = "0";
          entrada.step = "1";
        }
        entrada.addEventListener("input", () => {
          if (!entrada.validity.valid) return;
          const dados = detalhesPorElemento.get(elemento) || {};
          const [campo, subcampo] = chave.split(".");
          const valor = tipo === "checkbox" ? entrada.checked : tipo === "number" ? Number(entrada.value) : entrada.value;
          if (subcampo) dados[campo] = { ...dados[campo], [subcampo]: valor };
          else dados[campo] = valor;
          if (dados.nome === undefined) dados.nome = entradas.nome.value;
          if (dados.descricao === undefined) dados.descricao = entradas.descricao.value;
          detalhesPorElemento.set(elemento, dados);
        });
        label.append(entrada);
        conteudoEditor.append(label);
      });
      const concluir = document.createElement("button");
      concluir.type = "button";
      concluir.className = "menu-ficha-dialog-confirmar";
      concluir.textContent = "Concluir";
      concluir.addEventListener("click", fecharEditor);
      conteudoEditor.append(concluir);
      elemento.append(detalhes);
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "botao-remover-habilidade";
      botao.textContent = "Escolher do repositório";
      botao.addEventListener("click", () => escolher(elemento));
      const botaoDetalhes = document.createElement("button");
      botaoDetalhes.type = "button";
      botaoDetalhes.className = "botao-remover-habilidade";
      botaoDetalhes.textContent = "Detalhes";
      botaoDetalhes.setAttribute("aria-label", "Detalhes da habilidade");
      botaoDetalhes.addEventListener("click", () => {
        tituloEditor.textContent = entradas.nome.value.trim() || "Detalhes da habilidade";
        simbolosPopups.sortear(detalhes);
        detalhes.showModal();
      });
      elemento.querySelector(".acoes-habilidade").prepend(botao, botaoDetalhes);
    }
  }

  function detalhesParaElemento(elemento) {
    const nome = habilidadesFicha.normalizarNome(campos(elemento).nome.value);
    return [detalhesPorElemento.get(elemento), detalhesConsultados.get(elemento)]
      .find((detalhes) => detalhes && habilidadesFicha.normalizarNome(detalhes.nome || "") === nome);
  }

  observarProgressao();

  return {
    preparar,
    atualizarProgressao: atualizarTodasProgressoes,
    estaAtiva: (elemento) => habilidadesAtivas.has(elemento),
    listarAtivas: () => [...lista.querySelectorAll(".poder")].filter((elemento) => habilidadesAtivas.has(elemento)),
    bonusArmaduraAtivas: () => habilidadesFicha.bonusArmaduraTotal([...lista.querySelectorAll(".poder")]
      .filter((elemento) => habilidadesAtivas.has(elemento)).map((elemento) => {
        const ficha = elemento.closest(".cartao-ficha");
        const detalhes = detalhesParaElemento(elemento);
        if (!ficha || !detalhes) return null;
        try {
          const { classe, subclasse, nivel } = dadosFicha(ficha);
          return progressaoClasses.habilidade(campos(elemento).nome.value.trim(), classe, subclasse, nivel, { ...detalhes });
        } catch (erro) {
          return null;
        }
      })),
    carregar: (elemento, dados) => {
      if (dados.ativa === true && dados.detalhes?.persistente === true) definirAtiva(elemento, true);
      if (dados.detalhes && typeof dados.detalhes === "object" && !Array.isArray(dados.detalhes)) {
        detalhesPorElemento.set(elemento, dados.detalhes);
        preencherEditor(elemento, dados.detalhes);
      }
    },
    podeSalvar: () => {
      const invalido = lista.querySelector(".detalhes-editaveis input:invalid");
      if (!invalido) return true;
      const dialogoEditor = invalido.closest("dialog");
      if (!dialogoEditor.open) {
        simbolosPopups.sortear(dialogoEditor);
        dialogoEditor.showModal();
      }
      invalido.reportValidity();
      return false;
    },
    coletar: (elemento) => {
      const detalhes = detalhesPorElemento.get(elemento);
      const valido = detalhes && habilidadesFicha.normalizarNome(detalhes.nome || "") === habilidadesFicha.normalizarNome(campos(elemento).nome.value);
      return { ...(valido ? { detalhes } : {}), ...(valido && habilidadesAtivas.has(elemento) ? { ativa: true } : {}) };
    },
    detalhesParaRolagem: detalhesParaElemento,
    async consultarParaRolagem(elemento) {
      const nome = campos(elemento).nome.value.trim();
      if (this.detalhesParaRolagem(elemento) || !nome) return;
      const { dados, aviso } = await buscarDetalhes(nome);
      if (habilidadesFicha.normalizarNome(dados.nome) !== habilidadesFicha.normalizarNome(nome)) {
        throw new Error(aviso || "O nome da habilidade encontrada não corresponde ao da ficha.");
      }
      if (habilidadesFicha.normalizarNome(campos(elemento).nome.value) === habilidadesFicha.normalizarNome(nome)) {
        detalhesConsultados.set(elemento, dados);
      }
      return aviso;
    }
  };
}
