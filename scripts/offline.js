(() => {
  const mensagem = document.createElement("div");
  mensagem.setAttribute("role", "status");
  mensagem.setAttribute("aria-live", "polite");
  mensagem.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:100;max-width:min(320px,calc(100vw - 24px));max-height:25vh;overflow:auto;overflow-wrap:anywhere;padding:8px 12px;color:#fff;background:#211924;border:1px solid #dfc06c;border-radius:6px;font:14px sans-serif";
  const textoMensagem = document.createElement("span");
  const fechar = document.createElement("button");
  let dispensado = false;
  fechar.type = "button";
  fechar.textContent = "×";
  fechar.setAttribute("aria-label", "Fechar aviso offline");
  fechar.style.cssText = "float:right;margin-left:8px;border:0;background:transparent;color:#fff;font:24px/1 Arial,sans-serif;cursor:pointer";
  fechar.addEventListener("click", () => { dispensado = true; mensagem.hidden = true; });
  mensagem.append(fechar, textoMensagem);
  mensagem.hidden = true;
  document.body.append(mensagem);

  function mostrar(texto, ocultar = false) {
    if (dispensado) return;
    textoMensagem.textContent = texto;
    mensagem.hidden = false;
    if (ocultar) setTimeout(() => { if (textoMensagem.textContent === texto) mensagem.hidden = true; }, 8000);
  }

  if (window.location.protocol === "file:") {
    mostrar("O modo offline não funciona abrindo o HTML diretamente. Abra o site por HTTPS ou por um servidor local (localhost).");
    return;
  }

  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    mostrar("O modo offline precisa do site em HTTPS ou localhost.", true);
    return;
  }

  const script = document.currentScript;
  const raiz = new URL("../", script.src);
  let registro;
  let porta;
  let pendente = false;
  function sincronizar() {
    if (!navigator.onLine || !registro?.active) return;
    if (porta) {
      pendente = true;
      return;
    }
    dispensado = false;
    const canal = new MessageChannel();
    porta = canal.port1;
    porta.onmessage = ({ data }) => {
      if (data.tipo === "progresso") mostrar(`Preparando dados offline: ${data.atual}/${data.total}.`);
      if (data.tipo === "pronto") mostrar("Dados offline atualizados.", true);
      if (data.tipo === "erro") {
        dispensado = false;
        mostrar(`Não foi possível atualizar os dados offline: ${data.mensagem}. A cópia anterior foi preservada.`);
      }
      if (data.tipo === "pronto" || data.tipo === "erro") {
        porta.close();
        porta = null;
        if (pendente) {
          pendente = false;
          sincronizar();
        }
      }
    };
    let token;
    try {
      token = localStorage.getItem("fichas-github-token-sessao");
    } catch (erro) {
      porta.close();
      porta = null;
      mostrar(`Não foi possível acessar a sessão do GitHub: ${erro.message}`);
      return;
    }
    registro.active.postMessage({ tipo: "sincronizar", ...(token ? { token } : {}) }, [canal.port2]);
  }

  window.addEventListener("fichas-token-atualizado", sincronizar);
  navigator.serviceWorker.register(new URL("service-worker.js", raiz), { scope: raiz.pathname })
    .then((instalacao) => {
      if (instalacao.installing) {
        mostrar("Preparando o aplicativo para uso offline...");
        instalacao.installing.addEventListener("statechange", (evento) => {
          if (evento.target.state === "redundant" && !instalacao.active) {
            mostrar("Não foi possível instalar o modo offline. Verifique a conexão e o espaço disponível e atualize a página.");
          }
        });
      }
      return navigator.serviceWorker.ready;
    })
    .then((pronto) => {
      registro = pronto;
      sincronizar();
      window.addEventListener("online", sincronizar);
      setInterval(sincronizar, 60 * 60 * 1000);
    })
    .catch((erro) => mostrar(`Não foi possível ativar o modo offline: ${erro.message}`));
})();
