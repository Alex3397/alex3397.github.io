# Pendências

## Fichas e combate

- Implementar componentes ritualísticos das invocações, seu consumo persistente e os descontos de custo conforme a disponibilidade.
- Concluir e validar a integração das auras com a IA, efeitos persistentes, resistência, concentração e morte do conjurador.
- Validar a invocação do Arauto dos Sussurros na batalha relatada: o bloqueio por participantes já derrotados foi corrigido e a ficha real passou em teste automatizado, mas outras causas na cena original ainda são possíveis.
- Ajustar a distribuição dos textos para evitar sobreposição com retratos grandes sem reduzir o tamanho original da imagem, e verificar as fichas em telas de diferentes tamanhos.
- Validar presencialmente no celular e no tablet a abertura do bestiário e o botão manual de tela cheia; os testes automatizados simulam essas situações.

## Tamanho, engajamento e consequências

As regras abaixo ainda não estão implementadas.

- Aplicar as regras de tamanho do livro básico de Lancer a personagens, NPCs e criaturas: ocupação, alcance, passagem, posicionamento e engajamento, preservando batalhas e fichas já salvas.
- Personagens e NPCs, aliados ou inimigos, ficam inativos e morrendo ao chegar a 0 PV; criaturas não usam esta regra.
- No início de cada turno enquanto estiver morrendo e sempre que for atacado e continuar morrendo, rolar Físico + Vigor. A dificuldade começa em 10 e aumenta em 2 a cada novo teste.
- Falha crítica: o teste falha e pelo menos dois dados mostram 1; causa morte imediata. Acerto crítico: segue a regra de críticos de dano e levanta o personagem com 10% dos PV máximos.
- Após falha normal, rolar 1d20 na tabela de vida abaixo. A cura usa seu alcance normal; estabilizar exige um aliado adjacente, teste de Mente + Medicina contra dificuldade 18 e, em caso de sucesso, recupera 1 PV.
- Aplicar as regras tanto à cena quanto à ficha e registrar as consequências permanentes na ficha original.
- Rolar a tabela de sanidade sempre que PD/sanidade chegar a zero, inclusive por gasto de habilidades. A tabela não causa morte.
- Definir como representar escuridão e ameaças semelhantes ao trauma para aplicar as penalidades condicionais dos resultados 2 e 3 da tabela de sanidade.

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
