# Pendências

## Fichas e combate

- Implementar componentes ritualísticos das invocações, seu consumo persistente e os descontos de custo conforme a disponibilidade.
- Validar a Consagração sepulcral com os valores efetivamente configurados, sem inventar danos, incluindo invocação, concentração, reações e manutenção. Auras persistentes são exibidas no mapa e atingem inimigos que entram no raio; a ativação e desativação de aura de criatura foram verificadas com dados sintéticos.
- Integrar invocações ao combate solo, inclusive habilidades que combinam invocação e aura; a cena de combate já as executa.
- Migrar os textos de efeito legados restantes das habilidades e do catálogo sem perder informações. O editor da ficha já oferece condições predefinidas e preserva o texto antigo na descrição ao concluir a edição.
- Completar a integração da categoria editável de efeitos, características e condições do catálogo do mestre: ainda faltam a atualização de características de armaduras em batalhas ativas e a revisão dos demais efeitos. Edições devem atualizar também as aplicações já ativas. A publicação explícita no GitHub e o carregamento das regras compartilhadas foram implementados.
- Permitir criar progressões para classes ou subclasses ainda não cadastradas. O editor e a publicação atuais operam apenas sobre habilidades das progressões existentes.
- Migrar as resistências legadas das fichas e do catálogo para atributo + perícia. Os seletores de habilidade já oferecem combinações predefinidas e preservam valores anteriores para revisão; valores ambíguos ainda precisam ser resolvidos. Revisar também campos equivalentes em outros editores.
- Verificar em celular e tablet a renderização e a fluidez do mapa e dos dados. O mapa reaproveita hexágonos inalterados e não usa mais as imagens de ritual no fundo, mas a causa das faixas ausentes e o desempenho nos aparelhos ainda não foram confirmados.

## Tamanho, engajamento e consequências

As fichas permitem aplicar condições físicas e mentais pelos popups de vida e sanidade, guardam condições removíveis e aplicam seus ajustes numéricos de teste, dano e defesa. Amedrontado e apavorado também aplicam o dado de medo nas rolagens. O avanço de duração e os efeitos por turno na ficha são manuais; restrições de movimento e ação também exigem acompanhamento fora do combate. Condições da ficha são copiadas ao iniciar a batalha, mas ainda não são sincronizadas de volta. As regras abaixo continuam parcialmente pendentes.

- Completar e validar as demais regras de tamanho de Lancer, incluindo levantamento e arrasto. A cobertura pintada agora considera tamanho, mas ainda não implementa direção, adjacência e tipos de cobertura de Lancer. Ocupação, alcance, passagem, engajamento, obstáculos dimensionados e migração de batalhas antigas foram implementados; mudanças de fase também verificam entrada em auras, mas precisam de mais testes de integração. Ver [resumo de tamanho](./rpg/regras/tamanho-lancer.md).
- Automatizar o disparo dos testes de morte no início do turno e após ataque na cena e no combate solo. Em ambos, **Rolar teste de morte** resolve Físico + Vigor, dificuldade crescente, críticos e tabela de vida na batalha; o acionamento ainda é manual. A IA pausa para a decisão.
- Implementar estabilização por aliado adjacente: teste de Mente + Medicina contra dificuldade 18 e, em caso de sucesso, recuperação de 1 PV. A cura usa seu alcance normal; o resultado 20 da tabela já estabiliza automaticamente na cena. Definir e integrar o tratamento de novos ataques contra estabilizados.
- Completar os efeitos das consequências na ficha e no combate, incluindo restrições por perda de membros, paralisia, tratamento e efeitos temporários. Automatizar sua duração e hemorragia nos turnos e registrar na ficha original as consequências adquiridas durante a batalha.
- Rolar a tabela de sanidade sempre que PD/sanidade chegar a zero, inclusive por gasto de habilidades. A tabela não causa morte.
- Implementar na cena os controles de escuridão e ameaças semelhantes ao trauma dos resultados 2 e 3 da tabela de sanidade. As fichas já oferecem controles manuais para essas penalidades.

## Mesa na rede local

- Integrar o exemplo de servidor LAN às fichas e à cena de combate existentes. O desenvolvimento foi adiado; o exemplo atual sincroniza apenas seus próprios dados.
- Definir persistência do estado, autenticação e autorização antes de usar a mesa em redes não confiáveis. Atualmente o estado é perdido ao reiniciar e qualquer cliente conectado pode alterá-lo.

## Ficha de Vampiro

- Automatizar penalidades de ferimento e outros efeitos que hoje dependem de acompanhamento manual.
- Avaliar suporte a valores acima de 5 para gerações que os permitam; os controles atuais vão de 0 a 5.
