const cenaCombate = (() => {
  const chave = "cena-combate-local-v2";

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
        || typeof p.imagem !== "string")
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
    const sufixo = detalhe ? ` (${detalhe})` : "";
    const mensagem = tipo === "acao" ? `${autor.nome}: ${comando} em ${alvo.nome}${sufixo}.`
      : `${autor.nome}: ${comando} em ${alvo.nome}, ${tipo === "dano" ? "dano" : "cura"} de ${Math.abs(vida - alvo.vida)} PV${sufixo}.`;
    return validar({ ...cena, participantes: cena.participantes.map((p) => p.id === alvoId ? { ...p, vida } : p),
      historico: [...cena.historico, mensagem].slice(-50) });
  }

  return { chave, validar, avancar, aplicar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cenaCombate;
