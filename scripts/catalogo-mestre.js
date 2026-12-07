const catalogoMestre = (() => {
  const fisico = { peso: 1, largura: 1, altura: 1 };
  const ritual = {
    nome: "", custo: 0, resistencia: { teste: "", dificuldade: 0 }, descricao: "",
    isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
    tipoDados: "d6", tipoDadosCura: "d6", bonusArmadura: 0, bonusDano: 0, bonusCura: 0,
    efeito: "", duracao: "", bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }
  };
  const modelos = {
    Itens: { nome: "", descricao: "", categoria: "consumivel", empilhavel: false, ...fisico },
    Armas: { nome: "", descricao: "", categoria: "", pericia: "", alcance: "",
      dano: { dados: "", tipo: "", bonus: 0 }, propriedades: [], propriedadesPossiveis: [],
      porcentagemRouboVida: 0, ...fisico, preco: 0 },
    Armaduras: { nome: "", descricao: "", categoria: "", equipada: false, reducaoDano: 0,
      caracteristicas: [], penalidades: [], ...fisico, preco: 0 },
    Rituais: ritual,
    Habilidades: ritual,
    Mochilas: { nome: "", descricao: "", peso: 1, colunas: 4, linhas: 4 },
    Rigs: { nome: "", descricao: "", peso: 1, colunas: 2, linhas: 3, armaduraEmbutida: false, reducaoDano: 0 }
  };

  function validar(tipo, item, equipamentos) {
    if (!Object.hasOwn(modelos, tipo) || !item || typeof item !== "object" || Array.isArray(item)
        || typeof item.nome !== "string" || !item.nome.trim() || typeof item.descricao !== "string") {
      throw new Error("Informe nome e descrição válidos.");
    }
    if (!equipamentos.imagemValida(item.imagem)) throw new Error("A imagem deve ser um data URL PNG, JPEG, WebP ou GIF válido.");
    if (["Itens", "Armas", "Armaduras"].includes(tipo)) {
      if (!Number.isFinite(item.peso) || item.peso < 0
          || !Number.isSafeInteger(item.largura) || item.largura < 1
          || !Number.isSafeInteger(item.altura) || item.altura < 1) {
        throw new Error("Informe peso não negativo e dimensões inteiras positivas.");
      }
    }
    if (tipo === "Itens" && (!["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"].includes(item.categoria)
        || typeof item.empilhavel !== "boolean")) {
      throw new Error("Informe uma categoria de item válida e se ele é empilhável.");
    }
    if (["Mochilas", "Rigs"].includes(tipo) && (!Number.isFinite(item.peso) || item.peso < 0
        || !Number.isSafeInteger(item.colunas) || item.colunas < 1
        || !Number.isSafeInteger(item.linhas) || item.linhas < 1)) {
      throw new Error("Informe peso não negativo e linhas e colunas inteiras positivas.");
    }
    if (tipo === "Rigs" && (typeof item.armaduraEmbutida !== "boolean"
        || !Number.isSafeInteger(item.reducaoDano) || item.reducaoDano < 0)) {
      throw new Error("Informe se o rig tem armadura embutida e sua redução de dano.");
    }
    const grupo = { Armas: "armas", Armaduras: "armaduras", Rituais: "rituais", Habilidades: "rituais" }[tipo];
    if (grupo && (!equipamentos.novoFormato(grupo, item)
        || !equipamentos.valido({ ...equipamentos.vazio(), [grupo]: [item] }))) {
      throw new Error("Os dados não correspondem ao formato de equipamento esperado.");
    }
    if (tipo === "Armas") equipamentos.interpretarDano(item.dano.dados);
    return item;
  }
  return { modelos, validar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = catalogoMestre;

if (typeof document !== "undefined") {
  const formulario = document.querySelector("#form-catalogo");
  const tipo = document.querySelector("#tipo");
  const dados = document.querySelector("#dados");
  const campoToken = document.querySelector("#token");
  const status = document.querySelector("#status");
  const publicar = document.querySelector("#publicar");
  const chaveToken = "fichas-github-token-sessao";
  const rascunhos = new Map();
  let tipoAnterior = tipo.value;

  function exibirModelo() {
    dados.value = rascunhos.get(tipo.value) || JSON.stringify(catalogoMestre.modelos[tipo.value], null, 2);
  }
  exibirModelo();
  tipo.addEventListener("change", () => {
    rascunhos.set(tipoAnterior, dados.value);
    tipoAnterior = tipo.value;
    exibirModelo();
    status.textContent = "";
  });

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    publicar.disabled = true;
    tipo.disabled = true;
    dados.readOnly = true;
    campoToken.readOnly = true;
    try {
      let item;
      try {
        item = JSON.parse(dados.value);
      } catch (erro) {
        if (!(erro instanceof SyntaxError)) throw erro;
        throw new Error(`JSON inválido: ${erro.message}`);
      }
      catalogoMestre.validar(tipo.value, item, equipamentosFicha);
      const credencial = campoToken.value.trim() || sessionStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!confirm(`Publicar "${item.nome}" em ${tipo.value} no repositório público?`)) {
        status.textContent = "Publicação cancelada.";
        return;
      }
      sessionStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      status.textContent = "Publicando...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });
      await motor.publicarItemCatalogo(tipo.value, item, (arquivo) =>
        confirm(`Já existe um arquivo correspondente em ${arquivo}. Substituir a versão atual?`));
      status.textContent = "Recurso publicado no GitHub.";
    } catch (erro) {
      status.textContent = `Não foi possível publicar: ${erro.message}`;
    } finally {
      publicar.disabled = false;
      tipo.disabled = false;
      dados.readOnly = false;
      campoToken.readOnly = false;
    }
  });
}
