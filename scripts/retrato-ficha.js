const retratoFicha = (() => {
  function valido(retrato) {
    if (retrato === null) return true;
    if (typeof retrato !== "string" || !retrato) return false;
    if (/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\r\n]+$/i.test(retrato)) return true;
    if (/^https?:\/\//i.test(retrato)) {
      try {
        const url = new URL(retrato);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
      } catch {
        return false;
      }
    }
    return /^(?:imagensPersonagens|imagens\/(?:personagens|npcs))\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato);
  }

  function caminhoAtual(retrato) {
    return typeof retrato === "string" && /^imagensPersonagens\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato)
      ? retrato.replace(/^imagensPersonagens\//i, "imagens/npcs/") : retrato;
  }

  function paraExportacao(ficha) {
    if (!valido(ficha.retrato)) throw new Error("O retrato da ficha é inválido.");
    if (!ficha.retrato || !/^data:/i.test(ficha.retrato)) return { dados: ficha, aviso: "" };
    const nome = ficha.identificacao.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!nome) throw new Error("Informe o nome do personagem para exportar o retrato.");
    const caminho = `imagens/${ficha.tipoFicha === "npc" ? "npcs" : "personagens"}/${nome}.png`;
    return {
      dados: { ...ficha, retrato: caminho },
      aviso: `Este backup não envia arquivos ao GitHub. Para usar seu retrato com o backup, coloque a imagem PNG correspondente em rpg/${caminho} e publique o site. Ao sincronizar a ficha, o retrato local é enviado automaticamente.`
    };
  }

  return { valido, paraExportacao, caminhoAtual };
})();

if (typeof module !== "undefined" && module.exports) module.exports = retratoFicha;
