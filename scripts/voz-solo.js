// Lógica pura do controle por voz e da tela narrativa do modo solo. Sem DOM; a interface fica em `interface-voz-solo.js`.
// Transforma a frase falada (já transcrita) num comando, escolhe a vista do palco e monta os textos que serão lidos em voz alta.
const vozSolo = (() => {
  const normalizar = (texto) => String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();
  const tem = (t, re) => re.test(` ${t} `);

  const numeros = { um: 1, uma: 1, primeiro: 1, primeira: 1, dois: 2, duas: 2, segundo: 2, segunda: 2, tres: 3, terceiro: 3, terceira: 3, quatro: 4, quarto: 4, quarta: 4,
    cinco: 5, quinto: 5, quinta: 5, seis: 6, sexto: 6, sete: 7, oito: 8, nove: 9, dez: 10 };

  function numeroDe(t) {
    for (const palavra of t.split(" ")) {
      if (/^\d{1,2}$/.test(palavra)) return Number(palavra);
      if (Object.hasOwn(numeros, palavra)) return numeros[palavra];
    }
    return null;
  }

  const chances = [
    [/quase impossivel/, "quase-impossivel"], [/improvavel/, "improvavel"], [/quase certo|quase certa/, "quase-certo"],
    [/provavel/, "provavel"], [/cinquenta|50 ?\/ ?50|meio a meio/, "cinquenta"]
  ];

  const direcoes = [
    [/\b(norte|cima|frente)\b/, [0, -1]], [/\b(sul|baixo|tras)\b/, [0, 1]], [/\b(leste|direita)\b/, [1, 0]], [/\b(oeste|esquerda)\b/, [-1, 0]]
  ];

  const verbosDeMarcador = [
    [/\b(enfrentar|enfrento|lutar contra|combater)\b/, "enfrentar"], [/\b(esgueirar|esgueiro|furtivamente|sorrateiramente)\b/, "esgueirar"],
    [/\b(investigar|investigo|examinar|examino|inspecionar)\b/, "investigar"], [/\b(contornar|contorno|desviar)\b/, "contornar"],
    [/\b(falar|fale|conversar|converso|cumprimentar)\b/, "falar"], [/\b(buscar|vasculhar|saquear|pegar|pego|coletar)\b/, "pegar"]
  ];

  // Escolhe a opção de um diálogo por número ("primeira"), por palavras do rótulo ou por confirmar/cancelar. O último botão é sempre "Cancelar".
  function escolherOpcao(texto, rotulos) {
    const t = normalizar(texto);
    const cancelar = rotulos.length;
    if (tem(t, /\b(cancelar|cancela|nao|desistir|voltar)\b/)) return cancelar;
    const n = numeroDe(t);
    if (n && n <= rotulos.length) return n - 1;
    const palavras = new Set(t.split(" "));
    let melhor = -1;
    let pontos = 0;
    rotulos.forEach((r, i) => {
      const usadas = normalizar(r).split(" ").filter((p) => p.length > 3 && palavras.has(p)).length;
      if (usadas > pontos) { pontos = usadas; melhor = i; }
    });
    if (melhor >= 0) return melhor;
    if (tem(t, /\b(confirmar|confirmo|sim|ok|pode|aceito|continuar)\b/)) return 0;
    return -1;
  }

  // Contexto: { vista, marcadores: number, calabouco: boolean }
  function interpretar(texto, contexto = {}) {
    const t = normalizar(texto);
    if (!t) return null;
    const n = numeroDe(t);
    const emCombate = contexto.vista === "combate";

    if (tem(t, /\b(ajuda|comandos|o que (eu )?(posso|devo) (dizer|fazer))\b/)) return { tipo: "ajuda" };
    if (tem(t, /\b(repetir|repete|de novo|diga de novo|fale de novo)\b/)) return { tipo: "repetir" };
    if (tem(t, /\b(silencio|calar|cala a boca|parar de falar|pare de falar|para de falar)\b/)) return { tipo: "silenciar" };
    const botao = /\b(?:clicar|clique|apertar|aperte|tocar|toque|acionar|botao)\s+(?:no\s+|na\s+|em\s+|o\s+|a\s+)*(?:botao\s+)?(.+)$/.exec(t);
    if (botao) return { tipo: "botao", nome: botao[1] };

    if (tem(t, /\b(desligar|desativar|parar) (a )?(voz|microfone|escuta)\b/)) return { tipo: "desligar-voz" };

    if (tem(t, /\b(voltar|volta|ir|vai|mudar|mude|abrir|abra) (para |a |à |ao )?(a )?(tela )?(modo )?(narrativ[ao]|cena)\b/) || tem(t, /\b(tela|modo) narrativ[ao]\b/) || tem(t, /\bsair da exploracao\b/)) return { tipo: "vista", vista: "narrativa" };
    if (tem(t, /\b(explorar|explorar o mapa|modo exploracao|tela de exploracao|abrir (o )?mapa|mostrar (o )?mapa)\b/) && !/ruina/.test(t)) return { tipo: "vista", vista: "exploracao" };

    if (tem(t, /\b(ler|leia|descrever|descreva|narrar|narre)\b.*\b(cena|diario)\b|\bonde (eu )?estou\b|\bo que (esta )?(acontecendo|aconteceu)\b/)) return { tipo: "narrar" };
    if (tem(t, /\b(status|como (eu )?estou|minha vida|meus pontos|vida e sanidade)\b/)) return { tipo: "status" };
    if (tem(t, /\b(hora|horas|que dia|relogio|tempo)\b/) && !/descans/.test(t)) return { tipo: "hora" };

    if (tem(t, /\b(oraculo|pergunta ao oraculo|perguntar ao oraculo)\b/)) {
      const chance = chances.find(([re]) => re.test(t))?.[1] || "cinquenta";
      const pergunta = t.replace(/^.*\boraculo\b/, "").replace(/\b(quase impossivel|improvavel|quase certo|quase certa|provavel|cinquenta|50 ?\/ ?50|meio a meio)\b/g, "").trim();
      return { tipo: "oraculo", chance, pergunta };
    }

    if (tem(t, /\b(finalizar|encerrar|terminar|fim da?) (a )?cena\b/)) return { tipo: "fim-cena", controle: tem(t, /\b(perdi|perdemos|sem controle)\b/) ? false : tem(t, /\b(mantive|mantivemos|com controle)\b/) ? true : null };

    if (tem(t, /\bdescans(o|ar)\b/)) {
      const nivel = tem(t, /\bcompleto\b/) ? "completo" : tem(t, /\blongo\b/) ? "longo" : tem(t, /\bcurto\b/) ? "curto" : null;
      return nivel ? { tipo: "descanso", nivel } : { tipo: "descanso", nivel: "curto" };
    }
    if (tem(t, /\b(mochila|inventario)\b/)) return { tipo: "painel", painel: "mochila" };
    if (tem(t, /\bdiario\b/)) return { tipo: "painel", painel: "diario" };
    if (tem(t, /\b(assimilacoes)\b/)) return { tipo: "painel", painel: "assimilacoes" };
    if (tem(t, /\b(fechar|feche|sair da) (janela|gaveta|folha)\b/)) return { tipo: "fechar" };

    if (tem(t, /\b(testar|teste|rolar|role) (a )?(pericia )?([a-z]+)\b/) && !/\b(vida|dado)\b/.test(t)) {
      const m = /\b(?:testar|teste|rolar|role)\s+(?:a\s+)?(?:pericia\s+)?(?:de\s+)?(.+)$/.exec(t);
      return { tipo: "pericia", nome: m?.[1] || "" };
    }

    if (tem(t, /\b(iniciar|comecar|começar) (o )?combate\b/)) return { tipo: "iniciar-combate" };

    if (!emCombate) {
      const item = /\b(?:usar|use|usa|beber|beba|comer|coma)\s+(?:o\s+|a\s+)?(?:item\s+)?(.+)$/.exec(t);
      if (item) return { tipo: "usar-item", nome: item[1] };
    }

    if (emCombate) {
      if (tem(t, /\b(encerrar|terminar|passar) (o |a )?(turno|vez)\b|\bpassar a vez\b|\bfim do turno\b/)) return { tipo: "fim-turno" };
      if (tem(t, /\b(fugir|encerrar (o )?combate|desistir do combate)\b/)) return { tipo: "fugir" };
      if (tem(t, /\b(listar|quais|minhas) (as )?(acoes|habilidades|ataques|rituais)\b|\bo que posso usar\b/)) return { tipo: "listar-acoes" };
      if (tem(t, /\b(inimigos|quem esta (aqui|no combate)|alvos)\b/)) return { tipo: "listar-inimigos" };
      if (tem(t, /\b(aproximar|aproximo|chegar perto|ir ate)\b/)) return { tipo: "aproximar", alvo: n || 1 };
      const usar = /\b(?:usar|use|usa|ativar|lancar)\s+(.+?)(?:\s+(?:no|na|em|contra)\s+(?:inimigo\s+|alvo\s+)?(\d+|\w+))?$/.exec(t);
      if (usar) return { tipo: "usar", nome: usar[1], alvo: usar[2] ? numeroDe(usar[2]) : null };
      if (tem(t, /\b(atacar|ataque|ataco|golpear)\b/)) return { tipo: "atacar", alvo: n || 1 };
      if (tem(t, /\b(confirmar|confirmo)\b/)) return { tipo: "confirmar-combate" };
    }

    if (contexto.calabouco) {
      if (tem(t, /\b(enfrentar|lutar) (a )?sala\b/)) return { tipo: "sala", acao: "enfrentar" };
      if (tem(t, /\b(concluir|superar|resolver) (a )?(sala|desafio)\b|\bsuperei o desafio\b/)) return { tipo: "sala", acao: "resolver" };
      if (tem(t, /\bsair do calabouco\b/)) return { tipo: "sala", acao: "sair" };
      if (tem(t, /\b(ir|entrar|avancar|va)\b.*\bsala\b/) && n) return { tipo: "sala", acao: "ir", n };
      if (tem(t, /\b(listar|quais) (as )?salas\b|\bsalas vizinhas\b/)) return { tipo: "listar-salas" };
    }

    if (tem(t, /\b(listar|o que (ha|vejo|tem)|pontos de interesse|ao redor|ao meu redor|marcadores|o que ha por aqui)\b/)) return { tipo: "listar" };

    const dir = direcoes.find(([re]) => re.test(t));
    if (dir && tem(t, /\b(mover|move|andar|anda|ir|va|caminhar|seguir|vou)\b/)) return { tipo: "direcao", dx: dir[1][0], dy: dir[1][1], passos: Math.min(n || 1, 5) };

    if (!emCombate) {
      const verbo = verbosDeMarcador.find(([re]) => re.test(t));
      if (verbo) return { tipo: "marcador", acao: tem(t, /\bchao\b/) && verbo[1] === "pegar" ? "pegar-chao" : verbo[1], n: n || 1 };
      if (tem(t, /\b(ir|va|vou|mover|andar|caminhar) (ate|para|pro|pra|ao|a)\b/) && n) return { tipo: "marcador", acao: "mover", n };
    }

    if (tem(t, /\b(encerrar|terminar|passar) (o |a )?(turno|vez)\b/)) return { tipo: "fim-turno" };
    if (tem(t, /\b(confirmar|confirmo)\b/)) return { tipo: "confirmar-combate" };
    return { tipo: "desconhecido", texto: t };
  }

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

  function textoStatus(p) {
    if (!p) return "Nenhum personagem escolhido.";
    return `${p.nome}, nível ${p.nivel}. Vida ${p.vida} de ${p.vidaMaxima}. Determinação e sanidade ${p.determinacao} de ${p.determinacaoMaxima}.`;
  }

  function descreverMarcadores(marcadores, posicao) {
    if (!marcadores.length) return "Não há nada de interesse por perto.";
    const dist = (m) => Math.abs(m.x - posicao.x) + Math.abs(m.y - posicao.y);
    return marcadores.map((m, i) => `${i + 1}: ${m.rotulo}, a ${dist(m)} ${dist(m) === 1 ? "passo" : "passos"}`).join(". ") + ".";
  }

  const ajuda = "Comandos: ler a cena; explorar; voltar à narrativa; oráculo provável, depois a pergunta; finalizar cena; listar o que há ao redor; ir para o número 2; enfrentar, falar, investigar, pegar ou esgueirar mais o número; mover norte, sul, leste ou oeste; "
    + "no combate: listar ações, listar inimigos, atacar inimigo 1, usar o nome da ação, aproximar do inimigo 1, encerrar turno; descanso curto, longo ou completo; mochila; diário; status; repetir; silêncio; confirmar ou cancelar nos avisos.";

  return { normalizar, interpretar, escolherOpcao, escolherVista, textoDeVista, narrativa, textoStatus, descreverMarcadores, ajuda, numeroDe };
})();

if (typeof module !== "undefined" && module.exports) module.exports = vozSolo;
