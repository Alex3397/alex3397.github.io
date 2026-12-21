// Sessão completa do modo solo num único arquivo: diário, mundo e downtime por personagem.
// As validações vêm de `solo.js`, `mundo-solo.js` e `downtime-sistema.js` (globais no navegador ou injetadas nos testes).
const sessaoSolo = (() => {
  const formato = "solo-sessao-v1";
  const limiteBytes = 5_000_000;

  const modulos = (injetados) => ({
    solo: injetados?.solo || (typeof solo !== "undefined" ? solo : null),
    mundo: injetados?.mundoSolo || (typeof mundoSolo !== "undefined" ? mundoSolo : null),
    downtime: injetados?.downtimeSistema || (typeof downtimeSistema !== "undefined" ? downtimeSistema : null)
  });

  // `downtime` é um objeto `{ idDoPersonagem: estado }`; qualquer parte pode faltar.
  function empacotar({ diario, mundo, downtime }, injetados) {
    const m = modulos(injetados);
    const pacote = { formato, criadoEm: new Date().toISOString() };
    if (diario) pacote.diario = m.solo.validar(diario);
    if (mundo) pacote.mundo = JSON.parse(m.mundo.exportar(mundo));
    if (downtime && Object.keys(downtime).length) pacote.downtime = Object.fromEntries(Object.entries(downtime).map(([id, e]) => [id, m.downtime.validarEstado(e)]));
    if (!pacote.diario && !pacote.mundo && !pacote.downtime) throw new Error("Não há nada para exportar.");
    return JSON.stringify(pacote, null, 2);
  }

  // Valida tudo antes de devolver, para que uma parte inválida não aplique só metade da sessão.
  function desempacotar(texto, injetados) {
    const m = modulos(injetados);
    if (typeof texto !== "string" || texto.length > limiteBytes) throw new Error("Arquivo de sessão grande demais.");
    let dados;
    try { dados = JSON.parse(texto); } catch { throw new Error("O arquivo não é um JSON válido."); }
    if (!dados || dados.formato !== formato) throw new Error("O arquivo não é uma sessão completa do modo solo.");
    const resultado = {};
    if (dados.diario) resultado.diario = m.solo.validar(dados.diario);
    if (dados.mundo) resultado.mundo = m.mundo.importar(JSON.stringify(dados.mundo));
    if (dados.downtime) {
      if (typeof dados.downtime !== "object" || Array.isArray(dados.downtime)) throw new Error("Downtime inválido na sessão.");
      resultado.downtime = Object.fromEntries(Object.entries(dados.downtime).map(([id, e]) => [id, m.downtime.validarEstado(e)]));
    }
    return resultado;
  }

  return { formato, empacotar, desempacotar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = sessaoSolo;
