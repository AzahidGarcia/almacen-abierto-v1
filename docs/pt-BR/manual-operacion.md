<!-- fuente: docs/manual-operacion.md bee095bba8f4 -->
# Manual de operação (galpão e supervisão)

[Español](../manual-operacion.md) · [English](../en/manual-operacion.md) · [简体中文](../zh-CN/manual-operacion.md) · [日本語](../ja/manual-operacion.md) · **Português** · [Deutsch](../de/manual-operacion.md)

Este manual é para quem recebe, endereça, separa, embala, conta e expede.
O app funciona igual em um coletor RF com Android, um celular, um tablet ou
um computador. Ele abre no navegador e pode ser instalado como app
(menu do navegador → "Instalar" ou "Adicionar à tela inicial").

## Antes de começar

- Entre com o seu usuário. Na primeira vez ele pede para trocar a senha temporária.
- Em cima (ou à esquerda no computador) você escolhe o armazém.
- O ponto verde indica que há sinal. Se ficar vermelho, você pode continuar
  digitando: o que você fizer fica salvo no aparelho e é enviado sozinho quando
  o sinal voltar. Você vê isso em "Não enviados".
- Para registrar, escaneie com o coletor (ele digita sozinho e dá Enter), digite ou
  toque em 📷 para usar a câmera.

## Coletor (RF)

Cada cartão é um fluxo. Você só vê os que o seu perfil permite. Sua empresa pode
mudar a ordem dos passos ou os textos; o que não se pode é pular um
dado obrigatório.

### Receber
1. Escaneie a doca e, se houver, o aviso de chegada (ASN).
2. Para cada item: escaneie-o, digite a quantidade e, se for pedido, o lote,
   a validade, o número de série ou a temperatura.
3. Ao terminar, toque em **Fechar recebimento**. O sistema compara com o ASN e avisa
   as diferenças.

Se você receber mais do que diz o ASN (além da tolerância), a linha
fica pendente de aprovação de um supervisor. Se o item exige
temperatura e você não a digita, o sistema não deixa receber.

### Endereçar
Escolha uma tarefa: ela diz o que levar e para qual endereço. Escaneie o endereço
de destino. Se o endereço sugerido estiver cheio você pode deixar em outro, mas ele
pede o motivo e isso fica registrado.

### Separar
Escolha ou pegue a próxima tarefa (elas vêm na ordem do percurso). Escaneie o
endereço, o item e, se for o caso, o lote; confirme a quantidade.
Se você escanear um endereço diferente, o sistema não deixa continuar. Se não houver
o que a tarefa diz, toque em **Informar falta** e diga quantas encontrou: o que há
é pego, o que não foi encontrado é liberado, procura-se em outro endereço e é
criada uma contagem desse endereço.

### Contar
As contagens são às cegas: você não vê quanto o sistema diz. Escaneie cada item e
digite o que há; toque em **Concluir contagem**. Se a diferença for grande, ele
pedirá uma recontagem.

### Mover
Origem, item, lote, quantidade e destino. Se você errou a quantidade, não
tem problema: o seu supervisor ou você (dentro da janela de correção) usam
**Comandos → movement.correct** com o número do movimento e a quantidade
correta; fica como erro de digitação, não como falta.

### Ressuprir
Leve da reserva para o endereço de separação o que a tarefa diz.

### Embalagem (tela Embalagem)
Escolha um pedido separado, abra uma caixa, escaneie itens e quantidades, feche a
caixa e imprima a etiqueta (impressora Zebra cadastrada ou download do ZPL).

### Paletes e caixas (LPN)
Cada palete, caixa ou tote com etiqueta é um **LPN**. Um palete pode trazer
caixas com etiqueta própria dentro.
- **Montar palete**: escaneie o endereço, a etiqueta (ou deixe-a vazia para um
  novo), o item ou a caixa dele e a quantidade. Se você escanear a caixa, a
  quantidade é em caixas. O sistema verifica que você não passe de caixas por camada ×
  camadas (TI×HI), da altura nem do peso.
- **Caixa no palete**: escaneie o palete e depois cada caixa que colocar. Não é
  possível colocar um palete dentro de uma caixa, nem uma caixa de outro depositante, nem colocar caixas em
  um palete fechado.
- **Mover palete completo**: uma leitura move o palete com tudo o que ele traz.
  Se algo estiver reservado para um pedido, ele diz qual e não o move.
- **Fechar palete**: quando ele já estiver filmado com stretch. Digite a altura e o peso se
  você os mediu; se passar do limite (do armazém, do tipo de palete ou do
  cliente), ele diz qual limite e de quem é.
- **Desmontar palete**: as caixas ficam soltas, a mercadoria fica no
  endereço e a etiqueta não é mais usada.
A tela **Contêineres** mostra a árvore de um LPN, o histórico dele e a
calculadora de palete. Ao montar paletes de saída em **Embalagem**, o sistema
coloca cada caixa na sua camada e avisa se uma caixa pesada vai sobre uma leve ou
frágil, ou se embaixo há algo que não pode ser empilhado.

## Supervisão (desktop)

- **Pedidos**: aloque estoque, planeje ondas (por pedido, por lote ou por zona)
  e libere-as para criar as tarefas de separação. Expeça o que foi separado.
- **Tarefas**: o que está aberto e quem está com cada tarefa; você pode cancelar.
- **Aprovações**: o que pode apagar, arquivar ou mover muito estoque
  precisa da aprovação de outra pessoa. Ninguém aprova o que é seu.
- **Docas**: agende horários por doca; o sistema não deixa dois caminhões na
  mesma hora na mesma doca.
- **Indicadores**: no prazo, atendimento, linhas perfeitas, acurácia do
  estoque, tempo da doca ao endereço, produtividade, sugestões de
  realocação (o que mais sai na separação, mais perto), previsão de demanda e
  ajustes fora do normal.

## Erros comuns e o que fazer

| Aconteceu isto | Faça isto |
| --- | --- |
| Digitei uma quantidade errada | movement.correct (é revertido e o correto é registrado) |
| Deixei em outro endereço | Mover, ou endereçar com motivo |
| Não encontro o produto ao separar | Informar falta: é realocado e é pedida uma contagem |
| Fiquei sem sinal | Continue; confira "Não enviados" quando voltar |
| Algo ficou "pendente de aprovação" | Peça ao seu supervisor que revise em Aprovações |
