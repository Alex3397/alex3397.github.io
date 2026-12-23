// Definições personalizadas são identificadas por uma chave estável, mesmo quando o nome muda.
const regrasCatalogo = (() => {
  const chaveArmazenamento = "catalogo-regras-v1";
  const campos = {
    condicao: {
      mov: ["", "zero", "metade", ...Array.from({ length: 41 }, (_, i) => i - 20)],
      bloqueia: ["", "Habilidade", "Arma", "Ofensiva"],
      teste: [-20, 20], dano: [-20, 20], defesa: [-20, 20], pv: [-100, 100], pd: [-100, 100],
      perdeTurno: "boolean", alcance1: "boolean", ignoraDefesa: "boolean",
      medo: "boolean", aleatorio: "boolean", surdo: "boolean", benefico: "boolean",
      dominio: ["fisico", "mental", "ambos"]
    },
    arma: {
      teste: [-20, 20], dano: [-20, 20], iniciativa: [-20, 20], alcanceExtra: [0, 20],
      alcanceMin: [0, 20], perfura: [0, 100], naoLetal: "boolean", nota: "boolean"
    },
    armadura: { reducao: [-20, 20], pericias: "pericias", passivas: "condicoes", imunidades: "condicoes", nota: "boolean" }
  };
  const pericias = ["acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao",
    "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "oficio", "percepcao", "pontaria", "sobrevivencia", "vigor"];
  const assinantes = new Set();
  let entradas = [];
  let locais = [];
  let compartilhadas = [];

  function validar(regra) {
    if (!regra || typeof regra !== "object" || Array.isArray(regra)
      || !Object.hasOwn(campos, regra.tipo) || typeof regra.chave !== "string"
      || !regra.chave.trim() || regra.chave.length > 100 || ["__proto__", "prototype", "constructor"].includes(regra.chave)
      || typeof regra.nome !== "string" || !regra.nome.trim() || regra.nome.length > 100
      || typeof regra.descricao !== "string" || regra.descricao.length > 2000
      || !regra.parametros || typeof regra.parametros !== "object" || Array.isArray(regra.parametros)
      || Object.keys(regra).some((k) => !["tipo", "chave", "nome", "descricao", "parametros"].includes(k))) return false;
    return Object.entries(regra.parametros).every(([campo, valor]) => {
      const limite = campos[regra.tipo][campo];
      if (limite === "boolean") return typeof valor === "boolean";
      if (limite === "pericias") return valor && typeof valor === "object" && !Array.isArray(valor)
        && Object.entries(valor).every(([nome, bonus]) => pericias.includes(nome) && Number.isSafeInteger(bonus) && bonus >= -20 && bonus <= 20);
      if (limite === "condicoes") return Array.isArray(valor) && valor.length <= 100
        && new Set(valor).size === valor.length && valor.every((nome) => typeof nome === "string" && /^[a-z0-9]+(?: [a-z0-9]+)*$/.test(nome));
      if (!limite) return false;
      if (campo === "mov" || campo === "bloqueia" || campo === "dominio") return limite.includes(valor);
      return Number.isSafeInteger(valor) && valor >= limite[0] && valor <= limite[1];
    });
  }

  function substituir(lista) {
    if (!Array.isArray(lista) || !lista.every(validar)
      || new Set(lista.map((r) => `${r.tipo}\0${r.chave}`)).size !== lista.length) {
      throw new Error("O catálogo de regras contém dados inválidos ou chaves duplicadas.");
    }
    entradas = structuredClone(lista);
    for (const assinante of assinantes) assinante(listar());
  }

  function listar() { return structuredClone(entradas); }
  function combinar() {
    const chaves = new Set(locais.map((r) => `${r.tipo}\0${r.chave}`));
    substituir([...compartilhadas.filter((r) => !chaves.has(`${r.tipo}\0${r.chave}`)), ...locais]);
  }
  function salvar(regra, armazenamento = localStorage) {
    if (!validar(regra)) throw new Error("A regra contém parâmetros inválidos.");
    const proxima = [...locais.filter((r) => r.tipo !== regra.tipo || r.chave !== regra.chave), regra];
    armazenamento.setItem(chaveArmazenamento, JSON.stringify({ versao: 1, regras: proxima }));
    locais = structuredClone(proxima);
    combinar();
  }
  function carregar(armazenamento = localStorage) {
    const texto = armazenamento.getItem(chaveArmazenamento);
    if (texto === null) { locais = []; combinar(); return; }
    let dados;
    try { dados = JSON.parse(texto); } catch (erro) { throw new Error(`O catálogo de regras local está ilegível: ${erro.message}`); }
    if (!dados || dados.versao !== 1) throw new Error("A versão do catálogo de regras local é inválida.");
    substituir(dados.regras);
    locais = structuredClone(dados.regras);
    combinar();
  }
  function validarCompartilhadas(regras) {
    if (!Array.isArray(regras) || !regras.every(validar)
      || new Set(regras.map((r) => `${r.tipo}\0${r.chave}`)).size !== regras.length) {
      throw new Error("O catálogo de regras compartilhado é inválido.");
    }
  }
  function definirCompartilhadas(regras) {
    validarCompartilhadas(regras);
    compartilhadas = structuredClone(regras);
    combinar();
  }
  async function publicar(token, confirmar, armazenamento = localStorage) {
    const pendentes = structuredClone(locais);
    if (!pendentes.length) throw new Error("Não há regras locais para publicar.");
    await configuracoesMestre.publicar({ token, confirmar, alterar: (remoto, decidir) => {
      for (const regra of pendentes) {
        const anterior = remoto.regras.find((r) => r.tipo === regra.tipo && r.chave === regra.chave);
        if (anterior && JSON.stringify(anterior) !== JSON.stringify(regra)
          && !decidir(`A regra "${regra.nome}" já existe no GitHub com outros valores. Substituí-la?`)) {
          throw new Error("Publicação cancelada; as regras locais foram preservadas.");
        }
        remoto.regras = [...remoto.regras.filter((r) => r.tipo !== regra.tipo || r.chave !== regra.chave), regra];
      }
      return remoto;
    } });
    const restantes = locais.filter((r) => !pendentes.some((p) => p.tipo === r.tipo && p.chave === r.chave
      && JSON.stringify(p) === JSON.stringify(r)));
    armazenamento.setItem(chaveArmazenamento, JSON.stringify({ versao: 1, regras: restantes }));
    locais = restantes;
    combinar();
  }
  function assinar(acao) {
    assinantes.add(acao);
    acao(listar());
    return () => assinantes.delete(acao);
  }
  function identificador(nome) {
    return String(nome).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .trim().replace(/[^a-z0-9]+/g, " ").trim();
  }
  return { campos, pericias, validar, listar, salvar, carregar, assinar, identificador, chaveArmazenamento, validarCompartilhadas, definirCompartilhadas, publicar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = regrasCatalogo;
if (typeof window !== "undefined") {
  function carregarRegrasLocais() {
    try { regrasCatalogo.carregar(); } catch (erro) {
      console.error(erro);
      const avisar = () => {
        const aviso = document.createElement("p");
        aviso.setAttribute("role", "alert");
        aviso.textContent = `Não foi possível carregar as regras personalizadas: ${erro.message}`;
        document.body.prepend(aviso);
      };
      if (document.body) avisar(); else document.addEventListener("DOMContentLoaded", avisar, { once: true });
    }
  }
  carregarRegrasLocais();
  if (typeof configuracoesMestre !== "undefined") {
    configuracoesMestre.registrarValidador((dados) => regrasCatalogo.validarCompartilhadas(dados.regras));
    configuracoesMestre.assinar((dados) => regrasCatalogo.definirCompartilhadas(dados.regras));
    const inicializacao = configuracoesMestre.carregar().catch((erro) => {
      console.error(erro);
      const avisar = () => {
        const aviso = document.createElement("p");
        aviso.setAttribute("role", "alert");
        aviso.textContent = `Não foi possível carregar as regras compartilhadas: ${erro.message}`;
        document.body.prepend(aviso);
      };
      if (document.body) avisar(); else document.addEventListener("DOMContentLoaded", avisar, { once: true });
      return false;
    });
    configuracoesMestre.definirInicializacao(inicializacao);
  }
  window.addEventListener("storage", (evento) => {
    if (evento.key === regrasCatalogo.chaveArmazenamento) carregarRegrasLocais();
  });
}
