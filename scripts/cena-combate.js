const cenaCombate = (() => {
  const chave = "cena-combate-local-v2";

  // As fases seguintes de um chefe ficam no participante e entram, na ordem, quando a vida da fase atual chega a zero.
  const faseValida = (f) => f && typeof f.nome === "string" && f.nome.trim() && typeof f.fonte === "string" && f.fonte
    && Number.isSafeInteger(f.vidaMaxima) && f.vidaMaxima > 0 && typeof f.imagem === "string";
  const fasesValidas = (fases) => fases === undefined || (Array.isArray(fases) && fases.length <= 10 && fases.every(faseValida));

  function validar(cena) {
    if (!cena || cena.versao !== 2 || !Array.isArray(cena.participantes)
      || !cena.participantes.length || cena.participantes.length > 50
      || !Number.isSafeInteger(cena.turno) || cena.turno < 0 || cena.turno >= cena.participantes.length
      || !Number.isSafeInteger(cena.rodada) || cena.rodada < 1
      || typeof cena.cenario !== "string" || !Array.isArray(cena.historico)
      || cena.historico.some((evento) => typeof evento !== "string")
      || cena.participantes.some((p) => !p || typeof p.id !== "string" || !p.id
        || typeof p.nome !== "string" || !p.nome.trim() || !["aliado", "inimigo"].includes(p.lado)
        || !Number.isSafeInteger(p.vida) || !Number.isSafeInteger(p.vidaMaxima)
        || p.vida < 0 || p.vidaMaxima < 0 || p.vida > p.vidaMaxima
        || typeof p.imagem !== "string" || !fasesValidas(p.proximasFases))
      || new Set(cena.participantes.map((p) => p.id)).size !== cena.participantes.length) {
      throw new Error("Os dados da batalha local são inválidos.");
    }
    return cena;
  }

  function avancar(cena) {
    validar(cena);
    const turno = (cena.turno + 1) % cena.participantes.length;
    return validar({ ...cena, turno, rodada: cena.rodada + (turno === 0 ? 1 : 0) });
  }

  function aplicar(cena, alvoId, tipo, valor, comando = "Outra ação", detalhe = "") {
    validar(cena);
    if (!["dano", "cura", "acao"].includes(tipo) || !["Ataque", "Habilidade", "Defesa", "Outra ação"].includes(comando)
      || !Number.isSafeInteger(valor) || valor < 0) {
      throw new Error("Informe um valor válido para a ação.");
    }
    const alvo = cena.participantes.find((p) => p.id === alvoId);
    if (!alvo) throw new Error("Selecione um alvo válido.");
    const vida = tipo === "dano" ? Math.max(0, alvo.vida - valor)
      : tipo === "cura" ? Math.min(alvo.vidaMaxima, alvo.vida + valor) : alvo.vida;
    const autor = cena.participantes[cena.turno];
    const proxima = vida === 0 && alvo.vida > 0 && alvo.proximasFases?.length ? alvo.proximasFases[0] : null;
    const sufixo = detalhe ? ` (${detalhe})` : "";
    const mensagem = tipo === "acao" ? `${autor.nome}: ${comando} em ${alvo.nome}${sufixo}.`
      : `${autor.nome}: ${comando} em ${alvo.nome}, ${tipo === "dano" ? "dano" : "cura"} de ${Math.abs(vida - alvo.vida)} PV${sufixo}.`;
    const aposDano = (p) => {
      if (!proxima) return { ...p, vida };
      const { proximasFases: [, ...restantes] } = p;
      const { proximasFases: _, ...base } = p;
      return { ...base, nome: proxima.nome, fonte: proxima.fonte, vida: proxima.vidaMaxima, vidaMaxima: proxima.vidaMaxima,
        imagem: proxima.imagem, ...(restantes.length ? { proximasFases: restantes } : {}) };
    };
    const historico = [...cena.historico, mensagem, ...(proxima ? [`${alvo.nome} caiu e ${proxima.nome} entra em cena.`] : [])].slice(-50);
    return validar({ ...cena, participantes: cena.participantes.map((p) => p.id === alvoId ? aposDano(p) : p), historico });
  }

  return { chave, validar, avancar, aplicar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cenaCombate;
