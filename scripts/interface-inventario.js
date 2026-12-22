const imagensSemFundo = new Map();

function removerFundoBranco(origem) {
  return new Promise((resolve) => {
    const imagem = new Image();
    imagem.crossOrigin = "anonymous";
    imagem.onerror = () => resolve(null);
    imagem.onload = () => {
      try {
        const escala = Math.min(1, 480 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
        const largura = Math.max(1, Math.round(imagem.naturalWidth * escala));
        const altura = Math.max(1, Math.round(imagem.naturalHeight * escala));
        const tela = document.createElement("canvas");
        tela.width = largura;
        tela.height = altura;
        const contexto = tela.getContext("2d", { willReadFrequently: true });
        contexto.drawImage(imagem, 0, 0, largura, altura);
        const pixels = contexto.getImageData(0, 0, largura, altura);
        const dados = pixels.data;
        const branco = (posicao) => {
          const i = posicao * 4;
          return dados[i + 3] < 10 || (Math.min(dados[i], dados[i + 1], dados[i + 2]) >= 228
            && Math.max(dados[i], dados[i + 1], dados[i + 2]) - Math.min(dados[i], dados[i + 1], dados[i + 2]) <= 22);
        };
        const visitado = new Uint8Array(largura * altura);
        const pilha = [];
        const empilhar = (x, y) => {
          const posicao = y * largura + x;
          if (!visitado[posicao] && branco(posicao)) {
            visitado[posicao] = 1;
            pilha.push(posicao);
          }
        };
        for (let x = 0; x < largura; x++) { empilhar(x, 0); empilhar(x, altura - 1); }
        for (let y = 0; y < altura; y++) { empilhar(0, y); empilhar(largura - 1, y); }
        let removidos = 0;
        while (pilha.length) {
          const posicao = pilha.pop();
          dados[posicao * 4 + 3] = 0;
          removidos += 1;
          const x = posicao % largura, y = (posicao - x) / largura;
          if (x > 0) empilhar(x - 1, y);
          if (x < largura - 1) empilhar(x + 1, y);
          if (y > 0) empilhar(x, y - 1);
          if (y < altura - 1) empilhar(x, y + 1);
        }
        if (!removidos) return resolve(null);
        contexto.putImageData(pixels, 0, 0);
        resolve(tela.toDataURL("image/png"));
      } catch (erro) {
        resolve(null);
      }
    };
    imagem.src = origem;
  });
}

function definirImagem(elemento, origem) {
  if (!origem) {
    delete elemento.dataset.origem;
    elemento.removeAttribute("src");
    return;
  }
  if (elemento.dataset.origem === origem) return;
  elemento.dataset.origem = origem;
  if (imagensSemFundo.has(origem)) {
    elemento.src = imagensSemFundo.get(origem) || origem;
    return;
  }
  elemento.src = origem;
  removerFundoBranco(origem).then((resultado) => {
    imagensSemFundo.set(origem, resultado);
    if (resultado && elemento.dataset.origem === origem) elemento.src = resultado;
  });
}
function criarInterfaceInventario({ secao, secaoColete, equipamentos, defesa, aplicarColete, aoAlterar, identidadeChao, origemChao, salvarAgora, pergaminhos = null, filtroChao = () => true, aoVerChao = () => {} }) {
  const botaoImagemMochila = secao.querySelector(".abrir-imagem-mochila");
  const imagemEquipamentos = secao.querySelector(".imagem-mochila-equipamentos");
  const semImagem = secao.querySelector(".sem-imagem-mochila");
  const nomeEquipamentos = secao.querySelector(".nome-mochila-equipamentos");
  const resumoEquipamentos = secao.querySelector(".resumo-mochila-equipamentos");
  const botaoEquipamentosColete = secaoColete.querySelector(".abrir-colete-equipamentos");
  const botaoImagemColete = secaoColete.querySelector(".abrir-imagem-colete");
  const imagemColete = secaoColete.querySelector(".imagem-colete-equipamentos");
  const semImagemColete = secaoColete.querySelector(".sem-imagem-colete");
  const nomeColete = secaoColete.querySelector(".nome-colete-equipamentos");
  const resumoColete = secaoColete.querySelector(".resumo-colete-equipamentos");
  const acessoRapido = secaoColete.querySelector(".acesso-rapido-colete");
  const atalhosRetrato = document.createElement("div");
  atalhosRetrato.className = "atalhos-inventario-retrato";
  const atalhoMochila = document.createElement("button");
  const atalhoColete = document.createElement("button");
  for (const [botao, nome] of [[atalhoMochila, "mochila"], [atalhoColete, "colete tático"]]) {
    botao.type = "button";
    botao.setAttribute("aria-label", `Abrir ${nome}`);
    const imagem = document.createElement("img");
    imagem.alt = "";
    botao.append(imagem);
    if (botao === atalhoMochila) {
      const icone = document.createElement("span");
      icone.className = "icone-atalho-padrao";
      icone.setAttribute("aria-hidden", "true");
      icone.textContent = "🎒";
      icone.hidden = true;
      botao.append(icone);
    }
    atalhosRetrato.append(botao);
  }
  document.querySelector(".area-retrato").append(atalhosRetrato);

  const dialogo = document.createElement("dialog");
  dialogo.className = "menu-ficha-dialog dialogo-inventario";
  dialogo.setAttribute("aria-labelledby", "titulo-inventario");
  dialogo.innerHTML = `
    <div class="menu-ficha-dialog-conteudo">
      <button type="button" class="menu-ficha-dialog-fechar fechar-inventario" aria-label="Fechar mochila">×</button>
      <h2 id="titulo-inventario">Mochila</h2>
      <nav class="abas-inventario" aria-label="Espaços do inventário">
        <button type="button" class="aba-mochila">Mochila</button>
        <button type="button" class="aba-rig">Colete</button>
        <button type="button" class="aba-bolsos">Bolsos</button>
        <button type="button" class="aba-chao">Chão</button>
      </nav>
      <details class="modelo-mochila">
        <summary class="titulo-modelo-inventario">Configurar mochila</summary>
        <div class="acoes-catalogo-inventario">
          <button type="button" class="buscar-mochilas">Buscar mochilas no catálogo</button>
          <select class="mochilas-catalogo" aria-label="Mochila do catálogo" hidden></select>
          <button type="button" class="escolher-mochila" hidden>Usar modelo</button>
        </div>
        <div class="previa-catalogo-ficha previa-modelo-catalogo" hidden></div>
        <div class="campos-mochila">
          <label>Nome <input class="mochila-nome" maxlength="120"></label>
          <label>Descrição <textarea class="mochila-descricao" rows="2"></textarea></label>
          <label>Peso (kg) <input class="mochila-peso" type="number" min="0" step="any"></label>
          <label>Colunas <input class="mochila-colunas" type="number" min="1" max="20" step="1"></label>
          <label>Linhas <input class="mochila-linhas" type="number" min="1" max="20" step="1"></label>
          <label class="controle-armadura-colete" hidden>Armadura embutida <input class="colete-armadura" type="checkbox"></label>
          <label class="controle-reducao-colete" hidden>Redução de dano <input class="colete-reducao" type="number" min="0" step="1"></label>
          <label class="controle-categoria-colete" hidden>Categoria da armadura
            <select class="colete-categoria"><option value="leve">Leve</option><option value="normal">Normal</option><option value="pesada">Pesada</option></select>
          </label>
          <label class="controle-bonus-colete" hidden>Bônus de perícias (armadura leve) <input class="colete-bonus" type="number" min="0" step="1"></label>
          <label>Imagem <input class="mochila-imagem" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
          <button type="button" class="salvar-modelo-mochila">Salvar modelo</button>
        </div>
      </details>
      <div class="acesso-rapido-dialogo" hidden>
        <h3>Acesso rápido</h3>
        <div class="botoes-acesso-rapido-dialogo"></div>
      </div>
      <div class="conteudo-mochila" hidden>
        <p class="mochila-descricao-exibida"></p>
        <p class="resumo-carga" aria-live="polite"></p>
        <details class="explicacao-carga">
          <summary>Como funcionam as penalidades?</summary>
          <p>Peso equipado: -1 passo a partir de 20 kg e mais 1 a cada 10 kg adicionais, no dado de Físico, Acrobacia, Atletismo, Furtividade, Luta, Vigor e Pontaria. Inclui os contêineres equipados, seu conteúdo, os itens nos bolsos e as armaduras equipadas.</p>
          <p>Volume: a cada 5 células ocupadas na mochila equipada, -1 passo no dado de Acrobacia, Atletismo, Furtividade e Luta. O conteúdo do colete não conta para volume.</p>
          <p>Cada passo reduz o dado em 2 lados, até o mínimo de d4. Penalidades de peso, volume e armadura se somam quando aplicáveis. O volume de penalidade inclui os itens dentro de contêineres guardados; o espaço da grade conta apenas os itens diretamente guardados.</p>
        </details>
        <div class="acoes-container-inventario">
          <button type="button" class="alternar-mochila"></button>
          <button type="button" class="largar-container-chao">Colocar no chão</button>
          <button type="button" class="remover-container">Remover da ficha</button>
        </div>
        <div class="acoes-catalogo-inventario acoes-catalogo-itens">
          <button type="button" class="buscar-itens-inventario">Buscar itens no catálogo</button>
          <select class="itens-catalogo" aria-label="Item do catálogo" hidden></select>
          <label class="controle-quantidade-inventario" hidden>Quantidade
            <input type="number" class="quantidade-inventario" min="1" step="1" value="1">
          </label>
          <label class="controle-rotacao-inventario" hidden>
            <input type="checkbox" class="rotacao-inventario"> Girar antes de adicionar
          </label>
          <button type="button" class="adicionar-item-inventario" hidden>Adicionar item</button>
        </div>
        <div class="previa-catalogo-ficha previa-item-catalogo" hidden></div>
      </div>
      <div class="area-grade-chao">
        <div class="controles-chao-inventario">
          <h3>Itens no chão</h3>
          <p class="aviso-chao-inventario">Marque o que quer pegar e escolha o destino. As marcações são públicas e enviadas após 15 segundos sem mudanças.</p>
          <div class="acoes-chao-inventario">
            <button type="button" class="atualizar-chao">Atualizar chão</button>
            <p class="contagem-marcacoes" aria-live="polite"></p>
            <p class="contagem-retiradas" aria-live="polite"></p>
            <details class="mais-acoes-chao">
              <summary>Mais ações</summary>
              <button type="button" class="enviar-marcacoes" disabled>Enviar marcações agora</button>
              <button type="button" class="descartar-marcacoes" disabled>Descartar alterações pendentes</button>
              <button type="button" class="enviar-retiradas" disabled>Pegar agora</button>
              <button type="button" class="descartar-retiradas" disabled>Cancelar retiradas pendentes</button>
            </details>
          </div>
        </div>
        <div class="coluna-grade-inventario" hidden>
          <div class="barra-visao-inventario">
            <span class="resumo-visao-inventario" aria-live="polite"></span>
            <button type="button" class="alternar-visao-inventario">Ver grade</button>
          </div>
          <ul class="lista-itens-inventario" aria-label="Itens guardados"></ul>
          <div class="grade-inventario" aria-label="Grade da mochila"></div>
          <div class="acoes-item-inventario" hidden>
            <h3 class="nome-item-inventario"></h3>
            <p class="detalhes-item-inventario"></p>
            <button type="button" class="girar-item-inventario">Girar</button>
            <button type="button" class="usar-item-inventario">Usar</button>
            <button type="button" class="analisar-pergaminho-inventario" hidden>Analisar ritual</button>
            <button type="button" class="aprender-pergaminho-inventario" hidden>Aprender ritual</button>
            <button type="button" class="equipar-item-inventario" hidden>Equipar</button>
            <label class="mover-para-inventario" hidden>Mover para
              <select class="destino-mover-inventario"></select>
            </label>
            <button type="button" class="transferir-item-inventario" hidden>Mover</button>
            <label class="controle-dividir-inventario">Quantidade a separar
              <input type="number" class="quantidade-dividir-inventario" min="1" step="1" value="1">
            </label>
            <button type="button" class="dividir-item-inventario">Dividir pilha</button>
            <button type="button" class="abrir-subcontainer-inventario" hidden>Abrir contêiner guardado</button>
            <button type="button" class="largar-item-chao">Colocar no chão</button>
            <button type="button" class="remover-item-inventario">Remover</button>
          </div>
        </div>
        <section class="secao-chao-inventario" aria-label="Itens no chão">
          <ul class="lista-chao"></ul>
          <p class="status-chao-inventario" role="status" aria-live="polite" tabindex="0"></p>
        </section>
        <div class="barra-pegar-chao">
          <label>Guardar em
            <select class="destino-pegar-chao">
              <option value="mochila">Mochila</option>
              <option value="bolsos">Bolsos</option>
              <option value="rig">Colete</option>
            </select>
          </label>
          <button type="button" class="pegar-tudo-chao">Pegar marcados (0)</button>
        </div>
      </div>
      <p class="status-inventario" role="status" aria-live="polite" tabindex="0"></p>
      <dialog class="menu-ficha-dialog dialogo-detalhes-chao">
        <div class="menu-ficha-dialog-conteudo">
          <button type="button" class="menu-ficha-dialog-fechar fechar-detalhes-chao">×</button>
          <div class="corpo-detalhes-chao"></div>
        </div>
      </dialog>
    </div>`;
  document.body.append(dialogo);
  const obter = (seletor) => dialogo.querySelector(seletor);
  const modelo = obter(".modelo-mochila");
  const conteudo = obter(".conteudo-mochila");
  const colunaGrade = obter(".coluna-grade-inventario");
  const grade = obter(".grade-inventario");
  const status = obter(".status-inventario");
  const acoes = obter(".acoes-item-inventario");
  const catalogo = obter(".itens-catalogo");
  const controleQuantidade = obter(".controle-quantidade-inventario");
  const controleRotacao = obter(".controle-rotacao-inventario");
  const quantidade = obter(".quantidade-inventario");
  const adicionar = obter(".adicionar-item-inventario");
  let dados = inventarioFicha.vazio();
  let tipoAtual = "mochila";
  let modoChao = false;
  let itensCatalogo = [];
  let mochilasCatalogo = [];
  let selecionado = null;
  let arrastando = null;
  let arrastandoChao = null;
  let versaoLeitura = 0;
  const motorChao = chaoFicha.criar({ token: () => localStorage.getItem("fichas-github-token-sessao") });
  let itensChao = [];
  let ocupacaoChao = false;
  let versaoChao = 0;
  let temporizadorChao = null;
  let ultimaConsultaChao = 0;
  const marcacoesPendentes = new Map();
  let personagemMarcacoes = null;
  let prazoMarcacoes = 0;
  let temporizadorMarcacoes = null;
  const retiradasPendentes = new Map();
  let personagemRetiradas = null;
  let prazoRetiradas = 0;
  let temporizadorRetiradas = null;

  function atualizarContagemRetiradas() {
    const total = retiradasPendentes.size;
    obter(".enviar-retiradas").disabled = !total || ocupacaoChao;
    obter(".descartar-retiradas").disabled = !total || ocupacaoChao;
    obter(".pegar-tudo-chao").disabled = ocupacaoChao;
    obter(".contagem-retiradas").textContent = !total ? ""
      : prazoRetiradas ? `${total} retirada(s) pendente(s) · envio em ${Math.max(0, Math.ceil((prazoRetiradas - Date.now()) / 1000))} s.`
        : `${total} retirada(s) pendente(s); use Pegar agora para tentar novamente.`;
  }

  function pararContagemRetiradas() {
    clearInterval(temporizadorRetiradas);
    temporizadorRetiradas = null;
    prazoRetiradas = 0;
    atualizarContagemRetiradas();
  }

  function enfileirarRetiradas(entradas, destino = tipoAtual) {
    if (ocupacaoChao) return;
    try {
      const personagem = identidadeChao();
      if (!personagem || !personagem.nome.trim()) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");
      if (personagemRetiradas && personagemRetiradas !== personagem.id) throw new Error("O personagem mudou; cancele as retiradas pendentes.");
      if (!entradas.length) throw new Error("Não há itens marcados para este personagem.");
      for (const entrada of entradas) retiradasPendentes.set(entrada.id, destino);
      personagemRetiradas = personagem.id;
      pararContagemRetiradas();
      prazoRetiradas = Date.now() + 15000;
      atualizarContagemRetiradas();
      renderizarChao();
      temporizadorRetiradas = setInterval(() => {
        atualizarContagemRetiradas();
        if (Date.now() >= prazoRetiradas) enviarRetiradas();
      }, 250);
    } catch (erro) {
      obter(".status-chao-inventario").textContent = erro.message;
    }
  }

  async function enviarRetiradas() {
    if (ocupacaoChao || !retiradasPendentes.size) return;
    pararContagemRetiradas();
    const mensagem = obter(".status-chao-inventario");
    if (marcacoesPendentes.size) {
      await enviarMarcacoes();
      if (marcacoesPendentes.size) {
        mensagem.textContent += " As retiradas continuam pendentes.";
        return;
      }
    }
    ocupacaoChao = true;
    versaoChao += 1;
    versaoLeitura += 1;
    conteudo.inert = modelo.inert = colunaGrade.inert = true;
    obter(".fechar-inventario").disabled = true;
    atualizarContagem();
    atualizarContagemRetiradas();
    renderizarChao();
    mensagem.textContent = "Recolhendo itens...";
    try {
      const personagem = identidadeChao();
      if (!personagem || personagem.id !== personagemRetiradas) throw new Error("O personagem mudou; cancele as retiradas pendentes.");
      let simulado = structuredClone(dados);
      const candidatos = [];
      const falhas = [];
      let recolhidos = 0;
      for (const [id, destino] of retiradasPendentes) {
        const entrada = itensChao.find((item) => item.id === id);
        const nome = entrada?.item.nome || id;
        try {
          if (!entrada) throw new Error("não está mais no chão");
          const pessoas = chaoFicha.marcacoes(entrada);
          if (entrada.retirado && entrada.reservado?.id !== personagem.id) throw new Error("já foi retirado");
          if (!pessoas.some((pessoa) => pessoa.id === personagem.id)) throw new Error("não está marcado para este personagem");
          if (!entrada.retirado && pessoas.length > 1 && !entrada.reservado) throw new Error("aguarda decisão do mestre");
          if (entrada.reservado && entrada.reservado.id !== personagem.id) throw new Error("foi destinado a outro personagem");
          simulado = inventarioFicha.receberDoChao(simulado, entrada, destino);
          candidatos.push({ id, destino, nome });
        } catch (erro) {
          falhas.push(`${nome}: ${erro.message}`);
        }
      }
      if (candidatos.length) {
        const resultado = await motorChao.retirarLote(candidatos.map((entrada) => entrada.id), personagem);
        itensChao = resultado.dados.itens;
        const recusados = new Map(resultado.recusados.map(({ id, motivo }) => [id, motivo]));
        let novos = dados;
        for (const candidato of candidatos) {
          if (recusados.has(candidato.id)) {
            falhas.push(`${candidato.nome}: ${recusados.get(candidato.id)}`);
            continue;
          }
          const retirada = itensChao.find((item) => item.id === candidato.id);
          novos = inventarioFicha.receberDoChao(novos, retirada, candidato.destino);
          recolhidos++;
        }
        dados = novos;
        renderizar();
        aoAlterar();
        retiradasPendentes.clear();
        personagemRetiradas = null;
        if (!await salvarAgora()) throw new Error("Itens reservados no GitHub, mas a ficha não pôde ser salva. Salve a ficha ou recupere os itens no chão.");
      } else {
        retiradasPendentes.clear();
        personagemRetiradas = null;
      }
      mensagem.textContent = `${recolhidos} item(ns) recolhido(s).${falhas.length ? ` Não recolhidos: ${falhas.join("; ")}.` : ""}`;
    } catch (erro) {
      mensagem.textContent = `Não foi possível concluir as retiradas: ${erro.message}${retiradasPendentes.size ? " As retiradas continuam pendentes." : ""}`;
    } finally {
      ocupacaoChao = false;
      conteudo.inert = modelo.inert = colunaGrade.inert = false;
      obter(".fechar-inventario").disabled = false;
      atualizarContagem();
      atualizarContagemRetiradas();
      renderizarChao();
    }
  }

  obter(".pegar-tudo-chao").addEventListener("click", () => {
    try {
      const personagem = identidadeChao();
      if (!personagem) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");
      enfileirarRetiradas(itensChao.filter((entrada) => {
        if (!filtroChao(entrada)) return false;
        const minha = marcacoesPendentes.has(entrada.id) ? marcacoesPendentes.get(entrada.id)
          : chaoFicha.marcacoes(entrada).some((pessoa) => pessoa.id === personagem.id);
        return minha && (!entrada.retirado || (entrada.reservado?.id === personagem.id
          && !(dados.recebimentosChao || []).includes(entrada.id)));
      }), obter(".destino-pegar-chao").value);
    } catch (erro) {
      obter(".status-chao-inventario").textContent = erro.message;
    }
  });
  obter(".enviar-retiradas").addEventListener("click", enviarRetiradas);
  obter(".descartar-retiradas").addEventListener("click", () => {
    if (ocupacaoChao) return;
    retiradasPendentes.clear();
    personagemRetiradas = null;
    pararContagemRetiradas();
    renderizarChao();
    obter(".status-chao-inventario").textContent = "Retiradas pendentes canceladas.";
  });

  function atualizarContagem() {
    const pendentes = marcacoesPendentes.size;
    obter(".enviar-marcacoes").disabled = !pendentes || ocupacaoChao;
    obter(".descartar-marcacoes").disabled = !pendentes || ocupacaoChao;
    obter(".contagem-marcacoes").textContent = !pendentes ? ""
      : prazoMarcacoes ? `${pendentes} alteração(ões) pendente(s) · envio em ${Math.max(0, Math.ceil((prazoMarcacoes - Date.now()) / 1000))} s.`
        : `${pendentes} alteração(ões) pendente(s); use o botão para tentar enviar.`;
  }

  function pararContagem() {
    clearInterval(temporizadorMarcacoes);
    temporizadorMarcacoes = null;
    prazoMarcacoes = 0;
    atualizarContagem();
  }

  function selecionarNoChao(entrada, marcar) {
    if (ocupacaoChao) return;
    try {
      const personagem = identidadeChao();
      if (!personagem || !personagem.nome.trim()) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");
      if (personagemMarcacoes && personagemMarcacoes !== personagem.id) {
        throw new Error("O personagem mudou; descarte as alterações pendentes antes de continuar.");
      }
      const original = chaoFicha.marcacoes(entrada).some((pessoa) => pessoa.id === personagem.id);
      if (original === marcar) marcacoesPendentes.delete(entrada.id);
      else marcacoesPendentes.set(entrada.id, marcar);
      personagemMarcacoes = marcacoesPendentes.size ? personagem.id : null;
      pararContagem();
      renderizarChao();
      if (!marcacoesPendentes.size) return;
      prazoMarcacoes = Date.now() + 15000;
      atualizarContagem();
      const disponiveis = itensChao.filter((item) => !item.retirado && filtroChao(item));
      if (marcar && disponiveis.length && disponiveis.every((item) =>
        marcacoesPendentes.has(item.id) ? marcacoesPendentes.get(item.id)
          : chaoFicha.marcacoes(item).some((pessoa) => pessoa.id === personagem.id))) {
        enviarMarcacoes();
        return;
      }
      temporizadorMarcacoes = setInterval(() => {
        atualizarContagem();
        if (Date.now() >= prazoMarcacoes) enviarMarcacoes();
      }, 250);
    } catch (erro) {
      obter(".status-chao-inventario").textContent = erro.message;
    }
  }

  async function prepararRetrato(personagem) {
    let aviso = "";
    if (!personagem.retrato && origemChao()) {
      try {
        const origem = origemChao();
        const ficha = await repositorioFichas.ler(origem.pasta, origem.arquivo, () => { }, { exigirAtual: true });
        const retrato = retratoFicha.caminhoAtual(ficha.retrato);
        if (/^imagens\/(?:personagens|npcs)\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato)) personagem.retrato = retrato;
      } catch (erro) {
        aviso = ` Não foi possível consultar o retrato publicado; foi usado um ícone: ${erro.message}`;
      }
    }
    if (personagem.retrato) {
      try {
        const url = `https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/${personagem.retrato.split("/").map(encodeURIComponent).join("/")}`;
        const resposta = await fetch(url, { method: "HEAD", cache: "no-store" });
        if (!resposta.ok || resposta.headers.get("X-LancerLore-Offline") === "1") {
          delete personagem.retrato;
          aviso = " Retrato público não encontrado; foi usado um ícone.";
        }
      } catch (erro) {
        delete personagem.retrato;
        aviso = ` Não foi possível verificar o retrato público; foi usado um ícone: ${erro.message}`;
      }
    }
    return aviso;
  }

  async function enviarMarcacoes() {
    if (ocupacaoChao || !marcacoesPendentes.size) return;
    pararContagem();
    ocupacaoChao = true;
    versaoChao += 1;
    atualizarContagem();
    atualizarContagemRetiradas();
    renderizarChao();
    const mensagem = obter(".status-chao-inventario");
    mensagem.textContent = "Enviando marcações...";
    try {
      const personagem = identidadeChao();
      if (!personagem || !personagem.nome.trim()) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");
      if (personagem.id !== personagemMarcacoes) throw new Error("O personagem mudou; descarte as alterações pendentes.");
      const escolhas = [...marcacoesPendentes].map(([id, marcar]) => ({ id, marcar }));
      const aviso = escolhas.some((escolha) => escolha.marcar) ? await prepararRetrato(personagem) : "";
      const resultado = await motorChao.reservarLote(personagem, escolhas);
      itensChao = resultado.itens;
      marcacoesPendentes.clear();
      personagemMarcacoes = null;
      mensagem.textContent = `Marcações publicadas no GitHub.${aviso}`;
    } catch (erro) {
      mensagem.textContent = `Não foi possível enviar as marcações: ${erro.message} As alterações continuam pendentes.`;
    } finally {
      ocupacaoChao = false;
      atualizarContagem();
      atualizarContagemRetiradas();
      renderizarChao();
    }
  }

  obter(".enviar-marcacoes").addEventListener("click", enviarMarcacoes);
  obter(".descartar-marcacoes").addEventListener("click", () => {
    marcacoesPendentes.clear();
    personagemMarcacoes = null;
    pararContagem();
    renderizarChao();
    obter(".status-chao-inventario").textContent = "Alterações pendentes descartadas.";
  });
  window.addEventListener("beforeunload", (evento) => {
    if (marcacoesPendentes.size || retiradasPendentes.size || ocupacaoChao) {
      evento.preventDefault();
      evento.returnValue = "";
    }
  });

  const dialogoDetalhesChao = obter(".dialogo-detalhes-chao");
  obter(".fechar-detalhes-chao").addEventListener("click", () => dialogoDetalhesChao.close());

  function abrirDetalhesItemChao(entrada) {
    const corpo = obter(".corpo-detalhes-chao");
    const tipoCatalogo = entrada.tipo === "arma" ? "armas"
      : entrada.tipo === "armadura" ? "armaduras"
        : entrada.tipo === "mochila" ? "mochilas"
          : entrada.tipo === "rig" ? "rigs" : entrada.tipo === "pergaminho" ? "rituais" : "itens";
    const itemPrevia = entrada.tipo === "pergaminho" ? entrada.item.ritual : entrada.item;

    corpo.replaceChildren();
    const comparacao = document.createElement("div");
    comparacao.className = "comparacao-equipamento-chao";
    const painelChao = document.createElement("section");
    const tituloChao = document.createElement("h3");
    tituloChao.textContent = "No chão";
    const detalhesChao = document.createElement("div");
    renderizarPreviaCatalogo(detalhesChao, tipoCatalogo, itemPrevia);
    painelChao.append(tituloChao, detalhesChao);
    comparacao.append(painelChao);

    if (["arma", "armadura", "mochila", "rig"].includes(entrada.tipo)) {
      const painelAtual = document.createElement("section");
      const tituloAtual = document.createElement("h3");
      tituloAtual.textContent = entrada.tipo === "arma" ? "Armas da ficha" : "Equipamento atual";
      painelAtual.append(tituloAtual);
      const ativos = equipamentos.coletar();
      const atuais = [];
      if (entrada.tipo === "arma") {
        atuais.push(...ativos.armas.map((item) => ["armas", item]));
      } else if (entrada.tipo === "armadura") {
        const slot = equipamentosFicha.slotArmadura(entrada.item);
        const indice = equipamentosFicha.selecaoArmadurasLegada(ativos)[slot];
        if (indice !== null) atuais.push(["armaduras", ativos.armaduras[indice]]);
        if (slot === "tronco" && dados.rig?.equipado && dados.rig.armaduraEmbutida) atuais.push(["rigs", dados.rig]);
      } else {
        if (dados[entrada.tipo]?.equipado) atuais.push([tipoCatalogo, dados[entrada.tipo]]);
        if (entrada.tipo === "rig" && entrada.item.armaduraEmbutida) {
          const indice = equipamentosFicha.selecaoArmadurasLegada(ativos).tronco;
          if (indice !== null) atuais.push(["armaduras", ativos.armaduras[indice]]);
        }
      }
      if (!atuais.length) {
        const vazio = document.createElement("p");
        vazio.textContent = "Nenhum equipamento correspondente na ficha.";
        painelAtual.append(vazio);
      }
      for (const [tipo, item] of atuais) {
        const detalhes = document.createElement("div");
        renderizarPreviaCatalogo(detalhes, tipo, item);
        painelAtual.append(detalhes);
      }
      comparacao.append(painelAtual);
    }
    corpo.append(comparacao);
    corpo.hidden = false;

    // Se for uma mochila ou colete no chão, exibe os itens dentro e permite transferir!
    if (["mochila", "rig"].includes(entrada.tipo)) {
      const titulo = document.createElement("h4");
      titulo.textContent = "Itens dentro deste contêiner no chão";
      painelChao.append(titulo);

      const itensInternos = Array.isArray(entrada.item.itens) ? entrada.item.itens : [];
      const listaInterna = document.createElement("ul");

      if (!itensInternos.length) {
        const vazio = document.createElement("p");
        vazio.textContent = "Este contêiner está vazio.";
        painelChao.append(vazio);
      } else {
        itensInternos.forEach((subEntrada, idx) => {
          const li = document.createElement("li");
          li.textContent = `${subEntrada.item.nome} (×${subEntrada.quantidade}) `;

          // Botão para pegar o item de dentro da mochila do chão para a mochila do jogador
          if (dados[tipoAtual]?.equipado) {
            const btnPegar = document.createElement("button");
            btnPegar.type = "button";
            btnPegar.textContent = `Pegar para ${tipoAtual === "rig" ? "colete" : tipoAtual === "bolsos" ? "bolsos" : "mochila"}`;
            btnPegar.addEventListener("click", async () => {
              try {
                const itemMover = { ...structuredClone(subEntrada), x: 0, y: 0 };
                Object.assign(itemMover, inventarioFicha.primeiraPosicao(dados[tipoAtual], itemMover, [false, true]));
                const novoContainerJogador = inventarioFicha.adicionar(dados[tipoAtual], tipoAtual, itemMover);
                const restantesChao = itensInternos.filter((_, i) => i !== idx);
                const res = await motorChao.atualizarContainerChao(entrada.id, restantesChao);
                itensChao = res.itens;
                alterar(novoContainerJogador, tipoAtual);
                await salvarAgora();
                dialogoDetalhesChao.close();
                renderizarChao();
              } catch (erro) {
                alert(erro.message);
              }
            });
            li.append(btnPegar);
          }
          listaInterna.append(li);
        });
        painelChao.append(listaInterna);
      }

      // Seção para depositar um item do jogador dentro da mochila/rig que está no chão
      const meuContainer = dados[tipoAtual];
      if (meuContainer?.itens.length) {
        const subtituloEnvio = document.createElement("h4");
        subtituloEnvio.textContent = `Colocar item ${tipoAtual === "rig" ? "do colete" : tipoAtual === "bolsos" ? "dos bolsos" : "da mochila"} dentro deste contêiner`;
        const seletorEnvio = document.createElement("select");
        meuContainer.itens.forEach((it, idx) => seletorEnvio.add(new Option(`${it.item.nome} (×${it.quantidade})`, String(idx))));
        const btnEnviar = document.createElement("button");
        btnEnviar.type = "button";
        btnEnviar.textContent = "Transferir para o contêiner do chão";
        btnEnviar.addEventListener("click", async () => {
          try {
            const idx = Number(seletorEnvio.value);
            const itemTransferir = structuredClone(meuContainer.itens[idx]);
            const alvoSimulado = { ...entrada.item, equipado: false, itens: structuredClone(itensInternos) };
            Object.assign(itemTransferir, inventarioFicha.primeiraPosicao(alvoSimulado, itemTransferir, [false, true]));
            const alvoAtualizado = inventarioFicha.adicionar(alvoSimulado, entrada.tipo, itemTransferir);
            const res = await motorChao.atualizarContainerChao(entrada.id, alvoAtualizado.itens);
            itensChao = res.itens;
            const meusRestantes = meuContainer.itens.filter((_, i) => i !== idx);
            selecionado = null;
            alterar({ ...meuContainer, itens: meusRestantes }, tipoAtual);
            await salvarAgora();
            dialogoDetalhesChao.close();
            renderizarChao();
          } catch (erro) {
            alert(erro.message);
          }
        });
        painelChao.append(subtituloEnvio, seletorEnvio, btnEnviar);
      }
    }

    simbolosPopups.sortear(dialogoDetalhesChao);
    dialogoDetalhesChao.showModal();
  }

  function renderizarChao() {
    const lista = obter(".lista-chao");
    let personagem;
    let erroIdentidade = "";
    try {
      personagem = identidadeChao();
    } catch (erro) {
      erroIdentidade = `Não foi possível identificar o personagem: ${erro.message}`;
      obter(".status-chao-inventario").textContent = erroIdentidade;
    }
    lista.replaceChildren();
    aoVerChao(itensChao);
    const visiveis = itensChao.filter((entrada) => filtroChao(entrada) && inventarioFicha.visivelNoChao(dados, entrada, personagem));
    visiveis.forEach((entrada) => {
      const linha = document.createElement("li");
      linha.className = "item-chao";
      const confirmadas = chaoFicha.marcacoes(entrada);
      const minhaConfirmada = Boolean(personagem && confirmadas.some((pessoa) => pessoa.id === personagem.id));
      const pendente = marcacoesPendentes.get(entrada.id);
      const minha = pendente === undefined ? minhaConfirmada : pendente;
      const pessoas = pendente === undefined || !personagem ? confirmadas
        : pendente ? [...confirmadas.filter((pessoa) => pessoa.id !== personagem.id), personagem]
          : confirmadas.filter((pessoa) => pessoa.id !== personagem.id);
      const recebido = (dados.recebimentosChao || []).includes(entrada.id);
      linha.classList.toggle("item-chao-marcado", pessoas.length > 0);
      if (pendente !== undefined) {
        linha.dataset.pendente = "true";
      }
      if (retiradasPendentes.has(entrada.id)) {
        const aviso = document.createElement("p");
        aviso.className = "aviso-item-chao";
        aviso.textContent = `Retirada pendente para ${retiradasPendentes.get(entrada.id) === "rig" ? "o colete" : "a mochila"}.`;
        linha.append(aviso);
      }
      const figura = document.createElement("div");
      figura.className = "figura-item-chao";
      figura.setAttribute("aria-label", entrada.item.nome);
      figura.title = entrada.item.nome;
      if (entrada.item.imagem) {
        const imagem = document.createElement("img");
        imagem.src = entrada.item.imagem;
        imagem.alt = entrada.item.nome;
        imagem.addEventListener("error", () => { figura.textContent = `Imagem indisponível — ${entrada.item.nome}`; });
        figura.append(imagem);
      } else {
        figura.textContent = `Sem imagem — ${entrada.item.nome}`;
      }
      const resumo = document.createElement("div");
      resumo.className = "resumo-item-chao";
      const nomeItem = document.createElement("strong");
      nomeItem.textContent = `${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
      const infoItem = document.createElement("span");
      const peso = Number(entrada.item.peso);
      infoItem.textContent = Number.isFinite(peso) && peso > 0 ? `${peso.toLocaleString("pt-BR")} kg` : "";
      const descricaoItem = document.createElement("p");
      descricaoItem.className = "descricao-item-chao";
      descricaoItem.textContent = entrada.item.descricao || "";
      resumo.append(nomeItem, descricaoItem, infoItem);
      linha.append(figura, resumo);
      linha.classList.toggle("item-chao-escolhido", Boolean(minha));

      figura.style.cursor = "pointer";
      figura.addEventListener("click", () => abrirDetalhesItemChao(entrada));

      if (pendente !== undefined) {
        const aviso = document.createElement("p");
        aviso.className = "aviso-item-chao";
        aviso.textContent = pendente ? "Marcação pendente de envio." : "Desmarcação pendente de envio.";
        linha.append(aviso);
      }
      if (pessoas.length) {
        const avatares = document.createElement("div");
        avatares.className = "marcacoes-item-chao";
        for (const pessoa of pessoas) {
          const avatar = document.createElement("span");
          avatar.className = "avatar-chao";
          avatar.title = pessoa.nome;
          avatar.setAttribute("aria-label", `Marcado por ${pessoa.nome}`);
          if (pessoa.retrato) {
            const imagem = document.createElement("img");
            imagem.alt = "";
            imagem.src = `https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/${pessoa.retrato.split("/").map(encodeURIComponent).join("/")}`;
            imagem.addEventListener("error", () => { avatar.textContent = "●"; });
            avatar.append(imagem);
          } else avatar.textContent = "●";
          avatares.append(avatar);
        }
        linha.append(avatares);
      }
      if (entrada.retirado || pessoas.length > 1) {
        const aviso = document.createElement("p");
        aviso.className = "aviso-item-chao";
        aviso.textContent = entrada.retirado ? `Retirado por ${entrada.reservado.nome}`
          : entrada.reservado ? `O mestre escolheu ${entrada.reservado.nome}.`
            : "Item disputado: aguarde a decisão do mestre.";
        linha.append(aviso);
      }
      if (!entrada.retirado && !minha) {
        const marcar = document.createElement("button");
        marcar.type = "button";
        marcar.textContent = "Marcar para mim";
        marcar.disabled = ocupacaoChao;
        marcar.addEventListener("click", () => selecionarNoChao(entrada, true));
        linha.append(marcar);
      } else if (minha && !entrada.retirado) {
        const desmarcar = document.createElement("button");

        desmarcar.type = "button";
        desmarcar.textContent = "Desmarcar";
        desmarcar.disabled = ocupacaoChao;
        desmarcar.addEventListener("click", () => selecionarNoChao(entrada, false));

        linha.append(desmarcar);

        const opcoes = document.createElement("details");
        opcoes.className = "opcoes-item-chao";
        const rotuloOpcoes = document.createElement("summary");
        rotuloOpcoes.textContent = "Outros destinos e equipar";
        opcoes.append(rotuloOpcoes);

        const bloqueadoDisputa = ocupacaoChao || retiradasPendentes.has(entrada.id) || pendente === false
          || (pessoas.length > 1 && (!entrada.reservado || entrada.reservado.id !== personagem.id));

        const pegarBolsos = document.createElement("button");
        pegarBolsos.type = "button";
        pegarBolsos.textContent = "Colocar nos bolsos";
        pegarBolsos.disabled = bloqueadoDisputa;
        pegarBolsos.addEventListener("click", () => enfileirarRetiradas([entrada], "bolsos"));
        opcoes.append(pegarBolsos);

        // Botão explícito para Mochila (sempre aparece se o personagem tiver mochila equipada)
        if (dados.mochila?.equipado) {
          const pegarMochila = document.createElement("button");
          pegarMochila.type = "button";
          pegarMochila.textContent = "Colocar na mochila";
          pegarMochila.disabled = bloqueadoDisputa;
          pegarMochila.addEventListener("click", () => {
            enfileirarRetiradas([entrada], "mochila");
          });
          opcoes.append(pegarMochila);
        }

        // Botão explícito para Colete (aparece se tiver colete e o item couber na regra do colete)
        if (dados.rig?.equipado && inventarioFicha.permitido("rig", { tipo: entrada.tipo || "item", item: entrada.item })) {
          const pegarColete = document.createElement("button");
          pegarColete.type = "button";
          pegarColete.textContent = "Colocar no colete";
          pegarColete.disabled = bloqueadoDisputa;
          pegarColete.addEventListener("click", () => {
            enfileirarRetiradas([entrada], "rig");
          });
          opcoes.append(pegarColete);
        }

        // Botão de Equipar ou Trocar Mochila/Rig do chão
        if (["mochila", "rig"].includes(entrada.tipo)) {
          const jaPossui = Boolean(dados[entrada.tipo]);
          const equipar = document.createElement("button");
          equipar.type = "button";
          const rotuloCont = entrada.tipo === "rig" ? "colete" : "mochila";
          equipar.textContent = jaPossui ? `Trocar ${rotuloCont} (larga atual no chão)` : `Equipar ${rotuloCont}`;
          equipar.disabled = bloqueadoDisputa || !minhaConfirmada || pendente !== undefined;
          equipar.addEventListener("click", () => agirNoChao(entrada, "equipar"));
          opcoes.append(equipar);
        }

        // Botão de Equipar ou Trocar Armadura do chão
        if (entrada.tipo === "armadura") {
          const slot = equipamentosFicha.slotArmadura(entrada.item);
          const selecao = equipamentosFicha.selecaoArmadurasLegada(equipamentos.coletar());
          const jaPossui = selecao[slot] !== null;
          const nomeSlot = { cabeca: "cabeça", tronco: "tronco", pernas: "pernas" }[slot] || slot;

          const equiparArmadura = document.createElement("button");
          equiparArmadura.type = "button";
          equiparArmadura.textContent = jaPossui
            ? `Trocar armadura (${nomeSlot} — larga atual no chão)`
            : `Equipar armadura (${nomeSlot})`;
          equiparArmadura.disabled = bloqueadoDisputa || !minhaConfirmada || pendente !== undefined;
          equiparArmadura.addEventListener("click", () => agirNoChao(entrada, "equiparEquipamento"));
          opcoes.append(equiparArmadura);
        }

        // Botão de Equipar Arma do chão
        if (entrada.tipo === "arma") {
          const equiparArma = document.createElement("button");
          equiparArma.type = "button";
          equiparArma.textContent = "Equipar arma";
          equiparArma.disabled = bloqueadoDisputa || !minhaConfirmada || pendente !== undefined;
          equiparArma.addEventListener("click", () => agirNoChao(entrada, "equiparEquipamento"));
          opcoes.append(equiparArma);
        }
        linha.append(opcoes);

        if (!bloqueadoDisputa && minhaConfirmada && dados[tipoAtual]) {
          figura.classList.add("arrastavel-chao");
          if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
            figura.draggable = true;
            figura.addEventListener("dragstart", (evento) => {
              arrastandoChao = entrada;
              evento.dataTransfer.effectAllowed = "move";
              evento.dataTransfer.setData("text/plain", entrada.id);
            });
            figura.addEventListener("dragend", () => { arrastandoChao = null; limparPrevia(); });
          }
          habilitarArrasteToque(figura, entrada);
        }

      } else if (minha && entrada.retirado && entrada.reservado.id === personagem.id && !recebido) {
        const recuperar = document.createElement("button");
        recuperar.type = "button";
        recuperar.textContent = `Recuperar item ${tipoAtual === "rig" ? "no colete" : tipoAtual === "bolsos" ? "nos bolsos" : "na mochila"}`;
        recuperar.disabled = ocupacaoChao;
        recuperar.addEventListener("click", () => agirNoChao(entrada, "pegar"));
        linha.append(recuperar);
        const descartar = document.createElement("button");
        descartar.type = "button";
        descartar.textContent = "Descartar recuperação";
        descartar.title = "Devolve o item ao chão sem guardá-lo na ficha.";
        descartar.disabled = ocupacaoChao;
        descartar.addEventListener("click", () => agirNoChao(entrada, "descartar"));
        linha.append(descartar);
        if (["mochila", "rig"].includes(entrada.tipo) && !dados[entrada.tipo]) {
          const jaPossui = Boolean(dados[entrada.tipo]);
          const equipar = document.createElement("button");
          equipar.type = "button";
          const rotuloCont = entrada.tipo === "rig" ? "colete" : "mochila";
          equipar.textContent = jaPossui ? `Recuperar e trocar ${rotuloCont}` : "Recuperar e equipar";
          equipar.disabled = ocupacaoChao;
          equipar.addEventListener("click", () => agirNoChao(entrada, "equipar"));
          linha.append(equipar);
        }
      }
      lista.append(linha);
    });
    const marcados = visiveis.filter((entrada) => {
      const pendente = marcacoesPendentes.get(entrada.id);
      const minha = pendente === undefined ? Boolean(personagem && chaoFicha.marcacoes(entrada).some((pessoa) => pessoa.id === personagem.id)) : pendente;
      return minha && !entrada.retirado;
    }).length;
    obter(".pegar-tudo-chao").textContent = `Pegar marcados (${marcados})`;
    obter(".aba-chao").textContent = visiveis.length ? `Chão (${visiveis.length})` : "Chão";
    const destino = obter(".destino-pegar-chao");
    destino.querySelector('[value="mochila"]').disabled = !dados.mochila?.equipado;
    destino.querySelector('[value="rig"]').disabled = !dados.rig?.equipado;
    if (destino.selectedOptions[0]?.disabled) destino.value = "bolsos";
    return erroIdentidade;
  }

  async function atualizarChao() {
    if (ocupacaoChao || !dialogo.open) return;
    const leitura = ++versaoChao;
    const tipo = tipoAtual;
    ultimaConsultaChao = Date.now();
    try {
      const resultado = await motorChao.ler();
      if (leitura !== versaoChao || !dialogo.open || tipoAtual !== tipo) return;
      itensChao = resultado.dados.itens;
      const erroIdentidade = renderizarChao();
      obter(".status-chao-inventario").textContent = erroIdentidade || (obter(".lista-chao").children.length ? "" : "Não há itens no chão.");
    } catch (erro) {
      if (leitura === versaoChao && dialogo.open) obter(".status-chao-inventario").textContent = `Não foi possível atualizar o chão: ${erro.message}`;
    }
  }

  async function agirNoChao(entrada, acao, posicaoEscolhida = null) {
    if (ocupacaoChao) return;
    const mensagem = obter(".status-chao-inventario");
    ocupacaoChao = true;
    versaoChao += 1;
    versaoLeitura += 1;
    conteudo.inert = modelo.inert = colunaGrade.inert = true;
    obter(".fechar-inventario").disabled = true;
    atualizarContagem();
    atualizarContagemRetiradas();
    renderizarChao();
    try {
      const personagem = identidadeChao();
      if (!personagem || !personagem.nome.trim()) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");

      if (acao === "equipar") {
        const tipoConteiner = entrada.tipo;
        const antigo = dados[tipoConteiner];

        const dadosLimpos = {
          ...dados,
          recebimentosChao: (dados.recebimentosChao || []).filter((id) => id !== entrada.id)
        };

        // 1. Valida compatibilidade antes de mexer no GitHub
        inventarioFicha.equiparDoChao(dadosLimpos, entrada, equipamentos.coletar(), true);

        // 2. Retira o novo contêiner do chão no GitHub
        const resultado = await motorChao.retirar(entrada.id, personagem);
        const retirada = resultado.itens.find((item) => item.id === entrada.id);
        itensChao = resultado.itens;

        // 3. Se já havia uma mochila/colete equipado, coloca no chão
        if (antigo) {
          const pacoteAntigo = inventarioFicha.prepararParaChao(tipoConteiner, antigo);
          const resChaoAntigo = await motorChao.soltarItemJogador(pacoteAntigo);
          itensChao = resChaoAntigo.itens;
        }

        // 4. Equipa na ficha, atualiza os campos de "Configurar mochila/colete" e salva
        const novos = inventarioFicha.equiparDoChao(dadosLimpos, retirada, equipamentos.coletar(), true);
        if (tipoConteiner === "rig") aplicarColete(novos.rig);
        dados = novos;
        versaoLeitura += 1;
        atualizarModelo();
        renderizar();
        aoAlterar();

      } else if (acao === "pegar") {
        inventarioFicha.receberDoChao(dados, entrada, tipoAtual, posicaoEscolhida);
        const resultado = await motorChao.retirar(entrada.id, personagem);
        const retirada = resultado.itens.find((item) => item.id === entrada.id);
        itensChao = resultado.itens;

        dados = inventarioFicha.receberDoChao(dados, retirada, tipoAtual, posicaoEscolhida);
        versaoLeitura += 1;
        renderizar();
        aoAlterar();

        if (!await salvarAgora()) {
          throw new Error("O item foi reservado no GitHub, mas a ficha não pôde ser salva. Tente salvar ou recuperar o item.");
        }
        mensagem.textContent = `Item guardado ${tipoAtual === "rig" ? "no colete" : tipoAtual === "bolsos" ? "nos bolsos" : "na mochila"}.`;
      } else if (acao === "descartar") {
        const resultado = await motorChao.descartarRetirada(entrada.id, personagem);
        itensChao = resultado.itens;
        mensagem.textContent = "Recuperação descartada: o item voltou ao chão.";
      } else if (acao === "equiparEquipamento") {
        const dadosLimpos = {
          ...dados,
          recebimentosChao: (dados.recebimentosChao || []).filter((id) => id !== entrada.id)
        };

        // 1. Valida compatibilidade (ex.: conflito de colete no tronco) antes de mexer no GitHub
        const simulacao = inventarioFicha.equiparEquipamentoDoChao(
          dadosLimpos, entrada, equipamentos.coletar(), defesa.value, true
        );

        // 2. Retira o novo equipamento do chão no GitHub
        const resultado = await motorChao.retirar(entrada.id, personagem);
        const retirada = resultado.itens.find((item) => item.id === entrada.id);
        itensChao = resultado.itens;

        // 3. Se havia uma armadura antiga no mesmo slot, coloca ela no chão
        if (simulacao.pecaAntiga) {
          const pacoteAntigo = inventarioFicha.prepararParaChao("armadura", simulacao.pecaAntiga);
          const resChaoAntigo = await motorChao.soltarItemJogador(pacoteAntigo);
          itensChao = resChaoAntigo.itens;
        }

        // 4. Aplica o equipamento, atualiza a defesa/RD e sincroniza a ficha
        const aplicado = inventarioFicha.equiparEquipamentoDoChao(
          dadosLimpos, retirada, equipamentos.coletar(), defesa.value, true
        );
        aplicarTransferencia(aplicado);
        await salvarAgora();
        mensagem.textContent = `${retirada.item.nome} equipado(a).`;
      }
    } catch (erro) {
      mensagem.textContent = `Não foi possível concluir a operação: ${erro.message}`;
    } finally {
      ocupacaoChao = false;
      conteudo.inert = modelo.inert = colunaGrade.inert = false;
      obter(".fechar-inventario").disabled = false;
      atualizarContagem();
      atualizarContagemRetiradas();
      renderizarChao();
      if (dialogo.open) {
        const texto = mensagem.textContent;
        await atualizarChao();
        if (texto) mensagem.textContent = texto;
      }
    }
  }
  
  obter(".atualizar-chao").addEventListener("click", atualizarChao);

  function atualizarModelo() {
    const mochila = dados[tipoAtual];
    obter(".mochila-nome").value = mochila ? mochila.nome : "";
    obter(".mochila-descricao").value = mochila ? mochila.descricao : "";
    obter(".mochila-peso").value = mochila ? mochila.peso : 1;
    obter(".mochila-colunas").value = mochila ? mochila.colunas : 4;
    obter(".mochila-linhas").value = mochila ? mochila.linhas : 4;
    obter(".controle-armadura-colete").hidden = tipoAtual !== "rig";
    obter(".controle-reducao-colete").hidden = tipoAtual !== "rig";
    obter(".controle-categoria-colete").hidden = tipoAtual !== "rig";
    obter(".controle-bonus-colete").hidden = tipoAtual !== "rig";
    obter(".colete-armadura").checked = mochila ? Boolean(mochila.armaduraEmbutida) : true;
    obter(".colete-reducao").value = mochila && tipoAtual === "rig" ? mochila.reducaoDano : 0;
    obter(".colete-categoria").value = mochila?.categoriaPeso || "normal";
    obter(".colete-bonus").value = mochila?.bonusPericias || 0;
    obter(".mochila-imagem").value = "";
    modelo.open = !mochila;
  }

  function marcarPenalidades() {
    const ativos = equipamentos.coletar();
    document.querySelectorAll(".dado-valor[data-nome]").forEach((dado) => {
      const passos = (20 - inventarioFicha.dadoComPenalidade(20, dado.dataset.nome, dados, ativos)) / 2;
      const caracteristica = dado.closest(".pericia, .atributo");
      if (!caracteristica) return;
      caracteristica.classList.toggle("penalidade-carga-destacada", passos > 0);
      if (passos > 0) caracteristica.style.setProperty("--tom-penalidade", String(Math.max(0, 40 - (passos - 1) * 5)));
      else caracteristica.style.removeProperty("--tom-penalidade");
    });
  }

  function renderizar() {
    const mochila = dados.mochila;
    const colete = dados.rig;
    const cargaEquipada = inventarioFicha.carga(dados, equipamentos.coletar());
    const penalidadesCarga = `Peso: -${cargaEquipada.passosPeso} passo(s) · Volume: -${cargaEquipada.passosVolume} passo(s)`;
    nomeEquipamentos.textContent = mochila ? mochila.nome : "Nenhuma mochila configurada";
    imagemEquipamentos.hidden = !mochila?.imagem;
    semImagem.hidden = Boolean(mochila?.imagem);
    definirImagem(imagemEquipamentos, mochila?.imagem);
    const resumoMochila = mochila && inventarioFicha.resumoContainer(mochila, "mochila");
    resumoEquipamentos.textContent = mochila
      ? `${resumoMochila.peso.toLocaleString("pt-BR")} kg · Espaço: ${resumoMochila.ocupadas}/${resumoMochila.capacidade} células · ${mochila.equipado ? "Equipada" : "Desequipada"} · Penalidades totais equipadas: ${penalidadesCarga}`
      : "";
    const imagemAtalhoMochila = mochila?.equipado && mochila.imagem ? mochila.imagem : null;
    atalhoMochila.firstElementChild.hidden = !imagemAtalhoMochila;
    atalhoMochila.lastElementChild.hidden = Boolean(imagemAtalhoMochila);
    definirImagem(atalhoMochila.firstElementChild, imagemAtalhoMochila);
    atalhoMochila.setAttribute("aria-label", mochila?.equipado ? "Abrir mochila" : "Abrir mochila e itens do chão");
    botaoImagemMochila.setAttribute("aria-label", mochila ? `Abrir ${mochila.nome}` : "Configurar mochila");
    nomeColete.textContent = colete ? colete.nome : "Nenhum colete configurado";
    imagemColete.hidden = !colete?.imagem;
    semImagemColete.hidden = Boolean(colete?.imagem);
    definirImagem(imagemColete, colete?.imagem);
    const resumoRig = colete && inventarioFicha.resumoContainer(colete, "rig");
    resumoColete.textContent = colete
      ? `${resumoRig.peso.toLocaleString("pt-BR")} kg · Espaço: ${resumoRig.ocupadas}/${resumoRig.capacidade} células · ${colete.equipado ? "Equipado" : "Desequipado"}${colete.armaduraEmbutida ? ` · Redução de Dano: ${colete.reducaoDano} · Armadura ${colete.categoriaPeso || "normal"}${colete.categoriaPeso === "leve" ? ` · Bônus de perícias: +${colete.bonusPericias || 0}` : colete.categoriaPeso === "pesada" ? " · Penalidade: -1 passo" : ""}` : ""} · Penalidades totais equipadas: ${penalidadesCarga}`
      : "";
    atalhoColete.hidden = !colete?.equipado || !colete.imagem;
    definirImagem(atalhoColete.firstElementChild, atalhoColete.hidden ? null : colete.imagem);
    botaoEquipamentosColete.textContent = colete ? `Abrir ${colete.nome}` : "Configurar colete tático";
    botaoEquipamentosColete.hidden = !colete;
    botaoImagemColete.setAttribute("aria-label", botaoEquipamentosColete.textContent);
    acessoRapido.replaceChildren();
    const acessoDialogo = obter(".acesso-rapido-dialogo");
    const botoesAcessoDialogo = obter(".botoes-acesso-rapido-dialogo");
    botoesAcessoDialogo.replaceChildren();
    if (colete?.equipado) {
      colete.itens.forEach((entrada, indice) => {
        const rotulo = `Usar ${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
        for (const destino of [acessoRapido, botoesAcessoDialogo]) {
          const botao = document.createElement("button");
          botao.type = "button";
          botao.textContent = rotulo;
          botao.addEventListener("click", () => usarItem("rig", indice));
          destino.append(botao);
        }
      });
    }
    acessoDialogo.hidden = tipoAtual !== "rig" || !botoesAcessoDialogo.children.length;
    marcarPenalidades();
    const atual = dados[tipoAtual];
    conteudo.hidden = colunaGrade.hidden = !atual;
    obter(".acoes-container-inventario").hidden = tipoAtual === "bolsos";
    if (!atual) return;
    obter(".mochila-descricao-exibida").textContent = atual.descricao;
    const carga = inventarioFicha.carga(dados, equipamentos.coletar());
    const resumoAtual = inventarioFicha.resumoContainer(atual, tipoAtual);
    const resumoCarga = obter(".resumo-carga");
    resumoCarga.replaceChildren(...[
      ["Espaço", `${resumoAtual.ocupadas}/${resumoAtual.capacidade} células`],
      ["Peso do contêiner e conteúdo", `${resumoAtual.peso.toLocaleString("pt-BR")} kg`],
      ["Peso equipado", `${carga.peso.toLocaleString("pt-BR")} kg (${carga.passosPeso} passo(s))`],
      ["Volume da mochila", `${carga.ocupadas} células (${carga.passosVolume} passo(s))`]
    ].map(([rotulo, valor]) => {
      const chip = document.createElement("span");
      chip.className = "chip-carga";
      const nome = document.createElement("small");
      nome.textContent = rotulo;
      chip.append(nome, valor);
      return chip;
    }));
    resumoCarga.classList.toggle("penalidade-ativa", carga.passosPeso > 0 || carga.passosVolume > 0);
    const nomeTipo = tipoAtual === "rig" ? "colete tático" : "mochila";
    obter(".alternar-mochila").textContent = `${atual.equipado ? "Desequipar" : "Equipar"} ${nomeTipo}`;
    colunaGrade.style.setProperty("--colunas-inventario", atual.colunas);
    grade.style.setProperty("--linhas-inventario", atual.linhas);
    grade.replaceChildren();
    for (let y = 0; y < atual.linhas; y++) {
      for (let x = 0; x < atual.colunas; x++) {
        const celula = document.createElement("button");
        celula.type = "button";
        celula.className = "celula-inventario";
        celula.style.gridColumn = String(x + 1);
        celula.style.gridRow = String(y + 1);
        celula.dataset.x = x;
        celula.dataset.y = y;
        celula.setAttribute("aria-label", `Posição ${x + 1}, ${y + 1}`);
        celula.addEventListener("click", () => moverSelecionado(x, y));
        grade.append(celula);
      }
    }
    atual.itens.forEach((entrada, indice) => {
      const dimensao = entrada.rotacao
        ? { largura: entrada.item.altura, altura: entrada.item.largura }
        : { largura: entrada.item.largura, altura: entrada.item.altura };
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "item-na-grade";
      botao.dataset.indice = indice;
      botao.draggable = true;
      botao.style.gridColumn = `${entrada.x + 1} / span ${dimensao.largura}`;
      botao.style.gridRow = `${entrada.y + 1} / span ${dimensao.altura}`;
      if (entrada.item.imagem) {
        const imagem = document.createElement("img");
        imagem.src = entrada.item.imagem;
        imagem.alt = "";
        botao.append(imagem);
      }
      const rotuloItem = document.createElement("span");
      rotuloItem.textContent = `${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
      botao.append(rotuloItem);
      botao.setAttribute("aria-label", rotuloItem.textContent);
      botao.setAttribute("aria-pressed", String(selecionado === indice));
      botao.addEventListener("click", () => {
        selecionado = indice;
        status.textContent = "";
        renderizar();
        grade.querySelector(`[data-indice="${indice}"]`).focus();
      });
      botao.addEventListener("dragstart", (evento) => {
        arrastando = indice;
        evento.dataTransfer.effectAllowed = "move";
        evento.dataTransfer.setData("text/plain", String(indice));
      });
      botao.addEventListener("dragend", () => { arrastando = null; limparPrevia(); });
      habilitarArrasteToqueItem(botao, indice);
      grade.append(botao);
    });
    const listaItens = obter(".lista-itens-inventario");
    listaItens.replaceChildren();
    atual.itens.forEach((item, indice) => {
      const linha = document.createElement("li");
      const botaoLinha = document.createElement("button");
      botaoLinha.type = "button";
      botaoLinha.className = "linha-item-inventario";
      botaoLinha.setAttribute("aria-pressed", String(selecionado === indice));
      const figura = document.createElement("span");
      figura.className = "figura-linha-inventario";
      if (item.item.imagem) {
        const imagem = document.createElement("img");
        imagem.src = item.item.imagem;
        imagem.alt = "";
        figura.append(imagem);
      }
      const texto = document.createElement("span");
      texto.className = "texto-linha-inventario";
      const nome = document.createElement("strong");
      nome.textContent = `${item.item.nome}${item.quantidade > 1 ? ` ×${item.quantidade}` : ""}`;
      const descricao = document.createElement("span");
      descricao.textContent = item.item.descricao || "";
      const peso = document.createElement("small");
      peso.textContent = `${(Number(item.item.peso) * item.quantidade).toLocaleString("pt-BR")} kg`;
      texto.append(nome, descricao, peso);
      botaoLinha.append(figura, texto);
      botaoLinha.addEventListener("click", () => {
        selecionado = selecionado === indice ? null : indice;
        status.textContent = "";
        renderizar();
      });
      linha.append(botaoLinha);
      if (selecionado === indice) linha.append(acoes);
      listaItens.append(linha);
    });
    if (!atual.itens.length) {
      const vazio = document.createElement("li");
      vazio.className = "lista-itens-vazia";
      vazio.textContent = "Nenhum item guardado aqui.";
      listaItens.append(vazio);
    }
    obter(".resumo-visao-inventario").textContent = `${resumoAtual.ocupadas}/${resumoAtual.capacidade} células · ${resumoAtual.peso.toLocaleString("pt-BR")} kg`;
    if (dialogo.classList.contains("ver-grade")) {
      colunaGrade.append(acoes);
    }
    const entrada = atual.itens[selecionado];
    acoes.hidden = !entrada;
    if (entrada) {
      obter(".nome-item-inventario").textContent = entrada.item.nome;
      obter(".detalhes-item-inventario").textContent = `${entrada.item.descricao || "Sem descrição."} Peso: ${entrada.item.peso} kg por unidade. Quantidade: ${entrada.quantidade}.`;
      const equipamento = entrada.tipo === "arma" || entrada.tipo === "armadura";
      const pergaminho = entrada.tipo === "pergaminho";
      const usarBotao = obter(".usar-item-inventario");
      usarBotao.hidden = !(entrada.tipo === "item" || (pergaminho && pergaminhos));
      usarBotao.textContent = pergaminho ? `Usar ritual (${inventarioFicha.custoUsarPergaminho(entrada.item.ritual)} PD)` : "Usar";
      obter(".analisar-pergaminho-inventario").hidden = !(pergaminho && pergaminhos?.rolarInspecionar);
      const aprender = obter(".aprender-pergaminho-inventario");
      aprender.hidden = !(pergaminho && pergaminhos);
      aprender.disabled = !atual.equipado;
      if (pergaminho) {
        aprender.textContent = `Aprender ritual (${inventarioFicha.custoAprenderAtual(entrada.item)} PD)`;
        obter(".detalhes-item-inventario").textContent += ` Ritual: ${entrada.item.ritual.nome}. Usar custa ${inventarioFicha.custoUsarPergaminho(entrada.item.ritual)} PD; aprender custa ${inventarioFicha.custoAprenderAtual(entrada.item)} PD.`;
      }
      obter(".equipar-item-inventario").hidden = !equipamento;
      obter(".equipar-item-inventario").disabled = !atual.equipado;
      obter(".usar-item-inventario").disabled = !atual.equipado;
      const transferir = obter(".transferir-item-inventario");
      const destinoMover = obter(".destino-mover-inventario");
      const nomesContainer = { mochila: "Mochila", rig: "Colete", bolsos: "Bolsos" };
      const destinos = ["mochila", "rig", "bolsos"].filter((tipo) => tipo !== tipoAtual && dados[tipo]?.equipado
        && (tipo !== "rig" || inventarioFicha.permitido("rig", entrada)));
      destinoMover.replaceChildren(...destinos.map((tipo) => {
        const opcao = document.createElement("option");
        const resumoDestino = inventarioFicha.resumoContainer(dados[tipo], tipo);
        opcao.value = tipo;
        opcao.textContent = `${nomesContainer[tipo]} (${resumoDestino.capacidade - resumoDestino.ocupadas} livres)`;
        return opcao;
      }));
      transferir.hidden = !atual.equipado || !destinos.length;
      obter(".mover-para-inventario").hidden = transferir.hidden;
      obter(".controle-dividir-inventario").hidden = entrada.quantidade < 2;
      obter(".dividir-item-inventario").hidden = entrada.quantidade < 2;
    }
  }

  function alterar(container, tipo = tipoAtual) {
    const novos = { ...dados, [tipo]: container };
    inventarioFicha.carga(novos, equipamentos.coletar());
    if (tipo === "rig") aplicarColete(container);
    versaoLeitura += 1;
    dados = novos;
    status.textContent = "";
    renderizar();
    aoAlterar();
  }

  function aplicarTransferencia(resultado) {
    defesa.value = resultado.defesa;
    equipamentos.carregar(resultado.equipamentos, resultado.inventario.rig);
    versaoLeitura += 1;
    dados = resultado.inventario;
    selecionado = null;
    status.textContent = "";
    renderizar();
    aoAlterar();
  }

  function guardarEquipamento(tipo, indice) {
    aplicarTransferencia(inventarioFicha.guardarEquipamento(dados, equipamentos.coletar(), defesa.value, tipo, indice));
  }

  obter(".equipar-item-inventario").addEventListener("click", () => {
    try {
      aplicarTransferencia(inventarioFicha.equiparDaMochila(dados, equipamentos.coletar(), defesa.value, selecionado, tipoAtual));
      status.textContent = "";
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  obter(".transferir-item-inventario").addEventListener("click", () => {
    try {
      const destino = obter(".destino-mover-inventario").value;
      dados = inventarioFicha.transferir(dados, tipoAtual, destino, selecionado);
      if (destino === "rig" || tipoAtual === "rig") aplicarColete(dados.rig);
      versaoLeitura += 1;
      selecionado = null;
      status.textContent = "";
      renderizar();
      aoAlterar();
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  function moverSelecionado(x, y) {
    if (selecionado === null) {
      status.textContent = "Selecione um item antes de escolher uma posição.";
      return;
    }
    try {
      alterar(inventarioFicha.mover(dados[tipoAtual], selecionado, x, y, dados[tipoAtual].itens[selecionado].rotacao, tipoAtual));
    } catch (erro) {
      status.textContent = erro.message;
    }
  }

  function limparPrevia() {
    grade.querySelectorAll(".posicao-valida, .posicao-invalida").forEach((celula) =>
      celula.classList.remove("posicao-valida", "posicao-invalida"));
  }

  function posicao(evento) {
    const retangulo = grade.getBoundingClientRect();
    const celula = grade.querySelector(".celula-inventario");
    const dimensoes = celula.getBoundingClientRect();
    return {
      x: Math.floor((evento.clientX - retangulo.left + grade.scrollLeft) / dimensoes.width),
      y: Math.floor((evento.clientY - retangulo.top + grade.scrollTop) / dimensoes.height)
    };
  }

  function previaDoChao(entrada, x, y) {
    let valida = true;
    try { inventarioFicha.receberDoChao(dados, entrada, tipoAtual, { x, y, rotacao: false }); }
    catch (erro) {
      if (!(erro instanceof Error)) throw erro;
      valida = false;
    }
    limparPrevia();
    const conteinerChao = ["mochila", "rig"].includes(entrada.tipo);
    const largura = entrada.item.largura || (conteinerChao ? 2 : 1);
    const altura = entrada.item.altura || (conteinerChao ? 2 : 1);
    grade.querySelectorAll(".celula-inventario").forEach((celula) => {
      const cx = Number(celula.dataset.x), cy = Number(celula.dataset.y);
      if (cx >= x && cx < x + largura && cy >= y && cy < y + altura) celula.classList.add(valida ? "posicao-valida" : "posicao-invalida");
    });
    return valida;
  }

  // Arrasto por toque: pressionar e segurar inicia o gesto sem impedir a rolagem normal da lista.
  function habilitarArrasteToque(figura, entrada) {
    let temporizador = null;
    let inicio = null;
    let fantasma = null;
    let ativo = false;
    const sobreGrade = (toque) => {
      const area = grade.getBoundingClientRect();
      return toque.clientX >= area.left && toque.clientX <= area.right && toque.clientY >= area.top && toque.clientY <= area.bottom
        ? posicao(toque) : null;
    };
    const encerrar = () => {
      clearTimeout(temporizador);
      temporizador = null;
      fantasma?.remove();
      fantasma = null;
      if (ativo) {
        ativo = false;
        arrastandoChao = null;
        limparPrevia();
      }
    };
    figura.addEventListener("touchstart", (evento) => {
      if (evento.touches.length !== 1) return;
      const toque = evento.touches[0];
      inicio = { x: toque.clientX, y: toque.clientY };
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        ativo = true;
        arrastandoChao = entrada;
        fantasma = figura.cloneNode(true);
        fantasma.classList.add("fantasma-arrasto-chao");
        fantasma.style.left = `${inicio.x}px`;
        fantasma.style.top = `${inicio.y}px`;
        document.body.append(fantasma);
        if (navigator.vibrate) navigator.vibrate(15);
      }, 300);
    }, { passive: true });
    figura.addEventListener("touchmove", (evento) => {
      const toque = evento.touches[0];
      if (!ativo) {
        if (inicio && Math.hypot(toque.clientX - inicio.x, toque.clientY - inicio.y) > 10) {
          clearTimeout(temporizador);
          temporizador = null;
        }
        return;
      }
      evento.preventDefault();
      fantasma.style.left = `${toque.clientX}px`;
      fantasma.style.top = `${toque.clientY}px`;
      const alvo = sobreGrade(toque);
      if (alvo) previaDoChao(entrada, alvo.x, alvo.y);
      else limparPrevia();
    }, { passive: false });
    figura.addEventListener("touchend", (evento) => {
      if (!ativo) {
        encerrar();
        return;
      }
      evento.preventDefault();
      const alvo = sobreGrade(evento.changedTouches[0]);
      encerrar();
      if (alvo) agirNoChao(entrada, "pegar", { x: alvo.x, y: alvo.y, rotacao: false });
    });
    figura.addEventListener("touchcancel", encerrar);
    figura.addEventListener("contextmenu", (evento) => evento.preventDefault());
  }

  // Arrasto por toque de um item da grade: solta na grade para mover ou na seção do chão para largar.
  function habilitarArrasteToqueItem(botao, indice) {
    let temporizador = null;
    let inicio = null;
    let fantasma = null;
    let ativo = false;
    const sobre = (elemento, toque) => {
      const area = elemento.getBoundingClientRect();
      return toque.clientX >= area.left && toque.clientX <= area.right && toque.clientY >= area.top && toque.clientY <= area.bottom;
    };
    const encerrar = () => {
      clearTimeout(temporizador);
      temporizador = null;
      fantasma?.remove();
      fantasma = null;
      ativo = false;
      limparPrevia();
      for (const alvo of alvosChao) alvo.classList.remove("alvo-arrasto-chao");
    };
    botao.addEventListener("touchstart", (evento) => {
      if (evento.touches.length !== 1) return;
      const toque = evento.touches[0];
      inicio = { x: toque.clientX, y: toque.clientY };
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        ativo = true;
        fantasma = botao.cloneNode(true);
        fantasma.className = "fantasma-arrasto-chao item-na-grade";
        fantasma.style.left = `${inicio.x}px`;
        fantasma.style.top = `${inicio.y}px`;
        document.body.append(fantasma);
        if (navigator.vibrate) navigator.vibrate(15);
      }, 300);
    }, { passive: true });
    botao.addEventListener("touchmove", (evento) => {
      const toque = evento.touches[0];
      if (!ativo) {
        if (inicio && Math.hypot(toque.clientX - inicio.x, toque.clientY - inicio.y) > 10) {
          clearTimeout(temporizador);
          temporizador = null;
        }
        return;
      }
      evento.preventDefault();
      fantasma.style.left = `${toque.clientX}px`;
      fantasma.style.top = `${toque.clientY}px`;
      for (const alvo of alvosChao) alvo.classList.toggle("alvo-arrasto-chao", sobre(alvo, toque));
    }, { passive: false });
    botao.addEventListener("touchend", (evento) => {
      if (!ativo) {
        encerrar();
        return;
      }
      evento.preventDefault();
      const toque = evento.changedTouches[0];
      const noChao = alvosChao.some((alvo) => sobre(alvo, toque));
      const naGrade = sobre(grade, toque) ? posicao(toque) : null;
      encerrar();
      if (noChao) largarItemNoChao(indice, false);
      else if (naGrade) {
        selecionado = indice;
        moverSelecionado(naGrade.x, naGrade.y);
      }
    });
    botao.addEventListener("touchcancel", encerrar);
    botao.addEventListener("contextmenu", (evento) => evento.preventDefault());
  }

  grade.addEventListener("dragover", (evento) => {
    if (arrastando === null && !arrastandoChao) return;
    evento.preventDefault();
    const { x, y } = posicao(evento);
    if (arrastandoChao) {
      evento.dataTransfer.dropEffect = previaDoChao(arrastandoChao, x, y) ? "move" : "none";
      return;
    }
    const entrada = { ...dados[tipoAtual].itens[arrastando], x, y };
    const valida = inventarioFicha.cabe(dados[tipoAtual], entrada, arrastando);
    evento.dataTransfer.dropEffect = valida ? "move" : "none";
    limparPrevia();
    const largura = entrada.rotacao ? entrada.item.altura : entrada.item.largura;
    const altura = entrada.rotacao ? entrada.item.largura : entrada.item.altura;
    grade.querySelectorAll(".celula-inventario").forEach((celula) => {
      const cx = Number(celula.dataset.x), cy = Number(celula.dataset.y);
      if (cx >= x && cx < x + largura && cy >= y && cy < y + altura) celula.classList.add(valida ? "posicao-valida" : "posicao-invalida");
    });
  });
  grade.addEventListener("drop", (evento) => {
    if (arrastando === null && !arrastandoChao) return;
    evento.preventDefault();
    if (arrastandoChao) {
      const entrada = arrastandoChao;
      arrastandoChao = null;
      limparPrevia();
      const { x, y } = posicao(evento);
      agirNoChao(entrada, "pegar", { x, y, rotacao: false });
      return;
    }
    selecionado = arrastando;
    arrastando = null;
    limparPrevia();
    const { x, y } = posicao(evento);
    moverSelecionado(x, y);
  });

  function lerImagem(arquivo) {
    if (!arquivo) return Promise.resolve(dados[tipoAtual]?.imagem);
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024) {
      return Promise.reject(new Error("Escolha uma imagem PNG, JPEG, WebP ou GIF de até 3 MB."));
    }
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      leitor.onload = () => {
        if (typeof leitor.result !== "string" || !equipamentosFicha.imagemValida(leitor.result)) {
          reject(new Error("A imagem selecionada é inválida."));
          return;
        }
        const imagem = new Image();
        imagem.onload = () => resolve(leitor.result);
        imagem.onerror = () => reject(new Error("A imagem selecionada é inválida."));
        imagem.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  obter(".alternar-visao-inventario").addEventListener("click", () => {
    const grade = dialogo.classList.toggle("ver-grade");
    obter(".alternar-visao-inventario").textContent = grade ? "Ver lista" : "Ver grade";
    renderizar();
  });

  function aplicarTipo(tipo) {
    tipoAtual = tipo;
    const nome = tipo === "rig" ? "Colete tático" : tipo === "bolsos" ? "Bolsos" : "Mochila";
    obter("#titulo-inventario").textContent = nome;
    obter(".fechar-inventario").setAttribute("aria-label", `Fechar ${nome.toLowerCase()}`);
    modelo.hidden = true;
    obter(".acoes-catalogo-itens").hidden = tipo === "bolsos";
    obter(".aba-mochila").setAttribute("aria-pressed", String(tipo === "mochila" && !modoChao));
    obter(".aba-rig").setAttribute("aria-pressed", String(tipo === "rig" && !modoChao));
    obter(".aba-bolsos").setAttribute("aria-pressed", String(tipo === "bolsos" && !modoChao));
    obter(".aba-chao").setAttribute("aria-pressed", String(modoChao));
    dialogo.classList.toggle("modo-chao", modoChao);
    if (modoChao) obter("#titulo-inventario").textContent = "Itens no chão";
    obter(".titulo-modelo-inventario").textContent = `Configurar ${nome.toLowerCase()}`;
    obter(".buscar-mochilas").textContent = `Buscar ${tipo === "rig" ? "coletes táticos" : "mochilas"} no catálogo`;
    grade.setAttribute("aria-label", `Grade ${tipo === "rig" ? "do colete tático" : tipo === "bolsos" ? "dos bolsos" : "da mochila"}`);
    atualizarModelo();
    renderizar();
  }
  for (const [seletor, tipo] of [[".aba-mochila", "mochila"], [".aba-rig", "rig"], [".aba-bolsos", "bolsos"]]) {
    obter(seletor).addEventListener("click", () => {
      if (ocupacaoChao) return;
      versaoLeitura += 1;
      selecionado = arrastando = arrastandoChao = null;
      catalogo.hidden = adicionar.hidden = controleQuantidade.hidden = controleRotacao.hidden = true;
      obter(".mochilas-catalogo").hidden = obter(".escolher-mochila").hidden = true;
      obter(".previa-modelo-catalogo").hidden = obter(".previa-item-catalogo").hidden = true;
      modoChao = false;
      aplicarTipo(tipo);
      status.textContent = "";
      atualizarChao();
    });
  }
  obter(".aba-chao").addEventListener("click", () => {
    if (ocupacaoChao) return;
    versaoLeitura += 1;
    selecionado = arrastando = arrastandoChao = null;
    modoChao = true;
    aplicarTipo(tipoAtual);
    status.textContent = "";
    atualizarChao();
  });

  function abrirInventario(tipo) {
    selecionado = null;
    arrastando = null;
    catalogo.hidden = adicionar.hidden = true;
    controleQuantidade.hidden = true;
    controleRotacao.hidden = true;
    obter(".mochilas-catalogo").hidden = obter(".escolher-mochila").hidden = true;
    obter(".previa-modelo-catalogo").hidden = obter(".previa-item-catalogo").hidden = true;
    modoChao = false;
    aplicarTipo(tipo);
    status.textContent = "";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    {
      atualizarChao();
      temporizadorChao = setInterval(() => {
        try {
          const intervalo = localStorage.getItem("fichas-github-token-sessao") ? 20000 : 120000;
          if (Date.now() - ultimaConsultaChao >= intervalo) atualizarChao();
        } catch (erro) {
          obter(".status-chao-inventario").textContent = `Não foi possível acessar a sessão do GitHub: ${erro.message}`;
        }
      }, 20000);
    }
  }
  botaoImagemMochila.addEventListener("click", () => abrirInventario("mochila"));
  botaoEquipamentosColete.addEventListener("click", () => abrirInventario("rig"));
  botaoImagemColete.addEventListener("click", () => abrirInventario("rig"));
  atalhoMochila.addEventListener("click", () => abrirInventario(dados.mochila?.equipado ? "mochila" : "bolsos"));
  atalhoColete.addEventListener("click", () => abrirInventario("rig"));
  obter(".fechar-inventario").addEventListener("click", () => { if (!ocupacaoChao) dialogo.close(); });
  dialogo.addEventListener("cancel", (evento) => { if (ocupacaoChao) evento.preventDefault(); });
  dialogo.addEventListener("close", () => {
    versaoLeitura += 1;
    versaoChao += 1;
    clearInterval(temporizadorChao);
    temporizadorChao = null;
  });

  obter(".salvar-modelo-mochila").addEventListener("click", async () => {
    const campos = [".mochila-nome", ".mochila-peso", ".mochila-colunas", ".mochila-linhas"].map(obter);
    if (!campos[0].value.trim() || campos.slice(1).some((campo) => campo.value === "" || !campo.validity.valid)) {
      status.textContent = "Informe nome, peso e dimensões válidos (até 20 linhas e colunas).";
      return;
    }
    if (tipoAtual === "rig" && (obter(".colete-reducao").value === "" || !obter(".colete-reducao").validity.valid)) {
      status.textContent = "Informe uma redução de dano inteira e não negativa.";
      return;
    }
    if (tipoAtual === "rig" && (obter(".colete-bonus").value === "" || !obter(".colete-bonus").validity.valid)) {
      status.textContent = "Informe um bônus de perícias inteiro e não negativo.";
      return;
    }
    const leitura = ++versaoLeitura;
    const botao = obter(".salvar-modelo-mochila");
    botao.disabled = true;
    try {
      const imagem = await lerImagem(obter(".mochila-imagem").files[0]);
      if (leitura !== versaoLeitura) return;
      const novo = {
        ...(dados[tipoAtual] || {}),
        nome: campos[0].value.trim(), descricao: obter(".mochila-descricao").value,
        peso: Number(campos[1].value), colunas: Number(campos[2].value), linhas: Number(campos[3].value),
        ...(imagem ? { imagem } : {}),
        ...(tipoAtual === "rig" ? {
          armaduraEmbutida: obter(".colete-armadura").checked, reducaoDano: Number(obter(".colete-reducao").value),
          categoriaPeso: obter(".colete-categoria").value, bonusPericias: Number(obter(".colete-bonus").value)
        } : {})
      };
      alterar(inventarioFicha.trocarModelo(dados[tipoAtual], novo, tipoAtual));
      modelo.open = false;
    } catch (erro) {
      if (leitura === versaoLeitura) status.textContent = erro.message;
    } finally {
      botao.disabled = false;
    }
  });

  // Remover mochila ou colete definitivamente da ficha
  obter(".remover-container").addEventListener("click", async () => {
    const atual = dados[tipoAtual];
    if (!atual || ocupacaoChao) return;
    const nomeTipo = tipoAtual === "rig" ? "colete tático" : "mochila";
    if (!confirm(`Remover ${atual.nome} (${nomeTipo}) e todo o seu conteúdo da ficha?`)) return;

    alterar(null, tipoAtual);
    atualizarModelo();
    await salvarAgora();
  });

  // Largar a mochila ou colete atual no chão (com os itens dentro) e remover da ficha
  obter(".largar-container-chao").addEventListener("click", async (evento) => {
    const atual = dados[tipoAtual];
    if (!atual || ocupacaoChao) return;
    if (!confirm(`Colocar ${atual.nome} no chão com todos os seus itens e removê-lo da ficha?`)) return;

    const botao = evento.currentTarget;
    ocupacaoChao = true;
    botao.disabled = true;
    try {
      const pacote = inventarioFicha.prepararParaChao(tipoAtual, atual);
      const resultado = await motorChao.soltarItemJogador(pacote);
      itensChao = resultado.itens;

      // Passa `null` para limpar o slot corretamente na função alterar()
      alterar(null, tipoAtual);
      atualizarModelo();
      renderizarChao();

      if (!await salvarAgora()) {
        throw new Error("A mochila foi enviada ao chão, mas a ficha não pôde ser salva. Atualize a página para evitar duplicação.");
      }
      obter(".status-chao-inventario").textContent = `${atual.nome} foi colocado no chão.`;
    } catch (erro) {
      status.textContent = `Erro ao colocar no chão: ${erro.message}`;
    } finally {
      ocupacaoChao = false;
      botao.disabled = false;
    }
  });


  obter(".alternar-mochila").addEventListener("click", () => {
    try {
      alterar({ ...dados[tipoAtual], equipado: !dados[tipoAtual].equipado });
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  obter(".buscar-mochilas").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    const leitura = versaoLeitura;
    const tipo = tipoAtual;
    const seletor = obter(".mochilas-catalogo");
    const escolher = obter(".escolher-mochila");
    botao.disabled = true;
    status.textContent = "Carregando catálogo...";
    try {
      const resultado = await equipamentosFicha.carregarCatalogo(tipo === "rig" ? "rigs" : "mochilas", fetch, (item) => {
        try {
          inventarioFicha.trocarModelo(null, item, tipo);
          return true;
        } catch (erro) {
          if (!(erro instanceof Error)) throw erro;
          return false;
        }
      });
      if (leitura !== versaoLeitura || tipo !== tipoAtual) return;
      mochilasCatalogo = resultado.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true, sensitivity: "base" }));
      seletor.replaceChildren(...mochilasCatalogo.map((item, indice) => new Option(item.nome, String(indice))));
      seletor.hidden = escolher.hidden = !mochilasCatalogo.length;
      renderizarPreviaCatalogo(obter(".previa-modelo-catalogo"), tipo === "rig" ? "rigs" : "mochilas",
        mochilasCatalogo[Number(seletor.value)]);
      status.textContent = mochilasCatalogo.length ? "Selecione um modelo." : "O catálogo está vazio.";
    } catch (erro) {
      if (leitura === versaoLeitura && tipo === tipoAtual) status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    } finally {
      botao.disabled = false;
    }
  });

  obter(".mochilas-catalogo").addEventListener("change", (evento) => {
    renderizarPreviaCatalogo(obter(".previa-modelo-catalogo"), tipoAtual === "rig" ? "rigs" : "mochilas",
      mochilasCatalogo[Number(evento.currentTarget.value)]);
  });

  obter(".escolher-mochila").addEventListener("click", () => {
    try {
      const item = mochilasCatalogo[Number(obter(".mochilas-catalogo").value)];
      if (!item) throw new Error("Selecione um modelo do catálogo.");
      alterar(inventarioFicha.trocarModelo(dados[tipoAtual], structuredClone(item), tipoAtual));
      atualizarModelo();
      modelo.open = false;
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  obter(".buscar-itens-inventario").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    const leitura = versaoLeitura;
    const tipo = tipoAtual;
    botao.disabled = true;
    status.textContent = "Carregando catálogo...";
    try {
      const resultado = await equipamentosFicha.carregarCatalogo("itens", fetch, inventarioFicha.itemCatalogoValido);
      if (leitura !== versaoLeitura || tipo !== tipoAtual) return;
      itensCatalogo = (tipo === "rig"
        ? resultado.filter((item) => inventarioFicha.permitido("rig", { tipo: "item", item }))
        : resultado).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true, sensitivity: "base" }));
      catalogo.replaceChildren(...itensCatalogo.map((item, indice) => new Option(item.nome, String(indice))));
      catalogo.hidden = adicionar.hidden = !itensCatalogo.length;
      controleRotacao.hidden = !itensCatalogo.length;
      obter(".rotacao-inventario").checked = false;
      atualizarQuantidade();
      status.textContent = itensCatalogo.length ? "Selecione um item." : "O catálogo de itens está vazio.";
    } catch (erro) {
      if (leitura === versaoLeitura && tipo === tipoAtual) status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    } finally {
      botao.disabled = false;
    }
  });

  function atualizarQuantidade() {
    const item = itensCatalogo[Number(catalogo.value)];
    controleQuantidade.hidden = catalogo.hidden || !item?.empilhavel;
    quantidade.value = "1";
    renderizarPreviaCatalogo(obter(".previa-item-catalogo"), "itens", item);
  }
  catalogo.addEventListener("change", atualizarQuantidade);
  adicionar.addEventListener("click", () => {
    try {
      const item = itensCatalogo[Number(catalogo.value)];
      if (!item) throw new Error("Selecione um item do catálogo.");
      const unidades = item.empilhavel ? Number(quantidade.value) : 1;
      if (!Number.isSafeInteger(unidades) || unidades < 1) throw new Error("Informe uma quantidade inteira positiva.");
      const entrada = {
        tipo: "item", item: inventarioFicha.dimensoes(structuredClone(item)), quantidade: unidades, x: 0, y: 0,
        rotacao: obter(".rotacao-inventario").checked
      };
      Object.assign(entrada, inventarioFicha.primeiraPosicao(dados[tipoAtual], entrada));
      const novo = inventarioFicha.adicionar(dados[tipoAtual], tipoAtual, entrada);
      selecionado = dados[tipoAtual].itens.length;
      alterar(novo);
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  obter(".girar-item-inventario").addEventListener("click", () => {
    const entrada = dados[tipoAtual].itens[selecionado];
    try {
      alterar(inventarioFicha.mover(dados[tipoAtual], selecionado, entrada.x, entrada.y, !entrada.rotacao, tipoAtual));
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  function usarItem(tipo, indice) {
    const container = dados[tipo];
    const entrada = container.itens[indice];
    if (!container.equipado) {
      status.textContent = "Equipe o contêiner para usar seus itens.";
      return;
    }
    if (entrada.tipo === "pergaminho") { usarPergaminhoSelecionado(tipo, indice); return; }
    if (!confirm(`${entrada.item.nome}\n\n${entrada.item.descricao || "Sem descrição."}\n\nConsumir uma unidade? Os efeitos são aplicados pelo mestre.`)) return;
    const itens = container.itens.map((item) => ({ ...item }));
    if (entrada.quantidade > 1) itens[indice].quantidade -= 1;
    else {
      itens.splice(indice, 1);
      if (tipoAtual === tipo) selecionado = null;
    }
    alterar({ ...container, itens }, tipo);
  }
  obter(".usar-item-inventario").addEventListener("click", () => usarItem(tipoAtual, selecionado));

  function pagarPergaminho(custo, acao) {
    const bloqueio = pergaminhos.bloqueio?.();
    if (bloqueio) {
      status.textContent = bloqueio;
      return false;
    }
    if (pergaminhos.determinacao() < custo) {
      status.textContent = `Determinação insuficiente: ${acao} custa ${custo} PD.`;
      return false;
    }
    pergaminhos.gastarDeterminacao(custo);
    return true;
  }

  function usarPergaminhoSelecionado(tipo, indice) {
    try {
      const usado = inventarioFicha.usarPergaminho(dados, tipo, indice);
      const custo = inventarioFicha.custoUsarPergaminho(usado.ritual);
      if (!confirm(`Usar o pergaminho de ${usado.ritual.nome}?\n\nCusta ${custo} PD e consome o pergaminho. Os efeitos são aplicados pelo mestre.`)) return;
      if (!pagarPergaminho(custo, "usar o ritual")) return;
      if (tipoAtual === tipo) selecionado = null;
      alterar(usado.inventario[tipo], tipo);
      pergaminhos.aoUsar?.(usado.ritual, custo);
    } catch (erro) {
      if (!(erro instanceof Error)) throw erro;
      status.textContent = erro.message;
    }
  }

  obter(".aprender-pergaminho-inventario").addEventListener("click", () => {
    try {
      const entrada = dados[tipoAtual].itens[selecionado];
      const custo = inventarioFicha.custoAprenderAtual(entrada.item);
      const resultado = inventarioFicha.aprenderPergaminho(dados, equipamentos.coletar(), tipoAtual, selecionado);
      if (!confirm(`Aprender o ritual ${resultado.ritual.nome}?\n\nCusta ${custo} PD e consome o pergaminho.`)) return;
      if (!pagarPergaminho(custo, "aprender o ritual")) return;
      aplicarTransferencia({ defesa: defesa.value, equipamentos: resultado.equipamentos, inventario: resultado.inventario });
      pergaminhos.aoAprender?.(resultado.ritual, custo);
    } catch (erro) {
      if (!(erro instanceof Error)) throw erro;
      status.textContent = erro.message;
    }
  });

  obter(".analisar-pergaminho-inventario").addEventListener("click", async () => {
    try {
      const rolagem = await pergaminhos.rolarInspecionar();
      if (!rolagem) return;
      const analisado = inventarioFicha.analisarPergaminho(dados, tipoAtual, selecionado, rolagem.total);
      const indice = selecionado;
      alterar(analisado.inventario[tipoAtual]);
      selecionado = indice;
      renderizar();
      status.textContent = `${rolagem.texto || `Inspecionar ${rolagem.total}`}: o custo de aprender agora é ${analisado.custoAprender} PD.`;
      const sanidade = inventarioFicha.sanidadeAnalise(analisado.inventario[tipoAtual].itens[indice].item.ritual, rolagem.total);
      if (sanidade.falhou && sanidade.dano) {
        pergaminhos.perderDeterminacao(sanidade.dano);
        status.textContent += ` Falha: perdeu ${sanidade.dano} PD de sanidade (${sanidade.dados.map((d) => `d12:${d}`).join(" ")}).`;
      } else if (sanidade.falhou) status.textContent += " Falha, mas o ritual não custa PD.";
      pergaminhos.aoAnalisar?.(rolagem, analisado.custoAprender, sanidade);
    } catch (erro) {
      if (!(erro instanceof Error)) throw erro;
      status.textContent = erro.message;
    }
  });

  obter(".remover-item-inventario").addEventListener("click", () => {
    if (!confirm(`Remover ${dados[tipoAtual].itens[selecionado].item.nome} do contêiner?`)) return;
    const itens = dados[tipoAtual].itens.filter((_item, indice) => indice !== selecionado);
    selecionado = null;
    alterar({ ...dados[tipoAtual], itens });
  });

  // Largar item selecionado da mochila/colete no chão
  async function largarItemNoChao(indice, confirmar = true) {
    const container = dados[tipoAtual];
    const entrada = container?.itens[indice];
    if (!entrada || ocupacaoChao) return;
    if (confirmar && !confirm(`Colocar ${entrada.item.nome} no chão?`)) return;
    ocupacaoChao = true;
    try {
      const pacote = inventarioFicha.prepararParaChao(entrada.tipo, entrada.item, 1);
      const resultado = await motorChao.soltarItemJogador(pacote);
      itensChao = resultado.itens;
      const itensRestantes = container.itens.map((it, idx) =>
        idx === indice ? { ...it, quantidade: it.quantidade - 1 } : it
      ).filter((it) => it.quantidade > 0);
      if (!itensRestantes[selecionado]) selecionado = null;
      alterar({ ...container, itens: itensRestantes }, tipoAtual);
      renderizarChao();
      await salvarAgora();
      obter(".status-chao-inventario").textContent = `${entrada.item.nome} colocado no chão.`;
    } catch (erro) {
      status.textContent = `Erro ao colocar item no chão: ${erro.message}`;
    } finally {
      ocupacaoChao = false;
    }
  }

  obter(".largar-item-chao").addEventListener("click", () => largarItemNoChao(selecionado));
  document.addEventListener("change", () => setTimeout(marcarPenalidades, 0));

  const alvosChao = [obter(".secao-chao-inventario"), obter(".controles-chao-inventario")];
  for (const alvo of alvosChao) {
    alvo.addEventListener("dragover", (evento) => {
      if (arrastando === null) return;
      evento.preventDefault();
      evento.dataTransfer.dropEffect = "move";
      alvo.classList.add("alvo-arrasto-chao");
    });
    alvo.addEventListener("dragleave", (evento) => {
      if (!alvo.contains(evento.relatedTarget)) alvo.classList.remove("alvo-arrasto-chao");
    });
    alvo.addEventListener("drop", (evento) => {
      alvo.classList.remove("alvo-arrasto-chao");
      if (arrastando === null) return;
      evento.preventDefault();
      const indice = arrastando;
      arrastando = null;
      limparPrevia();
      largarItemNoChao(indice, false);
    });
  }

  obter(".dividir-item-inventario").addEventListener("click", () => {
    try {
      const entrada = dados[tipoAtual].itens[selecionado];
      const quantidade = Number(obter(".quantidade-dividir-inventario").value);
      if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade >= entrada.quantidade) {
        throw new Error("Informe uma quantidade menor que a pilha atual.");
      }
      const nova = { ...entrada, quantidade };
      Object.assign(nova, inventarioFicha.primeiraPosicao(dados[tipoAtual], nova));
      const itens = dados[tipoAtual].itens.map((item, indice) =>
        indice === selecionado ? { ...item, quantidade: item.quantidade - quantidade } : item);
      const mochila = inventarioFicha.adicionar({ ...dados[tipoAtual], itens }, tipoAtual, nova);
      selecionado = mochila.itens.length - 1;
      alterar(mochila);
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  renderizar();
  return {
    guardarEquipamento,
    carregar(novos) {
      if (!inventarioFicha.valido(novos)) throw new Error("O inventário da ficha é inválido.");
      const copia = novos === undefined ? inventarioFicha.vazio() : structuredClone(novos);
      if (copia.bolsos === undefined) copia.bolsos = inventarioFicha.bolsosVazios();
      versaoLeitura += 1;
      dados = copia;
      selecionado = null;
      atualizarModelo();
      renderizar();
    },
    coletar: () => structuredClone(dados)
  };
}
