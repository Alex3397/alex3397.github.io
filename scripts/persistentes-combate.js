// Habilidades persistentes em combate: ativar custa PD na hora e não gasta a ação do turno; no início de cada turno o jogador decide
// quais manter, e cada uma mantida custa os PD de novo. Funções puras sobre { ativos, determinacao } e a lista de equipamentoSolo.persistentes.
const persistentesCombate = (() => {
  const semPD = (determinacao, custo) => new Error(`Determinação insuficiente: ${determinacao} PD para um custo de ${custo}.`);

  function ativar({ ativos = [], determinacao = 0 }, poder) {
    if (ativos.includes(poder.nome)) throw new Error(`${poder.nome} já está ativa.`);
    if (poder.custo > determinacao) throw semPD(determinacao, poder.custo);
    return { ativos: [...ativos, poder.nome], determinacao: determinacao - poder.custo };
  }

  const desativar = ({ ativos = [], determinacao = 0 }, nome) => ({ ativos: ativos.filter((n) => n !== nome), determinacao });

  // Só as ativas que custam PD pedem decisão; as gratuitas continuam ligadas.
  const pendentes = (ativos, poderes) => poderes.filter((p) => (ativos || []).includes(p.nome) && p.custo > 0);

  function manter({ ativos = [], determinacao = 0 }, poderes, mantidos) {
    let restante = determinacao;
    const mantidas = [];
    const encerradas = [];
    for (const p of pendentes(ativos, poderes)) {
      if (!mantidos.includes(p.nome)) { encerradas.push(p.nome); continue; }
      if (p.custo > restante) throw semPD(restante, p.custo);
      restante -= p.custo;
      mantidas.push(p.nome);
    }
    return { ativos: ativos.filter((n) => !encerradas.includes(n)), determinacao: restante, mantidas, encerradas };
  }

  return { ativar, desativar, pendentes, manter };
})();

if (typeof module !== "undefined" && module.exports) module.exports = persistentesCombate;
