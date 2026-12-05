const fundoFicha = (() => {
  const limiteBytes = 10 * 1024 * 1024;
  const formato = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i;

  function valido(imagem) {
    return imagem == null || (typeof imagem === "string" && formato.test(imagem));
  }

  function criar({ raiz, superficie, disponivel, salvar, mostrarStatus }) {
    const escolher = raiz.querySelector(".escolher-fundo");
    const remover = raiz.querySelector(".remover-fundo");
    const arquivo = raiz.querySelector(".arquivo-fundo");
    let imagemAtual = null;
    let ocupado = false;
    let revisao = 0;

    function atualizar(imagem) {
      if (!valido(imagem)) throw new Error("A imagem de fundo da ficha é inválida.");
      revisao += 1;
      imagemAtual = imagem || null;
      superficie.classList.toggle("fundo-personalizado", Boolean(imagemAtual));
      if (imagemAtual) superficie.style.setProperty("--imagem-fundo-ficha", `url("${imagemAtual}")`);
      else superficie.style.removeProperty("--imagem-fundo-ficha");
      remover.hidden = !imagemAtual;
    }

    async function alterar(imagem) {
      const anterior = imagemAtual;
      atualizar(imagem);
      let salvo;
      try {
        salvo = await salvar();
      } catch (erro) {
        atualizar(anterior);
        throw erro;
      }
      if (!salvo) {
        atualizar(anterior);
        mostrarStatus("Não foi possível salvar o fundo. Verifique a ficha e o armazenamento e tente novamente.", "erro");
        return;
      }
      mostrarStatus(imagem ? "Fundo salvo neste navegador." : "Fundo personalizado removido.", "sucesso");
    }

    escolher.addEventListener("click", () => {
      if (!ocupado && disponivel()) arquivo.click();
      else if (!ocupado) mostrarStatus("Aguarde o carregamento da ficha antes de alterar o fundo.", "erro");
    });

    arquivo.addEventListener("change", async () => {
      const imagem = arquivo.files[0];
      arquivo.value = "";
      if (!imagem || ocupado) return;
      ocupado = true;
      const revisaoInicial = revisao;
      escolher.disabled = remover.disabled = true;
      try {
        if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(imagem.type)) {
          throw new Error("Escolha uma imagem PNG, JPEG, WebP ou GIF.");
        }
        if (imagem.size > limiteBytes) throw new Error("A imagem deve ter no máximo 10 MB.");
        const dados = await new Promise((resolve, reject) => {
          const leitor = new FileReader();
          leitor.onload = () => resolve(leitor.result);
          leitor.onerror = () => reject(new Error("Não foi possível ler a imagem selecionada."));
          leitor.readAsDataURL(imagem);
        });
        if (!valido(dados)) throw new Error("A imagem selecionada é inválida.");
        await new Promise((resolve, reject) => {
          const preview = new Image();
          preview.onload = resolve;
          preview.onerror = () => reject(new Error("Não foi possível abrir a imagem selecionada."));
          preview.src = dados;
        });
        if (revisao !== revisaoInicial) throw new Error("A ficha foi alterada enquanto a imagem era carregada. Selecione-a novamente.");
        await alterar(dados);
      } catch (erro) {
        mostrarStatus(`Não foi possível alterar o fundo: ${erro.message}`, "erro");
      } finally {
        ocupado = false;
        escolher.disabled = remover.disabled = false;
      }
    });

    remover.addEventListener("click", async () => {
      if (ocupado || !disponivel()) return;
      ocupado = true;
      escolher.disabled = remover.disabled = true;
      try {
        await alterar(null);
      } catch (erro) {
        mostrarStatus(`Não foi possível remover o fundo: ${erro.message}`, "erro");
      } finally {
        ocupado = false;
        escolher.disabled = remover.disabled = false;
      }
    });

    return { atualizar, obter: () => imagemAtual };
  }

  return { valido, criar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = fundoFicha;
