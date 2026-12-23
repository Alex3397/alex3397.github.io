# Pendências

## Fichas e combate

- Implementar componentes ritualísticos das invocações, seu consumo persistente e os descontos de custo conforme a disponibilidade.
- Validar a Consagração sepulcral com os valores efetivamente configurados, sem inventar danos, incluindo invocação, concentração, reações e manutenção. Auras persistentes são exibidas no mapa e atingem inimigos que entram no raio; a ativação e desativação de aura de criatura foram verificadas com dados sintéticos.
- Substituir o campo livre de efeito das habilidades por opções predefinidas e migrar os textos existentes sem perder informações.
- Migrar as resistências legadas das fichas e do catálogo para atributo + perícia. Os seletores de habilidade já oferecem combinações predefinidas e preservam valores anteriores para revisão; valores ambíguos ainda precisam ser resolvidos. Revisar também campos equivalentes em outros editores.
- Verificar em celular e tablet a renderização e a fluidez do mapa e dos dados. O mapa reaproveita hexágonos inalterados e não usa mais as imagens de ritual no fundo, mas a causa das faixas ausentes e o desempenho nos aparelhos ainda não foram confirmados.

## Tamanho, engajamento e consequências

As fichas guardam condições removíveis, aplicam parte das penalidades e permitem rolar testes de morte e loucura. O avanço de duração e a hemorragia na ficha são manuais. O modo solo ainda apresenta as tabelas para consulta; as regras abaixo continuam parcialmente pendentes.

- Aplicar as regras de tamanho do livro básico de Lancer a personagens, NPCs e criaturas: ocupação, alcance, passagem, posicionamento e engajamento, preservando batalhas e fichas já salvas.
- Personagens e NPCs, aliados ou inimigos, ficam inativos e morrendo ao chegar a 0 PV; criaturas não usam esta regra.
- No início de cada turno enquanto estiver morrendo e sempre que for atacado e continuar morrendo, rolar Físico + Vigor. A dificuldade começa em 10 e aumenta em 2 a cada novo teste.
- Falha crítica: o teste falha e pelo menos dois dados mostram 1; causa morte imediata. Acerto crítico: segue a regra de críticos de dano e levanta o personagem com 10% dos PV máximos.
- Após falha normal, rolar 1d20 na tabela de vida abaixo. A cura usa seu alcance normal; estabilizar exige um aliado adjacente, teste de Mente + Medicina contra dificuldade 18 e, em caso de sucesso, recupera 1 PV.
- Completar os efeitos das consequências na ficha e no combate, incluindo restrições por perda de membros, paralisia, tratamento e efeitos temporários. Automatizar sua duração e hemorragia nos turnos e registrar na ficha original as consequências adquiridas durante a batalha.
- Rolar a tabela de sanidade sempre que PD/sanidade chegar a zero, inclusive por gasto de habilidades. A tabela não causa morte.
- Implementar na cena os controles de escuridão e ameaças semelhantes ao trauma dos resultados 2 e 3 da tabela de sanidade. As fichas já oferecem controles manuais para essas penalidades.

### Consequências de vida: 1d20

| Resultado | Consequência |
| --- | --- |
| 1–2 | Morte; não pode ser revertida por meios mundanos. |
| 3 | Perda permanente do braço direito; −2 passos em Físico; não usa armas de duas mãos nem itens na mão direita. |
| 4 | Perda permanente do braço esquerdo; −2 passos em Físico; não usa armas de duas mãos nem itens na mão esquerda. |
| 5–6 | Perda permanente da perna direita (5) ou esquerda (6); −2 passos em Físico; deslocamento pela metade; não corre nem salta sem prótese ou apoio. |
| 7 | Perda permanente de um olho, escolhido por 1d2; −1 passo em Percepção, Pontaria e ataques à distância. |
| 8 | Hemorragia interna; −1 passo em Físico e perda de 1d4 PV no início de cada turno até sucesso em Medicina, dificuldade 20. |
| 9 | Costelas fraturadas; −1 passo em Físico até tratamento médico adequado e descanso. |
| 10 | Concussão severa; −1 passo em Físico e Percepção até o fim da cena ou tratamento. |
| 11 | Tendão rompido; deslocamento reduzido em 3 metros e −1 passo em Físico até tratamento. |
| 12 | Fatigado por 3 turnos; não realiza movimento extra. |
| 13 | Fatigado por 2 turnos. |
| 14 | Fatigado por 1 turno e −2 na Defesa até o início do próximo turno. |
| 15 | Abalado por 2 turnos. |
| 16 | Abalado por 1 turno. |
| 17–19 | Sem penalidade mecânica adicional. |
| 20 | Sem penalidade adicional; estabiliza automaticamente. |

### Consequências de sanidade: 1d20

| Resultado | Consequência |
| --- | --- |
| 1 | −2 passos permanentes em Mente e Emoção; paralisado pelo restante da cena. |
| 2 | −2 passos permanentes em Mente e Emoção diante de ameaças semelhantes à fonte do trauma. |
| 3 | −1 passo permanente em Mente e Emoção; desvantagem em Percepção em ambientes escuros. |
| 4 | −1 passo permanente em Mente e Emoção. |
| 5 | Alquebrado por 4 turnos; perde a reação no turno atual. |
| 6 | Alquebrado por 3 turnos; não se aproxima voluntariamente da fonte do medo. |
| 7 | Alquebrado por 3 turnos. |
| 8 | Alquebrado por 2 turnos; esquece os últimos minutos da cena. |
| 9 | Confuso por 3 turnos; confunde aliados com ameaças. |
| 10 | Confuso por 2 turnos e derrubado. |
| 11 | Confuso por 2 turnos. |
| 12 | Confuso por 1 turno. |
| 13–14 | Abalado por 2 turnos. |
| 15–16 | Abalado por 1 turno. |
| 17–19 | Sem penalidade mecânica adicional. |
| 20 | Sem penalidade adicional; recupera 1 PD/sanidade. |

## Mesa na rede local

- Integrar o exemplo de servidor LAN às fichas e à cena de combate existentes. O desenvolvimento foi adiado; o exemplo atual sincroniza apenas seus próprios dados.
- Definir persistência do estado, autenticação e autorização antes de usar a mesa em redes não confiáveis. Atualmente o estado é perdido ao reiniciar e qualquer cliente conectado pode alterá-lo.

## Ficha de Vampiro

- Automatizar penalidades de ferimento e outros efeitos que hoje dependem de acompanhamento manual.
- Avaliar suporte a valores acima de 5 para gerações que os permitam; os controles atuais vão de 0 a 5.
