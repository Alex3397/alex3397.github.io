# Pendências

## Fichas e combate

- Implementar componentes ritualísticos das invocações, seu consumo persistente e os descontos de custo conforme a disponibilidade.
- Concluir e validar a integração das auras com a IA, efeitos persistentes, resistência, concentração e morte do conjurador.
- Investigar o bloqueio das invocações na cena específica do Arauto dos Sussurros. A configuração simplificada funciona nos testes, mas a situação relatada ainda não foi reproduzida; o menu agora informa o motivo do bloqueio.
- Ajustar a distribuição dos textos para evitar sobreposição com retratos grandes sem reduzir o tamanho original da imagem, e verificar as fichas em telas de diferentes tamanhos.
- Validar presencialmente no celular e no tablet a abertura do bestiário e o botão manual de tela cheia; os testes automatizados simulam essas situações.

## Mesa na rede local

- Integrar o exemplo de servidor LAN às fichas e à cena de combate existentes. O desenvolvimento foi adiado; o exemplo atual sincroniza apenas seus próprios dados.
- Definir persistência do estado, autenticação e autorização antes de usar a mesa em redes não confiáveis. Atualmente o estado é perdido ao reiniciar e qualquer cliente conectado pode alterá-lo.

## Ficha de Vampiro

- Automatizar penalidades de ferimento e outros efeitos que hoje dependem de acompanhamento manual.
- Avaliar suporte a valores acima de 5 para gerações que os permitam; os controles atuais vão de 0 a 5.
