# Playtest do modo solo

Resultados do playtest automático (`scripts/playtest-solo.test.js`, `cenario-completo.test.js`) e pontos para o playtest humano.

## Números medidos (20 000 rolagens por caso)

| Medida | Resultado | Esperado |
| --- | --- | --- |
| Oráculo quase impossível / improvável / 50-50 / provável / quase certo | 21% / 40% / 50% / 59% / 80% de "sim" | 20 / 40 / 50 / 60 / 80% |
| Nuance "e…" ou "mas…" | ~67% das respostas | 4 em 6 (d6) |
| Caos 3 / 5 / 7 / 9: cena alterada | 20% / 30% / 40% / 50% | metade do Fator |
| Caos 3 / 5 / 7 / 9: cena interrompida | 10% / 20% / 30% / 40% | metade do Fator |

Conclusão: os números batem com o `GUIA-SOLO.md`; nenhum ajuste necessário. Com Caos 9 quase metade das cenas muda — talvez alto demais; avalie jogando.

## Cobertura automática

- 200 aventuras de 5 cenas (oráculo, eventos, Caos, dano, fim de sessão, descanso) mantêm diário válido, Caos de 1 a 9 e descanso completo.
- Mundo por 5 anos com mortes do jogador, sem quebrar e com histórico limitado.
- Cenário completo da ficha: combate, crítico, loot, chão, 5% de PD, carta de assimilação, descanso.

## Lacunas conhecidas (para o playtest humano)

- Equilíbrio de dano, loot e recompensas de chefe jogando de verdade.
- Ritmo do relógio do mundo (quantas horas cada ação consome).
- Legibilidade em celular das abas de downtime e do calendário.
- Se o Caos 8–9 deixa o jogo muito imprevisível.
