// Validação de uma ficha fora das páginas da ficha (sem formulário): é a mesma checagem de `validarDadosFicha`, menos a que depende dos campos da tela.
// O modo solo a usa para a sincronização com o GitHub, que só envia e aceita fichas válidas.
const validacaoFichaSolo = (() => {
  const dep = (global, arquivo) => (typeof module !== "undefined" && module.exports ? require(arquivo) : globalThis[global]);
  const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const lados = [4, 6, 8, 10, 12, 14, 16, 18, 20];

  function valida(dados) {
    const equipamentos = dep("equipamentosFicha", "./equipamentos-ficha.js");
    const inventario = dep("inventarioFicha", "./inventario-ficha.js");
    const repositorio = dep("repositorioFichas", "./repositorio-fichas.js");
    const assimilacoes = dep("assimilacoesFicha", "./assimilacoes-ficha.js");
    const retrato = dep("retratoFicha", "./retrato-ficha.js");
    const fundo = dep("fundoFicha", "./fundo-ficha.js");
    const furtividade = dep("furtividadeGuardados", "./furtividade-guardados.js");
    if (!ehObjeto(dados) || dados.schemaVersion !== 1 || !ehObjeto(dados.identificacao)) return false;
    if (!equipamentos.valido(dados.equipamentos) || !inventario.valido(dados.inventario)) return false;
    if (dados.inventario?.rig?.equipado && dados.inventario.rig.armaduraEmbutida && !dados.equipamentos) return false;
    if (!equipamentos.compativeisColete(dados.inventario?.rig, dados.equipamentos?.armaduraEquipada)) return false;
    try { inventario.carga(dados.inventario, dados.equipamentos); } catch { return false; }
    if (dados.origemRepositorio != null && !repositorio.origemValida(dados.origemRepositorio)) return false;
    if (dados.origemSolo != null && !(ehObjeto(dados.origemSolo) && typeof dados.origemSolo.id === "string")) return false;
    if (!["nome", "nivel", "classe", "subclasse"].every((campo) => typeof dados.identificacao[campo] === "string")) return false;
    if (dados.identificacao.tamanho !== undefined && !["0.5", "1", "2", "3", "4"].includes(dados.identificacao.tamanho)) return false;
    if (!ehObjeto(dados.atributos) || !ehObjeto(dados.pericias) || !ehObjeto(dados.recursos)) return false;
    if (!ehObjeto(dados.dataLados) || !Object.values(dados.dataLados).every((v) => lados.includes(v))) return false;
    if (!Array.isArray(dados.habilidades) || dados.habilidades.length === 0) return false;
    if (!dados.habilidades.every((h) => ehObjeto(h) && typeof h.nome === "string" && typeof h.custo === "string" && typeof h.descricao === "string"
      && (h.ativa === undefined || h.ativa === true) && (h.detalhes === undefined || (ehObjeto(h.detalhes) && typeof h.detalhes.nome === "string")))) return false;
    if (!furtividade.valido(dados.furtividadeGuardados) || !assimilacoes.valido(dados.assimilacoes)) return false;
    return retrato.valido(dados.retrato) && fundo.valido(dados.fundo);
  }

  return { valida };
})();

if (typeof module !== "undefined" && module.exports) module.exports = validacaoFichaSolo;
