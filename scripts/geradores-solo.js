// Geradores do modo solo: combinam as tabelas e usam uma semente para poder repetir o resultado.
const geradoresSolo = (() => {
  const nucleo = typeof module !== "undefined" && module.exports ? require("./solo.js") : solo;
  const formas = { linear: "Linear", ramificada: "Ramificada", circular: "Circular" };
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

  // Posições na grade para cada forma; retorna lista de {x,y} e as ligações entre índices.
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
      let origem = i - 1;
      if (forma === "ramificada") {
        const candidatas = pos.map((p, idx) => idx).filter((idx) => vizinhasLivres(pos[idx]).length);
        origem = candidatas[inteiroEntre(rng, 0, candidatas.length - 1)];
      } else if (!vizinhasLivres(pos[origem]).length) {
        const candidatas = pos.map((p, idx) => idx).filter((idx) => vizinhasLivres(pos[idx]).length);
        origem = candidatas[candidatas.length - 1];
      }
      const livres = vizinhasLivres(pos[origem]);
      const destino = livres[inteiroEntre(rng, 0, livres.length - 1)];
      pos.push(destino);
      ocupadas.add(chave(destino.x, destino.y));
      ligacoes.push([origem, i]);
    }
    return { pos, ligacoes };
  }

  function mapa(salas) {
    const xs = salas.map((s) => s.x);
    const ys = salas.map((s) => s.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const largura = (Math.max(...xs) - minX) * 2 + 1;
    const altura = (Math.max(...ys) - minY) * 2 + 1;
    const grade = Array.from({ length: altura }, () => Array.from({ length: largura }, () => ({ texto: "    ", sala: false })));
    const celula = (s) => grade[(s.y - minY) * 2][(s.x - minX) * 2];
    for (const s of salas) {
      const rotulo = s.numero === 1 ? "E" : s.chefe ? "C" : String(s.numero);
      Object.assign(celula(s), { texto: `[${rotulo.padStart(2, " ")}]`, sala: true });
    }
    for (const s of salas) {
      for (const outraNumero of s.portas) {
        const outra = salas[outraNumero - 1];
        if (outra.numero < s.numero) continue;
        const gx = (s.x - minX) * 2 + (outra.x - s.x);
        const gy = (s.y - minY) * 2 + (outra.y - s.y);
        grade[gy][gx].texto = outra.y === s.y ? " -- " : "  | ";
      }
    }
    return grade.map((linha) => linha.map((c) => c.texto).join("").replace(/\s+$/, "")).join("\n");
  }

  // `tabelas` é um Map ou objeto com id → tabela; `opcoes`: { semente, salas, forma }.
  function calabouco(tabelas, opcoes = {}) {
    const semente = (Number(opcoes.semente) >>> 0) || novaSemente();
    const rng = criarRng(semente);
    const forma = formas[opcoes.forma] ? opcoes.forma : Object.keys(formas)[inteiroEntre(rng, 0, 2)];
    let quantidade = Math.min(limiteSalas[1], Math.max(limiteSalas[0], Math.trunc(Number(opcoes.salas)) || inteiroEntre(rng, 5, 10)));
    if (forma === "circular" && quantidade % 2) quantidade = quantidade < limiteSalas[1] ? quantidade + 1 : quantidade - 1;
    const obter = (id) => (tabelas instanceof Map ? tabelas.get(id) : tabelas[id]);
    const sortear = (id) => {
      const tabela = obter(id);
      if (!tabela) throw new Error(`Tabela ausente: ${id}`);
      return nucleo.rolarTabela(tabela, rng).texto;
    };
    const { pos, ligacoes } = layout(forma, quantidade, rng);
    const salas = pos.map((p, i) => ({ numero: i + 1, x: p.x, y: p.y, portas: [], chefe: false, tipo: "vazia" }));
    for (const [a, b] of ligacoes) {
      salas[a].portas.push(b + 1);
      salas[b].portas.push(a + 1);
    }
    const ultima = salas[salas.length - 1];
    ultima.chefe = salas.length > 1;
    for (const sala of salas) {
      sala.tipo = sala.numero === 1 ? "vazia" : sala.chefe ? "combate" : sortearTipo(rng);
      sala.ambiente = sortear("salas");
      const tabela = sala.chefe ? "chefes" : tipos[sala.tipo].tabela;
      sala.conteudo = tabela ? sortear(tabela) : (sala.tipo === "descanso" ? "Um canto seguro para respirar; recupere um pouco de PV ou PD se fizer sentido." : "Nada de importante, além de pistas do que veio antes.");
      if (sala.numero === 1) sala.conteudo = "Entrada do calabouço.";
      sala.portas.sort((a, b) => a - b);
    }
    const saida = sortear("locais");
    return { semente, forma, quantidade: salas.length, salas, saida, mapa: mapa(salas) };
  }

  function calaboucoParaMarkdown(resultado) {
    const linhas = [`**Calabouço** (${formas[resultado.forma].toLowerCase()}), ${resultado.quantidade} salas (semente ${resultado.semente})`, "", "```", resultado.mapa, "```", ""];
    for (const s of resultado.salas) {
      const rotulo = s.numero === 1 ? "Entrada" : s.chefe ? "Chefe" : tipos[s.tipo].nome;
      linhas.push(`${s.numero}. **${rotulo}**: ${s.ambiente} ${s.conteudo} (portas: ${s.portas.join(", ")})`);
    }
    linhas.push("", `Saída: ${resultado.saida}`);
    return linhas.join("\n");
  }

  return { formas, tipos, criarRng, calabouco, calaboucoParaMarkdown };
})();

if (typeof module !== "undefined" && module.exports) module.exports = geradoresSolo;
