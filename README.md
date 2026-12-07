# Fichário (versão teste)

Site estático para GitHub Pages: a página mostra somente as imagens escaneadas das fichas,
lado a lado com rolagem horizontal (cada giro da roda do mouse pula uma ficha), em ordem cronológica (da mais antiga para a mais recente), cada uma com
suas tags em uma lista horizontal.

Clicar em uma tag abre as fichas dessa tag; clicar nela de novo, ou no ícone do canto inferior esquerdo, volta para todas.
Fichas e tags são
alteradas apenas por quem tem permissão de escrita no repositório
(Settings → Collaborators). Não há login no site.

O ícone do canto inferior direito mostra as fichas de longe, em fileiras de 5 (com um espaço vazio à direita), com as tags como
quadrados coloridos e um código gerado a partir da data
(ex.: `26JAN04-F-REG`: ano, mês, dia, F de ficha, REG de regular). Clicar numa ficha (ou no ícone de novo, ou Esc) volta a aproximar.

A lupa do canto superior direito busca por nome de tag ou por código de ficha
(ex.: `jan04`). Escolher um código leva até a ficha.
Com `+` é possível combinar tags (ex.: `leitura + ideia`): aparecem só as fichas que têm todas.

## Adicionar uma ficha

1. Coloque a imagem em `fichas/` (ex.: `fichas/0005.png`).
2. Acrescente uma entrada em `data/fichas.json`:

```json
{ "id": "0005", "titulo": "Título", "data": "2026-12-05", "imagem": "fichas/0005.png", "tags": ["ideia"] }
```

`data` (AAAA-MM-DD) define a ordem cronológica. `titulo` é opcional e não aparece na tela (serve de descrição da imagem para leitores de tela).
Os nomes de arquivo diferenciam maiúsculas de minúsculas no GitHub Pages.

As fichas são exibidas todas no formato 3:2 (6 x 9). Digitalize nessa proporção: o que
sobrar nas bordas é aparado.

## Frente e verso

Uma ficha tem frente (`"imagem"`) e, opcionalmente, verso: a digitalização das costas dela.
Coloque o arquivo em `fichas/` e acrescente à ficha:

```json
"verso": "fichas/0005-verso.png"
```

Na visão de uma ficha, clicar vira e mostra o verso; clicar de novo volta à frente.
Use um verso do mesmo tamanho da frente. Sem `verso`, a ficha não vira.

## Chanfro

Acrescente `"chanfro": true` à ficha para arredondar levemente os quatro cantos da imagem.

## Relacionar fichas

Acrescente `"relacionadas"` com os `id` das outras fichas. Basta registrar em uma delas: a
ligação vale nos dois sentidos.

```json
"relacionadas": ["0002", "teste-004"]
```

Na visão de uma ficha, o ícone de elos (à direita, na altura das tags) encolhe a ficha e mostra
as relacionadas ao lado, ligadas à ficha raiz por linhas tracejadas, e vira um botão de voltar; as tags por extenso somem até sair. Clicar numa relacionada a troca de lugar com a
maior; a seta ao lado leva até ela.

Ao clicar na seta que leva a uma relacionada, a ficha abre isolada: as outras somem, a rolagem e o botão de zoom ficam desligados, e a ficha
de onde se veio fica no canto esquerdo da tela, bem pequena e com um tracejado girando, com um botão de seta para a esquerda que volta a ela.

## Ficha longa (bloco)

Quando um assunto ocupa mais de um papel, cadastre uma única ficha com `"paginas"` no lugar de
`"imagem"`, na ordem de leitura:

```json
{ "id": "0007", "titulo": "Texto longo", "data": "2026-04-10", "tags": ["leitura"],
  "paginas": ["fichas/0007-1.png", "fichas/0007-2.png", "fichas/0007-3.png"] }
```

Ela aparece como um monte. Na visão de uma ficha, os números no canto superior esquerdo trocam
a página. Um bloco não pode ter `"verso"`.

## Apresentação

Na primeira visita, depois do "clique para entrar", abre uma página que explica o fichário, com desenhos, funcionalidades e a legenda
das tags (lida de `data/tags.json`), ao som de um acorde de ré no piano (gravado: Salamander Grand Piano, de Alexander Holm, CC BY 3.0), com contrabaixo. Ele varia a cada vez:
de sétima, de nona ou com 13, às vezes passando de um a outro, junto ou arpejado, e às vezes com um trinado.
Quando o acorde termina aparece um botão. Para sair, segure o botão: ele se preenche enquanto soa uma virada de bateria (soltando antes do fim, ela toca de trás para a frente) (Esc sai direto).
O navegador lembra que ela já foi vista; para rever, abra o endereço com `?apresentacao`.

## Sons

Trocar de página numa ficha longa (papel e, mais baixo, uma nota de xilofone cujo tom varia com a página, com um glockenspiel dissonante de 0,1 s por cima, ambos sintetizados no `site.js`) e filtrar por tag na visão de longe têm som. Os arquivos ficam
em `sons/` (origem e tratamento em `sons/LEIA.txt`).

Quando uma ficha com link (relacionadas) entra em foco na visão de uma ficha, soa um cacho de senoides (sintetizado no `site.js`) sobre um acorde diferente a cada vez, com um baixo saturado, por 0,5 s. Ao clicar no botão de link, o mesmo acorde soa em arpejo de dente de serra, comprimido, sobre senoides graves. Numa ficha que é pilha e tem link, o cacho usa as notas do mesmo acorde. Quando uma pilha entra em foco na visão de uma ficha, toca um cacho de xilofones e glockenspiel (sintetizado),
tanto mais cheio quanto mais páginas ela tiver (até seis).

Ao rolar para outra ficha na visão de uma ficha, soa um clique curto.

## Abertura

A página começa escura com "clique para entrar". Navegadores só deixam tocar som depois de um
clique ou tecla; essa abertura garante isso.

O botão de aproximar/afastar toca um sopro (sintetizado), um bumbo gravado, mais alto, e uma nota de contrabaixo elétrico (gravações em `sons/`). Ao afastar, o sopro e o bumbo soam mais graves; ao aproximar, mais agudos. O contrabaixo faz um ré ao afastar e um fá ao aproximar, sempre graves.

O ícone de alto-falante, abaixo da lupa, liga e desliga todos os sons; o navegador guarda a escolha.

Com uma tag aberta, na visão de uma ficha, um quadrado na cor dela fica no meio da borda esquerda.
No zoom out, o nome da tag vai para a direita, seguido da cor dela até a borda, e não rola com a grade.

## Criar uma tag

Acrescente em `data/tags.json` e use o `id` nas fichas:

```json
{ "id": "memoria", "nome": "memória", "cor": "#7c3aed" }
```

Use `id` sem espaços nem acentos e cor no formato `#rrggbb`.
A cor é aplicada ao texto sobre fundo quase preto, então prefira tons claros.

## Testar no computador

```
python validar.py
python -m http.server 8000
```

Abra http://localhost:8000. Abrir o `index.html` com duplo clique não funciona.

## Publicar

1. Crie um repositório no GitHub e envie estes arquivos para a branch `main`.
2. Em Settings → Pages, escolha "Deploy from a branch", `main`, pasta `/ (root)`.

As fichas de exemplo (0001–0004) usam todas a mesma imagem; substitua-as pelas reais.
