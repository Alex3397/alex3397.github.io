// Lógica pura da tela única do modo solo: relógio, marcadores do mapa, pontos de interesse gerados por cena,
// cartões de ação, guardas de confirmação. Sem DOM; a interface fica em `interface-tela-unica.js`.
const telaUnica = (() => {
  const nucleo = typeof module !== "undefined" && module.exports ? require("./solo.js") : solo;
  const horaInicial = 8;
  const mapa = { largura: 10, altura: 8 };
  const maxItensSeparados = 3;
  const icones = { inimigo: "⚔️", npc: "👤", loot: "🎁", perigo: "⚠️", ritual: "🔮", chao: "🎒" };

  const rotuloCaos = (caos) => (caos <= 3 ? "Controlado" : caos <= 6 ? "Estável" : caos <= 8 ? "Instável" : "Caótico");

  // O mundo guarda o dia e as horas decorridas; o dia começa às 8 h. Sem mundo, o relógio vem das horas do diário.
  function relogio(mundo, horasSolo = 0) {
    const decorridas = mundo ? Number(mundo.horas) || 0 : Number(horasSolo) % 24 || 0;
    const base = mundo ? Math.max(1, Math.trunc(Number(mundo.dia)) || 1) : Math.floor((Number(horasSolo) || 0) / 24) + 1;
    const segundos = Math.round((horaInicial + decorridas) * 3600);
    const minutos = Math.round(segundos / 60);
    const dia = base + Math.floor(segundos / 86400);
    const resto = minutos % 1440;
    const dois = (n) => String(n).padStart(2, "0");
    const hora = `${dois(Math.floor(resto / 60))}:${dois(resto % 60)}`;
    return { dia, texto: `Dia ${dia}, ${hora}`, textoCompleto: `Dia ${dia}, ${dois(Math.floor((segundos % 86400) / 3600))}:${dois(Math.floor((segundos % 3600) / 60))}:${dois(segundos % 60)}` };
  }

  const hash = (texto) => {
    let h = 2166136261;
    for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  };

  function criarRng(semente) {
    let a = (Number(semente) >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const chaveDaCena = (estado) => `${estado.cena}|${estado.local || ""}|${estado.titulo || ""}`;
  const maxPontos = 12;

  // Cada cena gera, uma vez, os pontos de interesse do mapa de exploração (inimigos, NPC, loot e perigos).
  const precisaGerar = (estado) => Boolean(estado.personagem) && !estado.calabouco && !estado.combate && estado.pontosChave !== chaveDaCena(estado);

  function gerarPontos(estado, tabelas = new Map()) {
    nucleo.validar(estado);
    const rng = criarRng(hash(chaveDaCena(estado)));
    const d6 = () => 1 + Math.floor(rng() * 6);
    const aqui = nucleo.posicaoNoMapa(estado);
    const ocupados = new Set([`${aqui.x},${aqui.y}`, ...nucleo.marcasDoLocal(estado).map((m) => `${m.x},${m.y}`)]);
    const livres = [];
    for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) if (!ocupados.has(`${x},${y}`)) livres.push({ x, y });
    for (let i = livres.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [livres[i], livres[j]] = [livres[j], livres[i]];
    }
    const texto = (id, coluna, vazio) => {
      const tabela = tabelas.get?.(id);
      if (!tabela) return vazio;
      try {
        const r = nucleo.rolarTabela(tabela, rng);
        return (r.resultados.find((x) => x.coluna === coluna)?.texto || r.texto).slice(0, 300);
      } catch { return vazio; }
    };
    const nivel = estado.personagem.nivel;
    const quantidades = [
      ["inimigo", 1 + (estado.caos >= 7 ? 1 : 0)],
      ["npc", d6() >= 3 ? 1 : 0],
      ["loot", 1 + (d6() === 6 ? 1 : 0)],
      ["perigo", d6() >= 3 ? 1 : 0]
    ];
    const pontos = [];
    for (const [tipo, quantos] of quantidades) {
      for (let i = 0; i < quantos && livres.length && pontos.length < maxPontos; i++) {
        const { x, y } = livres.pop();
        const base = { id: `c${estado.cena}-${pontos.length + 1}`, tipo, x, y, semente: Math.floor(rng() * 2 ** 32) >>> 0, nivel, resolvido: false };
        const ponto = tipo === "inimigo" ? { ...base, nome: "Ameaça à vista", texto: "Algo hostil se move por aqui." }
          : tipo === "npc" ? { ...base, nome: `NPC: ${texto("npcs", "papel", "Desconhecido").slice(0, 60)}`, texto: "Alguém que ainda não viu você." }
          : tipo === "loot" ? { ...base, nome: "Loot no chão", texto: texto("tesouros", "", "Há algo de valor largado aqui.").slice(0, 200) }
          : { ...base, nome: "Perigo", texto: texto("perigos", "", "Algo no terreno parece errado.").slice(0, 200) };
        pontos.push({ ...ponto, nome: ponto.nome.slice(0, 80) });
      }
    }
    return pontos;
  }

  function definirPontos(estado, pontos) {
    nucleo.validar(estado);
    const novo = { ...estado, pontos, pontosChave: chaveDaCena(estado) };
    nucleo.validar(novo);
    return novo;
  }

  // Vizinhos de um hexágono na grade de linhas ímpares deslocadas para a direita (mesmo layout do mapa).
  function vizinhos(x, y) {
    const dx = y % 2 ? [[-1, 0], [1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[-1, 0], [1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
    return dx.map(([i, j]) => ({ x: x + i, y: y + j })).filter((v) => v.x >= 0 && v.y >= 0 && v.x < mapa.largura && v.y < mapa.altura);
  }

  // Com o relógio rodando, cada NPC do mapa pode andar para um hexágono livre vizinho (um por vez). Devolve o mesmo estado se ninguém se mexeu.
  function moverNpcs(estado, rng, { chance = 0.1, ignorar = [] } = {}) {
    nucleo.validar(estado);
    const pontos = estado.pontos || [];
    const aqui = nucleo.posicaoNoMapa(estado);
    const ocupados = new Set([`${aqui.x},${aqui.y}`, ...nucleo.marcasDoLocal(estado).map((m) => `${m.x},${m.y}`),
      ...pontos.filter((p) => !p.resolvido).map((p) => `${p.x},${p.y}`)]);
    let mudou = false;
    const novos = pontos.map((p) => {
      if (p.tipo !== "npc" || p.resolvido || ignorar.includes(p.id) || rng() >= chance) return p;
      const livres = vizinhos(p.x, p.y).filter((v) => !ocupados.has(`${v.x},${v.y}`));
      if (!livres.length) return p;
      const destino = livres[Math.floor(rng() * livres.length)];
      ocupados.delete(`${p.x},${p.y}`);
      ocupados.add(`${destino.x},${destino.y}`);
      mudou = true;
      return { ...p, ...destino };
    });
    return mudou ? { ...estado, pontos: novos } : estado;
  }

  // Busca por turno: cada inimigo e NPC do mapa rola um d6; se der exatamente o valor de um dado de Furtividade guardado, esse dado some.
  // Sem dados guardados não há busca (o jogador já está à vista); ao perder o último dado, quem rolou o encontrou.
  function procurarJogador(estado, rng) {
    nucleo.validar(estado);
    const procuradores = (estado.pontos || []).filter((p) => !p.resolvido && (p.tipo === "inimigo" || p.tipo === "npc"));
    let dados = estado.personagem?.furtividadeGuardados || [];
    const eventos = [];
    let achadoPor = null;
    if (!dados.length) return { estado, achadoPor, eventos };
    for (const p of procuradores) {
      const d6 = 1 + Math.floor(rng() * 6);
      const indice = dados.findIndex((d) => d.valor === d6);
      if (indice < 0) continue;
      const perdido = dados[indice];
      dados = dados.filter((_, i) => i !== indice);
      eventos.push(`${p.nome} procurou por você (d6 ${d6}) e desfez um dado de Furtividade (d${perdido.lados}).`);
      if (!dados.length) { achadoPor = p; eventos.push(`${p.nome} encontrou você!`); break; }
    }
    if (!eventos.length) return { estado, achadoPor, eventos };
    const base = { ...estado, personagem: { ...estado.personagem, furtividadeGuardados: dados } };
    return { estado: eventos.reduce((e, t) => nucleo.registrar(e, "nota", t), base), achadoPor, eventos };
  }

  function resolverPonto(estado, id, texto) {
    nucleo.validar(estado);
    if (!(estado.pontos || []).some((p) => p.id === id)) return estado;
    const novo = { ...estado, pontos: estado.pontos.map((p) => (p.id === id ? { ...p, resolvido: true } : p)) };
    return texto ? nucleo.registrar(novo, "nota", texto) : novo;
  }

  // Atualiza campos de um ponto sem resolvê-lo (ex.: NPC que já conversou continua no mapa).
  function atualizarPonto(estado, id, mudancas) {
    nucleo.validar(estado);
    if (!(estado.pontos || []).some((p) => p.id === id)) return estado;
    return { ...estado, pontos: estado.pontos.map((p) => (p.id === id ? { ...p, ...mudancas } : p)) };
  }

  // Posição estável (por id) para itens que não têm hexágono: loot do chão do repositório.
  function posicaoDoItem(id, ocupados) {
    let h = hash(id);
    for (let i = 0; i < mapa.largura * mapa.altura; i++, h = (h + 7) % (mapa.largura * mapa.altura)) {
      const x = h % mapa.largura, y = Math.floor(h / mapa.largura);
      if (!ocupados.has(`${x},${y}`)) return { x, y };
    }
    return { x: 0, y: 0 };
  }

  // Tudo o que aparece no mapa de exploração como marcador clicável: pontos da cena, círculos de ritual e itens do chão.
  function marcadoresDoMapa(estado, chao = []) {
    const lista = [];
    const ocupados = new Set();
    const adicionar = (m) => { lista.push({ ...m, icone: icones[m.tipo] }); ocupados.add(`${m.x},${m.y}`); };
    for (const p of estado.pontos || []) if (!p.resolvido) adicionar({ id: p.id, origem: "ponto", tipo: p.tipo, x: p.x, y: p.y, rotulo: p.nome, texto: p.texto, ponto: p });
    nucleo.marcasDoLocal(estado).forEach((m, i) => adicionar({ id: `ritual-${i}`, origem: "ritual", tipo: "ritual", x: m.x, y: m.y, rotulo: `Círculo: ${m.nome}`, texto: m.duracao ? `Dura: ${m.duracao}.` : "Círculo de ritual desenhado no chão." }));
    // Muitos itens no chão viram um único marcador, para não cobrir o mapa.
    if (chao.length > maxItensSeparados) {
      const { x, y } = posicaoDoItem("chao-todos", ocupados);
      adicionar({ id: "chao-todos", origem: "chao", tipo: "chao", x, y, rotulo: `Chão: ${chao.length} itens`, texto: "Itens deixados aqui. Escolha um para pegar; o restante está na Mochila.", itens: chao.slice(0, 6).map((e) => ({ id: e.id, nome: e.item.nome })) });
      return lista;
    }
    for (const entrada of chao) {
      const { x, y } = posicaoDoItem(entrada.id, ocupados);
      adicionar({ id: `chao-${entrada.id}`, origem: "chao", tipo: "chao", x, y, rotulo: `${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`, texto: entrada.item.descricao || "Item no chão do local.", itemId: entrada.id });
    }
    return lista;
  }

  // Ações simples e diretas de cada marcador; "mover" leva o personagem até o hexágono.
  function cartaoDoMarcador(m) {
    const ir = { id: "mover", rotulo: "Ir até lá" };
    const investigar = { id: "investigar", rotulo: "Investigar" };
    const porTipo = {
      inimigo: [{ id: "enfrentar", rotulo: "Enfrentar", principal: true }, { id: "esgueirar", rotulo: "Esgueirar-se" }, investigar],
      npc: [{ id: "falar", rotulo: m.ponto?.conversou ? "Conversar de novo" : "Falar", principal: true }, investigar, { id: "despedir", rotulo: "Deixar partir" }],
      loot: [{ id: "pegar", rotulo: "Buscar loot", principal: true }, investigar],
      perigo: [investigar, { id: "contornar", rotulo: "Contornar" }],
      ritual: [investigar],
      chao: [{ id: "pegar-chao", rotulo: "Pegar na mochila", principal: true }]
    };
    const pegar = m.itens ? m.itens.map((i) => ({ id: `pegar-chao:${i.id}`, rotulo: `Pegar ${i.nome}`.slice(0, 40) })) : porTipo[m.tipo] || [];
    return { titulo: m.rotulo, texto: m.texto || "", miniatura: m.miniatura || null, acoes: [...pegar, ir] };
  }

  // Cartão da sala do calabouço: vizinhas viram "Ir para a sala"; a sala atual mostra o que resolver nela.
  function cartaoDaSala(c, sala, calabouco) {
    const visitada = sala.visitada;
    const atual = sala.n === c.atual;
    const tipos = { entrada: "Entrada", combate: "Combate", chefe: "Chefe", armadilha: "Armadilha", enigma: "Enigma", tesouro: "Tesouro", descanso: "Descanso", sonho: "Sonho", vazia: "Sala vazia" };
    const titulo = visitada ? `Sala ${sala.n}: ${tipos[sala.tipo] || sala.tipo}` : "Sala não explorada";
    if (!atual) {
      const aqui = calabouco.salaAtual(c);
      const trancada = aqui.portas.includes(sala.n) && calabouco.trancada(c, aqui.n, sala.n);
      return { titulo, texto: trancada ? "Porta trancada: procure a chave em outra sala." : visitada ? sala.texto : "Ainda na névoa.", acoes: [{ id: "ir-sala", rotulo: trancada ? "Tentar a porta" : "Ir para a sala", principal: true }] };
    }
    const acoes = [];
    if (!sala.resolvida) {
      if (["combate", "chefe"].includes(sala.tipo)) acoes.push({ id: "enfrentar-sala", rotulo: "Enfrentar sala", principal: true });
      else if (["armadilha", "enigma"].includes(sala.tipo)) acoes.push({ id: "resolver-sala", rotulo: "Superei o desafio", principal: true });
      else acoes.push({ id: "resolver-sala", rotulo: sala.tipo === "tesouro" ? "Buscar loot" : "Concluir sala", principal: true });
    }
    acoes.push({ id: "investigar-sala", rotulo: "Investigar" });
    if (sala.n === 1 || c.concluido) acoes.push({ id: "sair-calabouco", rotulo: "Sair do calabouço" });
    return { titulo, texto: sala.texto, acoes };
  }

  const iconeDaSala = (sala, trancada) => (!sala.visitada ? (trancada ? "🔒" : "?")
    : sala.resolvida && !["entrada", "tesouro"].includes(sala.tipo) ? "✔" : ({ entrada: "🚪", combate: "⚔️", chefe: "💀", armadilha: "⚙️", enigma: "❓", tesouro: "🎁", descanso: "🛏", sonho: "💤" })[sala.tipo] || "·");

  // Gastos e escritas importantes pedem confirmação antes de acontecer; o contexto vem da interface.
  const guardas = [
    { seletor: "#usar-acao", quando: (c) => c.gastarPD && c.custoPD > 0, titulo: "Gastar determinação?", texto: (c) => `Esta ação gasta ${c.custoPD} PD (você tem ${c.pd}).`, ok: "Usar e gastar" },
    { seletor: "#inventario button", quando: (c) => Boolean(c.nomeItem), titulo: "Usar item?", texto: (c) => `${c.nomeItem} será consumido.`, ok: "Usar" },
    { seletor: "#fim-sessao", quando: () => true, titulo: "Encerrar a sessão?", texto: () => "O resumo vai para o diário, o personagem pode subir de nível e os dias de descanso passam no mundo.", ok: "Encerrar" },
    { seletor: "#descanso-longo, #descanso-completo", quando: () => true, titulo: "Descansar?", texto: (c) => `${c.rotuloDescanso}: o tempo passa no mundo e habilidades mantidas terminam.`, ok: "Descansar" },
    { seletor: "#combate-loot, #gerar-chao, #chao-lista button, #gerar-bestiario", quando: () => true, titulo: "Escrever no repositório?", texto: () => "Isto grava no GitHub (precisa de token com permissão de escrita).", ok: "Gravar" }
  ];

  function guardaDoElemento(elemento, contexto = {}) {
    for (const g of guardas) {
      if (elemento.matches(g.seletor) && g.quando(contexto)) return { titulo: g.titulo, texto: g.texto(contexto), ok: g.ok };
    }
    return null;
  }

  // ---------- Vistas e narração ----------
  function escolherVista({ combate = false, calabouco = false, explorando = false } = {}) {
    if (combate) return "combate";
    if (calabouco) return "calabouco";
    return explorando ? "mapa" : "narrativa";
  }

  const rotulosDeVista = { narrativa: "tela narrativa", mapa: "tela de exploração", calabouco: "tela de exploração do calabouço", combate: "tela de combate" };

  function textoDeVista(vista) { return `Agora na ${rotulosDeVista[vista] || vista}.`; }

  const pontuar = (t) => (/[.!?…]$/.test(t) ? t : `${t}.`);

  // Texto narrativo da cena atual: título, objetivo e as últimas entradas do diário em ordem cronológica.
  function narrativa(estado, limite = 5) {
    const entradas = (estado.entradas || []).slice(-limite).map((e) => pontuar(e.texto));
    const partes = [`Cena ${estado.cena || 1}${estado.local ? `, ${estado.local}` : ""}.`];
    if (estado.objetivo) partes.push(`Objetivo: ${pontuar(estado.objetivo)}`);
    partes.push(entradas.length ? entradas.join(" ") : "Nada aconteceu ainda. Diga explorar para olhar ao redor, ou oráculo para fazer uma pergunta.");
    return partes.join(" ");
  }

  return { escolherVista, textoDeVista, narrativa, icones, mapa, rotuloCaos, relogio, hash, criarRng, chaveDaCena, precisaGerar, gerarPontos, definirPontos, vizinhos, moverNpcs, procurarJogador, resolverPonto, atualizarPonto, marcadoresDoMapa,
    cartaoDoMarcador, cartaoDaSala, iconeDaSala, guardas, guardaDoElemento };
})();

if (typeof module !== "undefined" && module.exports) module.exports = telaUnica;
