const solo = (() => {
  const assimilacoes = typeof assimilacoesFicha !== "undefined" ? assimilacoesFicha : require("./assimilacoes-ficha.js");
  const furtividade = typeof furtividadeGuardados !== "undefined" ? furtividadeGuardados : require("./furtividade-guardados.js");
  const progressao = typeof progressaoFicha !== "undefined" ? progressaoFicha : require("./progressao-ficha.js");
  const geradas = typeof fichaGerada !== "undefined" ? fichaGerada : require("./ficha-gerada.js");
  const chave = "solo-local-v1";
  const chances = {
    "quase-impossivel": { nome: "Quase impossível", limite: 4 },
    "improvavel": { nome: "Improvável", limite: 8 },
    "cinquenta": { nome: "50/50", limite: 10 },
    "provavel": { nome: "Provável", limite: 12 },
    "quase-certo": { nome: "Quase certo", limite: 16 }
  };
  const listas = ["fios", "npcs", "locais"];
  const maxEntradas = 2000;
  const maxLista = 200;

  const dado = (lados, rng = Math.random) => Math.min(lados, Math.floor(rng() * lados) + 1);

  function oraculo(chance, rng = Math.random) {
    if (!Object.hasOwn(chances, chance)) throw new Error("Chance inválida.");
    const d20 = dado(20, rng);
    const d6 = dado(6, rng);
    const sim = d20 <= chances[chance].limite;
    const nuance = d6 <= 2 ? "e…" : d6 >= 5 ? "mas…" : "";
    const texto = `${sim ? "Sim" : "Não"}${nuance ? `, ${nuance}` : ""}`;
    return { chance, d20, d6, sim, nuance, texto };
  }

  function limitarCaos(fator) {
    return Math.max(1, Math.min(9, Math.trunc(fator)));
  }

  function testarCaos(fator, rng = Math.random) {
    const d10 = dado(10, rng);
    if (d10 > limitarCaos(fator)) return { d10, tipo: "normal", texto: "Cena normal" };
    return d10 % 2
      ? { d10, tipo: "alterada", texto: "Cena alterada: mude um elemento importante" }
      : { d10, tipo: "interrompida", texto: "Cena interrompida: um novo evento acontece" };
  }

  function rolarTabela(tabela, rng = Math.random) {
    if (!tabela || typeof tabela.id !== "string") throw new Error("Tabela inválida.");
    const sortear = (lista) => {
      if (!Array.isArray(lista) || !lista.length) throw new Error("Tabela sem entradas.");
      const indice = dado(lista.length, rng);
      return { indice, texto: lista[indice - 1] };
    };
    if (tabela.colunas) {
      const resultados = Object.entries(tabela.colunas).map(([coluna, lista]) => ({ coluna, ...sortear(lista) }));
      return { tabela: tabela.id, nome: tabela.nome, resultados, texto: resultados.map((r) => `${r.coluna}: ${r.texto}`).join(" · ") };
    }
    const resultado = sortear(tabela.entradas);
    return { tabela: tabela.id, nome: tabela.nome, resultados: [resultado], texto: resultado.texto };
  }

  // Lê a duração em texto de habilidades e rituais. Só "cena", "combate", "turno" e "rodadas" terminam com a cena; o resto vale até o descanso ou o jogador desligar.
  function interpretarDuracao(texto) {
    const t = String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const rodadas = t.match(/(\d+)\s*(rodada|turno)/);
    if (/permanente/.test(t)) return { tipo: "permanente", rodadas: 0, terminaComCena: false };
    if (/instantane/.test(t) && !rodadas) return { tipo: "instantanea", rodadas: 0, terminaComCena: false };
    if (/enquanto|indefinid/.test(t)) return { tipo: "indefinida", rodadas: 0, terminaComCena: false };
    if (/combate/.test(t)) return { tipo: "combate", rodadas: 0, terminaComCena: true };
    if (/cena/.test(t)) return { tipo: "cena", rodadas: 0, terminaComCena: true };
    if (rodadas) return { tipo: "rodadas", rodadas: Number(rodadas[1]), terminaComCena: true };
    if (/turno/.test(t)) return { tipo: "turno", rodadas: 1, terminaComCena: true };
    return { tipo: "indefinida", rodadas: 0, terminaComCena: false };
  }

  // Mapa de exploração: grade hexagonal do tamanho da do combate; os círculos de ritual ficam no hexágono onde o personagem estava ao lançar.
  const mapa = { largura: 10, altura: 8, imagensRitual: 33, maxMarcas: 60 };
  const dentroDoMapa = (x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y) && x >= 0 && y >= 0 && x < mapa.largura && y < mapa.altura;
  const posicaoNoMapa = (estado) => estado.mapa?.posicao || { x: Math.floor(mapa.largura / 2), y: Math.floor(mapa.altura / 2) };
  const marcasDoLocal = (estado) => (estado.mapa?.marcas || []).filter((m) => m.local === (estado.local || ""));

  function moverNoMapa(estado, x, y) {
    validar(estado);
    if (!dentroDoMapa(x, y)) throw new Error("Hexágono fora do mapa.");
    return { ...estado, mapa: { marcas: [], ...estado.mapa, posicao: { x, y } } };
  }

  // A imagem do ritual (1 a 33) vem do nome, para o mesmo ritual desenhar sempre o mesmo círculo.
  const imagemDoRitual = (nome) => 1 + [...String(nome)].reduce((soma, c) => (soma * 31 + c.charCodeAt(0)) % 9973, 7) % mapa.imagensRitual;

  function desenharRitual(estado, ritual) {
    validar(estado);
    const { x, y } = posicaoNoMapa(estado);
    const local = estado.local || "";
    const nome = String(ritual.nome).slice(0, 80);
    const outras = (estado.mapa?.marcas || []).filter((m) => !(m.x === x && m.y === y && m.local === local && m.nome === nome));
    const marca = { x, y, nome, imagem: imagemDoRitual(nome), duracao: String(ritual.duracao || "").slice(0, 80), local };
    return { ...estado, mapa: { posicao: { x, y }, ...estado.mapa, marcas: [...outras, marca].slice(-mapa.maxMarcas) } };
  }

  function novoEstado() {
    return { versao: 1, caos: 5, cena: 1, titulo: "", objetivo: "", entradas: [], fios: [], npcs: [], locais: [] };
  }

  const recursosPersonagem = ["vida", "determinacao"];

  function personagemValido(p) {
    return p === undefined || p === null || (typeof p === "object" && typeof p.fonte === "string" && p.fonte
      && typeof p.nome === "string" && Number.isSafeInteger(p.nivel) && p.nivel >= 1
      && furtividade.valido(p.furtividadeGuardados)
      && (p.assimilacoes === undefined || (p.assimilacoes && Array.isArray(p.assimilacoes.cartas)))
      && recursosPersonagem.every((r) => Number.isSafeInteger(p[r]) && Number.isSafeInteger(p[`${r}Maxima`])
        && p[r] >= 0 && p[r] <= p[`${r}Maxima`]));
  }

  function mapaValido(m) {
    const marca = (k) => k && dentroDoMapa(k.x, k.y) && typeof k.nome === "string" && k.nome.length <= 80
      && Number.isSafeInteger(k.imagem) && k.imagem >= 1 && k.imagem <= mapa.imagensRitual
      && typeof k.duracao === "string" && k.duracao.length <= 80 && typeof k.local === "string" && k.local.length <= 120;
    return Boolean(m) && typeof m === "object" && (m.posicao === undefined || dentroDoMapa(m.posicao.x, m.posicao.y))
      && Array.isArray(m.marcas) && m.marcas.length <= mapa.maxMarcas && m.marcas.every(marca);
  }

  const par = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isSafeInteger(n) && n >= 1 && n <= 20);
  const salaValida = (s) => s && typeof s === "object" && Number.isSafeInteger(s.n) && s.n >= 1 && s.n <= 20
    && Number.isSafeInteger(s.x) && Number.isSafeInteger(s.y) && Array.isArray(s.portas) && s.portas.every((n) => Number.isSafeInteger(n) && n >= 1 && n <= 20)
    && typeof s.tipo === "string" && s.tipo.length <= 20 && typeof s.texto === "string" && s.texto.length <= 700
    && typeof s.visitada === "boolean" && typeof s.resolvida === "boolean" && Array.isArray(s.chaves) && s.chaves.every(par);
  // Calabouço aberto no mapa (ruínas exploradas): salas, portas trancadas, chaves já coletadas e a sala onde o personagem está.
  function calaboucoValido(c) {
    return Boolean(c) && typeof c === "object" && typeof c.nome === "string" && c.nome.length <= 120
      && Array.isArray(c.salas) && c.salas.length >= 2 && c.salas.length <= 20 && c.salas.every(salaValida)
      && c.salas.some((s) => s.n === c.atual) && Array.isArray(c.trancadas) && c.trancadas.every(par)
      && Array.isArray(c.coletadas) && c.coletadas.every(par) && Array.isArray(c.itens) && c.itens.length <= 20
      && c.itens.every((i) => i && typeof i === "object" && typeof i.tipo === "string" && i.item && typeof i.item === "object")
      && typeof c.concluido === "boolean" && typeof c.localAnterior === "string" && c.localAnterior.length <= 120
      && Number.isSafeInteger(c.semente) && Number.isSafeInteger(c.nivel) && c.nivel >= 1 && typeof c.tema === "string" && c.tema.length <= 120;
  }

  // Pontos de interesse do mapa de exploração gerados a cada cena (tela única): inimigo, NPC, loot ou perigo.
  const pontosValidos = (lista) => Array.isArray(lista) && lista.length <= 12 && lista.every((p) => p && typeof p === "object"
    && typeof p.id === "string" && p.id.length <= 40 && ["inimigo", "npc", "loot", "perigo"].includes(p.tipo) && dentroDoMapa(p.x, p.y)
    && typeof p.nome === "string" && p.nome.length <= 80 && typeof p.texto === "string" && p.texto.length <= 300
    && Number.isSafeInteger(p.semente) && Number.isSafeInteger(p.nivel) && p.nivel >= 1 && typeof p.resolvido === "boolean");

  const maxCriados = 300;
  function criadosValidos(lista) {
    return Array.isArray(lista) && lista.length <= maxCriados && lista.every((c) => c && typeof c === "object"
      && typeof c.id === "string" && c.id && typeof c.nome === "string" && typeof c.tipo === "string"
      && Number.isSafeInteger(c.nivel) && c.nivel >= 1);
  }

  function validar(estado) {
    if (!estado || estado.versao !== 1 || !Number.isSafeInteger(estado.caos) || estado.caos < 1 || estado.caos > 9
      || !Number.isSafeInteger(estado.cena) || estado.cena < 1
      || !personagemValido(estado.personagem)
      || (estado.ativos !== undefined && (!Array.isArray(estado.ativos) || estado.ativos.length > maxLista
        || estado.ativos.some((n) => typeof n !== "string")))
      || (estado.mapa !== undefined && !mapaValido(estado.mapa))
      || (estado.calabouco !== undefined && !calaboucoValido(estado.calabouco))
      || (estado.duracoes !== undefined && (!estado.duracoes || typeof estado.duracoes !== "object" || Array.isArray(estado.duracoes)
        || Object.values(estado.duracoes).some((d) => typeof d !== "string" || d.length > 80)))
      || (estado.cenario !== undefined && (typeof estado.cenario !== "string" || estado.cenario.length > 180 || /[\\/\x00-\x1f\x7f]/.test(estado.cenario)))
      || (estado.local !== undefined && (typeof estado.local !== "string" || estado.local.length > 120))
      || (estado.chaoLocal !== undefined && (!estado.chaoLocal || typeof estado.chaoLocal !== "object" || Array.isArray(estado.chaoLocal)
        || Object.values(estado.chaoLocal).some((l) => typeof l !== "string" || l.length > 120)))
      || (estado.ajuste !== undefined && (!Number.isSafeInteger(estado.ajuste) || estado.ajuste < -10 || estado.ajuste > 20))
      || (estado.criados !== undefined && !criadosValidos(estado.criados))
      || (estado.horas !== undefined && (!Number.isSafeInteger(estado.horas) || estado.horas < 0))
      || (estado.pontos !== undefined && !pontosValidos(estado.pontos))
      || (estado.pontosChave !== undefined && (typeof estado.pontosChave !== "string" || estado.pontosChave.length > 400))
      || (estado.mortes !== undefined && (!Array.isArray(estado.mortes) || estado.mortes.length > 20
        || estado.mortes.some((m) => !m || typeof m.nome !== "string" || typeof m.causa !== "string" || typeof m.local !== "string" || !Number.isSafeInteger(m.nivel) || !Number.isSafeInteger(m.cena))))
      || (estado.usados !== undefined && (!estado.usados || typeof estado.usados !== "object" || Array.isArray(estado.usados)
        || Object.values(estado.usados).some((n) => !Number.isSafeInteger(n) || n < 0)))
      || typeof estado.titulo !== "string" || typeof estado.objetivo !== "string"
      || !Array.isArray(estado.entradas) || estado.entradas.length > maxEntradas
      || estado.entradas.some((e) => !e || typeof e.tipo !== "string" || typeof e.texto !== "string"
        || !Number.isSafeInteger(e.cena) || e.cena < 1)
      || listas.some((l) => !Array.isArray(estado[l]) || estado[l].length > maxLista
        || estado[l].some((item) => typeof item !== "string"))) {
      throw new Error("Os dados do modo solo são inválidos.");
    }
    return estado;
  }

  function registrar(estado, tipo, texto) {
    validar(estado);
    const limpo = String(texto).trim();
    if (!limpo) return estado;
    return { ...estado, entradas: [...estado.entradas, { cena: estado.cena, tipo, texto: limpo }].slice(-maxEntradas) };
  }

  function adicionarItem(estado, lista, texto) {
    validar(estado);
    if (!listas.includes(lista)) throw new Error("Lista inválida.");
    const limpo = String(texto).trim();
    if (!limpo || estado[lista].includes(limpo) || estado[lista].length >= maxLista) return estado;
    return { ...estado, [lista]: [...estado[lista], limpo] };
  }

  function removerItem(estado, lista, indice) {
    validar(estado);
    if (!listas.includes(lista)) throw new Error("Lista inválida.");
    return { ...estado, [lista]: estado[lista].filter((_, i) => i !== indice) };
  }

  function encerrarCena(estado, manteveControle) {
    validar(estado);
    const caos = limitarCaos(estado.caos + (manteveControle ? -1 : 1));
    const registro = registrar(estado, "fim", `Fim da cena ${estado.cena}. Controle ${manteveControle ? "mantido" : "perdido"}; Fator de Caos ${caos}.`);
    const ativos = estado.ativos || [];
    const duracoes = estado.duracoes || {};
    const acabam = ativos.filter((n) => interpretarDuracao(duracoes[n]).terminaComCena);
    const marcas = estado.mapa?.marcas || [];
    const apagadas = marcas.filter((m) => interpretarDuracao(m.duracao).terminaComCena);
    if (!acabam.length && !apagadas.length) return { ...registro, caos, cena: estado.cena + 1 };
    const restantes = ativos.filter((n) => !acabam.includes(n));
    let novo = { ...registro, caos, cena: estado.cena + 1 };
    if (acabam.length) novo = registrar({ ...novo, ativos: restantes, duracoes: Object.fromEntries(restantes.filter((n) => duracoes[n]).map((n) => [n, duracoes[n]])) }, "fim", `Efeitos encerrados com a cena: ${acabam.join(", ")}.`);
    if (apagadas.length) novo = registrar({ ...novo, mapa: { ...estado.mapa, marcas: marcas.filter((m) => !apagadas.includes(m)) } }, "fim", `Círculos apagados com a cena: ${[...new Set(apagadas.map((m) => m.nome))].join(", ")}.`);
    return novo;
  }

  // Fim de cena seguido do teste de caos da cena nova; cena alterada ou interrompida pede um evento (rolado em `eventos`, se houver a tabela).
  function proximaCena(estado, manteveControle, tabelaEventos, rng = Math.random) {
    const fim = encerrarCena(estado, manteveControle);
    const teste = testarCaos(fim.caos, rng);
    let texto = `Cena ${fim.cena}: d10 ${teste.d10} contra Fator ${fim.caos}: ${teste.texto}.`;
    if (teste.tipo !== "normal" && tabelaEventos) texto += ` Evento: ${rolarTabela(tabelaEventos, rng).texto}`;
    return { estado: registrar(fim, "caos", texto), teste };
  }

  const inteiroNaoNegativo = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);

  const nivelMaximo = 100;

  // Sobe um nível (marco da campanha): o máximo de PV e PD acompanha a fórmula da ficha e o dano já sofrido é preservado.
  // Os pontos novos de atributos e perícias são distribuídos depois, na ficha jogável.
  function subirNivel(estado, dados) {
    const p = exigirPersonagem(estado);
    if (p.nivel >= nivelMaximo) throw new Error(`O nível máximo é ${nivelMaximo}.`);
    const nivel = p.nivel + 1;
    const bonusVida = assimilacoes.efeitos(p.assimilacoes || assimilacoes.vazio()).vida;
    let vidaMaxima = p.vidaMaxima;
    let determinacaoMaxima = p.determinacaoMaxima;
    try {
      const antes = progressao.calcularRecursos(p.nivel, dados.atributos, dados.pericias, bonusVida);
      const depois = progressao.calcularRecursos(nivel, dados.atributos, dados.pericias, bonusVida);
      vidaMaxima = Math.max(0, p.vidaMaxima + depois.vida - antes.vida);
      determinacaoMaxima = Math.max(0, p.determinacaoMaxima + depois.determinacao - antes.determinacao);
    } catch { /* atributos fora do padrão: o máximo não muda */ }
    const vida = Math.min(vidaMaxima, p.vida + Math.max(0, vidaMaxima - p.vidaMaxima));
    const determinacao = Math.min(determinacaoMaxima, p.determinacao + Math.max(0, determinacaoMaxima - p.determinacaoMaxima));
    const novo = comPersonagem(estado, { nivel, vidaMaxima, determinacaoMaxima, vida, determinacao });
    const texto = `${p.nome} subiu para o nível ${nivel}: PV máximo ${vidaMaxima} (${vidaMaxima - p.vidaMaxima >= 0 ? "+" : ""}${vidaMaxima - p.vidaMaxima}), PD máximo ${determinacaoMaxima} (${determinacaoMaxima - p.determinacaoMaxima >= 0 ? "+" : ""}${determinacaoMaxima - p.determinacaoMaxima}). Distribua os pontos novos na ficha jogável.`;
    return registrar(novo, "nota", texto);
  }

  // Fichas criadas pelo solo (NPCs, NHPs, criaturas…): o solo guarda um resumo, e a ficha salva é a fonte da verdade.
  function registrarCriado(estado, resumo) {
    validar(estado);
    const criados = (estado.criados || []).filter((c) => c.id !== resumo.id);
    if (criados.length >= maxCriados) throw new Error("Há fichas criadas demais no diário.");
    const novo = { ...estado, criados: [...criados, resumo], npcs: estado.npcs.includes(resumo.nome) ? estado.npcs : [...estado.npcs, resumo.nome].slice(-maxLista) };
    return registrar(novo, "nota", `Ficha criada: ${resumo.nome} (${resumo.tipo}, nível ${resumo.nivel}${resumo.classe ? `, ${resumo.classe}` : ""}). Ela foi salva como as fichas feitas à mão.`);
  }

  // Traz para o solo o que mudou nas fichas criadas nele depois de editadas ou sincronizadas (nome, nível, PV, PD).
  // `fontes` liga o id de cada criado à fonte da ficha, para atualizar o personagem jogado quando ele for um deles.
  function sincronizarCriados(estado, fichas, fontes = {}) {
    validar(estado);
    if (!estado.criados?.length) return estado;
    let novo = estado;
    let alterado = false;
    const criados = estado.criados.map((antigo) => {
      const ficha = fichas.find((f) => f?.origemSolo?.id === antigo.id);
      if (!ficha) return antigo;
      const atual = geradas.resumo(ficha);
      const mudou = JSON.stringify(atual) !== JSON.stringify(antigo);
      if (!mudou) return antigo;
      alterado = true;
      if (atual.nome !== antigo.nome) {
        novo = { ...novo, npcs: novo.npcs.map((n) => (n === antigo.nome ? atual.nome : n)) };
        novo = registrar(novo, "nota", `A ficha de ${antigo.nome} foi alterada: agora se chama ${atual.nome}.`);
      }
      if (atual.nivel !== antigo.nivel) novo = registrar(novo, "nota", `${atual.nome} mudou de nível na ficha: ${antigo.nivel} → ${atual.nivel}.`);
      if (novo.personagem && fontes[antigo.id] && novo.personagem.fonte === fontes[antigo.id]) {
        const p = novo.personagem;
        const vidaMaxima = atual.vidaMaxima;
        const determinacaoMaxima = atual.determinacaoMaxima;
        novo = { ...novo, personagem: { ...p, nome: atual.nome, nivel: atual.nivel, vidaMaxima, determinacaoMaxima,
          vida: Math.min(p.vida, vidaMaxima), determinacao: Math.min(p.determinacao, determinacaoMaxima) } };
      }
      return atual;
    });
    return alterado ? { ...novo, criados } : estado;
  }

  // Guarda só um resumo da ficha; a ficha original nunca é alterada pelo modo solo.
  function resumoPersonagem(fonte, dados) {
    const recursos = dados?.recursos || {};
    const vidaMaxima = inteiroNaoNegativo(recursos["vida-maxima"]);
    const determinacaoMaxima = inteiroNaoNegativo(recursos["determinacao-maxima"]);
    return {
      fonte, nome: String(dados?.identificacao?.nome || "").trim() || "Sem nome",
      nivel: Math.max(1, inteiroNaoNegativo(dados?.identificacao?.nivel)),
      vida: Math.min(vidaMaxima, inteiroNaoNegativo(recursos["vida-atual"])), vidaMaxima,
      determinacao: Math.min(determinacaoMaxima, inteiroNaoNegativo(recursos["determinacao-atual"])), determinacaoMaxima,
      ...(furtividade.valido(dados?.furtividadeGuardados) && dados?.furtividadeGuardados !== undefined ? { furtividadeGuardados: dados.furtividadeGuardados.map((d) => ({ lados: d.lados, valor: d.valor })) } : {}),
      assimilacoes: Array.isArray(dados?.assimilacoes?.cartas) ? assimilacoes.cartasDe(dados.assimilacoes) : assimilacoes.vazio()
    };
  }

  function definirPersonagem(estado, personagem) {
    validar(estado);
    if (!personagemValido(personagem)) throw new Error("Personagem inválido.");
    return { ...estado, personagem: personagem || undefined };
  }

  function ajustarRecurso(estado, recurso, valor) {
    validar(estado);
    if (!estado.personagem || !recursosPersonagem.includes(recurso)) throw new Error("Recurso inválido.");
    const maximo = estado.personagem[`${recurso}Maxima`];
    return { ...estado, personagem: { ...estado.personagem, [recurso]: Math.min(maximo, inteiroNaoNegativo(valor)) } };
  }

  // As cartas de Assimilação mudam a Vida máxima pelo mesmo cálculo da ficha (`assimilacoesFicha.efeitos`).
  function definirAssimilacoes(estado, novas) {
    const p = exigirPersonagem(estado);
    if (!assimilacoes.valido(novas)) throw new Error("Cartas de Assimilação inválidas.");
    const diferenca = assimilacoes.efeitos(novas).vida - assimilacoes.efeitos(p.assimilacoes).vida;
    const vidaMaxima = Math.max(0, p.vidaMaxima + diferenca);
    const vida = Math.min(vidaMaxima, Math.max(0, p.vida + Math.max(0, diferenca)));
    return comPersonagem(estado, { assimilacoes: assimilacoes.cartasDe(novas), vidaMaxima, vida });
  }

  const ativosDaFicha = (dados) => (Array.isArray(dados?.habilidades) ? dados.habilidades : [])
    .filter((h) => h?.ativa === true && h.detalhes?.persistente === true && typeof h.detalhes.nome === "string").map((h) => h.detalhes.nome);

  // Devolve uma cópia da ficha com o que o solo alterou (recursos, cartas de Assimilação e habilidades persistentes ativas); o resto fica intacto.
  function aplicarNaFicha(dados, estado) {
    const p = exigirPersonagem(estado);
    const ficha = JSON.parse(JSON.stringify(dados));
    const mesmoTipo = (antigo, valor) => (typeof antigo === "number" ? valor : String(valor));
    const recursos = { ...(ficha.recursos || {}) };
    for (const [chave, valor] of [["vida-atual", p.vida], ["vida-maxima", p.vidaMaxima], ["determinacao-atual", p.determinacao], ["determinacao-maxima", p.determinacaoMaxima]]) {
      recursos[chave] = mesmoTipo(recursos[chave], valor);
    }
    ficha.recursos = recursos;
    if (Number(ficha.identificacao?.nivel) !== p.nivel) ficha.identificacao = { ...(ficha.identificacao || {}), nivel: mesmoTipo(ficha.identificacao?.nivel, p.nivel) };
    if (p.furtividadeGuardados && (p.furtividadeGuardados.length || ficha.furtividadeGuardados !== undefined)) ficha.furtividadeGuardados = p.furtividadeGuardados.map((d) => ({ ...d }));
    ficha.assimilacoes = assimilacoes.cartasDe(p.assimilacoes || assimilacoes.vazio());
    if (Array.isArray(ficha.habilidades)) {
      const ativos = estado.ativos || [];
      // A ficha jogável só aceita "ativa" ausente ou true.
      ficha.habilidades = ficha.habilidades.map((h) => {
        if (h?.detalhes?.persistente !== true) return h;
        const { ativa, ...resto } = h;
        return ativos.includes(h.detalhes.nome) ? { ...resto, ativa: true } : resto;
      });
    }
    for (const [chave, gasto] of Object.entries(estado.usados || {})) {
      const separador = chave.indexOf(":");
      const container = ficha.inventario?.[chave.slice(0, separador)];
      const nome = chave.slice(separador + 1);
      if (!Array.isArray(container?.itens)) continue;
      let restante = gasto;
      container.itens = container.itens.filter((entrada) => {
        if (restante <= 0 || entrada?.item?.nome !== nome || entrada.tipo !== "item") return true;
        const total = Math.max(1, Math.trunc(Number(entrada.quantidade)) || 1);
        const tirar = Math.min(total, restante);
        restante -= tirar;
        entrada.quantidade = total - tirar;
        return entrada.quantidade > 0;
      });
    }
    return ficha;
  }

  // Tira de `atuais` o que já foi gravado na ficha.
  function descontarUsados(atuais = {}, gravados = {}) {
    const resto = {};
    for (const [chave, n] of Object.entries(atuais)) if (n - (gravados[chave] || 0) > 0) resto[chave] = n - (gravados[chave] || 0);
    return resto;
  }

  function exigirPersonagem(estado) {
    validar(estado);
    if (!estado.personagem) throw new Error("Escolha um personagem.");
    return estado.personagem;
  }

  const comPersonagem = (estado, mudancas) => ({ ...estado, personagem: { ...estado.personagem, ...mudancas } });

  // A armadura reduz o dano recebido; o resultado nunca fica negativo.
  function receberDano(estado, dano, reducao = 0) {
    const p = exigirPersonagem(estado);
    const efetivo = Math.max(0, inteiroNaoNegativo(dano) - inteiroNaoNegativo(reducao));
    return { estado: comPersonagem(estado, { vida: Math.max(0, p.vida - efetivo) }), efetivo };
  }

  function receberCura(estado, cura) {
    const p = exigirPersonagem(estado);
    const total = inteiroNaoNegativo(cura);
    return { estado: comPersonagem(estado, { vida: Math.min(p.vidaMaxima, p.vida + total) }), efetivo: Math.min(total, p.vidaMaxima - p.vida) };
  }

  function gastarDeterminacao(estado, custo) {
    const p = exigirPersonagem(estado);
    const valor = inteiroNaoNegativo(custo);
    if (valor > p.determinacao) throw new Error(`Determinação insuficiente: ${p.determinacao} PD para um custo de ${valor}.`);
    return comPersonagem(estado, { determinacao: p.determinacao - valor });
  }

  // Perda de sanidade nunca passa de zero; a 0 PD o personagem perde o controle até recuperá-lo.
  function perderDeterminacao(estado, valor) {
    const p = exigirPersonagem(estado);
    return comPersonagem(estado, { determinacao: Math.max(0, p.determinacao - inteiroNaoNegativo(valor)) });
  }

  const semControle = (estado) => Boolean(estado.personagem) && estado.personagem.determinacao === 0;

  function recuperarControle(estado) {
    exigirPersonagem(estado);
    return comPersonagem(estado, { determinacao: 1 });
  }

  // Regras de descanso (GUIA-SOLO.md, seção 9): fração de PV e PD, tempo gasto e se o Fator de Caos pode interromper.
  const descansos = {
    curto: { nome: "Descanso curto", fracao: 0.1, horas: 1, caos: true, encerraAtivos: false },
    longo: { nome: "Descanso longo", fracao: 0.5, horas: 8, caos: true, encerraAtivos: true },
    completo: { nome: "Descanso completo (downtime)", fracao: 1, horas: 24, caos: false, encerraAtivos: true }
  };

  // Recupera PV e PD (mínimo 1 se faltar algo); descanso interrompido pelo caos recupera só metade e deixa um evento para narrar.
  function descansar(estado, tipo, rng = Math.random) {
    const p = exigirPersonagem(estado);
    const regra = descansos[tipo];
    if (!regra) throw new Error("Tipo de descanso inválido.");
    const teste = regra.caos ? testarCaos(estado.caos, rng) : null;
    const interrompido = Boolean(teste) && teste.tipo === "interrompida";
    const recuperar = (atual, maximo) => {
      if (atual >= maximo) return 0;
      const total = Math.max(1, Math.floor(maximo * regra.fracao));
      return Math.min(maximo - atual, interrompido ? Math.floor(total / 2) : total);
    };
    const ganhoVida = recuperar(p.vida, p.vidaMaxima);
    const ganhoDeterminacao = recuperar(p.determinacao, p.determinacaoMaxima);
    const horas = (estado.horas || 0) + regra.horas;
    const encerrados = regra.encerraAtivos ? (estado.ativos || []).length : 0;
    const partes = [`${regra.nome} (${regra.horas} h): +${ganhoVida} PV, +${ganhoDeterminacao} PD`];
    if (teste) partes.push(`d10 ${teste.d10} contra Fator ${estado.caos}: ${interrompido ? "interrompido, recuperou só metade; narre o evento (tabela de eventos)" : teste.tipo === "alterada" ? "sem interrupção; o local mudou, ajuste a cena" : "sem interrupção"}`);
    if (encerrados) partes.push(`${encerrados} efeito(s) mantido(s) encerrado(s)`);
    partes.push(`tempo total: ${Math.floor(horas / 24)} dia(s) e ${horas % 24} h`);
    const novo = comPersonagem({ ...estado, horas, ativos: regra.encerraAtivos ? [] : estado.ativos, ...(regra.encerraAtivos && estado.duracoes ? { duracoes: {} } : {}) }, { vida: p.vida + ganhoVida, determinacao: p.determinacao + ganhoDeterminacao });
    return { estado: registrar(novo, "descanso", partes.join(" · ")), interrompido, ganhoVida, ganhoDeterminacao };
  }

  // O cenário é o nome de um arquivo de `rpg/imagens/cenarios` (vazio remove).
  function definirCenario(estado, nome) {
    validar(estado);
    const limpo = String(nome || "").trim();
    if (!limpo) { const { cenario, ...resto } = estado; return resto; }
    const novo = { ...estado, cenario: limpo };
    validar(novo);
    return novo;
  }

  // Resumo de fim de sessão a partir do diário e do estado atual.
  function resumoSessao(estado) {
    validar(estado);
    const conta = (tipo) => estado.entradas.filter((e) => e.tipo === tipo).length;
    const horas = estado.horas || 0;
    const partes = [`Fim de sessão: ${estado.cena} cena(s)`, `${conta("oraculo")} pergunta(s) ao oráculo`, `${conta("teste")} teste(s)`, `${conta("descanso")} descanso(s)`, `Fator de Caos ${estado.caos}`, `tempo de jogo ${Math.floor(horas / 24)} dia(s) e ${horas % 24} h`];
    const p = estado.personagem;
    if (p) partes.push(`${p.nome}: PV ${p.vida}/${p.vidaMaxima}, PD ${p.determinacao}/${p.determinacaoMaxima}`);
    if (estado.fios.length) partes.push(`fios em aberto: ${estado.fios.join("; ")}`);
    return partes.join(" · ");
  }

  const cenasParaNivel = 5;
  const marcosParaNivel = 2;

  // Marco da campanha (calabouço concluído, chefe derrotado, objetivo cumprido): dois marcos numa sessão rendem um nível, mesmo com menos cenas.
  function registrarMarco(estado, texto) {
    return registrar(estado, "marco", texto);
  }

  // Encerra a sessão: registra o resumo e, se a sessão teve cenas suficientes, sobe um nível. O downtime é jogado à parte.
  function encerrarSessao(estado, dados) {
    validar(estado);
    const anterior = [...estado.entradas].reverse().find((e) => e.tipo === "sessao");
    const cenas = estado.cena - (anterior ? anterior.cena : 1);
    const desdeAnterior = anterior ? estado.entradas.slice(estado.entradas.lastIndexOf(anterior) + 1) : estado.entradas;
    const marcos = desdeAnterior.filter((e) => e.tipo === "marco").length;
    let novo = registrar(estado, "sessao", resumoSessao(estado));
    const subiu = Boolean(novo.personagem) && (cenas >= cenasParaNivel || marcos >= marcosParaNivel) && novo.personagem.nivel < nivelMaximo;
    if (subiu) novo = subirNivel(novo, dados || {});
    return { estado: novo, subiu, cenas, marcos };
  }

  const maxDiasEntreSessoes = 30;

  // Descanso entre sessões: cada dia é um descanso completo (1 dia, sem teste de caos). Devolve também as horas para o relógio do mundo.
  function descansoEntreSessoes(estado, dias = 1, rng = Math.random) {
    const total = Math.trunc(Number(dias));
    if (!Number.isInteger(total) || total < 1 || total > maxDiasEntreSessoes) throw new Error(`O descanso entre sessões vai de 1 a ${maxDiasEntreSessoes} dias.`);
    let novo = estado;
    for (let i = 0; i < total; i++) novo = descansar(novo, "completo", rng).estado;
    return { estado: novo, horas: total * descansos.completo.horas, dias: total };
  }

  // A morte do personagem fica registrada, o Fator de Caos sobe e a ficha continua no repositório; o jogador escolhe outra ficha para seguir.
  function registrarMorte(estado, causa = "") {
    const p = exigirPersonagem(estado);
    const motivo = String(causa).trim().slice(0, 160);
    const morte = { nome: p.nome, nivel: p.nivel, cena: estado.cena, local: estado.local || "", causa: motivo };
    const caos = Math.min(9, estado.caos + 1);
    const novo = { ...comPersonagem(estado, { vida: 0 }), caos, mortes: [...(estado.mortes || []), morte].slice(-20) };
    return registrar(novo, "morte", `${p.nome} (nível ${p.nivel}) morreu${estado.local ? ` em ${estado.local}` : ""}${motivo ? `: ${motivo}` : ""}. O Fator de Caos sobe para ${caos} e o mundo vai lembrar. Escolha outra ficha para continuar.`);
  }

  // O chão pertence ao local: cada item do chão fica marcado com o local onde foi visto pela primeira vez e só aparece nele.
  const localAtual = (estado) => estado.local || "";

  function definirLocal(estado, nome) {
    validar(estado);
    const limpo = String(nome || "").trim();
    if (limpo === localAtual(estado)) return estado;
    const { local, ...resto } = estado;
    const novo = limpo ? { ...resto, local: limpo } : resto;
    validar(novo);
    return novo;
  }

  const visivelNoLocal = (estado, id) => (estado.chaoLocal?.[id] ?? localAtual(estado)) === localAtual(estado);

  // Marca os itens novos do chão com o local atual e esquece os que já saíram do chão.
  function marcarChao(estado, idsPresentes) {
    validar(estado);
    if (!idsPresentes.length) return estado;
    const antigos = estado.chaoLocal || {};
    const marcas = {};
    for (const id of idsPresentes) marcas[id] = antigos[id] ?? localAtual(estado);
    const igual = Object.keys(marcas).length === Object.keys(antigos).length && Object.keys(marcas).every((id) => antigos[id] === marcas[id]);
    return igual ? estado : { ...estado, chaoLocal: marcas };
  }

  // Vantagem (+) ou desvantagem (−) em dados nas rolagens do personagem; o limite de remoção é o da ficha.
  function definirAjuste(estado, valor) {
    validar(estado);
    const ajuste = Math.max(-10, Math.min(20, Math.trunc(Number(valor)) || 0));
    const { ajuste: _, ...resto } = estado;
    return ajuste ? { ...resto, ajuste } : resto;
  }

  // Dados de Furtividade guardados (até 6, como na ficha): guardar um dado rolado e usar todos no próximo ataque.
  function guardarFurtividade(estado, dado) {
    const p = exigirPersonagem(estado);
    return comPersonagem(estado, { furtividadeGuardados: furtividade.adicionar(p.furtividadeGuardados || [], dado) });
  }

  function descartarFurtividade(estado, indice) {
    const p = exigirPersonagem(estado);
    return comPersonagem(estado, { furtividadeGuardados: furtividade.consumir(p.furtividadeGuardados || [], indice) });
  }

  // Arma Vampírica: cura o portador com a porcentagem do dano causado (arredondada para baixo).
  function rouboDeVida(estado, acao, dano) {
    const bruto = Math.floor((Math.max(0, Number(dano) || 0) * (acao?.rouboVida || 0)) / 100);
    if (!bruto || !estado.personagem) return estado;
    const r = receberCura(estado, bruto);
    return r.efetivo ? registrar(r.estado, "cura", `${acao.nome} drenou ${r.efetivo} PV (${acao.rouboVida}% do dano).`) : r.estado;
  }

  // Campos extras da ação do personagem: dados extras e, em ataques, os dados de Furtividade guardados.
  function modificadoresRolagem(estado, acao) {
    const ataque = Boolean(acao) && acao.ataque === true && acao.tipo !== "Teste";
    const guardados = estado.personagem?.furtividadeGuardados || [];
    return { ...(estado.ajuste ? { ajusteDados: estado.ajuste } : {}), ...(ataque && guardados.length ? { furtivos: guardados.map((d) => ({ ...d })) } : {}) };
  }

  // Depois da rolagem, gasta a Furtividade usada e registra no diário.
  function concluirRolagem(estado, resolucao) {
    if (!resolucao?.furtivos?.length) return estado;
    const gasto = comPersonagem(estado, { furtividadeGuardados: [] });
    return registrar(gasto, "acao", `Furtividade guardada usada (+${resolucao.bonusFurtivo}): ${resolucao.furtivos.map((d) => `d${d.lados} = ${d.valor}`).join(", ")}.`);
  }

  function alternarAtivo(estado, nome, duracao = "") {
    validar(estado);
    const ativos = estado.ativos || [];
    const duracoes = { ...(estado.duracoes || {}) };
    if (ativos.includes(nome)) { delete duracoes[nome]; return { ...estado, ativos: ativos.filter((n) => n !== nome), duracoes }; }
    if (duracao) duracoes[nome] = String(duracao).slice(0, 80);
    return { ...estado, ativos: [...ativos, nome].slice(-maxLista), duracoes };
  }

  function usarItem(estado, nome, disponivel) {
    validar(estado);
    const usados = estado.usados || {};
    if ((usados[nome] || 0) >= disponivel) throw new Error("Não há mais unidades deste item.");
    return { ...estado, usados: { ...usados, [nome]: (usados[nome] || 0) + 1 } };
  }

  function textoTeste(resolucao, rotulo, dificuldade) {
    const t = resolucao.teste;
    const dados = resolucao.dados.map((d) => `d${d.lados}:${d.valor}${d.critico ? "*" : ""}`).join(" ");
    const bonus = t.bonusPasso + t.bonusPoder;
    const base = `${resolucao.autor} · ${rotulo}: ${dados} → soma ${t.soma}${bonus ? ` +${bonus}` : ""}${t.critico ? " ×2 (CRÍTICO)" : ""} = ${t.total}`;
    if (!Number.isFinite(dificuldade) || dificuldade <= 0) return base;
    return `${base} contra DT ${dificuldade}: ${t.total >= dificuldade ? "sucesso" : "falha"}`;
  }

  const rotulos = { oraculo: "Oráculo", tabela: "Tabela", teste: "Teste", caos: "Caos", nota: "Nota", fim: "Fim de cena", acao: "Ação", cura: "Cura", dano: "Dano", item: "Item", descanso: "Descanso", sessao: "Sessão", marco: "Marco", morte: "Morte" };

  function paraMarkdown(estado) {
    validar(estado);
    const linhas = [`# ${estado.titulo || "Diário do modo solo"}`, ""];
    if (estado.objetivo) linhas.push(`**Objetivo:** ${estado.objetivo}`, "");
    if (estado.personagem) {
      const c = estado.personagem;
      linhas.push(`**Personagem:** ${c.nome} (nível ${c.nivel}) · PV ${c.vida}/${c.vidaMaxima} · PD ${c.determinacao}/${c.determinacaoMaxima}`, "");
    }
    if (estado.local) linhas.push(`**Local:** ${estado.local}`, "");
    if (estado.cenario) linhas.push(`**Cenário:** ${estado.cenario.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ")}`, "");
    linhas.push(`**Fator de Caos:** ${estado.caos}`, "");
    const cenas = [...new Set(estado.entradas.map((e) => e.cena))];
    for (const cena of cenas) {
      linhas.push(`### Cena ${cena}`);
      for (const e of estado.entradas.filter((x) => x.cena === cena)) linhas.push(`- **${rotulos[e.tipo] || e.tipo}:** ${e.texto}`);
      linhas.push("");
    }
    const titulos = { fios: "Fios da trama", npcs: "NPCs", locais: "Locais" };
    for (const lista of listas) {
      if (!estado[lista].length) continue;
      linhas.push(`## ${titulos[lista]}`, ...estado[lista].map((i) => `- ${i}`), "");
    }
    return linhas.join("\n");
  }

  return { chave, resumoPersonagem, definirPersonagem, receberDano, receberCura, gastarDeterminacao, perderDeterminacao, dificuldadeControle: 14, semControle, recuperarControle, alternarAtivo, subirNivel, registrarCriado, sincronizarCriados, interpretarDuracao, mapa, posicaoNoMapa, marcasDoLocal, moverNoMapa, desenharRitual, definirAjuste, guardarFurtividade, descartarFurtividade, modificadoresRolagem, concluirRolagem, rouboDeVida, definirLocal, visivelNoLocal, marcarChao, resumoSessao, encerrarSessao, cenasParaNivel, marcosParaNivel, registrarMarco, descansoEntreSessoes, registrarMorte, maxDiasEntreSessoes, definirCenario, descansos, descansar, usarItem, ajustarRecurso, definirAssimilacoes, aplicarNaFicha, descontarUsados, ativosDaFicha, textoTeste, chances, oraculo, testarCaos, rolarTabela, novoEstado, validar, registrar,
    adicionarItem, removerItem, encerrarCena, proximaCena, paraMarkdown };
})();

if (typeof module !== "undefined" && module.exports) module.exports = solo;
