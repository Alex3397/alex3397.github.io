// Geradores do modo solo: combinam as tabelas e usam uma semente para repetir o resultado.
// Cada gerador devolve { id, titulo, semente, campos: [{ chave, rotulo, texto }] }; campos "travados" mantêm o texto.
const geradoresSolo = (() => {
  const nucleo = typeof module !== "undefined" && module.exports ? require("./solo.js") : solo;
  const gerCriaturas = typeof module !== "undefined" && module.exports ? require("./gerador-criaturas.js") : geradorCriaturas;
  const formas = { linear: "Linear", ramificada: "Ramificada", circular: "Circular" };
  const temas = { estacao: "Estação recuperada", "ruina-terra": "Ruína da antiga Terra", selva: "Selva viva", sonho: "Mundo dos sonhos" };
  const tipos = {
    combate: { nome: "Combate", tabela: "inimigos", peso: 4 },
    armadilha: { nome: "Armadilha", tabela: "armadilhas", peso: 3 },
    enigma: { nome: "Enigma", tabela: "enigmas", peso: 2 },
    tesouro: { nome: "Tesouro", tabela: "tesouros", peso: 2 },
    descanso: { nome: "Descanso", tabela: null, peso: 1 },
    sonho: { nome: "Sonho", tabela: "sonhos", peso: 1 },
    vazia: { nome: "Vazia", tabela: null, peso: 2 }
  };
  const direcoes = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const limiteSalas = [3, 20];

  // Mulberry32: PRNG pequeno e determinístico.
  function criarRng(semente) {
    let a = (Number(semente) >>> 0) || 1;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const novaSemente = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  const inteiroEntre = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
  const escolher = (rng, lista) => lista[Math.floor(rng() * lista.length)];
  const limitar = (valor, min, max, padrao) => {
    const n = Math.trunc(Number(valor));
    return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : padrao;
  };

  // Contexto compartilhado: sorteios que sempre consomem o RNG, mesmo quando o campo está travado.
  function contexto(tabelas, opcoes) {
    const semente = (Number(opcoes.semente) >>> 0) || novaSemente();
    const rng = criarRng(semente);
    const travados = opcoes.travados || {};
    const obter = (id) => {
      const tabela = tabelas instanceof Map ? tabelas.get(id) : tabelas?.[id];
      if (!tabela) throw new Error(`Tabela ausente: ${id}`);
      return tabela;
    };
    const rolar = (id, coluna) => {
      const tabela = obter(id);
      if (coluna) {
        const lista = tabela.colunas?.[coluna];
        if (!lista) throw new Error(`Coluna ausente: ${id}.${coluna}`);
        return escolher(rng, lista);
      }
      return nucleo.rolarTabela(tabela, rng).texto;
    };
    const campos = [];
    const campo = (chave, rotulo, texto) => {
      const travado = typeof travados[chave] === "string" && travados[chave];
      campos.push({ chave, rotulo, texto: travado || texto });
      return travado || texto;
    };
    const nome = () => `${rolar("nomes", "primeiro")} ${rolar("nomes", "sobrenome")} (“${rolar("nomes", "apelido")}”)`;
    return { semente, rng, rolar, campo, campos, nome, obter, opcoes };
  }

  const resultado = (id, titulo, c, extra = {}) => ({ id, titulo, semente: c.semente, campos: c.campos, ...extra });

  // --- Calabouço ---
  function sortearTipo(rng) {
    const total = Object.values(tipos).reduce((soma, t) => soma + t.peso, 0);
    let ponto = rng() * total;
    for (const [id, t] of Object.entries(tipos)) {
      ponto -= t.peso;
      if (ponto < 0) return id;
    }
    return "vazia";
  }

  const chave = (x, y) => `${x},${y}`;

  function layout(forma, quantidade, rng) {
    const pos = [{ x: 0, y: 0 }];
    const ocupadas = new Set([chave(0, 0)]);
    const ligacoes = [];
    const vizinhasLivres = (p) => direcoes.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy })).filter((v) => !ocupadas.has(chave(v.x, v.y)));
    if (forma === "circular" && quantidade >= 4 && quantidade % 2 === 0) {
      const soma = quantidade / 2 + 2;
      const a = Math.floor(soma / 2);
      const b = soma - a;
      const anel = [];
      for (let x = 0; x < a; x++) anel.push({ x, y: 0 });
      for (let y = 1; y < b; y++) anel.push({ x: a - 1, y });
      for (let x = a - 2; x >= 0; x--) anel.push({ x, y: b - 1 });
      for (let y = b - 2; y >= 1; y--) anel.push({ x: 0, y });
      anel.forEach((_, i) => { if (i) ligacoes.push([i - 1, i]); });
      ligacoes.push([anel.length - 1, 0]);
      return { pos: anel, ligacoes };
    }
    for (let i = 1; i < quantidade; i++) {
      const comEspaco = () => pos.map((p, idx) => idx).filter((idx) => vizinhasLivres(pos[idx]).length);
      let origem = i - 1;
      if (forma === "ramificada") {
        const candidatas = comEspaco();
        origem = candidatas[inteiroEntre(rng, 0, candidatas.length - 1)];
      } else if (!vizinhasLivres(pos[origem]).length) {
        origem = comEspaco().at(-1);
      }
      const livres = vizinhasLivres(pos[origem]);
      const destino = livres[inteiroEntre(rng, 0, livres.length - 1)];
      pos.push(destino);
      ocupadas.add(chave(destino.x, destino.y));
      ligacoes.push([origem, i]);
    }
    return { pos, ligacoes };
  }

  function alcancaveis(quantidade, portas, trancadas) {
    const vistos = new Set([1]);
    const fila = [1];
    while (fila.length) {
      const atual = fila.pop();
      for (const p of portas[atual - 1]) {
        const trancada = trancadas.some(([a, b]) => (a === atual && b === p) || (a === p && b === atual));
        if (!trancada && !vistos.has(p)) { vistos.add(p); fila.push(p); }
      }
    }
    return vistos;
  }

  // O calabouço é resolvível se, coletando chaves nas salas alcançadas, todas as portas acabam abertas.
  function resolvivel(salas, trancadas, chaves) {
    const portas = salas.map((s) => s.portas);
    let abertas = [];
    for (;;) {
      const vistos = alcancaveis(salas.length, portas, trancadas.filter((par) => !abertas.includes(par)));
      const novas = chaves.filter((k) => vistos.has(k.sala) && !abertas.includes(k.porta)).map((k) => k.porta);
      if (!novas.length) return vistos.size === salas.length;
      abertas = [...abertas, ...novas];
    }
  }

  // Tranca algumas portas e coloca a chave numa sala que o grupo já alcança sem passar por ela.
  function trancar(salas, ligacoes, rng) {
    const trancadas = [];
    const chaves = [];
    const portas = salas.map((s) => s.portas);
    const maximo = Math.floor(salas.length / 4);
    const candidatas = ligacoes.map(([a, b]) => [a + 1, b + 1]).filter(([a, b]) => b > 2 || a > 1);
    for (let i = candidatas.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidatas[i], candidatas[j]] = [candidatas[j], candidatas[i]];
    }
    for (const par of candidatas) {
      if (trancadas.length >= maximo) break;
      const antes = alcancaveis(salas.length, portas, trancadas);
      const depois = alcancaveis(salas.length, portas, [...trancadas, par]);
      const livres = [...depois].filter((n) => n !== 1 && !chaves.some((c) => c.sala === n));
      if (depois.size === salas.length || !livres.length || antes.size === depois.size) continue;
      trancadas.push(par);
      chaves.push({ sala: escolher(rng, livres), porta: par });
      if (!resolvivel(salas, trancadas, chaves)) { trancadas.pop(); chaves.pop(); }
    }
    return { trancadas, chaves };
  }

  // Com o catálogo de loot, sorteia um item que o chão do repositório aceita e o anota em `sorteados`.
  function sortearAchado(rng, opcoes, sorteados) {
    const catalogo = (Array.isArray(opcoes.catalogo) ? opcoes.catalogo : []).filter((i) => i?.recurso);
    if (!catalogo.length) return "";
    const item = escolher(rng, catalogo);
    sorteados.push({ nome: item.nome, ...item.recurso });
    return ` Item: ${item.nome}.`;
  }

  function calabouco(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const { rng } = c;
    const forma = formas[opcoes.forma] ? opcoes.forma : Object.keys(formas)[inteiroEntre(rng, 0, 2)];
    const tema = temas[opcoes.tema] ? opcoes.tema : Object.keys(temas)[inteiroEntre(rng, 0, 3)];
    let quantidade = limitar(opcoes.salas, limiteSalas[0], limiteSalas[1], inteiroEntre(rng, 5, 10));
    if (forma === "circular" && quantidade % 2) quantidade = quantidade < limiteSalas[1] ? quantidade + 1 : quantidade - 1;
    const { pos, ligacoes } = layout(forma, quantidade, rng);
    const salas = pos.map((p, i) => ({ numero: i + 1, x: p.x, y: p.y, portas: [], chefe: false, tipo: "vazia" }));
    for (const [a, b] of ligacoes) {
      salas[a].portas.push(b + 1);
      salas[b].portas.push(a + 1);
    }
    salas.forEach((s) => s.portas.sort((a, b) => a - b));
    salas.at(-1).chefe = salas.length > 1;
    const { trancadas, chaves } = trancar(salas, ligacoes, rng);
    const sorteados = [];
    c.campo("tema", "Tema", temas[tema]);
    c.campo("forma", "Forma", `${formas[forma]}, ${salas.length} salas`);
    for (const sala of salas) {
      sala.tipo = sala.numero === 1 ? "vazia" : sala.chefe ? "combate" : sortearTipo(rng);
      const ambiente = c.rolar("salas", tema);
      const tabela = sala.chefe ? "chefes" : tipos[sala.tipo].tabela;
      let conteudo = tabela ? c.rolar(tabela) : (sala.tipo === "descanso" ? "Um canto seguro para respirar; recupere um pouco de PV ou PD se fizer sentido." : "Nada de importante, além de pistas do que veio antes.");
      if (sala.numero === 1) conteudo = "Entrada do calabouço.";
      else if (sala.tipo === "tesouro" || sala.chefe) conteudo += sortearAchado(rng, opcoes, sorteados);
      if (sala.chefe) {
        const marcados = criaturasDoBestiario(opcoes).filter((b) => b.chefe === true);
        if (marcados.length) {
          const boss = maisProxima(marcados, limitar(opcoes.nivel, 1, 100, 5), rng);
          const fases = fasesDoChefe(boss);
          const recompensas = recompensasDoChefe(boss);
          sorteados.push(...itensDasRecompensas(boss, opcoes.catalogo));
          conteudo += ` Chefe do bestiário: ${boss.nome} (nível ${boss.nivel}).${fases ? ` ${fases}.` : ""}${recompensas ? ` Recompensas: ${recompensas}.` : ""}`;
        }
      }
      sala.ambiente = ambiente;
      sala.conteudo = conteudo;
      sala.chaves = chaves.filter((k) => k.sala === sala.numero).map((k) => k.porta);
      const rotulo = sala.numero === 1 ? "Entrada" : sala.chefe ? "Chefe" : tipos[sala.tipo].nome;
      const extras = [sala.chaves.length ? ` Aqui está a chave da porta ${sala.chaves.map(([a, b]) => `${a}–${b}`).join(", ")}.` : ""].join("");
      const texto = c.campo(`sala${sala.numero}`, `${sala.numero}. ${rotulo}`, `${ambiente} ${conteudo}${extras} (portas: ${sala.portas.join(", ")})`);
      sala.texto = texto;
    }
    const saida = c.campo("saida", "Saída", c.rolar("locais"));
    if (trancadas.length) c.campo("trancadas", "Portas trancadas", trancadas.map(([a, b]) => `${a}–${b}`).join(", "));
    const r = resultado("calabouco", `Calabouço (${temas[tema]})`, c, { forma, tema, salas, trancadas, saida, itens: sorteados });
    r.mapaSvg = mapaSvg(r);
    return r;
  }

  // --- Mapa em SVG, sem texto: só formas e ícones ---
  const cores = { combate: "#c4524f", armadilha: "#d9a441", enigma: "#6f8fd8", tesouro: "#e3c14a", descanso: "#6fbf82", sonho: "#a07be0", vazia: "#7c8099", entrada: "#e4d8b8", chefe: "#e14a4a" };
  const nomesTipo = { ...Object.fromEntries(Object.entries(tipos).map(([id, t]) => [id, t.nome])), entrada: "Entrada", chefe: "Chefe" };
  const icones = {
    entrada: '<path d="M-9 13V-13H9V13Z"/><path d="M-3 0H12M7 -5L12 0L7 5"/>',
    combate: '<path d="M-12 -12L12 12M12 -12L-12 12"/><circle r="3" fill="currentColor"/>',
    armadilha: '<path d="M0 -14L14 12H-14Z"/><path d="M0 -4V4"/><circle cy="8.5" r="1.2" fill="currentColor"/>',
    enigma: '<path d="M-7 -7Q-7 -14 0 -14Q7 -14 7 -7Q7 -2 0 1V4"/><circle cy="10" r="1.4" fill="currentColor"/>',
    tesouro: '<path d="M0 -14L12 -2L0 14L-12 -2Z"/><path d="M-12 -2H12"/>',
    descanso: '<path d="M0 -14Q10 -2 6 8Q0 14 -6 8Q-10 -2 0 -14Z"/>',
    sonho: '<path d="M6 -12A13 13 0 1 0 6 12A10 10 0 1 1 6 -12Z"/>',
    vazia: '<circle r="3"/>',
    chefe: '<circle cy="-3" r="10"/><circle cx="-4" cy="-4" r="2" fill="currentColor"/><circle cx="4" cy="-4" r="2" fill="currentColor"/><path d="M-5 7V13H5V7"/>'
  };

  function mapaSvg(r) {
    const passo = 96;
    const lado = 64;
    const margem = 36;
    const minX = Math.min(...r.salas.map((s) => s.x));
    const minY = Math.min(...r.salas.map((s) => s.y));
    const largura = (Math.max(...r.salas.map((s) => s.x)) - minX) * passo + lado + margem * 2;
    const altura = (Math.max(...r.salas.map((s) => s.y)) - minY) * passo + lado + margem * 2;
    const centro = (s) => ({ x: margem + lado / 2 + (s.x - minX) * passo, y: margem + lado / 2 + (s.y - minY) * passo });
    const trancada = (a, b) => (r.trancadas || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    const partes = [];
    for (const s of r.salas) {
      for (const p of s.portas) {
        if (p < s.numero) continue;
        const a = centro(s);
        const b = centro(r.salas[p - 1]);
        const bloqueada = trancada(s.numero, p);
        partes.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${bloqueada ? "#d9a441" : "#8a8fa8"}" stroke-width="${bloqueada ? 4 : 6}"${bloqueada ? ' stroke-dasharray="3 6" stroke-linecap="round"' : ""}/>`);
        if (bloqueada) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          partes.push(`<g transform="translate(${mx} ${my})" fill="#1d203b" stroke="#d9a441" stroke-width="2.5"><title>Porta trancada</title><rect x="-8" y="-3" width="16" height="12" rx="2"/><path d="M-4 -3V-8A4 4 0 0 1 4 -8V-3" fill="none"/></g>`);
        }
      }
    }
    for (const s of r.salas) {
      const tipo = s.numero === 1 ? "entrada" : s.chefe ? "chefe" : s.tipo;
      const { x, y } = centro(s);
      const cor = cores[tipo];
      partes.push(`<g transform="translate(${x} ${y})"><title>${nomesTipo[tipo]}${s.chaves.length ? " (com chave)" : ""}</title>`
        + `<rect x="${-lado / 2}" y="${-lado / 2}" width="${lado}" height="${lado}" rx="12" fill="#101426" stroke="${cor}" stroke-width="${tipo === "chefe" ? 5 : 3}"/>`
        + `<g fill="none" stroke="${cor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" color="${cor}">${icones[tipo]}</g>`
        + (s.chaves.length ? `<g transform="translate(${lado / 2 - 8} ${-lado / 2 + 8})" fill="#d9a441" stroke="#101426" stroke-width="1.5"><circle r="9"/><circle cx="-2" r="2.4" fill="#101426" stroke="none"/><path d="M0 0H6M4 0V3" stroke="#101426" fill="none"/></g>` : "")
        + "</g>");
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" width="${largura}" height="${altura}" role="img" aria-label="Mapa do calabouço com ${r.salas.length} salas">${partes.join("")}</svg>`;
  }

  // --- Ruínas e estações recuperadas ---
  function ruinas(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("lugar", "Lugar", c.rolar("ruinas", "lugar"));
    c.campo("origem", "Origem", c.rolar("ruinas", "origem"));
    c.campo("estado", "Estado", c.rolar("ruinas", "estado"));
    c.campo("segredo", "Segredo", c.rolar("ruinas", "segredo"));
    const andares = limitar(opcoes.andares, 1, 8, inteiroEntre(c.rng, 2, 5));
    const sorteados = [];
    for (let i = 1; i <= andares; i++) {
      const tema = escolher(c.rng, ["estacao", "ruina-terra"]);
      c.campo(`andar${i}`, `Andar ${i}`, `${c.rolar("salas", tema)} Perigo: ${c.rolar("perigos")} Saque: ${c.rolar("tesouros")}${sortearAchado(c.rng, opcoes, sorteados)}`);
    }
    return resultado("ruinas", "Ruína ou estação recuperada", c, { itens: sorteados });
  }

  // --- Mundo dos sonhos ---
  function sonhos(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const camadas = limitar(opcoes.camadas, 1, 7, inteiroEntre(c.rng, 2, 4));
    for (let i = 1; i <= camadas; i++) {
      c.campo(`camada${i}`, `Camada ${i}`, `${c.rolar("mundo-sonhos", "camada")} Símbolo: ${c.rolar("mundo-sonhos", "simbolo")} Guardião: ${c.rolar("mundo-sonhos", "guardiao")} Visão: ${c.rolar("sonhos")}`);
    }
    c.campo("regra", "Lembrete", "O que se percebe aqui representa e afeta o mundo físico.");
    return resultado("sonhos", "Mundo dos sonhos", c);
  }

  // --- Localidade ---
  function localidade(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("nome", "Nome", `${c.rolar("nomes", "sobrenome")} ${escolher(c.rng, ["da Raiz", "do Canto", "da Semente", "da Névoa", "do Fungo", "do Ocaso", "do Rio"])}`);
    c.campo("assentamento", "Assentamento", c.rolar("localidades", "assentamento"));
    c.campo("facao", "Facção dominante", c.rolar("facoes"));
    c.campo("problema", "Problema", c.rolar("localidades", "problema"));
    c.campo("tradicao", "Tradição", c.rolar("localidades", "tradicao"));
    c.campo("clima", "Clima", c.rolar("clima"));
    for (let i = 1; i <= 2; i++) {
      c.campo(`npc${i}`, `NPC ${i}`, `${c.nome()}: ${c.rolar("npcs", "papel")}, ${c.rolar("npcs", "atitude")}. Segredo: ${c.rolar("npcs", "segredo")}`);
    }
    c.campo("rumor1", "Rumor 1", c.rolar("rumores"));
    c.campo("rumor2", "Rumor 2", c.rolar("rumores"));
    return resultado("localidade", "Localidade", c);
  }

  // --- Facção ---
  function faccao(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("nome", "Nome", `${c.rolar("faccoes-detalhes", "nomeBase")} ${c.rolar("faccoes-detalhes", "nomeSufixo")}`);
    c.campo("forma", "Forma", c.rolar("faccoes-detalhes", "forma"));
    c.campo("ideal", "Ideal", c.rolar("faccoes-detalhes", "ideal"));
    c.campo("metodo", "Método", c.rolar("faccoes-detalhes", "metodo"));
    c.campo("recurso", "Recurso", c.rolar("faccoes-detalhes", "recurso"));
    c.campo("fraqueza", "Fraqueza", c.rolar("faccoes-detalhes", "fraqueza"));
    c.campo("lider", "Líder", `${c.nome()}: ${c.rolar("npcs", "atitude")}`);
    c.campo("rival", "Rival", c.rolar("facoes"));
    c.campo("segredo", "Segredo", c.rolar("faccoes-detalhes", "segredo"));
    c.campo("simbolo", "Símbolo", c.rolar("faccoes-detalhes", "simbolo"));
    return resultado("faccao", "Facção", c);
  }

  // --- NHP ---
  function criaturasDoBestiario(opcoes) {
    const lista = Array.isArray(opcoes.bestiario) ? opcoes.bestiario.filter((b) => b?.nome) : [];
    // Antes do MONISTA-1 (`paranormais: false`) não existem criaturas marcadas como paranormais.
    return opcoes.paranormais === false ? lista.filter((b) => b.paranormal !== true) : lista;
  }

  function nhp(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("nome", "Nome", `${c.rolar("nomes", "apelido")}`);
    c.campo("natureza", "Natureza", c.rolar("nhps", "natureza"));
    c.campo("desejo", "Desejo", c.rolar("nhps", "desejo"));
    c.campo("servos", "Servos", c.rolar("nhps", "servos"));
    c.campo("culto", "Culto", c.rolar("criaturas-extras", "culto"));
    c.campo("lugar", "Onde age", c.rolar("locais"));
    const bestiario = criaturasDoBestiario(opcoes);
    for (let i = 1; i <= 2; i++) {
      const base = bestiario.length ? escolher(c.rng, bestiario) : null;
      c.campo(`derivada${i}`, `Criatura derivada ${i}`, base ? `${base.nome} (nível ${base.nivel}), com ${c.rolar("criaturas-extras", "mutacao").toLowerCase()}` : c.rolar("criaturas-extras", "mutacao"));
    }
    return resultado("nhp", "NHP e seus servos", c);
  }

  // --- Criatura paranormal ---
  const semBase = (chefe, total) => (chefe && total
    ? "Nenhuma criatura do bestiário está marcada como chefe: marque uma em “Pode ser chefe”."
    : "Sem bestiário carregado: invente a base.");

  function fasesDoChefe(chefe) {
    return (chefe.fases || []).map((b, i) => `Fase ${i + 2}: ${b.nome} (nível ${b.nivel})`).join("; ");
  }

  function recompensasDoChefe(chefe) {
    return (chefe.recompensas || []).map((r) => `${r.quantidade}× ${r.nome}`).join("; ");
  }

  // Cada recompensa vira itens do chão, procurados no catálogo por tipo e nome; os que não existem mais são ignorados.
  function itensDasRecompensas(chefe, catalogo) {
    const itens = [];
    for (const r of chefe.recompensas || []) {
      const entrada = (Array.isArray(catalogo) ? catalogo : []).find((i) => i?.recurso && i.tipo === r.tipo && i.nome === r.nome);
      if (entrada) for (let n = 0; n < r.quantidade; n++) itens.push({ nome: entrada.nome, ...entrada.recurso });
    }
    return itens;
  }

  function escolherBase(c, bestiario, chefes, nivel, querChefe) {
    if (querChefe) return chefes.length ? maisProxima(chefes, nivel, c.rng) : null;
    const comuns = bestiario.filter((b) => b.chefe !== true);
    return comuns.length ? maisProxima(comuns, nivel, c.rng) : null;
  }

  function maisProxima(bestiario, nivel, rng) {
    const menor = Math.min(...bestiario.map((b) => Math.abs(b.nivel - nivel)));
    return escolher(rng, bestiario.filter((b) => Math.abs(b.nivel - nivel) === menor));
  }

  function criatura(tabelas, opcoes = {}) {
    const paranormal = opcoes.paranormais !== false;
    if (!paranormal && gerCriaturas.tipos[opcoes.tipoCriatura]?.paranormal) throw new Error("Antes do MONISTA-1 não existem criaturas paranormais.");
    const c = contexto(tabelas, opcoes);
    const nivel = limitar(opcoes.nivel, 1, 100, 5);
    const bestiario = criaturasDoBestiario(opcoes);
    const chefes = bestiario.filter((b) => b.chefe === true);
    const base = escolherBase(c, bestiario, chefes, nivel, opcoes.chefe);
    c.campo("base", opcoes.chefe ? "Chefe do bestiário" : "Base do bestiário", base ? `${base.nome} (nível ${base.nivel}, PV ${base.vida ?? "?"})` : semBase(opcoes.chefe, bestiario.length));
    c.campo("nivel", "Nível", String(nivel));
    if (paranormal) {
      c.campo("origem", "Origem (NHP)", `Servo de uma NHP: ${c.rolar("nhps", "natureza").toLowerCase()}`);
      c.campo("mutacao", "Mutação", c.rolar("criaturas-extras", "mutacao"));
    }
    c.campo("comportamento", "Comportamento", c.rolar("comportamento-criaturas"));
    c.campo("onde", "Onde é encontrada", c.rolar("locais"));
    const ficha = gerCriaturas.gerarCriatura({ semente: c.semente, nivel, tipo: opcoes.tipoCriatura, chefe: Boolean(opcoes.chefe), catalogo: opcoes.catalogo, paranormal: paranormal ? undefined : false, ids: bestiario.map((b) => b.id).filter(Boolean), nomesUsados: bestiario.map((b) => b.nome) });
    c.campo("ficha", "Ficha completa", `${ficha.nome} · ${gerCriaturas.tipos[ficha.tipo].nome}, nível ${ficha.nivel}, PV ${ficha.vida}, armadura ${ficha.armadura}${ficha.fases ? `, ${ficha.fases.length} fases` : ""}. Fraqueza: ${ficha.fraqueza}.`);
    if (ficha.recompensas) c.campo("recompensas", "Recompensas do chefe", recompensasDoChefe(ficha));
    return resultado("criatura", paranormal ? "Criatura paranormal" : "Criatura comum", c, { ficha, itens: itensDasRecompensas(ficha, opcoes.catalogo) });
  }

  // --- NPC ---
  function npc(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("nome", "Nome", c.nome());
    c.campo("papel", "Papel", c.rolar("npcs", "papel"));
    c.campo("atitude", "Atitude", c.rolar("npcs", "atitude"));
    c.campo("segredo", "Segredo", c.rolar("npcs", "segredo"));
    c.campo("facao", "Ligação", c.rolar("facoes"));
    c.campo("marca", "Marca de Assimilação", c.rolar("criaturas-extras", "marca"));
    c.campo("nhp", "NHP a que serve", `${c.rolar("nhps", "natureza")} (deseja: ${c.rolar("nhps", "desejo").toLowerCase()})`);
    return resultado("npc", "NPC completo", c);
  }

  // --- Missão ---
  function missao(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("cliente", "Cliente", c.rolar("facoes"));
    c.campo("objetivo", "Objetivo", c.rolar("missoes", "objetivo"));
    c.campo("onde", "Onde", c.rolar("locais"));
    c.campo("complicacao", "Complicação", c.rolar("missoes", "complicacao"));
    c.campo("recompensa", "Recompensa", c.rolar("missoes", "recompensa"));
    c.campo("prazo", "Prazo", c.rolar("missoes", "prazo"));
    // Com o catálogo, a recompensa inclui um item que vai ao chão (nunca direto à mochila).
    const sorteados = [];
    const extra = sortearAchado(c.rng, opcoes, sorteados);
    if (extra) c.campo("itemRecompensa", "Item da recompensa", extra.replace(/^ Item: /, "").replace(/\.$/, ""));
    return resultado("missao", "Missão ou contrato", c, { itens: sorteados });
  }

  // --- Viagem ---
  function viagem(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const etapas = limitar(opcoes.etapas, 1, 8, inteiroEntre(c.rng, 3, 5));
    c.campo("destino", "Destino", c.rolar("locais"));
    for (let i = 1; i <= etapas; i++) {
      c.campo(`etapa${i}`, `Etapa ${i}`, `${c.rolar("viagem", "rota")} Clima: ${c.rolar("clima")} Encontro: ${c.rolar("viagem", "encontro")} Perigo: ${c.rolar("perigos")}`);
    }
    c.campo("descanso", "Ponto de descanso", c.rolar("viagem", "descanso"));
    return resultado("viagem", "Viagem ou expedição", c);
  }

  // --- Encontro balanceado por nível ---
  function encontro(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const nivel = limitar(opcoes.nivel, 1, 100, 5);
    const bestiario = criaturasDoBestiario(opcoes);
    // Alvo: soma de níveis em torno de 1× a 2× o nível do personagem.
    const orcamento = Math.max(1, Math.round(nivel * (1 + c.rng())));
    const lista = [];
    let gasto = 0;
    let comuns = bestiario.filter((b) => b.chefe !== true);
    // Antes do MONISTA-1 o bestiário pode não ter criaturas comuns suficientes: o gerador cria animais e saqueadores na hora.
    if (opcoes.paranormais === false && comuns.length < 3) {
      const extras = gerCriaturas.gerarVarias({ quantidade: 4, semente: c.semente, nivel: Math.max(1, Math.round(nivel * 0.6)), paranormal: false, nomesUsados: bestiario.map((b) => b.nome), ids: bestiario.map((b) => b.id).filter(Boolean) });
      comuns = [...comuns, ...extras];
    }
    let avisoChefe = "";
    if (opcoes.chefe) {
      const chefe = escolherBase(c, bestiario, bestiario.filter((b) => b.chefe === true), nivel, true);
      if (chefe) {
        lista.push(chefe);
        gasto += chefe.nivel;
      } else avisoChefe = semBase(true, bestiario.length);
    }
    if (comuns.length && gasto < orcamento) {
      for (let i = 0; i < 6 && gasto < orcamento; i++) {
        const abaixo = comuns.filter((b) => b.nivel <= Math.max(orcamento - gasto, Math.min(...comuns.map((x) => x.nivel))));
        const base = escolher(c.rng, abaixo.length ? abaixo : comuns);
        lista.push(base);
        gasto += base.nivel;
      }
    }
    const resumo = lista.length ? [...lista.reduce((m, b) => m.set(b.nome, (m.get(b.nome) || 0) + 1), new Map())].map(([n, q]) => `${q}× ${n}`).join(", ") : "Sem bestiário carregado: use a tabela de inimigos.";
    c.campo("nivel", "Nível do personagem", String(nivel));
    c.campo("criaturas", "Criaturas", avisoChefe ? `${avisoChefe} ${resumo}` : resumo);
    const chefeEscolhido = opcoes.chefe ? lista.find((b) => b.chefe === true) : null;
    if (chefeEscolhido) {
      const fases = fasesDoChefe(chefeEscolhido);
      const recompensas = recompensasDoChefe(chefeEscolhido);
      if (fases) c.campo("fases", "Fases do chefe", `Fase 1: ${chefeEscolhido.nome}; ${fases}`);
      if (recompensas) c.campo("recompensas", "Recompensas do chefe", recompensas);
    }
    const itens = chefeEscolhido ? itensDasRecompensas(chefeEscolhido, opcoes.catalogo) : [];
    c.campo("ameaca", "Soma de níveis", `${gasto} (alvo ${orcamento})`);
    c.campo("comportamento", "Comportamento", c.rolar("comportamento-criaturas"));
    c.campo("onde", "Onde", c.rolar("locais"));
    c.campo("clima", "Clima", c.rolar("clima"));
    return resultado("encontro", "Encontro", c, { itens, criaturas: lista });
  }

  // --- Tesouro e loot ---
  function loot(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const quantidade = limitar(opcoes.quantidade, 1, 10, 3);
    const catalogo = Array.isArray(opcoes.catalogo) ? opcoes.catalogo.filter((i) => i?.nome) : [];
    const sorteados = [];
    for (let i = 1; i <= quantidade; i++) {
      const item = catalogo.length ? escolher(c.rng, catalogo) : null;
      if (item?.recurso) sorteados.push({ nome: item.nome, ...item.recurso });
      const achado = c.rolar("tesouros");
      c.campo(`item${i}`, `Achado ${i}`, item ? `${achado} Item do catálogo: ${item.nome} (${item.tipo}${item.categoria ? `, ${item.categoria}` : ""}).` : achado);
    }
    return resultado("loot", "Tesouro e loot", c, { itens: sorteados });
  }

  // --- Nomes e reviravoltas ---
  function reviravolta(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    const pontas = Array.isArray(opcoes.pontas) ? opcoes.pontas.filter((p) => typeof p === "string" && p.trim()) : [];
    c.campo("reviravolta", "Reviravolta", c.rolar("reviravoltas"));
    c.campo("ponta", "Ponta solta do diário", pontas.length ? escolher(c.rng, pontas) : "Nenhuma ainda: adicione fios, NPCs ou locais.");
    for (let i = 1; i <= 3; i++) c.campo(`nome${i}`, `Nome ${i}`, c.nome());
    return resultado("reviravolta", "Nomes e reviravoltas", c);
  }

  // --- Campanha ---
  function campanha(tabelas, opcoes = {}) {
    const c = contexto(tabelas, opcoes);
    c.campo("premissa", "Premissa", c.rolar("ganchos"));
    c.campo("ameaca", "Ameaça central", c.rolar("campanha", "ameaca"));
    c.campo("nhp", "NHP por trás", `${c.rolar("nhps", "natureza")}, deseja: ${c.rolar("nhps", "desejo").toLowerCase()}`);
    c.campo("inicio", "Começa em", c.rolar("locais"));
    c.campo("aliado", "Aliado", `${c.nome()}: ${c.rolar("npcs", "papel")}`);
    c.campo("ato1", "Ato 1", c.rolar("campanha", "ato1"));
    c.campo("ato2", "Ato 2", c.rolar("campanha", "ato2"));
    c.campo("ato3", "Ato 3", c.rolar("campanha", "ato3"));
    for (let i = 1; i <= 3; i++) c.campo(`fio${i}`, `Fio da trama ${i}`, c.rolar("reviravoltas"));
    return resultado("campanha", "Campanha", c);
  }

  const lista = {
    calabouco: { nome: "Calabouço (com mapa)", funcao: calabouco },
    ruinas: { nome: "Ruínas e estações recuperadas", funcao: ruinas },
    sonhos: { nome: "Mundo dos sonhos", funcao: sonhos },
    localidade: { nome: "Localidade", funcao: localidade },
    faccao: { nome: "Facção", funcao: faccao },
    nhp: { nome: "NHP e servos", funcao: nhp },
    criatura: { nome: "Criatura paranormal", funcao: criatura },
    npc: { nome: "NPC completo", funcao: npc },
    missao: { nome: "Missão ou contrato", funcao: missao },
    viagem: { nome: "Viagem ou expedição", funcao: viagem },
    encontro: { nome: "Encontro por nível", funcao: encontro },
    loot: { nome: "Tesouro e loot", funcao: loot },
    reviravolta: { nome: "Nomes e reviravoltas", funcao: reviravolta },
    campanha: { nome: "Campanha", funcao: campanha }
  };

  function gerar(id, tabelas, opcoes = {}) {
    if (!lista[id]) throw new Error("Gerador desconhecido.");
    return lista[id].funcao(tabelas, opcoes);
  }

  function paraMarkdown(r) {
    const linhas = [`**${r.titulo}** (semente ${r.semente})`, ""];
    for (const campo of r.campos) linhas.push(`- **${campo.rotulo}:** ${campo.texto}`);
    return linhas.join("\n");
  }

  return { formas, temas, tipos, lista, criarRng, gerar, calabouco, mapaSvg, paraMarkdown, resolvivel };
})();

if (typeof module !== "undefined" && module.exports) module.exports = geradoresSolo;
