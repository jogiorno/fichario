// index.html mostra todas as fichas; index.html?tag=ideia mostra só as dessa tag.
const alvo = document.getElementById("fichas");

async function ler(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${url}: erro ${r.status}`);
  return r.json();
}

const tagsAbertas = () => new URLSearchParams(location.search).getAll("tag");

function etiqueta(tag, ativas) {
  // A tag da tela em que se está é só um traço em pé na cor dela, sem clique; com o mouse em cima,
  // ele se abre na palavra.
  if (ativas.includes(tag.id)) {
    const marca = document.createElement("span");
    marca.className = "tag atual";
    marca.role = "img";
    marca.ariaLabel = tag.nome;
    marca.style.color = tag.cor;
    marca.dataset.tag = tag.id;
    const palavra = document.createElement("span");
    palavra.textContent = tag.nome;
    marca.append(palavra);
    // O ciclo (abrir, mostrar a palavra, fechar) vai até o fim mesmo que o mouse saia; outro só começa
    // depois de a marca ter voltado a ser traço.
    let emCiclo = false;
    let sobre = false;
    const abrir = (sim) => {
      marca.classList.toggle("aberta", sim);
      marca.style.width = sim ? `${palavra.offsetWidth}px` : "";
    };
    marca.addEventListener("pointerenter", async () => {
      sobre = true;
      if (emCiclo || alvo.classList.contains("longe")) return;
      emCiclo = true;
      abrir(true);
      await pausa(900); // abrir (0,35 s) e um tempo para ler
      // Com o mouse ainda em cima, a palavra fica.
      if (sobre) await new Promise((r) => marca.addEventListener("pointerleave", r, { once: true }));
      abrir(false);
      await pausa(350); // fechar
      emCiclo = false;
    });
    marca.addEventListener("pointerleave", () => (sobre = false));
    return marca;
  }
  const a = document.createElement("a");
  a.className = "tag";
  a.textContent = tag.nome;
  // O balão com o nome só de longe, onde a tag é um quadrado; com a palavra à vista, seria repetição.
  a.addEventListener("pointerenter", () => {
    if (alvo.classList.contains("longe") && alvo.contains(a)) a.title = tag.nome;
    else a.removeAttribute("title");
  });
  a.href = `?tag=${encodeURIComponent(tag.id)}`;
  a.style.color = tag.cor;
  a.dataset.tag = tag.id;
  return a;
}

function virar(frente, caminhoDoVerso) {
  const verso = document.createElement("img");
  verso.src = caminhoDoVerso;
  verso.alt = `${frente.alt} (verso)`;
  verso.decode().catch(() => {});

  const faces = [frente, verso].map((img, i) => {
    const face = document.createElement("span");
    face.className = i ? "face verso" : "face";
    face.append(img);
    return face;
  });
  faces[1].ariaHidden = "true";

  const giro = document.createElement("span");
  giro.className = "giro";
  giro.append(...faces);

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "vira";
  botao.append(giro);
  let girando = false;
  botao.addEventListener("click", () => {
    if (girando) return;
    const virada = botao.classList.toggle("virada");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Durante o giro a ficha recua o quanto a borda da frente avançaria,
      // para ela não crescer e ser cortada pela tela.
      const [de, para] = virada ? [0, 180] : [180, 0];
      const meia = giro.offsetWidth / 2;
      const quadros = (atraso) => Array.from({ length: 25 }, (_, i) => {
        const angulo = de + ((para - de) * i) / 24;
        const recuo = meia * Math.abs(Math.sin((angulo * Math.PI) / 180));
        return { transform: `perspective(2500px) translateZ(${-recuo}px) rotateY(${angulo - atraso}deg)` };
      });
      girando = true;
      const giros = faces.map((face, i) => face.animate(quadros(i * 180),
        { duration: 700, easing: "cubic-bezier(.45, .05, .55, .95)" }));
      Promise.allSettled(giros.map((g) => g.finished)).then(() => (girando = false));
    }
    faces[0].ariaHidden = String(virada);
    faces[1].ariaHidden = String(!virada);
  });
  return botao;
}

// Código da ficha, ex.: 26JAN04-F-REG (ano, mês, dia, F de ficha, REG de regular).
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
function textoDoCodigo(f) {
  const [ano, mes, dia] = f.data.split("-");
  return `${ano.slice(2)}${MESES[mes - 1]}${dia}-F-REG`;
}
function codigo(f) {
  const etiquetaDoCodigo = document.createElement("span");
  etiquetaDoCodigo.className = "codigo";
  etiquetaDoCodigo.textContent = textoDoCodigo(f);
  return etiquetaDoCodigo;
}

let tags = new Map();
let acervo = [];
const relacoes = new Map(); // id da ficha -> ids das relacionadas

async function mostrar() {
  const [listaTags, fichas] = await Promise.all([ler("data/tags.json"), ler("data/fichas.json")]);
  tags = new Map(listaTags.map((t) => [t.id, t]));
  // Ordem cronológica: da mais antiga para a mais recente.
  // Ficha longa: cadastrada em bloco, com várias páginas; a primeira é a que aparece.
  for (const f of fichas) if (f.paginas) f.imagem = f.paginas[0];
  acervo = fichas.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
  // Basta registrar "relacionadas" em uma das fichas: a ligação vale para as duas.
  const ligar = (a, b) => relacoes.set(a, (relacoes.get(a) ?? new Set()).add(b));
  for (const f of acervo) {
    for (const outra of f.relacionadas ?? []) {
      ligar(f.id, outra);
      ligar(outra, f.id);
    }
  }
  montar();
}

const ICONE_ELOS = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
  <path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6"/></svg>`;

function botaoDeRelacoes(id) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "elos";
  b.title = b.ariaLabel = "Ver fichas relacionadas";
  b.innerHTML = ICONE_ELOS; // texto fixo, definido acima
  b.addEventListener("click", () => {
    const ficha = b.closest("article");
    if (aberta?.ficha !== ficha) tocarArpejo(); // só ao abrir; ao voltar à ficha, não
    abrirRelacoes(id, ficha);
  });
  return b;
}

// ---- Relações: a ficha encolhe dentro do próprio espaço e as relacionadas surgem ao lado ----
let aberta = null; // { ficha, painel } enquanto as relações estão à mostra
const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const SUAVE = "cubic-bezier(.4, 0, .2, 1)";

// Colunas e largura das relacionadas: a combinação que dá as maiores cartas na área livre.
function grade(n, largura, altura, vao, legenda) {
  let melhor = { colunas: 1, w: 0 };
  for (let colunas = 1; colunas <= n; colunas++) {
    const linhas = Math.ceil(n / colunas);
    const w = Math.min((largura - (colunas - 1) * vao) / colunas,
      ((altura - (linhas - 1) * vao) / linhas - legenda) * 1.5);
    if (w > melhor.w) melhor = { colunas, w };
  }
  return melhor;
}

const ICONE_VOLTAR = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
  <path d="M9 14 4 9l5-5M4 9h10.500a5.5 5.500 0 0 1 0 11H11"/></svg>`;

// Um quadrado na cor de cada tag da ficha (o nome aparece ao passar o mouse).
function quadrados(f) {
  const grupo = document.createElement("span");
  grupo.className = "quadrados";
  grupo.append(...(f.tags ?? []).filter((t) => tags.has(t)).map((t) => {
    const q = document.createElement("i");
    q.style.background = tags.get(t).cor;
    q.title = tags.get(t).nome;
    return q;
  }));
  return grupo;
}

function trocarIcone(ficha, expandida) {
  const b = ficha.querySelector(".elos");
  b.innerHTML = expandida ? ICONE_VOLTAR : ICONE_ELOS; // textos fixos
  b.title = b.ariaLabel = expandida ? "Voltar à ficha principal" : "Ver fichas relacionadas";
}

// Leva a carta até o lugar { x, y, w }, partindo de onde ela está.
function pousar(carta, lugar, duracao) {
  const de = carta.style.width && { x: parseFloat(carta.style.left), y: parseFloat(carta.style.top), w: parseFloat(carta.style.width) };
  Object.assign(carta.style, { left: `${lugar.x}px`, top: `${lugar.y}px`, width: `${lugar.w}px` });
  if (!de || !duracao || semMovimento()) return null;
  return carta.animate(
    [{ transform: `translate(${de.x - lugar.x}px, ${de.y - lugar.y}px) scale(${de.w / lugar.w})` }, { transform: "none" }],
    { duration: duracao, easing: SUAVE });
}

// Marca o elemento como "movendo" até a animação mais recente dele terminar.
function ocultarEnquanto(elemento, animacao) {
  if (!animacao) return;
  elemento.movimento = animacao;
  elemento.classList.add("movendo");
  animacao.finished.catch(() => {}).then(() => {
    if (elemento.movimento === animacao) elemento.classList.remove("movendo");
  });
}

// As tags por extenso saem de cena enquanto as relações estão à mostra.
function alternarPalavras(ficha, ocultar, imediato) {
  ficha.classList.toggle("sem-palavras", ocultar);
  if (imediato || semMovimento()) return;
  const visivel = { opacity: 1, transform: "none", visibility: "visible" };
  const sumida = { opacity: 0, transform: "translateY(8px)", visibility: "hidden" };
  ficha.querySelectorAll(".tags .tag").forEach((tag, i) => tag.animate(
    ocultar ? [visivel, sumida] : [sumida, visivel],
    { duration: 320, delay: (ocultar ? 0 : 140) + i * 50, easing: SUAVE, fill: "backwards" }));
}

function abrirRelacoes(id, ficha) {
  if (ampliando) return;
  if (aberta) return fecharRelacoes(); // o mesmo botão, agora "voltar"
  parar();
  ficha.querySelector(".relacionadas")?.remove(); // sobra de um fechamento em andamento
  const imagem = ficha.firstElementChild;
  const W = imagem.offsetWidth;
  const H = imagem.offsetHeight;
  const original = acervo.find((f) => f.id === id);
  const outras = acervo.filter((f) => relacoes.get(id)?.has(f.id));
  const vao = Math.max(9, W * 0.015);
  const respiro = Math.max(52, vao * 2); // entre a ficha maior e as menores: o código vertical
  const principal = W * 0.64;
  let legenda = 15; // altura do código com os quadrados ao lado
  let { colunas, w } = grade(outras.length, W - principal - respiro, H, vao, legenda);
  if (Math.min(w, principal * 0.5) < 125) {
    legenda = 27; // não cabem lado a lado
    ({ colunas, w } = grade(outras.length, W - principal - respiro, H, vao, legenda));
  }
  const tamanho = Math.min(w, principal * 0.5);
  const linhas = Math.ceil(outras.length / colunas);
  const topo = (H - (linhas * (tamanho / 1.5 + legenda) + (linhas - 1) * vao)) / 2;

  const maior = { x: 0, y: (H - principal / 1.5) / 2, w: principal };
  const menores = outras.map((_, i) => ({
    x: principal + respiro + (i % colunas) * (tamanho + vao),
    y: topo + Math.floor(i / colunas) * (tamanho / 1.5 + legenda + vao),
    w: tamanho,
  }));

  const painel = document.createElement("div");
  painel.className = legenda > 15 ? "relacionadas justo" : "relacionadas";
  painel.style.height = `${H}px`;
  const codigoDaFicha = ficha.querySelector(".codigo");

  const seta = document.createElement("button");
  seta.type = "button";
  seta.className = "ir";
  seta.hidden = true;
  // Desenho em vez do caractere "→", que não fica no centro em todas as fontes.
  seta.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg>';
  // Abaixo da ficha grande, alinhado à borda direita dela (o botão tem 46 px; a folga passa do monte).
  Object.assign(seta.style, { left: `${principal - 46}px`, top: `${maior.y + principal / 1.5 + 14}px` });

  // Fios tracejados de cada relacionada até a ficha raiz, por trás das cartas (aparecem nos vãos).
  const fios = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  fios.setAttribute("class", "fios");
  fios.setAttribute("aria-hidden", "true");
  const ligarFios = () => {
    const lugar = (carta) => {
      const x = parseFloat(carta.style.left);
      const w = parseFloat(carta.style.width);
      return { x, w, y: parseFloat(carta.style.top) + w / 3, grande: carta.classList.contains("maior") };
    };
    const [raiz, ...demais] = cartas.map(lugar);
    fios.replaceChildren(...demais.map((outra) => {
      let desenho;
      if (raiz.grande || outra.grande) { // reta entre a grande (borda direita) e a pequena (borda esquerda)
        const [g, p] = raiz.grande ? [raiz, outra] : [outra, raiz];
        desenho = `M${p.x} ${p.y}L${g.x + g.w} ${g.y}`;
      } else { // entre duas pequenas: um arco pela esquerda, sem passar por cima das cartas e dos códigos
        const folga = Math.min(26, 12 + Math.abs(outra.y - raiz.y) * 0.03); // curta: o código vertical fica ao lado
        desenho = `M${outra.x} ${outra.y}C${outra.x - folga} ${outra.y} ${raiz.x - folga} ${raiz.y} ${raiz.x} ${raiz.y}`;
      }
      const fio = document.createElementNS("http://www.w3.org/2000/svg", "path");
      fio.setAttribute("d", desenho);
      return fio;
    }));
  };

  let emDestaque; // carta que está no lugar maior
  const destacarCarta = (carta) => {
    emDestaque = carta;
    carta.classList.add("maior");
    const f = carta.ficha;
    codigoDaFicha.textContent = textoDoCodigo(f);
    codigoDaFicha.prepend(quadrados(f));
    seta.hidden = f === original;
    seta.title = seta.ariaLabel = `Ir para a ficha ${textoDoCodigo(f)}`;
  };
  // Leva à ficha em destaque, isolada: as outras somem e ficam só ela e a miniatura da origem.
  const seguir = async (isolada) => {
    const destino = emDestaque.ficha.id;
    fecharRelacoes();
    await irPara(destino);
    mostrarOrigem(original); // a ficha de onde se veio, pequena no canto, com o botão de voltar
    if (isolada) isolar(destino);
  };
  seta.addEventListener("click", () => {
    somDaSeta(false);
    seguir(true);
  });

  const cartas = [original, ...outras].map((f, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = f.chanfro ? "elo chanfro" : "elo";
    b.ficha = f;
    b.ariaLabel = `Ficha ${textoDoCodigo(f)}`;
    const img = document.createElement("img");
    // A principal aparece com a face que estava à mostra.
    img.src = !i && imagem.classList.contains("virada") ? f.verso : f.imagem;
    const atual = !i && f.paginas ? Number(ficha.dataset.pagina ?? 0) : 0;
    if (atual) img.src = f.paginas[atual];
    img.alt = "";
    const nome = document.createElement("span");
    nome.className = "legenda";
    nome.append(quadrados(f), textoDoCodigo(f));
    b.ariaLabel += (f.tags ?? []).length ? `, tags: ${f.tags.map((t) => tags.get(t)?.nome ?? t).join(", ")}` : "";
    b.append(emMonte(f, img, atual), nome);
    if (!i) {
      // A ficha de onde se partiu: quando vai para o lugar pequeno, ganha um tracejado que gira.
      b.classList.add("raiz");
      b.insertAdjacentHTML("beforeend", '<span class="contorno" aria-hidden="true"><svg><rect width="100%" height="100%"/></svg></span>');
    }
    b.addEventListener("click", () => {
      if (b === emDestaque) {
        if (f === original) fecharRelacoes();
        return;
      }
      // Troca de lugar: a clicada vai para o espaço maior e a maior, para o dela.
      const anterior = emDestaque;
      const lugar = { x: parseFloat(b.style.left), y: parseFloat(b.style.top), w: parseFloat(b.style.width) };
      anterior.classList.remove("maior");
      const ida = pousar(anterior, lugar, 480);
      destacarCarta(b);
      const vinda = pousar(b, maior, 480);
      // Enquanto se movem, as duas ficam sem código e sem quadrados.
      ocultarEnquanto(anterior, ida);
      ocultarEnquanto(b, vinda);
      ocultarEnquanto(codigoDaFicha, vinda);
      ocultarEnquanto(seta, vinda); // reaparece quando a ficha chega
      ligarFios(); // já nos lugares novos
      ocultarEnquanto(fios, vinda);
    });
    return b;
  });
  painel.append(fios, ...cartas, seta);
  ficha.append(painel);
  imagem.style.visibility = "hidden";
  aberta = { ficha, painel, original: cartas[0], cheia: { x: 0, y: 0, w: W }, codigo: textoDoCodigo(original) };
  trocarIcone(ficha, true);
  alternarPalavras(ficha, true);

  pousar(cartas[0], aberta.cheia);
  destacarCarta(cartas[0]);
  pousar(cartas[0], maior, 500);
  cartas.slice(1).forEach((carta, i) => pousar(carta, menores[i]));
  ligarFios();
  if (!semMovimento()) fios.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 480, fill: "backwards" });

  // O código acompanha a borda direita e a base da ficha maior.
  const junto = `translate(${principal - W}px, ${-maior.y}px) rotate(180deg)`;
  codigoDaFicha.style.transform = junto;
  if (semMovimento()) return;
  codigoDaFicha.animate([{ transform: "rotate(180deg)" }, { transform: junto }], { duration: 500, easing: SUAVE });
  cartas.slice(1).forEach((carta, i) => carta.animate(
    [{ transform: "translateX(-24px)", opacity: 0 }, { transform: "none", opacity: 1 }],
    { duration: 420, delay: 180 + i * 50, easing: SUAVE, fill: "backwards" }));
}

function fecharRelacoes(imediato) {
  if (!aberta) return;
  const { ficha, painel, original, cheia, codigo } = aberta;
  aberta = null;
  const imagem = ficha.firstElementChild;
  const codigoDaFicha = ficha.querySelector(".codigo");
  const junto = codigoDaFicha.style.transform;
  codigoDaFicha.style.transform = "";
  codigoDaFicha.textContent = codigo;
  codigoDaFicha.classList.remove("movendo");
  trocarIcone(ficha, false);
  alternarPalavras(ficha, false, imediato === true);
  const terminar = () => {
    painel.remove();
    if (aberta?.ficha !== ficha) imagem.style.visibility = "";
  };
  if (imediato === true || semMovimento()) return terminar();
  painel.inert = true;
  codigoDaFicha.animate([{ transform: junto }, { transform: "rotate(180deg)" }], { duration: 420, easing: SUAVE });
  for (const outra of painel.querySelectorAll(".elo, .ir, .fios")) {
    if (outra !== original) outra.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
  }
  original.classList.add("maior"); // volta por cima das outras
  pousar(original, cheia, 420).finished.finally(terminar);
}

// Prato de condução gravado (sons/LEIA.txt), inteiro e 5 semitons acima, ao clicar na seta que leva a uma relacionada.
// Na seta para a esquerda (voltar), o começo do mesmo prato (1,6 s) de trás para a frente, tocado mais
// rápido: dura 0,8 s e cresce até a batida.
let rideReverso = null;
function reverso() {
  if (rideReverso) return rideReverso;
  const original = amostras.get("ride");
  const quantas = Math.min(original.length, Math.round(original.sampleRate * 1.6));
  const entrada = Math.round(original.sampleRate * 0.3); // fade de entrada, para o corte não estalar
  rideReverso = audio.createBuffer(original.numberOfChannels, quantas, original.sampleRate);
  for (let canal = 0; canal < original.numberOfChannels; canal++) {
    const dados = original.getChannelData(canal).slice(0, quantas).reverse();
    for (let i = 0; i < entrada; i++) dados[i] *= i / entrada;
    rideReverso.getChannelData(canal).set(dados);
  }
  return rideReverso;
}
function somDaSeta(voltando) {
  if (audio?.state !== "running" || !amostras.has("ride")) return;
  const prato = audio.createBufferSource();
  const nivel = audio.createGain();
  prato.buffer = voltando ? reverso() : amostras.get("ride");
  prato.playbackRate.value = voltando ? 2 : 2 ** (5 / 12);
  nivel.gain.value = 0.15;
  prato.connect(nivel).connect(mestre);
  prato.start();
}

// Ficha de origem: miniatura no canto esquerdo (fora da ficha e dos demais controles) com um botão de volta.
const origem = document.getElementById("origem");
let origemId = null;
function mostrarOrigem(f) {
  origemId = f.id;
  origem.querySelector("img").src = f.imagem;
  origem.querySelector(".miniatura").classList.toggle("chanfro", !!f.chanfro);
  origem.querySelector("button").title = origem.querySelector("button").ariaLabel = `Voltar à ficha ${textoDoCodigo(f)}`;
  origem.hidden = false;
  origem.classList.remove("entra");
  void origem.offsetWidth; // reinicia a animação de entrada
  origem.classList.add("entra");
}
// Visão isolada: só a ficha escolhida aparece (as outras ficam escondidas) até se sair dela.
let isoladaId = null;
function isolar(id) {
  isoladaId = id;
  alvo.classList.add("isolado");
  alvo.querySelectorAll(".tags").forEach((t) => (t.inert = true)); // aqui as tags são só quadrados
}
function desisolar() {
  isoladaId = null;
  alvo.classList.remove("isolado");
  const emFocoAgora = alvo.querySelector("article.destaque .tags");
  if (emFocoAgora) emFocoAgora.inert = false;
}
function esconderOrigem() {
  origemId = null;
  origem.hidden = true;
}
// A ficha isolada continua isolada durante toda a volta (escurecer, trocar, reacender): só depois as
// vizinhas reaparecem, com um fade, para não surgirem ao lado dela enquanto a tela ainda está clara.
let voltando = false;
origem.querySelector("button").addEventListener("click", async () => {
  if (voltando) return;
  somDaSeta(true);
  const id = origemId;
  voltando = true;
  esconderOrigem();
  await irPara(id);
  voltando = false;
  desisolar();
});

// Com as relações abertas, clicar no vazio do espaço da ficha fecha.
document.addEventListener("click", (ev) => {
  if (!aberta || ev.target.closest(".elo, .elos, .ir, .tags") || !aberta.ficha.contains(ev.target)) return;
  ev.preventDefault();
  ev.stopPropagation();
  fecharRelacoes();
}, true);
addEventListener("keydown", (ev) => { if (ev.key === "Escape") fecharRelacoes(); });
addEventListener("resize", () => fecharRelacoes(true));
// Passar para outra ficha também fecha.
for (const tipo of ["wheel", "touchmove"]) {
  document.getElementById("fichas").addEventListener(tipo, () => fecharRelacoes(), { passive: true });
}

// Desenha as fichas pedidas pelo endereço (todas, ou as de uma tag).
// ---- Sons (CC0, de kenney.nl, com bitcrush e modulação de frequência; ver sons/LEIA.txt) ----
const SONS = ["pagina-1", "pagina-2", "pagina-3", "pagina-original-2", "pagina-original-3",
  "embaralhar", "espalhar", "baixo-re", "bumbo", "hihat", "snare", "ride", "virada", "ligar", "bop", "caixa",
  "bat-bumbo", "bat-aro", "bat-tom", "bat-surdo", "bat-chimbal", "bat-prato", "bat-cupula"];
const ContextoDeAudio = window.AudioContext ?? window.webkitAudioContext;
const audio = ContextoDeAudio ? new ContextoDeAudio() : null;
const amostras = new Map();
const VOLUME = 0.45; // de todos os efeitos (1 = sem redução)
// Saída de tudo o que o site toca: o botão de som zera o volume aqui.
const mestre = audio && audio.createGain();
const REFORCO = 1.33; // volume geral: 33% acima (o cacho das pilhas compensa e fica como era)
if (mestre) mestre.gain.value = REFORCO;
// Todos os sons passam pelo mesmo barramento, com um compressor que os cola num só gesto.
const bus = audio && audio.createDynamicsCompressor();
if (bus) {
  bus.threshold.value = -24; // dB
  bus.knee.value = 8;
  bus.ratio.value = 6;
  bus.attack.value = 0.003;  // s
  bus.release.value = 0.18;
  // Volume geral dos efeitos, depois do compressor.
  const geral = audio.createGain();
  geral.gain.value = VOLUME;
  bus.connect(geral).connect(mestre);
  mestre.connect(audio.destination);
}
if (audio) {
  for (const nome of SONS) {
    fetch(`sons/${nome}.wav`)
      .then((r) => r.arrayBuffer())
      .then((dados) => audio.decodeAudioData(dados, (b) => amostras.set(nome, b)))
      .catch(() => {}); // sem som, o site funciona igual
  }
  // O navegador só libera o áudio depois de um gesto de quem visita.
  for (const gesto of ["pointerdown", "keydown"]) {
    addEventListener(gesto, () => {
      if (audio.state === "suspended") audio.resume();
      reverberacao(); // preparada antes, para o primeiro clique não atrasar
    }, { capture: true, passive: true });
  }
}

const GRAVE = 0.65; // papel e cartas tocados mais devagar soam mais graves
// "aereo" tira os graves. "duracao" (s) corta o som, com um fecho curto para não estalar.
const VIRADA = 0.1; // s: quanto dura o som de virar a página
function tocar(nome, volume = 0.5, taxa = GRAVE * (0.93 + Math.random() * 0.14), aereo = false, duracao = 0, desde = 0, soltura = 0.015) { // nunca soa igual
  if (!audio || !amostras.has(nome)) return;
  const fonte = audio.createBufferSource();
  const ganho = audio.createGain();
  fonte.buffer = amostras.get(nome);
  fonte.playbackRate.value = taxa;
  ganho.gain.value = volume;
  let saida = fonte.connect(ganho);
  if (aereo) {
    const semGraves = audio.createBiquadFilter();
    semGraves.type = "highpass";
    semGraves.frequency.value = 2200;
    saida = saida.connect(semGraves);
  }
  saida.connect(bus);
  const agora = audio.currentTime;
  fonte.start(agora, desde); // "desde": ponto da gravação, em segundos
  if (duracao) {
    ganho.gain.setValueAtTime(volume, agora + duracao - soltura);
    ganho.gain.linearRampToValueAtTime(0, agora + duracao);
    fonte.stop(agora + duracao);
  }
}

// Reverberação curta: a resposta de uma sala pequena imitada com ruído que vai sumindo.
let sala = null;
function reverberacao() {
  if (sala) return sala;
  const amostrasDaSala = Math.round(audio.sampleRate * 0.3);
  const resposta = audio.createBuffer(2, amostrasDaSala, audio.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const dados = resposta.getChannelData(canal);
    for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 3.5;
  }
  sala = audio.createConvolver();
  sala.buffer = resposta;
  const retorno = audio.createGain();
  retorno.gain.value = 0.2; // quanto da sala se ouve
  sala.connect(retorno).connect(bus);
  return sala;
}

// Nota de xilofone abafada e seca, sintetizada na hora: fundamental e um parcial (3x) que
// some quase de imediato, sob um filtro passa-baixa. "atraso" é em segundos.
// Cada página tem seu tom, numa escala pentatônica a partir do dó grave (dó ré mi sol lá, e sobe
// uma oitava); depois da décima página a escala recomeça.
const PENTATONICA = [0, 2, 4, 7, 9];
function tomDaPagina(i) {
  const n = i % 10;
  return 261.63 * 2 ** ((PENTATONICA[n % 5] + 12 * Math.floor(n / 5)) / 12);
}

function xilofone(atraso = 0, hz = 261.63, volume = 0.11, corpo = 0.1, comSala = true) { // abaixo do papel
  if (!audio) return;
  const batida = audio.currentTime + atraso;
  const abafador = audio.createBiquadFilter();
  abafador.type = "lowpass";
  abafador.frequency.value = Math.max(550, hz * 1.5); // as notas mais altas não somem
  abafador.connect(bus);               // som direto
  if (comSala) abafador.connect(reverberacao()); // e o eco da sala
  for (const [multiplo, forca, duracao] of [[1, 1, corpo], [3, 0.2, Math.min(0.03, corpo / 2)]]) {
    const onda = audio.createOscillator();
    const ganho = audio.createGain();
    onda.frequency.value = hz * multiplo;
    ganho.gain.setValueAtTime(0, batida);
    ganho.gain.linearRampToValueAtTime(volume * forca, batida + 0.003);
    ganho.gain.exponentialRampToValueAtTime(0.001, batida + duracao);
    onda.connect(ganho).connect(abafador);
    onda.start(batida);
    onda.stop(batida + duracao + 0.02);
  }
}

// Nota de glockenspiel seca, de 0,1 s: os parciais metálicos das barras, sem sala.
function glockenspiel(hz, volume = 0.045) {
  if (!audio) return;
  const batida = audio.currentTime;
  for (const [multiplo, forca, parte] of BARRAS.glockenspiel.parciais) {
    const onda = audio.createOscillator();
    const ganho = audio.createGain();
    onda.frequency.value = hz * multiplo;
    ganho.gain.setValueAtTime(0, batida);
    ganho.gain.linearRampToValueAtTime(volume * forca, batida + 0.003);
    ganho.gain.exponentialRampToValueAtTime(0.001, batida + 0.1 * parte);
    onda.connect(ganho).connect(bus);
    onda.start(batida);
    onda.stop(batida + 0.1);
  }
}

// ---- Igreja (parte das notas do cacho das pilhas soa nela) ----
// Monta, no contexto "ctx", a entrada comum: som direto, eco que se repete e uma nave de igreja.
function ambienteDosSinos(ctx, destino) {
  const ambiente = ctx.createGain();
  const ar = ctx.createBiquadFilter(); // só limpa o subgrave do que volta, para não embolar
  ar.type = "highpass";
  ar.frequency.value = 70;

  const eco = ctx.createDelay(1);
  eco.delayTime.value = 0.37;
  const repete = ctx.createGain();
  repete.gain.value = 0.08; // o eco quase não se repete
  const veu = ctx.createBiquadFilter();
  veu.type = "lowpass";
  veu.frequency.value = 1500;
  ambiente.connect(eco);
  eco.connect(veu).connect(repete).connect(eco);

  // Nave grande: cauda de 1,8 s, que demora um pouco a chegar (paredes distantes) e vai
  // perdendo os agudos conforme se apaga.
  const taxa = ctx.sampleRate;
  const duracao = Math.round(taxa * 1.8);
  const espera = Math.round(taxa * 0.07);
  const resposta = ctx.createBuffer(2, duracao, taxa);
  for (let canal = 0; canal < 2; canal++) {
    const dados = resposta.getChannelData(canal);
    let suave = 0;
    for (let i = espera; i < duracao; i++) {
      const t = (i - espera) / (duracao - espera);
      const abertura = 0.6 - 0.52 * t; // 1 = todos os agudos
      suave += abertura * (Math.random() * 2 - 1 - suave);
      dados[i] = suave * Math.exp(-4.2 * t) * (1 - t);
    }
  }
  const salaGrande = ctx.createConvolver();
  salaGrande.buffer = resposta;
  const retorno = ctx.createGain();
  retorno.gain.value = 0.3; // a igreja, bem de longe

  ambiente.connect(destino);                // direto
  eco.connect(ar);                          // eco
  ambiente.connect(salaGrande);
  eco.connect(salaGrande);                  // o eco também reverbera
  salaGrande.connect(retorno).connect(ar);
  ar.connect(destino);
  return ambiente;
}

let salaAoVivo = null; // a igreja é montada uma vez só

// ---- Fichas longas (blocos): um monte de papéis e a numeração das páginas ----
const entreNumeros = (a, b) => a + Math.random() * (b - a);

// O monte contém sempre as mesmas páginas: a escolhida fica em cima e as folhas de baixo
// são as seguintes, em ordem (depois da última volta a primeira).
function arrumarFolhas(monte, f, atual) {
  for (const folha of monte.querySelectorAll(".folha")) {
    const pagina = f.paginas[(atual + Number(folha.dataset.nivel)) % f.paginas.length];
    folha.dataset.pagina = pagina;
    folha.style.backgroundImage = `url("${encodeURI(pagina)}")`;
  }
}

// Envolve a imagem de cima com as folhas de baixo, deslocadas ao acaso. O deslocamento
// existe sempre nos dois eixos (é o que dá volume), com limite curto para os lados.
function emMonte(f, img, atual = 0) {
  if (!(f.paginas?.length > 1)) return img;
  const monte = document.createElement("div");
  monte.className = "monte";
  const quantas = Math.min(f.paginas.length - 1, 5);
  const lado = Math.random() < 0.5 ? -1 : 1; // direita ou esquerda
  const totalX = lado * entreNumeros(0.8, 1.2); // % da largura: não invade a vizinha
  const totalY = entreNumeros(1.3, 2.0); // % da altura: sempre para baixo
  // Quanto o monte avança para a direita: o código se afasta o mesmo tanto.
  monte.dataset.sobra = lado > 0 ? (totalX + 0.3).toFixed(2) : "0.3";
  for (let i = quantas; i >= 1; i--) { // a mais funda primeiro
    const folha = document.createElement("i");
    folha.className = "folha";
    const parte = (i - entreNumeros(0, 0.3)) / quantas; // passos irregulares, sempre em ordem
    folha.dataset.nivel = i; // 1 = logo abaixo da de cima
    // O CSS aplica o deslocamento (e o amplia na visão de longe).
    folha.style.setProperty("--x", `${totalX * parte}%`);
    folha.style.setProperty("--y", `${totalY * parte}%`);
    folha.style.setProperty("--giro", `${entreNumeros(-0.25, 0.25)}deg`);
    folha.style.setProperty("--fundo", i / quantas); // quanto mais funda, mais escura
    monte.append(folha);
  }
  monte.append(img);
  arrumarFolhas(monte, f, atual);
  return monte;
}

const numeracao = document.getElementById("paginas");
let numerada = null; // ficha cujas páginas estão listadas

// Pilha em foco: um cacho de xilofones agudos sobre notas de glockenspiel mais graves.
// A cada vez muda o acorde, o número de notas e a distribuição. Quanto mais páginas (de 2
// até 6 ou mais), mais notas, mais oitavas, acordes mais cheios, sons mais longos e espalhados.
// Cada nota sorteia seu lugar no estéreo, sua equalização, sua sala e o instante em que bate.
// Espera o foco assentar, para não soar nas pilhas que só passam enquanto se rola.
const BARRAS = {
  // parciais: [múltiplo da fundamental, força, fração da duração]
  xilofone:     { parciais: [[1, 1, 1], [3, 0.32, 0.35], [6, 0.12, 0.15]], duracao: [0.07, 0.15], volume: 0.032 },
  glockenspiel: { parciais: [[1, 1, 1], [2.76, 0.3, 0.55], [5.4, 0.12, 0.3]], duracao: [0.22, 0.45], volume: 0.028 },
};
const EQUALIZACOES = [ // [tipo, frequência, Q, ganho em dB]
  ["lowpass", 2200, 0.7, 0], ["highpass", 700, 0.7, 0], ["peaking", 900, 1, 8],
  ["peaking", 2600, 1.2, 7], ["highshelf", 3000, 0.7, -10], ["lowshelf", 500, 0.7, 7],
];

function barra(instrumento, hz, atraso, panorama, equalizacao, sala, folego = 1) {
  const { parciais, duracao, volume } = BARRAS[instrumento];
  const batida = audio.currentTime + atraso;
  const dura = (duracao[0] + Math.random() * (duracao[1] - duracao[0])) * folego;

  const eq = audio.createBiquadFilter();
  [eq.type, eq.frequency.value, eq.Q.value, eq.gain.value] = equalizacao;
  const lado = audio.createStereoPanner();
  lado.pan.value = panorama;
  eq.connect(lado);
  // O cacho não recebe o reforço geral: sai daqui já dividido por ele (som direto e salas).
  const semReforco = audio.createGain();
  semReforco.gain.value = 1 / REFORCO;
  lado.connect(semReforco);
  semReforco.connect(bus);
  // Três profundidades: quase seca, sala pequena ou a igreja (com eco).
  if (sala === "pequena") semReforco.connect(reverberacao());
  if (sala === "igreja") {
    salaAoVivo ??= ambienteDosSinos(audio, bus);
    const envio = audio.createGain();
    envio.gain.value = 0.15;
    semReforco.connect(envio).connect(salaAoVivo);
  }

  for (const [multiplo, forca, parte] of parciais) {
    const onda = audio.createOscillator();
    const ganho = audio.createGain();
    onda.frequency.value = hz * multiplo;
    ganho.gain.setValueAtTime(0, batida);
    ganho.gain.linearRampToValueAtTime(volume * forca, batida + 0.003);
    ganho.gain.exponentialRampToValueAtTime(0.0005, batida + dura * parte);
    onda.connect(ganho).connect(eq);
    onda.start(batida);
    onda.stop(batida + dura * parte + 0.02);
  }
}

// Acordes maiores (semitons acima da fundamental), todos com a terça, do mais simples ao mais cheio.
const ACORDES = [
  [0, 4, 7, 14],         // com nona
  [0, 4, 7, 11, 14],     // sétima maior e nona
  [0, 4, 7, 9, 14],      // sexta e nona
  [0, 4, 7, 11, 14, 18], // lídio: nona e quarta aumentada
  [0, 4, 7, 9, 11, 14],  // sétima maior, nona e décima terceira
];
const FUNDAMENTAIS = [-4, -2, 0, 2, 3, 5, 7]; // lá bemol, si bemol, dó, ré, mi bemol, fá, sol
let ultimoAcorde = { fundamental: null, tipo: null };

// "acorde" (notas MIDI, fundamental primeiro): quando a ficha também tem link, o cacho usa as
// mesmas notas do acorde sintetizado, para os dois soarem juntos; sem ele, sorteia um acorde maior.
function cachoDaPilha(paginas = 2, acorde = null) {
  if (!audio) return;
  const t = (Math.min(Math.max(paginas, 2), 6) - 2) / 4; // 0 = a menor pilha, 1 = a mais grossa
  const sorteio = (lista) => lista[Math.floor(Math.random() * lista.length)];
  let fundamental, tipo;
  if (acorde) {
    fundamental = acorde[0] % 12;
    if (fundamental > 7) fundamental -= 12; // mesmo registro dos cachos sorteados
    tipo = [...new Set(acorde.map((n) => (n - acorde[0]) % 12))];
  } else {
    // Nunca repete a fundamental nem o tipo do cacho anterior.
    fundamental = sorteio(FUNDAMENTAIS.filter((n) => n !== ultimoAcorde.fundamental));
    const possiveis = ACORDES.slice(Math.round(t * 2), Math.round(t * 2) + 3);
    tipo = sorteio(possiveis.filter((a) => a !== ultimoAcorde.tipo));
    ultimoAcorde = { fundamental, tipo };
  }
  const hz = (semitons) => 261.63 * 2 ** ((fundamental + semitons) / 12);
  const embaralhar = (lista) => lista.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const notas = tipo.map((n) => n % 12);
  // Terça e quinta que o acorde tiver (os sem terça usam a segunda nota; sem quinta, a oitava).
  const terca = [4, 3].find((n) => notas.includes(n)) ?? notas[1];
  const quinta = [7, 6, 8].find((n) => notas.includes(n)) ?? 12;
  const cores = embaralhar(notas.filter((n) => ![0, terca, quinta].includes(n)));
  // Xilofones agudos (a terça sempre presente): de 3 a 15, em duas e depois três oitavas.
  const oitavas = t < 0.5 ? [12, 24] : [12, 24, 36];
  const agudas = embaralhar(oitavas.flatMap((o) => notas.map((n) => n + o)).filter((n) => n !== 12 + terca));
  const xilofones = [12 + terca, ...agudas.slice(0, 2 + Math.round(t * 12))];
  // Glockenspiel embaixo: de 2 (fundamental e terça) a 7, juntando quinta, cores e a oitava.
  const graves = [0, terca, quinta, cores[0] ?? 12, cores[1] ?? 12, 12, quinta - 12].slice(0, 2 + Math.round(t * 5));
  const vozes = [...xilofones.map((n) => ["xilofone", hz(n)]), ...graves.map((n) => ["glockenspiel", hz(n)])];
  const abertura = 0.1 + t * 0.55;  // s em que as notas se espalham
  const folego = 0.75 + t * 0.7;    // quanto soam
  vozes.forEach(([instrumento, frequencia], i) => {
    // Os lados se alternam, para o cacho abrir no estéreo (mais largo nas pilhas grossas).
    const panorama = (i % 2 ? 1 : -1) * (0.1 + Math.random() * (0.35 + t * 0.5));
    const atraso = Math.random() * (instrumento === "xilofone" ? abertura : abertura * 0.6);
    // Nas pilhas finas quase não há igreja; nas grossas, bastante.
    const sorte = Math.random();
    const sala = sorte < 0.1 + t * 0.45 ? "igreja" : sorte < 0.55 + t * 0.3 ? "pequena" : "seca";
    barra(instrumento, frequencia, atraso, panorama, sorteio(EQUALIZACOES), sala, folego);
  });
}

let esperaDoCluster = 0;
function anunciarPilha(ficha) {
  clearTimeout(esperaDoCluster);
  if (!ficha || ficha.querySelector(".elos")) return; // com link, o cacho sai junto com o acorde
  esperaDoCluster = setTimeout(() => {
    // Antes do primeiro clique ou tecla o navegador não deixa tocar (e o som não deve ficar guardado).
    if (audio?.state !== "running" || document.getElementById("entrada") || ficha !== numerada || ampliando || alvo.classList.contains("longe")) return;
    cachoDaPilha(acervo.find((f) => f.id === ficha.dataset.id)?.paginas.length);
  }, 180);
}

function mostrarPaginas(ficha) {
  if (ficha === numerada) return;
  numerada = ficha;
  anunciarPilha(ficha?.querySelector(":scope > .monte") ? ficha : null);
  const f = ficha && acervo.find((f) => f.id === ficha.dataset.id);
  numeracao.hidden = !(f?.paginas?.length > 1);
  if (numeracao.hidden) return numeracao.replaceChildren();
  const img = ficha.querySelector(".monte img");
  numeracao.replaceChildren(...f.paginas.map((caminho, i) => {
    new Image().src = caminho; // já deixa a página carregada
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = i + 1;
    b.ariaLabel = `Página ${i + 1}`;
    b.ariaCurrent = String(i === Number(ficha.dataset.pagina ?? 0));
    b.addEventListener("click", () => {
      if (i === Number(ficha.dataset.pagina ?? 0)) return;
      ficha.dataset.pagina = i;
      const qual = 1 + Math.floor(Math.random() * 3);
      tocar(`pagina-${qual}`, 0.012, 1.3 + Math.random() * 0.1, true, VIRADA); // papel com bitcrush: agudo
      // O original, sem tratamento, só um pouco mais grave (o bookFlip1 fica de fora: demora meio segundo a estalar).
      tocar(`pagina-original-${2 + Math.floor(Math.random() * 2)}`, 0.11, 0.82, false, VIRADA);
      const duracao = entreNumeros(300, 420); // da virada
      // Na virada: uma oitava abaixo (131 Hz na primeira), sem eco, um pouco além do papel.
      xilofone(0, tomDaPagina(i) * 0.5, 0.22, 0.12, false);
      // Por cima, o glockenspiel em dissonância: meio tom acima da nota do xilofone, duas oitavas acima.
      glockenspiel(tomDaPagina(i) * 0.5 * 4 * 2 ** (1 / 12));
      img.src = caminho;
      arrumarFolhas(ficha.firstElementChild, f, i);
      for (const outro of numeracao.children) outro.ariaCurrent = String(outro === b);
      if (semMovimento()) return;
      const lado = Math.random() < 0.5 ? -1 : 1;
      img.animate([
        { transform: `translate(${lado * entreNumeros(2, 4)}%, ${entreNumeros(-1.5, 1.5)}%) rotate(${lado * entreNumeros(0.8, 1.8)}deg)`, opacity: 0.3 },
        { transform: "none", opacity: 1 },
      ], { duration: duracao, easing: "cubic-bezier(.2, .7, .2, 1)" });
    });
    return b;
  }));
}

function montar() {
  aberta = null; // as fichas serão recriadas
  desisolar();
  const ativas = tagsAbertas();
  document.getElementById("indice").hidden = !ativas.length;
  const coresDeAntes = [...document.querySelectorAll("#tag-aberta i")].map((q) => getComputedStyle(q).backgroundColor);
  // Um quadrado por tag aberta (duas ou mais na busca combinada); de longe, com o nome ao lado.
  document.getElementById("tag-aberta").replaceChildren(...ativas.filter((id) => tags.has(id)).map((id) => {
    const marca = document.createElement("div");
    const nome = document.createElement("span");
    const quadrado = document.createElement("i");
    nome.textContent = tags.get(id).nome;
    marca.style.setProperty("--cor", tags.get(id).cor);
    marca.append(nome, quadrado);
    return marca;
  }));
  // Na troca de tag, o quadrado passa de um tom ao outro.
  if (coresDeAntes.length && !semMovimento()) {
    document.querySelectorAll("#tag-aberta i").forEach((q, i) => q.animate(
      [{ backgroundColor: coresDeAntes[i] ?? coresDeAntes[0] }, { backgroundColor: getComputedStyle(q).backgroundColor }],
      { duration: 900, easing: "ease-in-out" }));
  }
  alvo.replaceChildren();

  for (const f of acervo.filter((f) => ativas.every((t) => f.tags.includes(t)))) {
    const img = document.createElement("img");
    img.src = f.imagem;
    img.alt = f.titulo || `Ficha ${f.id}`;
    img.loading = "lazy";

    const lista = document.createElement("nav");
    lista.className = "tags";
    // A tag da tela atual (o traço) vem sempre por último.
    const emOrdem = f.tags.filter((id) => tags.has(id)).sort((a, b) => ativas.includes(a) - ativas.includes(b));
    lista.append(...emOrdem.map((id) => etiqueta(tags.get(id), ativas)));

    lista.append(codigo(f)); // ao lado das tags (de longe) ou da ficha (de perto)

    const ficha = document.createElement("article");
    ficha.dataset.tags = f.tags.join(" ");
    ficha.dataset.id = f.id;
    if (f.chanfro) ficha.className = "chanfro";
    // Fichas com "verso" viram ao serem clicadas.
    const imagem = f.verso ? virar(img, f.verso) : emMonte(f, img);
    ficha.append(imagem, lista);
    if (imagem.dataset.sobra) ficha.style.setProperty("--sobra", `${imagem.dataset.sobra}%`);
    if (relacoes.has(f.id)) ficha.append(botaoDeRelacoes(f.id));
    alvo.append(ficha);
  }
  if (!document.getElementById("entrada")) alvo.focus(); // permite usar as setas do teclado
  destacar();
}

// Cada giro da roda do mouse pula uma ficha: para baixo avança, para cima volta.
// Giros rápidos se somam: a animação só muda de destino, sem parar no caminho.
let indice = 0;      // ficha de destino
let quadro = null;   // animação em andamento
let ultimoEvento = -Infinity;

// Posição de rolagem que deixa a ficha i no meio da tela.
const posicao = (i) => {
  const f = alvo.children[i];
  return Math.max(0, Math.min(f.offsetLeft + f.offsetWidth / 2 - alvo.clientWidth / 2,
                              alvo.scrollWidth - alvo.clientWidth));
};

function parar() {
  if (quadro === null) return;
  cancelAnimationFrame(quadro);
  quadro = null;
  alvo.style.scrollSnapType = "";
}

function animar() {
  alvo.style.scrollSnapType = "none"; // o encaixe do CSS brigaria com a animação
  let x = alvo.scrollLeft;
  let antes = performance.now();
  const semAnimacao = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const passo = (agora) => {
    const destino = posicao(indice);
    x += (destino - x) * (semAnimacao ? 1 : 1 - Math.exp(-Math.max(agora - antes, 0) / 70));
    antes = agora;
    if (Math.abs(destino - x) < 1) {
      alvo.scrollLeft = destino;
      parar();
    } else {
      alvo.scrollLeft = x;
      quadro = requestAnimationFrame(passo);
    }
  };
  quadro = requestAnimationFrame(passo);
}

alvo.addEventListener("wheel", (ev) => {
  if (alvo.classList.contains("longe")) return; // de longe, a rolagem é a normal (vertical)
  if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return; // zoom e rolagem lateral nativa
  ev.preventDefault();
  if (!ev.deltaY || !alvo.children.length) return;

  // Roda de mouse: cada "dente" conta. Touchpad: um gesto contínuo conta uma vez só.
  const w = Math.abs(ev.wheelDeltaY || 0);
  const mouse = ev.deltaMode === 1 || (Math.abs(ev.deltaY) >= 50 && w >= 120 && w % 120 === 0);
  const novoGesto = ev.timeStamp - ultimoEvento > 150;
  ultimoEvento = ev.timeStamp;
  if (!mouse && !novoGesto) return;
  const passos = mouse && ev.deltaMode === 0 ? w / 120 : 1;

  // Parado, parte da ficha que está mais perto do meio (pode ter sido arrastada).
  if (quadro === null) {
    const distancia = (i) => Math.abs(posicao(i) - alvo.scrollLeft);
    indice = [...alvo.children].reduce((m, _, i) => (distancia(i) < distancia(m) ? i : m), 0);
  }
  indice = Math.max(0, Math.min(indice + Math.sign(ev.deltaY) * passos, alvo.children.length - 1));
  if (quadro === null) animar();
}, { passive: false });

// Se a pessoa arrastar, tocar ou usar o teclado, a animação dá lugar a ela.
alvo.addEventListener("pointerdown", parar);
alvo.addEventListener("keydown", parar);

// Marca como destaque a ficha mais próxima do meio da tela.
// Clique curto e percussivo quando outra ficha passa a ser a do meio (rolando para os lados):
// um corpo grave que despenca de tom e um estalo de ruído de poucos milissegundos.
let estalo = null;
function clique() {
  if (audio?.state !== "running") return;
  const agora = audio.currentTime;
  if (amostras.has("snare")) { // caixa gravada (sons/LEIA.txt), bem baixa
    const caixa = audio.createBufferSource();
    const nivelDaCaixa = audio.createGain();
    caixa.buffer = amostras.get("snare");
    nivelDaCaixa.gain.setValueAtTime(0.015, agora);
    nivelDaCaixa.gain.setValueAtTime(0.015, agora + 0.04);
    nivelDaCaixa.gain.linearRampToValueAtTime(0, agora + 0.05); // dura 0,05 s, com fecho para não estalar
    caixa.playbackRate.value = 2 ** ((Math.random() * 2 - 1) * 3 / 12 + 4 / 12); // tom sorteado: 4 semitons acima, mais ou menos 3
    const ladoDaCaixa = audio.createStereoPanner();
    ladoDaCaixa.pan.value = Math.random() * 1.2 - 0.6; // lado sorteado no estéreo
    caixa.connect(nivelDaCaixa).connect(ladoDaCaixa).connect(bus);
    caixa.start(agora);
    caixa.stop(agora + 0.05);
  }
  const onda = audio.createOscillator();
  const ganho = audio.createGain();
  onda.type = "triangle";
  const tom = 2 ** ((Math.random() * 2 - 1) * 3 / 12 - 5 / 12); // tom sorteado: 5 semitons abaixo, mais ou menos 3
  onda.frequency.setValueAtTime(600 * tom, agora);
  onda.frequency.exponentialRampToValueAtTime(350 * tom, agora + 0.008);
  ganho.gain.setValueAtTime(0, agora);
  ganho.gain.linearRampToValueAtTime(0.12, agora + 0.0008);
  const queda = 0.011 + Math.random() * 0.014; // duração do corpo sorteada, de 11 a 25 ms
  ganho.gain.exponentialRampToValueAtTime(0.0005, agora + queda);
  onda.connect(ganho).connect(bus);
  onda.start(agora);
  onda.stop(agora + queda + 0.007);

  if (!estalo) { // ruído que some quase na hora, preparado uma vez
    estalo = audio.createBuffer(1, Math.round(audio.sampleRate * 0.006), audio.sampleRate);
    estalo.getChannelData(0).forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3));
  }
  const batida = audio.createBufferSource();
  const faixa = audio.createBiquadFilter();
  const forca = audio.createGain();
  batida.buffer = estalo;
  faixa.type = "bandpass";
  faixa.frequency.value = 1400 * tom;
  faixa.Q.value = 1;
  forca.gain.value = 0.1;
  batida.connect(faixa).connect(forca).connect(bus);
  batida.start(agora);
}

// ---- Acorde sintetizado: soa quando entra em foco uma ficha que tem link (relacionadas) ----
// Acordes de jazz e neo soul, em números de nota MIDI (38 = ré de 73 Hz): a fundamental e, acima, as
// vozes em posição fechada, com notas vizinhas (segundas) que dão o som de cacho.
const ACORDES_DO_PAD = [
  [38, 52, 53, 57, 60],         // ré menor 9
  [38, 53, 55, 57, 60, 64],     // ré menor 11
  [39, 50, 53, 55, 58],         // mi bemol maior 9
  [40, 50, 54, 55, 57],         // mi menor 11
  [40, 50, 56, 59, 67],         // mi 7 (#9)
  [41, 52, 55, 57, 60],         // fá maior 9
  [41, 52, 55, 57, 59],         // fá maior 9 (#11)
  [43, 53, 57, 58, 62],         // sol menor 9
  [43, 53, 57, 59, 64],         // sol 13
  [43, 53, 57, 60, 62],         // sol 9 suspenso
  [44, 55, 58, 60, 62],         // lá bemol maior 7 (#11)
  [45, 55, 59, 60, 62, 64],     // lá menor 11
  [45, 55, 60, 61, 65],         // lá 7 alterado
  [46, 56, 60, 61, 65],         // si bemol menor 9
  [48, 52, 55, 57, 62],         // dó 6/9
  [48, 58, 62, 64, 69],         // dó 13
  [49, 53, 56, 60, 63],         // ré bemol maior 9
];
let ultimoDoPad = null;
let padAtual = null; // volume do pad que está soando
let comLink = null;  // ficha em foco, para não repetir
let esperaDoPad = 0;
const releaseSorteado = () => 0.01 + Math.random() ** 1.5 * 0.07; // s, dentro do 0,1 s de cada nota
// Compressão do arpejo. O sinal, muito baixo, é levantado até o compressor agir e depois devolvido
// ao volume.
let compressorDoArpejo = null;
function comprimido() {
  if (compressorDoArpejo) return compressorDoArpejo;
  const entrada = audio.createGain();
  entrada.gain.value = 30;
  const compressor = audio.createDynamicsCompressor();
  compressor.threshold.value = -24; // dB
  compressor.knee.value = 6;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.12;
  const volume = audio.createGain();
  volume.gain.value = 0.031;
  // Mais médios, depois da compressão (para ela não achatar o reforço).
  const medios = audio.createBiquadFilter();
  medios.type = "peaking";
  medios.frequency.value = 900;
  medios.Q.value = 0.7; // faixa larga, de uns 450 a 1800 Hz
  medios.gain.value = 9; // dB
  // Sem "ar": os agudos acima de 3 kHz saem.
  const semAr = audio.createBiquadFilter();
  semAr.type = "lowpass";
  semAr.frequency.value = 3000;
  semAr.Q.value = 0;
  entrada.connect(compressor).connect(volume).connect(medios).connect(semAr).connect(bus);
  return (compressorDoArpejo = entrada);
}

// Compressão brilhante do acorde: o sinal, muito baixo, é levantado até o compressor agir, depois
// devolvido ao volume e realçado nos agudos (antes do barramento comum).
let compressorDoPad = null;
function comprimidoBrilhante() {
  if (compressorDoPad) return compressorDoPad;
  const entrada = audio.createGain();
  entrada.gain.value = 20;
  const compressor = audio.createDynamicsCompressor();
  compressor.threshold.value = -16; // dB
  compressor.knee.value = 6;
  compressor.ratio.value = 2;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.12;
  const volume = audio.createGain();
  volume.gain.value = 0.16; // devolve o nível (a compressão o reduz)
  const brilho = audio.createBiquadFilter();
  brilho.type = "highshelf";
  brilho.frequency.value = 2000;
  brilho.gain.value = 8; // dB
  entrada.connect(compressor).connect(volume).connect(brilho).connect(bus);
  return (compressorDoPad = entrada);
}

// Fender Rhodes de verdade: amostras do jRhodes3d (ver sons/LEIA.txt), uma a cada poucas notas; as do meio
// saem da mais próxima, afinada pela velocidade.
const NOTAS_DO_RHODES = [29, 35, 40, 45, 50, 55, 59, 62, 65, 71, 76, 81, 86, 91, 96]; // MIDI
const teclasDoRhodes = new Map();
if (audio) NOTAS_DO_RHODES.forEach((midi) => fetch(`sons/rhodes-${midi}.mp3`)
  .then((r) => r.arrayBuffer())
  .then((dados) => audio.decodeAudioData(dados))
  .then((som) => teclasDoRhodes.set(midi, som))
  .catch(() => {})); // sem a amostra, a nota não soa

function rhodes(midi, inicio, solta, fim, volume, destino) {
  const [perto] = [...teclasDoRhodes.keys()].sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi));
  if (perto === undefined) return;
  const tecla = audio.createBufferSource();
  tecla.buffer = teclasDoRhodes.get(perto);
  tecla.playbackRate.value = 2 ** ((midi - perto) / 12);
  const nivel = audio.createGain();
  nivel.gain.setValueAtTime(volume * RHODES_NIVEL, inicio);
  nivel.gain.setValueAtTime(volume * RHODES_NIVEL, solta);
  // A tecla solta não corta: some numa curva suave, que continua um pouco depois do fim da nota.
  const queda = Math.max(0.12, (fim - solta) / 2.5); // s: constante de tempo
  nivel.gain.setTargetAtTime(0, solta, queda);
  tecla.connect(nivel).connect(destino);
  tecla.start(inicio);
  tecla.stop(solta + queda * 7);
}
const CHANCE_DE_VARIAR = 0.6; // de o Rhodes variar o acorde
const RHODES_NIVEL = 0.4; // volume do acorde

function tocarPad() {
  if (!audio) return;
  calarPad();
  const nivel = audio.createGain(); // volume geral, usado para calar o acorde
  nivel.connect(comprimidoBrilhante());
  const agora = audio.currentTime + 0.01;
  // O acorde muda de uma ficha para outra (nunca repete o anterior).
  const possiveis = ACORDES_DO_PAD.filter((a) => a !== ultimoDoPad);
  ultimoDoPad = possiveis[Math.floor(Math.random() * possiveis.length)];
  // O acorde: o baixo, as notas dele e três delas dobradas mais acima. Cada uma entra num instante
  // sorteado; todas um pouco à direita no estéreo.
  const agudas = [...ultimoDoPad].sort(() => Math.random() - 0.5).slice(0, 3).map((n) => [n + 12, 0.0045]);
  const vozes = [[ultimoDoPad[0] - 12, 0.019], ...ultimoDoPad.map((n) => [n, 0.0077]), ...agudas];
  // Às vezes o Rhodes varia um pouco: uma nota se desloca, o acorde sai num breve arpejo, a nota
  // de cima ganha um ornamento ou, depois dele, vem uma frase de blues.
  const sorte = Math.random();
  const variacao = sorte < CHANCE_DE_VARIAR ? ["desloca", "arpejo", "ornamento", "lick"][Math.floor((sorte / CHANCE_DE_VARIAR) * 4)] : null;
  const deCima = ultimoDoPad.length; // posição, em "vozes", da nota mais aguda do acorde
  vozes.forEach(([midi, volume], i) => {
    const baixo = i === 0;
    const inicio = agora + (baixo ? 0 : Math.random() * 0.12);
    const lado = audio.createStereoPanner();
    lado.pan.value = 0.25; // 25% para a direita
    lado.connect(nivel);
    // As notas soam no Rhodes, uma oitava acima.
    const cauda = agora + (baixo ? 2.8 : 2.2 + Math.random() * 0.5);
    // Notas do Rhodes nesta voz: [altura, quando entra]. Cada uma dura até a seguinte; a última, até a cauda.
    let notas = [[midi, inicio]];
    if (variacao === "arpejo" && !baixo) notas = [[midi, agora + i * (PULSO / 3)]];
    if (variacao === "desloca" && i === deCima) {
      const passo = [-2, -1, 2][Math.floor(Math.random() * 3)]; // semitons
      notas.push([midi + passo, agora + 0.35 + Math.random() * 0.2]);
    }
    if (variacao === "ornamento" && i === deCima) {
      // Notas rápidas antes da nota de verdade: uma apojatura, um deslize cromático ou o "esmagado" de blues.
      const antes = [[-1], [-2, -1], [3, -1]][Math.floor(Math.random() * 3)]; // semitons em torno dela
      const quando = agora + PULSO - antes.length * (PULSO / 6); // a nota principal cai no tempo
      notas = [...antes.map((d, k) => [midi + d, quando + k * (PULSO / 6)]), [midi, agora + PULSO]];
    }
    notas.forEach(([nota, entra], k) => {
      const some = k + 1 < notas.length ? notas[k + 1][1] + 0.03 : cauda;
      const solta = some - (k + 1 < notas.length ? 0.03 : 1.4);
      const forca = volume * 0.88 ** k; // a nota que se desloca entra um pouco mais fraca
      rhodes(nota + 12, entra, solta, some, forca, lado);
    });
  });
  if (variacao === "lick") lickDeBlues(ultimoDoPad[0], agora + PULSO, nivel);
  padAtual = nivel;
}

// Frases curtas na escala de blues da fundamental do acorde (semitons acima dela), com um balanço de swing.
const LICKS = [
  [12, 10, 7, 6, 5, 3, 0],
  [3, 4, 7, 10, 12],
  [7, 10, 12, 15, 12],
  [5, 6, 7, 3, 0],
  [10, 12, 10, 7, 6, 7],
];
const PULSO = 0.36; // s por tempo (uns 167 bpm)
function lickDeBlues(fundamental, inicio, destino) {
  const frase = LICKS[Math.floor(Math.random() * LICKS.length)];
  const base = 60 + (fundamental % 12); // MIDI: a fundamental na região do dó central
  const lado = audio.createStereoPanner();
  lado.pan.value = 0.25;
  lado.connect(destino);
  // Colcheias com swing num pulso firme: a do tempo dura dois terços dele e é acentuada; a do contratempo, um
  // terço e mais fraca. A última nota cai num tempo e fica.
  const impar = (frase.length - 1) % 2; // começa no contratempo se for preciso para a última cair no tempo
  let entra = inicio;
  frase.forEach((grau, k) => {
    const ultima = k === frase.length - 1;
    const noTempo = (k + impar) % 2 === 0;
    const dura = ultima ? 1.8 : PULSO * (noTempo ? 2 / 3 : 1 / 3);
    const some = ultima ? entra + dura : entra + dura * 0.9; // um respiro entre as notas
    rhodes(base + grau + 12, entra, some - (ultima ? 1.3 : 0.02), some, noTempo ? 0.0105 : 0.007, lado);
    entra += dura;
  });
}

// Segunda voz do arpejo, em senoides: desce pelo acorde (movimento contrário ao do dente de serra,
// que sobe) e termina na fundamental. Entra meio passo depois, para as duas melodias se intercalarem.
function senoides(acorde, inicio, passo) {
  const notas = [...acorde].reverse().map((n) => n + 12).concat(acorde[0]);
  notas.forEach((midi, i) => {
    const batida = inicio + passo / 2 + i * passo;
    const fim = batida + passo + 0.03; // soa um pouco além do passo, ligando uma nota à outra
    const volume = i === notas.length - 1 ? 0.021 : 0.014;
    const onda = audio.createOscillator();
    const nivel = audio.createGain();
    onda.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    nivel.gain.setValueAtTime(0, batida);
    nivel.gain.linearRampToValueAtTime(volume, batida + 0.008);
    nivel.gain.setValueAtTime(volume, fim - 0.04);
    nivel.gain.linearRampToValueAtTime(0, fim);
    onda.connect(nivel).connect(bus);
    onda.start(batida);
    onda.stop(fim + 0.02);
  });
}

// Ao abrir as relacionadas: o acorde da ficha, nota por nota, do baixo para cima.
function tocarArpejo() {
  if (audio?.state !== "running") return;
  calarPad();
  ultimoDoPad ??= ACORDES_DO_PAD[Math.floor(Math.random() * ACORDES_DO_PAD.length)];
  senoides(ultimoDoPad, audio.currentTime, 0.07);
  [ultimoDoPad[0] - 12, ...ultimoDoPad].forEach((midi, i) => {
    const batida = audio.currentTime + i * 0.07; // s entre uma nota e outra
    const onda = audio.createOscillator();
    const nivel = audio.createGain();
    onda.type = "sawtooth";
    const hz = 440 * 2 ** ((midi + 24 - 69) / 12); // na mesma altura do acorde
    onda.frequency.value = hz;
    const fim = batida + 0.1;
    const solta = fim - releaseSorteado(); // cada nota começa a sumir no seu tempo
    nivel.gain.setValueAtTime(0, batida);
    nivel.gain.linearRampToValueAtTime(i ? 0.0048 : 0.0072, batida + 0.003);
    nivel.gain.setValueAtTime(i ? 0.0048 : 0.0072, solta);
    nivel.gain.exponentialRampToValueAtTime(0.0002, fim);
    onda.connect(nivel).connect(comprimido()); // seco
    onda.start(batida);
    onda.stop(fim + 0.02);
  });
}

// Ficha com link: o acorde e, se ela também for uma pilha, o cacho montado sobre as mesmas notas.
function soarComElo(ficha) {
  tocarPad();
  if (ficha.querySelector(":scope > .monte"))
    cachoDaPilha(acervo.find((f) => f.id === ficha.dataset.id)?.paginas.length, ultimoDoPad);
}

// Apaga o pad em andamento sem estalo.
function calarPad() {
  clearTimeout(esperaDoPad);
  if (!padAtual) return;
  const agora = audio.currentTime;
  padAtual.gain.cancelAndHoldAtTime?.(agora);
  if (!padAtual.gain.cancelAndHoldAtTime) padAtual.gain.cancelScheduledValues(agora); // Firefox
  padAtual.gain.setTargetAtTime(0, agora, 0.3);
  padAtual = null;
}

function anunciarElo(ficha) {
  if (ficha === comLink) return;
  comLink = ficha;
  calarPad();
  if (!ficha?.querySelector(".elos")) return;
  // Espera o foco assentar, como no cacho das pilhas.
  esperaDoPad = setTimeout(() => {
    if (audio?.state !== "running" || document.getElementById("entrada") || ficha !== comLink || ampliando || alvo.classList.contains("longe")) return;
    soarComElo(ficha);
  }, 180);
}

let doMeio = null; // última ficha que esteve no meio

// Gravações (sons/LEIA.txt) do botão do índice (canto inferior esquerdo): "virada" na visão de uma ficha e
// "ligar" na visão de longe.
function somDoIndice() {
  const nome = alvo.classList.contains("longe") ? "ligar" : "virada";
  if (audio?.state !== "running" || !amostras.has(nome)) return;
  const fonte = audio.createBufferSource();
  const nivel = audio.createGain();
  fonte.buffer = amostras.get(nome);
  nivel.gain.value = 0.2;
  fonte.connect(nivel).connect(mestre);
  fonte.start();
}

function destacar() {
  if (alvo.classList.contains("longe")) return;
  const meio = alvo.scrollLeft + alvo.clientWidth / 2;
  const distancia = (f) => Math.abs(f.offsetLeft + f.offsetWidth / 2 - meio);
  const fichas = [...alvo.children];
  const central = fichas.reduce((m, f) => (distancia(f) < distancia(m) ? f : m), fichas[0]);
  fichas.forEach((f) => {
    if (aberta?.ficha === f && f !== central) fecharRelacoes();
    f.classList.toggle("destaque", f === central);
    f.querySelector(".tags").inert = f !== central || Boolean(isoladaId); // só as tags da ficha em foco são selecionáveis
    const elos = f.querySelector(".elos");
    if (elos) elos.inert = f !== central;
  });
  // Só ao passar de uma ficha para outra do mesmo conjunto; não no zoom nem ao trocar de tag.
  if (isoladaId && !voltando && central.dataset.id !== isoladaId) desisolar(); // saiu da ficha isolada
  if (origemId && central !== doMeio && central.dataset.id === origemId) esconderOrigem(); // chegou à origem
  if (central !== doMeio && doMeio?.isConnected && !ampliando) clique();
  doMeio = central;
  mostrarPaginas(central);
  anunciarElo(central);
}
alvo.addEventListener("scroll", destacar, { passive: true });
addEventListener("resize", destacar);

const DURACAO = 500; // igual à transição do estilo.css
const acender = () => alvo.classList.add("aceso");

// Clicar numa tag (ou no botão do índice) escurece a página antes de trocar.
document.addEventListener("click", (ev) => {
  const tag = ev.target.closest("a.tag, a#indice");
  // Com Ctrl, Shift etc. o navegador abre em outra aba: não interferir.
  if (!tag || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
  ev.preventDefault();
  if (tag.id === "indice") somDoIndice();
  if (alvo.classList.contains("longe")) {
    // De longe, continua de longe: monte, divisão em dois e expansão.
    if (ampliando) return;
    history.pushState({ longe: true }, "", tag.href);
    redistribuir();
    return;
  }
  if (virandoQuadrado || deslizando || desfazendo) return;
  const trocar = () => {
    history.pushState({ longe: false }, "", tag.href);
    // Escolher uma tag desliza as fichas; o índice escurece e reacende.
    const chegada = tag.id === "indice" ? trocarNaPagina(false)
      : semMovimento() ? trocarNaPagina(false).then(() => anunciarConjunto()()) : deslizarParaTag();
    return chegada;
  };
  if (semMovimento()) return trocar();
  // Primeiro a tag anterior volta a ser palavra; só depois começa o movimento.
  const seguir = () => (tag.id === "indice" || !alvo.contains(tag) ? trocar() : virarQuadrado(tag, trocar));
  voltarAPalavra(new URL(tag.href).searchParams.getAll("tag")).then(seguir);
});

// Primeiro a palavra vira um quadrado (o sublinhado cresce enquanto ela se apaga); só depois a tela troca.
let virandoQuadrado = false;
function virarQuadrado(tag, depois) {
  virandoQuadrado = true;
  const caixa = tag.getBoundingClientRect();
  const forma = document.createElement("span");
  forma.className = "morph";
  forma.style.background = tag.style.color;
  document.body.append(forma);
  const medida = (x, y, w, h) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  const opcoes = { duration: 450, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" };
  const palavra = tag.animate([{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], opcoes);
  // As tags seguintes andam para ocupar o espaço que a palavra deixa ao encolher.
  const espaco = tag.animate([{ marginRight: "0px" }, { marginRight: `${LADO_DA_TAG - caixa.width}px` }], opcoes);
  forma.animate([
    medida(caixa.left, caixa.top + 28, caixa.width, 2),
    medida(caixa.left, caixa.top + ASCENDENTE, LADO_DA_TAG, LADO_DA_TAG),
  ], opcoes).finished.catch(() => {}).then(() => setTimeout(async () => {
    // Na ficha que chega, o traço (último da fila) vem ainda como quadrado...
    document.body.classList.add("chegando");
    const chegada = depois();
    // ...enquanto este quadrado se apaga junto com a saída: nunca há duas marcas da mesma tag se cruzando.
    forma.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" })
      .finished.finally(() => forma.remove());
    await chegada;
    document.body.classList.remove("chegando"); // já no lugar, o quadrado se estreita em traço
    palavra.cancel();
    espaco.cancel();
    virandoQuadrado = false;
  }, 150));
}
// px: o quadrado vai do alto das ascendentes (6 abaixo do topo da palavra) ao fim do sublinhado; iguais no .tag.atual.
const ASCENDENTE = 6;
const LADO_DA_TAG = 24;

// Escurece, monta o conjunto pedido pelo endereço e reacende. A página não é recarregada,
// para o som continuar liberado pelo navegador.
function trocarNaPagina(longe) {
  fecharRelacoes(true);
  alvo.classList.remove("aceso");
  return new Promise((pronto) => setTimeout(() => {
    montar();
    aplicarModo(longe);
    acender();
    pronto();
  }, DURACAO));
}

// Troca de tag: a ficha atual sai pela direita e a primeira da nova tag entra pela esquerda,
// o lado do começo da sequência.
let deslizando = false;
async function deslizarParaTag() {
  deslizando = true;
  fecharRelacoes(true);
  parar();
  const fora = (lado) => ({ transform: `translateX(${lado * innerWidth}px)` });
  const saida = alvo.animate([{ transform: "none" }, fora(1)],
    { duration: 300, easing: "cubic-bezier(.5, 0, .9, .5)", fill: "forwards" });
  await saida.finished.catch(() => {});
  montar();
  aplicarModo(false);
  const revelar = anunciarConjunto(); // a ficha já entra apagada
  const entrada = alvo.animate([fora(-1), { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .7, .2, 1)" });
  saida.cancel();
  await entrada.finished.catch(() => {});
  deslizando = false;
  revelar();
}

// Ao escolher uma tag: com a ficha apagada, mostra no meio dela quantas fichas há e o código desta;
// depois o texto some e a ficha acende. Devolve a função que faz isso, para depois da chegada.
function anunciarConjunto() {
  const ficha = alvo.children[0];
  const dados = ficha && acervo.find((f) => f.id === ficha.dataset.id);
  if (!dados) return () => {};
  ficha.classList.add("anunciando");
  document.body.classList.add("avisando"); // nada responde até o aviso terminar
  const aviso = document.createElement("div");
  aviso.className = "aviso";
  aviso.role = "status";
  aviso.style.height = `${ficha.firstElementChild.offsetHeight}px`;
  const quantas = alvo.children.length;
  return async () => {
    ficha.append(aviso);
    for (const texto of [`1/${quantas} ${quantas === 1 ? "ficha" : "fichas"}`, textoDoCodigo(dados)]) {
      const linha = document.createElement("span");
      linha.textContent = texto;
      aviso.append(linha);
    }
    await pausa(2200); // tempo de leitura
    aviso.classList.add("some");
    await pausa(350);
    aviso.remove();
    ficha.classList.remove("anunciando");
    document.body.classList.remove("avisando");
  };
}

// A tag que deixa de filtrar faz o caminho inverso, ainda na ficha atual: traço, quadrado e palavra.
let desfazendo = false;
async function voltarAPalavra(novas) {
  const tracos = [...alvo.querySelectorAll("article.destaque .tag.atual")]
    .filter((traco) => !novas.includes(traco.dataset.tag));
  if (!tracos.length) return;
  desfazendo = true;
  const medida = (x, y, w, h) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  const opcoes = { duration: 350, easing: SUAVE, fill: "forwards" };
  // Do último para o primeiro: a palavra que cresce não desloca um traço que ainda vai ser desfeito.
  for (const traco of tracos.reverse()) {
    const palavra = etiqueta(tags.get(traco.dataset.tag), []);
    const r = traco.getBoundingClientRect();
    const forma = document.createElement("span");
    forma.className = "morph";
    forma.style.background = traco.style.color;
    document.body.append(forma);
    const quadrado = medida(r.left, r.top, LADO_DA_TAG, LADO_DA_TAG);
    traco.after(palavra);
    const largura = palavra.getBoundingClientRect().width;
    palavra.remove();
    const espaco = traco.animate([{ marginRight: "0px" }, { marginRight: `${largura - r.width}px` }], opcoes);
    traco.style.visibility = "hidden";
    await forma.animate([medida(r.left, r.top, r.width, r.height), quadrado], opcoes).finished.catch(() => {});
    palavra.style.opacity = 0;
    traco.replaceWith(palavra);
    const p = palavra.getBoundingClientRect();
    await forma.animate([quadrado, medida(p.left, p.top + 28, p.width, 2)], opcoes).finished.catch(() => {});
    await palavra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: "forwards" }).finished.catch(() => {});
    palavra.style.opacity = "";
    forma.remove();
  }
  await pausa(150); // a palavra assenta antes do movimento
  desfazendo = false;
}

// Põe a página recém-montada na visão de uma ficha ou na de longe.
function aplicarModo(longe) {
  const primeira = alvo.children[0];
  if (primeira) dispor(longe, primeira);
  botaoLonge.setAttribute("aria-pressed", String(longe));
  botaoLonge.title = botaoLonge.ariaLabel = longe ? "Ver uma ficha por vez" : "Ver as fichas de longe";
  [botaoLonge, document.getElementById("indice")].forEach((b) => b.classList.toggle("grande", longe));
}

// "Voltar" e "avançar" entre conjuntos vistos de longe também redistribuem as fichas.
addEventListener("popstate", (ev) => {
  const longe = Boolean(ev.state?.longe);
  if (longe && alvo.classList.contains("longe") && !ampliando) redistribuir();
  else trocarNaPagina(longe);
});

// Ao usar o botão "voltar", o navegador pode restaurar a página ainda apagada.
addEventListener("pageshow", (ev) => { if (ev.persisted) acender(); });

// Visão de longe: as fichas encolhem e se organizam em fileiras.
const botaoLonge = document.getElementById("longe");

// O zoom é de "câmera": a grade é montada inteira e é ela, como um bloco, que
// se afasta ou se aproxima. As fichas não mudam de lugar umas em relação às outras.
let emFoco = null;    // ficha que estava no meio quando houve o zoom out
let ampliando = false;

// Grade de longe: 5 fichas por fileira, no tamanho que teriam com 6, de modo que sobra à direita o
// espaço de uma ficha (em telas estreitas, menos fichas e sem a sobra), e vão um pouco maior que o proporcional à visão de uma ficha por vez.
const POR_FILEIRA = 5;
const FOLGA = 2;      // vão horizontal: quantas vezes o proporcional
const FOLGA_VERTICAL = 5; // vão entre as fileiras
const VAO_PERTO = 3.75;   // rem entre fichas na visão de uma ficha: o mesmo "gap" de main no estilo.css
const VAO_BASE = 2;       // rem de referência para o desenho da grade (não muda com o VAO_PERTO)
let vaoLinha = 0;
let vaoJusto = 0;     // vão proporcional (o da visão de uma ficha, em escala)
let vaoGrade = 0;     // vão usado na grade

function ajustarVao() {
  const ficha = alvo.children[0];
  if (!ficha || !alvo.classList.contains("longe")) return;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const proporcao = 1.5; // a mesma do estilo.css
  const grande = Math.min(innerWidth - 3 * rem, (innerHeight - 6.5 * rem) * proporcao);
  const razao = (VAO_BASE * rem) / grande; // vão / largura de referência para a grade
  const livre = alvo.clientWidth - 2 * rem;
  const base = Math.min(Math.max(130, innerWidth * 0.16), 260);
  const larga = innerWidth >= 900;
  const colunas = larga ? POR_FILEIRA + 1 // a última fica vazia
    : Math.max(1, Math.min(POR_FILEIRA, Math.floor((livre + razao * base) / (base * (1 + razao))) - 1));
  const largura = Math.floor((livre / (colunas + (colunas - 1) * razao * FOLGA)) * 100) / 100;
  vaoJusto = ((VAO_PERTO * rem) / grande) * largura; // o de perto, na escala da grade (usado no zoom)
  vaoGrade = razao * largura * FOLGA;
  vaoLinha = razao * largura * FOLGA_VERTICAL;
  alvo.style.setProperty("--mini", `${largura}px`);
  alvo.style.setProperty("--vao", `${vaoGrade}px`);
  alvo.style.setProperty("--vao-linha", `${vaoLinha}px`);
  // A margem direita ocupa o lugar da coluna vazia, e a sexta ficha passa para a fileira de baixo.
  alvo.style.setProperty("--coluna-vazia", `${larga ? largura + vaoGrade : 0}px`);
  document.documentElement.style.setProperty("--barra", `${alvo.offsetWidth - alvo.clientWidth}px`);
  // Para a marca da tag: só há barra à direita se as fichas não couberem na tela (a faixa
  // reservada a ela fica vazia quando cabem, e aí a cor vai até a borda).
  const temBarra = alvo.scrollHeight > alvo.clientHeight;
  document.documentElement.style.setProperty("--borda", temBarra ? `${alvo.offsetWidth - alvo.clientWidth}px` : "0px");
}

// Durante o zoom, as fichas visíveis na grade se juntam em torno da ficha em foco
// até o vão proporcional (ou se afastam dele), para a troca de visão não dar salto.
function juntar(foco, afastando, opcoes) {
  const fichas = [...alvo.children];
  const fileiras = [...new Set(fichas.map((f) => f.offsetTop))];
  const fileira = (f) => fileiras.indexOf(f.offsetTop);
  const passo = foco.offsetWidth + vaoGrade;
  const visiveis = fichas.filter((f) => {
    const r = f.getBoundingClientRect();
    return r.bottom > -vaoLinha && r.top < innerHeight + vaoLinha;
  });
  return visiveis.map((f) => {
    const x = Math.round((f.offsetLeft - foco.offsetLeft) / passo) * (vaoJusto - vaoGrade);
    const y = (fileira(f) - fileira(foco)) * (vaoJusto - vaoLinha);
    const junto = { transform: `translate(${x}px, ${y}px)` };
    const solto = { transform: "translate(0px, 0px)" };
    return f.animate(afastando ? [junto, solto] : [solto, junto], opcoes);
  });
}
addEventListener("resize", ajustarVao);

// Troca a disposição (grade ou uma por vez) sem animação, com "ficha" à vista.
function dispor(longe, ficha) {
  alvo.classList.toggle("longe", longe);
  if (longe) {
    alvo.querySelectorAll(".tags").forEach((t) => (t.inert = false)); // de longe, todas valem
    ajustarVao();
    alvo.scrollLeft = 0;
    ficha.scrollIntoView({ block: "nearest" });
  } else {
    alvo.scrollTop = 0;
    alvo.scrollLeft = posicao([...alvo.children].indexOf(ficha));
    destacar();
  }
}

// Quadros da câmera entre a página parada e a posição em que o retângulo "de"
// coincide com "para" (ou o caminho contrário, se "voltando"). A escala varia em
// progressão geométrica, para a velocidade do zoom parecer constante.
function camera(de, para, voltando) {
  const escala = para.width / de.width;
  const base = alvo.getBoundingClientRect();
  const x = para.left - base.left - (de.left - base.left) * escala;
  const y = para.top - base.top - (de.top - base.top) * escala;
  const quadros = Array.from({ length: 31 }, (_, i) => {
    const e = escala ** (i / 30);
    const parte = Math.abs(escala - 1) < 0.001 ? i / 30 : (e - 1) / (escala - 1);
    return { transformOrigin: "0 0", transform: `translate(${x * parte}px, ${y * parte}px) scale(${e})` };
  });
  return voltando ? quadros.reverse() : quadros;
}

// Os montes têm um desenho em cada visão (de longe: mais abertos, mais contrastados). Durante o
// zoom, cada folha passa de um desenho ao outro junto com a câmera. Os valores repetem os do
// estilo.css (.monte .folha); "escala" é o quanto a câmera amplia a grade na ponta de perto, e
// por ela se dividem as sombras, medidas em pixels.
function morfarMontes(afastando, escala, opcoes, onde = alvo) {
  return [...onde.querySelectorAll(".monte .folha")].map((folha) => {
    const valor = (nome) => parseFloat(folha.style.getPropertyValue(nome));
    const x = valor("--x"), y = valor("--y"), giro = valor("--giro"), fundo = valor("--fundo");
    const desenho = (k, brilho, [fio, corDoFio, sx, sy, borrao, corDaSombra], zoom) => ({
      transform: `translate(${x * k}%, ${y * k}%) rotate(${giro * k}deg)`,
      filter: `brightness(${brilho})`,
      boxShadow: `0 0 0 ${fio / zoom}px ${corDoFio}, ${sx / zoom}px ${sy / zoom}px ${borrao / zoom}px ${corDaSombra}`,
    });
    const perto = desenho(1, 0.93 - fundo * 0.2, [0.5, "#0006", 1, 2, 5, "#0009"], escala);
    const longe = desenho(2.3, 0.86 - fundo * 0.28, [1, "#000a", 2, 3, 7, "#000c"], 1);
    return folha.animate(afastando ? [perto, longe] : [longe, perto], opcoes);
  });
}

// Enquanto o zoom acontece, roda, toque e teclado não mexem em nada.
const TECLAS_DE_ROLAGEM = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
const bloquear = (ev) => {
  // Na ficha isolada não há rolagem (roda, toque e teclas de navegação), mas o campo de busca segue digitável.
  const isolada = isoladaId && (ev.type !== "keydown" || (TECLAS_DE_ROLAGEM.has(ev.key) && !ev.target.closest?.("input, textarea")));
  // Com o aviso na tela, o teclado também não age (os atalhos do navegador continuam).
  const avisando = document.body.classList.contains("avisando") && !ev.ctrlKey && !ev.metaKey && !/^F\d/.test(ev.key ?? "");
  if (!ampliando && !isolada && !avisando) return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
  ultimoEvento = ev.timeStamp; // o resto de um gesto no touchpad também é ignorado
};
for (const tipo of ["wheel", "touchmove", "keydown"]) {
  addEventListener(tipo, bloquear, { capture: true, passive: false });
}

// Onde estão, na tela, as tags das fichas visíveis.
function medirTags() {
  return [...alvo.querySelectorAll("article")]
    .filter((f) => {
      const r = f.getBoundingClientRect();
      return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
    })
    .flatMap((f) => [...f.querySelectorAll(".tag")])
    .map((tag) => ({ tag, caixa: tag.getBoundingClientRect() }));
}

// Cada quadrado (medido no fim do zoom) vira o sublinhado da palavra.
function transformarTags(quadrados) {
  for (const { tag, caixa } of quadrados) {
    const fim = tag.getBoundingClientRect();
    if (fim.right < 0 || fim.left > innerWidth) continue;
    const forma = document.createElement("span");
    forma.className = "morph";
    forma.style.background = tag.style.color;
    document.body.append(forma);
    const opacidade = getComputedStyle(tag.closest("article")).opacity;
    const medida = (x, y, w, h) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    forma.animate([
      { ...medida(caixa.left, caixa.top, caixa.width, caixa.height), opacity: opacidade },
      tag.classList.contains("atual") // continua quadrado: não há palavra para sublinhar
        ? { ...medida(fim.left, fim.top, fim.width, fim.height), opacity: opacidade }
        : { ...medida(fim.left, fim.bottom - 4, fim.width, 1), opacity: opacidade },
    ], { duration: 450, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" })
      .finished.finally(() => forma.remove());
    tag.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: 550 });
  }
}

// Rola a grade, com saída e chegada suaves, até a ficha ficar no meio. Quanto mais longe,
// um pouco mais demorado (de 0,45 s a 1,1 s).
function deslizarAte(ficha) {
  const r = ficha.getBoundingClientRect();
  const tela = alvo.getBoundingClientRect();
  const inicio = alvo.scrollTop;
  const fim = Math.max(0, Math.min(inicio + (r.top + r.height / 2) - (tela.top + alvo.clientHeight / 2),
                                   alvo.scrollHeight - alvo.clientHeight));
  const duracao = Math.min(1100, 450 + Math.abs(fim - inicio) * 0.12);
  return new Promise((pronto) => {
    let comeco = null;
    const passo = (agora) => {
      comeco ??= agora;
      const t = Math.min(1, (agora - comeco) / duracao);
      alvo.scrollTop = inicio + (fim - inicio) * (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
      if (t < 1) requestAnimationFrame(passo);
      else pronto();
    };
    requestAnimationFrame(passo);
  });
}

// Antes de aproximar: a ficha e as vizinhas (que estarão na tela no fim) precisam estar
// carregadas. Se a ficha estiver fora da tela na grade, a grade desliza até ela.
async function prepararAproximacao(ficha) {
  const todas = [...alvo.children];
  const i = todas.indexOf(ficha);
  const imagens = todas.slice(Math.max(0, i - 2), i + 3).flatMap((f) => [...f.querySelectorAll("img")]);
  imagens.forEach((img) => (img.loading = "eager"));
  // Carrega enquanto desliza; espera no máximo 1,5 s: com rede ruim, o zoom acontece assim mesmo.
  const carregadas = Promise.race([Promise.allSettled(imagens.map((img) => img.decode())),
                                   new Promise((r) => setTimeout(r, 1500))]);
  const fora = !inteira(ficha);
  if (fora) await deslizarAte(ficha);
  await carregadas;
  if (fora) await new Promise((r) => setTimeout(r, 90)); // um respiro entre deslizar e avançar
}

// Ficha na borda de uma fileira: na grade não há nada ao lado dela onde, de perto, aparece a anterior ou a
// seguinte (que estão na ponta de outra fileira). Uma cópia dessa vizinha (com as folhas, se for uma pilha)
// faz a mediação: aproximando, surge nesse lugar vazio e cresce com a câmera; afastando, encolhe até ele e some.
const imagemDe = (ficha) => ficha.querySelector("img").getBoundingClientRect();

function vizinhasNoZoom(ficha, naFicha, dePerto, afastando, opcoes) {
  const copias = { cartas: [], animacoes: [] };
  [ficha.previousElementSibling, ficha.nextElementSibling].forEach((vizinha, i) => {
    if (!vizinha || !dePerto[i] || vizinha.offsetTop === ficha.offsetTop) return; // já está ao lado na grade
    // Onde estaria se fosse vizinha também na grade, e onde fica de perto.
    const a = { left: naFicha.left + (i ? 1 : -1) * (naFicha.width + vaoGrade), top: naFicha.top, width: naFicha.width };
    const b = dePerto[i];
    const carta = document.createElement("div");
    carta.className = vizinha.classList.contains("chanfro") ? "fantasma vizinha chanfro" : "fantasma vizinha";
    carta.ariaHidden = "true";
    const monte = vizinha.querySelector(":scope > .monte");
    const conteudo = (monte ?? vizinha.querySelector("img")).cloneNode(true);
    conteudo.style.visibility = "";
    carta.append(conteudo);
    Object.assign(carta.style, { left: "0", top: "0", width: `${a.width}px`, zIndex: 200, transformOrigin: "0 0" });
    document.body.append(carta);
    const escala = b.width / a.width;
    const quadros = Array.from({ length: 31 }, (_, n) => {
      const e = escala ** (n / 30);
      const parte = Math.abs(escala - 1) < 0.001 ? n / 30 : (e - 1) / (escala - 1);
      return {
        transform: `translate(${a.left + (b.left - a.left) * parte}px, ${a.top + (b.top - a.top) * parte}px) scale(${e})`,
        opacity: 0.33 * Math.min(1, (n / 30) * 1.4), // de nada (na grade) à opacidade da vizinha de perto
      };
    });
    copias.cartas.push(carta);
    copias.animacoes.push(carta.animate(afastando ? quadros.reverse() : quadros, opcoes),
                          ...morfarMontes(afastando, escala, opcoes, carta));
  });
  return copias;
}

async function verDeLonge(longe, escolhida) {
  if (ampliando || !alvo.children.length || longe === alvo.classList.contains("longe")) return;
  fecharRelacoes(true);
  desisolar();
  ampliando = true;
  parar();
  alvo.classList.add("ampliando"); // o mouse deixa de agir sobre as fichas
  if (longe) emFoco = alvo.querySelector("article.destaque") || alvo.children[0];
  const ficha = escolhida || emFoco || alvo.children[0];

  const botoes = [botaoLonge, document.getElementById("indice")];
  const trocarIcone = () => {
    botaoLonge.setAttribute("aria-pressed", String(longe));
    botaoLonge.title = longe ? "Ver uma ficha por vez" : "Ver as fichas de longe";
    botaoLonge.ariaLabel = botaoLonge.title;
  };
  const redimensionar = () => botoes.forEach((b) => b.classList.toggle("grande", longe));
  botoes.forEach((b) => b.classList.add("ocupado"));
  if (longe) trocarIcone(); // ao aproximar, a troca fica para o fim
  alvo.style.scrollSnapType = "none"; // o encaixe do CSS não pode puxar para outra ficha

  const animar = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const opcoes = { duration: 800, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" };
  let animacao = null;
  let juncao = [];
  let copias = { cartas: [], animacoes: [] }; // vizinhas de outra fileira (ficha na borda)

  if (!animar) {
    dispor(longe, ficha);
    redimensionar();
  } else if (longe) {
    // Afastar: monta a grade primeiro, já ampliada sobre a ficha atual, e depois recua.
    const antes = ficha.getBoundingClientRect();
    const dePerto = [ficha.previousElementSibling, ficha.nextElementSibling].map((v) => v && imagemDe(v));
    dispor(true, ficha);
    const naGrade = ficha.getBoundingClientRect();
    const naFicha = imagemDe(ficha);
    juncao = [...juntar(ficha, true, opcoes), ...morfarMontes(true, antes.width / naGrade.width, opcoes)];
    copias = vizinhasNoZoom(ficha, naFicha, dePerto, true, opcoes);
    juncao.push(...copias.animacoes);
    animacao = alvo.animate(camera(naGrade, antes, true), opcoes);
    [animacao, ...juncao].forEach((a) => a.pause());
    // Só começa a recuar com as imagens visíveis prontas (espera no máximo 0,8 s).
    const visiveis = [...alvo.querySelectorAll("article img")].filter((img) => {
      const r = img.closest("article").getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    });
    await Promise.race([
      Promise.allSettled(visiveis.map((img) => img.decode())),
      new Promise((r) => setTimeout(r, 800)),
    ]);
    redimensionar();
    [animacao, ...juncao].forEach((a) => a.play());
    await animacao.finished.catch(() => {});
  } else {
    // Aproximar: avança sobre a grade até a ficha e só então passa para uma por vez.
    await prepararAproximacao(ficha);
    const topo = alvo.scrollTop;
    const antes = ficha.getBoundingClientRect();
    const naFicha = imagemDe(ficha);
    alvo.classList.add("sem-transicao");
    dispor(false, ficha); // medida do destino; nada é desenhado entre as duas trocas
    const destino = ficha.getBoundingClientRect();
    const dePerto = [ficha.previousElementSibling, ficha.nextElementSibling].map((v) => v && imagemDe(v));
    alvo.classList.add("longe");
    alvo.scrollTop = topo;
    void alvo.offsetWidth;
    alvo.classList.remove("sem-transicao");
    // As outras fichas vão apagando durante a aproximação e já chegam a 33%.
    alvo.classList.add("aproximando");
    juncao = [...juntar(ficha, false, opcoes), ...morfarMontes(false, destino.width / antes.width, opcoes)];
    animacao = alvo.animate(camera(antes, destino), opcoes);
    copias = vizinhasNoZoom(ficha, naFicha, dePerto, false, opcoes);
    juncao.push(...copias.animacoes);
    redimensionar();
    await animacao.finished.catch(() => {});
    const quadrados = medirTags(); // como o usuário as vê no último quadro
    alvo.classList.add("sem-transicao"); // a troca não pode reacender e apagar de novo
    animacao.cancel();
    juncao.forEach((a) => a.cancel());
    dispor(false, ficha);
    alvo.classList.remove("aproximando");
    copias.cartas.forEach((carta) => carta.remove()); // as vizinhas de verdade já estão no lugar
    void alvo.offsetWidth;
    transformarTags(quadrados);
  }

  if (animacao) animacao.cancel();
  juncao.forEach((a) => a.cancel());
  copias.cartas.forEach((carta) => carta.remove());
  alvo.style.scrollSnapType = "";
  alvo.classList.remove("ampliando");
  trocarIcone();
  botoes.forEach((b) => b.classList.remove("ocupado"));
  setTimeout(() => alvo.classList.remove("sem-transicao"), 50);
  history.replaceState({ longe }, "");
  ampliando = false;
  // Só o zoom in anuncia a pilha em foco, e depois que o movimento termina.
  numerada = null;
  if (!longe) mostrarPaginas(alvo.querySelector("article.destaque"));
}

// ---- Troca de tag na visão de longe: monte, divisão em dois e expansão ----

const naTela = () => [...alvo.children].filter((f) => {
  const r = f.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight;
});

// Deslocamento que leva a ficha, de onde está, até o meio da tela.
function ateOMeio(f) {
  const r = f.getBoundingClientRect();
  return { x: alvo.clientWidth / 2 - (r.left + r.width / 2), y: innerHeight / 2 - (r.top + r.height / 2) };
}
const pose = (x, y, giro) => `translate(${x}px, ${y}px) rotate(${giro}deg)`;
const terminarTodas = (animacoes) => Promise.allSettled(animacoes.map((a) => a.finished));
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

const CAMADAS = 32; // espessura do monte completo (todas as fichas)

// Cria "quantas" fichas de cena vindas de fora da tela, pousando sobre o monte a
// partir da camada "primeira". São só desenho: somem na distribuição.
function chegarDeFora(modelo, quantas, primeira, noMonte) {
  const frente = modelo.querySelector("img");
  const largura = modelo.offsetWidth;
  const altura = modelo.offsetHeight;
  const lado = Math.random() < 0.5 ? -1 : 1;
  const queda = (Math.random() - 0.5) * innerHeight * 0.5;
  const giro = lado * (8 + Math.random() * 10);
  return Array.from({ length: quantas }, (_, i) => {
    const carta = document.createElement("div");
    carta.className = "fantasma";
    if (modelo.classList.contains("chanfro")) carta.classList.add("chanfro");
    carta.ariaHidden = "true";
    const img = document.createElement("img");
    img.src = frente.src;
    img.alt = "";
    carta.append(img);
    Object.assign(carta.style, {
      width: `${largura}px`,
      left: `${alvo.clientWidth / 2 - largura / 2}px`,
      top: `${innerHeight / 2 - altura / 2}px`,
      zIndex: 200 + i,
    });
    document.body.append(carta);
    const animacao = carta.animate(
      [{ transform: pose(lado * innerWidth, queda, giro) }, { transform: noMonte(0, 0, primeira + i, CAMADAS) }],
      { duration: 520 + Math.random() * 260, delay: i * (6 + Math.random() * 8),
        easing: "cubic-bezier(.2, .7, .2, 1)", fill: "both" });
    return { carta, animacao };
  });
}

async function redistribuir() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    montar();
    emFoco = null;
    alvo.scrollTop = 0;
    ajustarVao();
    return;
  }
  ampliando = true;
  const botoes = [botaoLonge, document.getElementById("indice")];
  botoes.push(document.getElementById("busca"), document.getElementById("som"));
  botoes.forEach((b) => b.classList.add("ocupado", "oculto")); // somem até o fim
  alvo.classList.add("ampliando");

  alvo.classList.add("redistribuindo"); // tags e códigos somem até o fim

  const suave = "cubic-bezier(.4, 0, .2, 1)";
  const entre = (a, b) => a + Math.random() * (b - a);
  const sinal = () => (Math.random() < 0.5 ? -1 : 1);

  // Cada vez sorteia o desalinhamento do monte (suave num eixo, um pouco mais no
  // outro) e a cadência: durações, atrasos e pausas.
  const emX = Math.random() < 0.5; // qual eixo desloca mais
  const forte = entre(1.4, 2.8) * sinal();
  const fraco = entre(0.25, 0.8) * sinal();
  const passo = emX ? { x: forte, y: fraco } : { x: fraco, y: forte };
  // Lugar da ficha i (de n) num monte centrado em (x, y).
  const noMonte = (x, y, i, n, giro = 0) =>
    pose(x + (i - n / 2) * passo.x + entre(-0.7, 0.7), y + (i - n / 2) * passo.y + entre(-0.7, 0.7),
         giro + entre(-0.5, 0.5));

  const mover = (cartas, destino, opcoes) => cartas.map((p, i) => {
    const para = destino(p, i);
    const animacao = p.f.animate([{ transform: p.agora }, { transform: para }],
      { easing: suave, fill: "forwards", ...opcoes(p, i) });
    p.agora = para;
    return animacao;
  });
  const empilhar = (cartas) => cartas.forEach((p, i) => (p.f.style.zIndex = 100 + i));

  const origem = alvo.children.length; // quantas fichas havia no contexto de partida
  const monte = naTela().map((f) => ({ f, ...ateOMeio(f), agora: "none" }));
  const intervalo = entre(10, 30);
  const pedidas = tagsAbertas();
  tocar("embaralhar", 0.26, undefined, false, 0.4, 0.38, 0.1); // o monte se junta e se divide
  let reforco = []; // no índice: o monte que chega de fora da tela

  if (pedidas.length) {
    // 1. Todas as fichas visíveis vão para um monte no centro.
    empilhar(monte);
    await terminarTodas(mover(monte, (p, i) => noMonte(p.x, p.y, i, monte.length),
      (p, i) => ({ duration: entre(520, 780), delay: Math.min(i * intervalo, 320) + entre(0, 60) })));
    await pausa(entre(160, 380));

    // 2. O monte se divide em dois: o que fica (as fichas da tag) e o que sai.
    let ficam = monte.filter((p) => pedidas.every((t) => p.f.dataset.tags.split(" ").includes(t)));
    // Se todas (ou nenhuma) das visíveis servirem, divide em um ponto sorteado.
    if (!ficam.length || ficam.length === monte.length) {
      const quantas = Math.round(monte.length * entre(0.4, 0.6));
      ficam = monte.slice(monte.length - quantas);
    }
    const saem = monte.filter((p) => !ficam.includes(p));
    empilhar(ficam);
    const afastamento = (monte[0]?.f.offsetWidth ?? 0) * entre(0.56, 0.72);
    const separar = (cartas, lado, giro) => mover(cartas,
      (p, i) => noMonte(p.x + lado * afastamento, p.y, i, cartas.length, giro),
      () => ({ duration: entre(440, 700), delay: entre(0, 110) }));
    await terminarTodas([...separar(saem, -1, entre(-6, -1.5)), ...separar(ficam, 1, entre(-1, 1))]);
    await pausa(entre(200, 420));

    // 3. Um monte é posto de lado (sai da mesa) e o outro vem para o centro.
    const giroSaida = entre(-18, -8);
    const queda = entre(10, 90);
    const duracaoSaida = entre(450, 650);
    await terminarTodas([
      ...mover(saem, (p, i) => noMonte(p.x - innerWidth, p.y + queda, i, saem.length, giroSaida),
        () => ({ duration: duracaoSaida, delay: entre(0, 60), easing: "cubic-bezier(.5, 0, .9, .5)" })),
      ...mover(ficam, (p, i) => noMonte(p.x, p.y, i, ficam.length),
        () => ({ duration: entre(450, 650), delay: entre(90, 170) })),
    ]);
    await pausa(entre(120, 300));
  } else {
    // Volta ao índice: primeiro se forma um monte menor, proporcional ao número de
    // fichas de onde se partiu...
    const parte = Math.max(2, Math.round((CAMADAS * origem) / acervo.length));
    empilhar(monte);
    await terminarTodas(mover(monte,
      (p, i) => noMonte(p.x, p.y, Math.floor((i * parte) / monte.length), CAMADAS),
      (p, i) => ({ duration: entre(520, 780), delay: Math.min(i * intervalo, 320) + entre(0, 60) })));
    await pausa(entre(250, 450));

    // ...e a ele se soma o resto, que vem de fora da tela, completando o monte.
    tocar("espalhar", 0.18, undefined, false, 0.28, 0, 0.1); // o outro monte chega
    reforco = monte.length ? chegarDeFora(monte[0].f, CAMADAS - parte, parte, noMonte) : [];
    await terminarTodas(reforco.map((r) => r.animacao));
    await pausa(entre(300, 500));
  }

  // 4. Troca o conjunto: o monte (inteiro, ou o que ficou) se expande por cima da mesa.
  montar();
  emFoco = null;
  alvo.scrollTop = 0;
  ajustarVao();
  // O reforço passa para baixo das fichas novas e também é distribuído (adiante).
  reforco.forEach(({ carta }) => (carta.style.zIndex = 90));
  const novas = naTela();
  tocar("espalhar", 0.26, undefined, false, 0.28, 0, 0.1); // redistribuição
  const ritmo = entre(10, 32);
  const saidas = []; // quando e para onde sai cada ficha nova
  const espalhadas = novas.map((f, i) => {
    const { x, y } = ateOMeio(f);
    f.style.zIndex = 100 + i; // a de cima do monte sai primeiro
    const ordem = novas.length - 1 - i;
    // No índice o monte distribuído mantém a espessura do monte completo.
    const camada = reforco.length ? noMonte(x, y, Math.floor((i * CAMADAS) / novas.length), CAMADAS)
                                  : noMonte(x, y, i, novas.length);
    const duracao = entre(680, 980);
    const atraso = Math.min(ordem * ritmo, 380) + entre(0, 50);
    saidas[i] = { duracao, atraso, destino: pose(-x, -y, 0) }; // o lugar dela, visto do meio da tela
    return f.animate([{ transform: camada }, { transform: "none" }],
      { duration: duracao, delay: atraso, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" });
  });
  // Cada carta do monte de baixo sai junto com uma ficha nova e vai parar sob ela: o monte
  // inteiro se desfaz na distribuição, sem sobrar nem sumir no meio da mesa.
  const deBaixo = reforco.map(({ carta, animacao }, k) => {
    const par = saidas[saidas.length - 1 - (k % saidas.length)];
    if (!par) return animacao;
    const aqui = getComputedStyle(carta).transform;
    animacao.cancel();
    carta.style.transform = aqui;
    return carta.animate([{ transform: aqui }, { transform: par.destino }],
      { duration: par.duracao * 0.92, delay: par.atraso + entre(0, 40), easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both" });
  });
  await terminarTodas([...espalhadas, ...deBaixo]);
  reforco.forEach(({ carta }) => carta.remove()); // já estão escondidas sob as fichas
  alvo.classList.remove("redistribuindo");
  [...alvo.children].forEach((f) => (f.style.zIndex = ""));

  alvo.classList.remove("ampliando");
  botoes.forEach((b) => b.classList.remove("ocupado", "oculto"));
  ampliando = false;
}

// ---- Botão de aproximar/afastar: um sopro, um ré de contrabaixo e um bumbo gravado (na frente) ----
let arDoSopro = null; // ruído preparado uma vez
let salaDoBumbo = null;
// Sala ampla e arejada, só do som do zoom: cauda de 1,2 s, sem os graves.
function ambienteDoBumbo() {
  if (salaDoBumbo) return salaDoBumbo;
  const resposta = audio.createBuffer(2, Math.round(audio.sampleRate * 1.2), audio.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const dados = resposta.getChannelData(canal);
    for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 3;
  }
  salaDoBumbo = audio.createConvolver();
  salaDoBumbo.buffer = resposta;
  const veu = audio.createBiquadFilter();
  veu.type = "lowpass";
  veu.frequency.value = 7000;
  const retorno = audio.createGain();
  retorno.gain.value = 0.5; // quanto da sala se ouve
  const semGraves = audio.createBiquadFilter();
  semGraves.type = "highpass";
  semGraves.frequency.value = 500;
  salaDoBumbo.connect(semGraves).connect(veu).connect(retorno).connect(mestre);
  return salaDoBumbo;
}
// Corta os graves (deixa o som leve) e manda uma cópia para a sala.
function arejar(no, corte, destino) {
  const leve = audio.createBiquadFilter();
  leve.type = "highpass";
  leve.frequency.value = corte;
  no.connect(leve).connect(destino);
  leve.connect(ambienteDoBumbo());
}
// Discreto e aéreo. Aproximando, sopro e bumbo soam agudos; afastando, graves. O baixo faz ré ou
// fá, sempre grave. O sopro dura 0,3 s, o baixo 0,3 s; o bumbo soa inteiro.
function somDoZoom(afastando) {
  if (audio?.state !== "running") return;
  const agora = audio.currentTime;
  const grave = afastando ? 0.6 : 1; // fator de altura do sopro

  // Sopro suave: ruído numa faixa que sobe e desce, entrando e saindo devagar.
  if (!arDoSopro) {
    arDoSopro = audio.createBuffer(1, Math.round(audio.sampleRate * 0.6), audio.sampleRate);
    arDoSopro.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));
  }
  const ar = audio.createBufferSource();
  const faixa = audio.createBiquadFilter();
  const sopro = audio.createGain();
  ar.buffer = arDoSopro;
  faixa.type = "bandpass";
  faixa.Q.value = 0.8;
  faixa.frequency.setValueAtTime(600 * grave, agora);
  faixa.frequency.exponentialRampToValueAtTime(1800 * grave, agora + 0.3);
  sopro.gain.setValueAtTime(0, agora);
  sopro.gain.linearRampToValueAtTime(0.0045, agora + 0.12);
  sopro.gain.linearRampToValueAtTime(0, agora + 0.3);
  ar.connect(faixa).connect(sopro);
  arejar(sopro, 400, bus);
  ar.start(agora);
  ar.stop(agora + 0.3);

  // Contrabaixo elétrico gravado (sons/LEIA.txt), sem saturação, até 0,3 s, no registro grave:
  // ré ao afastar (37 Hz, uma oitava abaixo da gravação); fá ao aproximar (44 Hz, 3 semitons acima).
  if (amostras.has("baixo-re")) {
    const baixo = audio.createBufferSource();
    const nivel = audio.createGain();
    baixo.buffer = amostras.get("baixo-re");
    baixo.playbackRate.value = afastando ? 0.5 : 0.5 * 2 ** (3 / 12);
    nivel.gain.setValueAtTime(0.09, agora);
    nivel.gain.setValueAtTime(0.09, agora + 0.26);
    nivel.gain.linearRampToValueAtTime(0, agora + 0.3);
    // Reforço dos médios no equalizador: é o que faz o baixo aparecer em caixas pequenas.
    const medios = audio.createBiquadFilter();
    medios.type = "peaking";
    medios.frequency.value = 220; // onde a gravação tem harmônicos (acima de 350 Hz quase não há nada)
    medios.Q.value = 0.8; // faixa larga, de uns 120 a 400 Hz
    medios.gain.value = 14; // dB
    baixo.connect(medios).connect(nivel);
    arejar(nivel, 60, bus);
    baixo.start(agora);
    baixo.stop(agora + 0.3);
  }

  // Chimbau fechado gravado (sons/LEIA.txt), só ao aproximar.
  if (!afastando && amostras.has("hihat")) {
    const chimbau = audio.createBufferSource();
    const nivel = audio.createGain();
    chimbau.buffer = amostras.get("hihat");
    nivel.gain.value = 0.2;
    chimbau.connect(nivel).connect(mestre);
    chimbau.start(agora);
  }

  // Bumbo gravado (sons/LEIA.txt); mais grave ao afastar. Vai direto à saída, sem passar
  // pelo compressor, que achataria a batida.
  if (!amostras.has("bumbo")) return;
  const bumbo = audio.createBufferSource();
  const volume = audio.createGain();
  bumbo.buffer = amostras.get("bumbo");
  bumbo.playbackRate.value = afastando ? 0.75 : 1;
  volume.gain.value = 0.26;
  bumbo.connect(volume);
  arejar(volume, 100, mestre);
  bumbo.start(agora);
}

botaoLonge.addEventListener("click", () => {
  // não soa se o botão não vai agir
  if (!ampliando && alvo.children.length) {
    const afastando = !alvo.classList.contains("longe");
    somDoZoom(afastando);
    if (afastando) { calarPad(); comLink = null; } // o pad é só da visão de uma ficha
  }
  verDeLonge(!alvo.classList.contains("longe"));
});
addEventListener("keydown", (ev) => { if (ev.key === "Escape") verDeLonge(false); });

// A ficha (a imagem) está inteira dentro da tela?
function inteira(ficha) {
  const r = ficha.firstElementChild.getBoundingClientRect();
  const tela = alvo.getBoundingClientRect();
  return r.top >= tela.top - 1 && r.bottom <= tela.bottom + 1;
}

// De longe, clicar numa ficha aproxima dela (em vez de virar). Fichas cortadas
// pela borda da tela não respondem, nem pelos quadrados das tags.
alvo.addEventListener("click", (ev) => {
  const ficha = ev.target.closest("article");
  if (!alvo.classList.contains("longe") || !ficha) return;
  if (!inteira(ficha)) {
    ev.preventDefault();
    ev.stopPropagation();
    return;
  }
  if (ev.target.closest(".tag")) return;
  ev.stopPropagation();
  verDeLonge(false, ficha);
}, true);

// Sobre uma ficha cortada, o cursor não sugere que dá para clicar.
alvo.addEventListener("pointerover", (ev) => {
  const ficha = ev.target.closest("article");
  ficha?.classList.toggle("cortada", alvo.classList.contains("longe") && !inteira(ficha));
});

// ---- Busca por tag ou por código de ficha ----
const busca = document.getElementById("busca");
const campo = busca.querySelector("input");
const achados = busca.querySelector("ul");
const abrirBusca = busca.querySelector("button");
// Compara sem acentos, maiúsculas, hífens ou espaços: "jan 04" acha 26JAN04-F-REG.
const simplificar = (t) => t.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

function alternarBusca(aberta) {
  busca.classList.toggle("aberta", aberta);
  abrirBusca.setAttribute("aria-expanded", String(aberta));
  campo.tabIndex = aberta ? 0 : -1;
  if (aberta) return campo.focus();
  campo.value = "";
  achados.replaceChildren();
}

// Vai até uma ficha. Se ela não está no conjunto aberto, volta para todas.
async function irPara(id) {
  if (ampliando) return;
  const longe = alvo.classList.contains("longe");
  const procurar = () => [...alvo.children].find((f) => f.dataset.id === id);
  const trocarConjunto = !procurar();
  if (trocarConjunto) history.pushState({ longe }, "", "./");

  if (longe) {
    if (trocarConjunto) {
      montar();
      emFoco = null;
      ajustarVao();
    }
    procurar().scrollIntoView({ block: "center" });
    verDeLonge(false, procurar());
    return;
  }
  alvo.classList.remove("aceso");
  await pausa(DURACAO);
  if (trocarConjunto) montar();
  parar();
  dispor(false, procurar());
  acender();
}

// "leitura + ideia": oferece as combinações que têm ao menos uma ficha.
// A última parte pode estar incompleta; as anteriores valem pela tag mais parecida.
function combinacoes(texto) {
  const partes = texto.split("+").map(simplificar);
  const parecidas = (parte) => [...tags.values()]
    .filter((t) => simplificar(t.nome).includes(parte))
    .sort((a, b) => (simplificar(b.nome) === parte) - (simplificar(a.nome) === parte));
  const ultima = partes.pop();
  const fixas = partes.filter(Boolean).map((parte) => parecidas(parte)[0]);
  if (!fixas.length || fixas.includes(undefined)) return [];

  return parecidas(ultima)
    .filter((t) => !fixas.includes(t))
    .map((t) => {
      const escolhidas = [...new Set([...fixas, t])];
      const quantas = acervo.filter((f) => escolhidas.every((e) => f.tags.includes(e.id))).length;
      return { escolhidas, quantas };
    })
    .filter((c) => c.quantas)
    .map(({ escolhidas, quantas }) => {
      const a = document.createElement("a");
      a.className = "tag combinada"; // "tag": o clique abre como o de qualquer tag
      a.href = "?" + new URLSearchParams(escolhidas.map((t) => ["tag", t.id]));
      escolhidas.forEach((t, i) => {
        const nome = document.createElement("span");
        nome.textContent = t.nome;
        nome.style.color = t.cor;
        a.append(i ? " + " : "", nome);
      });
      a.append(` (${quantas})`);
      return a;
    });
}

function procurarTermo() {
  const termo = simplificar(campo.value);
  achados.replaceChildren();
  if (!termo) return;
  const ativas = tagsAbertas();
  const item = (conteudo) => {
    const li = document.createElement("li");
    li.append(conteudo);
    return li;
  };
  if (campo.value.includes("+")) {
    const opcoes = combinacoes(campo.value).map(item);
    achados.append(...(opcoes.length ? opcoes : [item("nenhuma ficha com essa combinação")]));
    return;
  }
  const porTag = [...tags.values()]
    .filter((t) => simplificar(t.nome).includes(termo))
    .map((t) => item(etiqueta(t, ativas)));
  // Códigos só a partir de 3 caracteres ou com número: uma letra solta acharia todos.
  const buscaCodigo = termo.length >= 3 || /\d/.test(termo);
  const porCodigo = buscaCodigo ? acervo.filter((f) => simplificar(textoDoCodigo(f)).includes(termo)) : [];
  const codigos = porCodigo.slice(0, 8).map((f) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = textoDoCodigo(f);
    b.addEventListener("click", () => {
      alternarBusca(false);
      irPara(f.id);
    });
    return item(b);
  });
  achados.append(...porTag, ...codigos);
  if (porCodigo.length > codigos.length) achados.append(item(`+ ${porCodigo.length - codigos.length}`));
  if (!achados.children.length) achados.append(item("nada encontrado"));
}

abrirBusca.addEventListener("click", () => alternarBusca(!busca.classList.contains("aberta")));
campo.addEventListener("input", procurarTermo);
busca.addEventListener("keydown", (ev) => {
  ev.stopPropagation(); // Esc aqui fecha a busca, não mexe no zoom
  if (ev.key === "Escape") {
    alternarBusca(false);
    abrirBusca.focus();
  }
  if (ev.key === "Enter" && ev.target === campo) {
    ev.preventDefault();
    achados.querySelector("a, button")?.click();
  }
});
// Clicar fora, ou escolher uma tag, fecha a busca.
document.addEventListener("click", (ev) => {
  if (!busca.contains(ev.target) || ev.target.closest("a.tag")) setTimeout(() => alternarBusca(false));
});

// ---- Apresentação da primeira visita ----
const apresentacao = document.getElementById("apresentacao");
let primeiraVisita = new URLSearchParams(location.search).has("apresentacao");
try { primeiraVisita ||= localStorage.getItem("apresentacao") !== "vista"; } catch { primeiraVisita = true; }
const porTras = () => [...document.body.children].filter((e) => e !== apresentacao && e.id !== "entrada" && e.tagName !== "SCRIPT");

// Diagramas: o mouse por cima liga a animação; depois de sair, ela só para ao fim do ciclo.
for (const figura of apresentacao.querySelectorAll(".desenhos figure")) {
  figura.addEventListener("pointerenter", () => figura.classList.add("tocando"));
  figura.addEventListener("animationiteration", (ev) => {
    // Só a animação principal de cada desenho marca o fim do ciclo.
    if (["d-passa", "d-encolhe", "d-marca", "d-passeio"].includes(ev.animationName) && !figura.matches(":hover"))
      figura.classList.remove("tocando");
  });
}

function apresentar(aoFechar) {
  apresentacao.querySelector(".legenda-das-tags").replaceChildren(...[...tags.values()].map((t) => {
    const item = document.createElement("li");
    const cor = document.createElement("i");
    cor.style.background = t.cor;
    item.append(cor, t.nome);
    return item;
  }));
  porTras().forEach((e) => (e.inert = true));
  apresentacao.hidden = false;
  montarVirada();
  fecharApresentacao = () => {
    fecharApresentacao = null;
    try { localStorage.setItem("apresentacao", "vista"); } catch {} // navegação privada
    porTras().forEach((e) => (e.inert = false));
    apresentacao.classList.add("saindo");
    setTimeout(() => {
      apresentacao.hidden = true;
      alvo.focus();
      aoFechar();
    }, 600);
  };
}

// O botão precisa ser segurado: enquanto isso ele se preenche e soa uma virada de bateria. Soltar antes do
// fim rebobina a virada; no fim, cai o prato e a apresentação abre.
let fecharApresentacao = null;
const comecar = apresentacao.querySelector(".comecar");
const SEGURAR = 0.8; // s (a transição do preenchimento, no estilo.css, tem a mesma duração)
const PASSO = SEGURAR / 8; // oito tempos iguais, de 0,1 s, e a chegada no nono
const VIRADA_DO_BOTAO = [ // [amostra, instante (s), volume, velocidade, lado, abafar depois de (s)]
  ["bat-bumbo", 0, 0.34, 1, 0],
  ["caixa", PASSO, 0.06, 1.05, -0.15],     // caixa leve...
  ["bat-aro", 2 * PASSO, 0.2, 1, -0.15],   // ...e o aro no tempo forte
  ["caixa", 3 * PASSO, 0.06, 1.05, -0.15],
  ["bat-tom", 4 * PASSO, 0.22, 1.12, -0.35], // descendo, um por tempo, com o bumbo marcando a metade
  ["bat-bumbo", 4 * PASSO, 0.24, 1, 0],
  ["bat-tom", 5 * PASSO, 0.18, 0.94, -0.1],
  ["bat-surdo", 6 * PASSO, 0.25, 1.08, 0.25],
  ["bat-surdo", 7 * PASSO, 0.2, 0.86, 0.45],
  ["bat-bumbo", SEGURAR, 0.4, 0.9, 0],       // a chegada
  ["bat-prato", SEGURAR, 0.2, 1, 0.3],
  ["bat-cupula", SEGURAR + 2 * PASSO, 0.07, 1, -0.4], // e um toque na cúpula, no tempo
];
let segurando = null; // { espera, fonte, inicio } enquanto o botão está pressionado

// A virada é mixada uma vez só numa gravação (e na cópia de trás para a frente), para que soltar o botão
// possa tocá-la ao contrário a partir do ponto onde estava.
let mixDaVirada = null; // { ida, volta }
async function montarVirada() {
  if (mixDaVirada || !audio) return;
  if (!VIRADA_DO_BOTAO.every(([nome]) => amostras.has(nome))) return void setTimeout(montarVirada, 200);
  const taxa = audio.sampleRate;
  // "macio": o ataque de cada golpe sobe em 20 ms. De trás para a frente, um ataque seco vira um corte, e estala.
  const mixar = (macio) => {
    const fora = new OfflineAudioContext(2, Math.ceil((SEGURAR + 3.8) * taxa), taxa);
    for (const [nome, instante, volume, velocidade, lado, abafar] of VIRADA_DO_BOTAO) {
      const fonte = fora.createBufferSource();
      const nivel = fora.createGain();
      const pan = fora.createStereoPanner();
      fonte.buffer = amostras.get(nome);
      fonte.playbackRate.value = velocidade;
      if (macio) {
        nivel.gain.setValueAtTime(0, instante);
        nivel.gain.linearRampToValueAtTime(volume, instante + 0.02);
      } else {
        nivel.gain.setValueAtTime(volume, instante);
      }
      if (abafar) nivel.gain.setTargetAtTime(0, instante + abafar, 0.012);
      pan.pan.value = lado;
      fonte.connect(nivel).connect(pan).connect(fora.destination);
      fonte.start(instante);
    }
    return fora.startRendering();
  };
  const [ida, macia] = await Promise.all([mixar(false), mixar(true)]);
  const volta = audio.createBuffer(2, ida.length, taxa);
  for (let canal = 0; canal < 2; canal++) volta.getChannelData(canal).set(macia.getChannelData(canal).slice().reverse());
  mixDaVirada = { ida, volta };
}

let rebobinando = null; // a virada ao contrário que está soando
function tocarVirada(buffer, desde, dura) {
  const fonte = audio.createBufferSource();
  const nivel = audio.createGain();
  fonte.buffer = buffer;
  fonte.connect(nivel).connect(mestre);
  fonte.start(0, desde, dura);
  return { fonte, nivel };
}
// A volta é aérea e macia: sem os graves nem os agudos estridentes, com uma cauda de reverberação, e vai sumindo até o fim.
function rebobinar(tocou) {
  const fonte = audio.createBufferSource();
  const semGraves = audio.createBiquadFilter();
  const semAgudos = audio.createBiquadFilter();
  const some = audio.createGain();
  const nivel = audio.createGain(); // usado só para calar, se o botão for pressionado de novo
  const sala = audio.createConvolver();
  const molhado = audio.createGain();
  const agora = audio.currentTime;
  fonte.buffer = mixDaVirada.volta;
  semGraves.type = "highpass";
  semGraves.frequency.value = 300;
  semAgudos.type = "lowpass";
  semAgudos.frequency.value = 2600;
  semAgudos.Q.value = 0; // sem pico no corte
  some.gain.setValueAtTime(0, agora); // entra em 30 ms (o trecho começa no meio de uma onda) e vai sumindo
  some.gain.linearRampToValueAtTime(1, agora + Math.min(0.03, tocou / 3));
  some.gain.linearRampToValueAtTime(0, agora + tocou);
  const cauda = audio.createBuffer(2, Math.round(audio.sampleRate * 1.6), audio.sampleRate);
  for (let canal = 0; canal < 2; canal++) {
    const dados = cauda.getChannelData(canal);
    for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 3;
  }
  sala.buffer = cauda;
  molhado.gain.value = 0.7;
  fonte.connect(semGraves).connect(semAgudos).connect(some).connect(nivel);
  nivel.connect(mestre);
  nivel.connect(sala).connect(molhado).connect(mestre);
  fonte.start(agora, mixDaVirada.volta.duration - tocou, tocou);
  // Calar derruba também a cauda.
  return { fonte, nivel: molhado, seco: nivel };
}

function calar(som) {
  if (!som) return;
  som.nivel.gain.setTargetAtTime(0, audio.currentTime, 0.012); // sem estalo
  som.seco?.gain.setTargetAtTime(0, audio.currentTime, 0.012);
  som.fonte.stop(audio.currentTime + 0.09);
}

function pressionar() {
  if (segurando || !fecharApresentacao) return;
  comecar.classList.add("pressionado");
  if (audio?.state === "suspended") audio.resume();
  calar(rebobinando);
  rebobinando = null;
  segurando = {
    som: mixDaVirada && tocarVirada(mixDaVirada.ida, 0),
    inicio: audio?.currentTime,
    espera: setTimeout(() => {
      segurando = null; // a chegada e o prato ficam soando
      fecharApresentacao?.();
    }, SEGURAR * 1000),
  };
}

function soltar() {
  comecar.classList.toggle("pressionado", !fecharApresentacao); // fica cheio se já abriu
  if (!segurando) return;
  const { espera, som, inicio } = segurando;
  segurando = null;
  clearTimeout(espera);
  if (!som) return;
  calar(som);
  // Do ponto onde parou de volta ao começo.
  const tocou = Math.min(audio.currentTime - inicio, SEGURAR);
  if (tocou > 0.02) rebobinando = rebobinar(tocou);
}

comecar.addEventListener("pointerdown", (ev) => { if (ev.button === 0) pressionar(); });
for (const tipo of ["pointerup", "pointerleave", "pointercancel", "blur"]) comecar.addEventListener(tipo, soltar);
comecar.addEventListener("contextmenu", (ev) => ev.preventDefault()); // toque longo no celular
comecar.addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  ev.preventDefault();
  if (!ev.repeat) pressionar();
});
comecar.addEventListener("keyup", soltar);
addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !apresentacao.hidden) fecharApresentacao?.(); // saída rápida pelo teclado
});

// Piano gravado (Salamander Grand Piano, ver sons/LEIA.txt): cada nota usa a amostra mais próxima, com a
// velocidade ajustada. Só é baixado quando a apresentação vai aparecer.
const NOTAS_DO_PIANO = { 54: "Fs3", 60: "C4", 63: "Ds4", 69: "A4", 72: "C5", 78: "Fs5" };
const amostrasDoPiano = new Map();
const pianoPronto = primeiraVisita && audio
  ? Promise.all(Object.entries(NOTAS_DO_PIANO).map(([midi, nome]) => fetch(`sons/piano-${nome}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((dados) => audio.decodeAudioData(dados))
      .then((b) => amostrasDoPiano.set(Number(midi), b))
      .catch(() => {})))
  : Promise.resolve();

function piano(midi, inicio, volume, lado, curta) {
  const [perto] = [...amostrasDoPiano.keys()].sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi));
  if (perto === undefined) return;
  const nota = audio.createBufferSource();
  const nivel = audio.createGain();
  const pan = audio.createStereoPanner();
  nota.buffer = amostrasDoPiano.get(perto);
  nota.playbackRate.value = 2 ** ((midi - perto) / 12);
  // Sustentada: o volume sobe aos poucos, compensando a queda natural da gravação, e só some no fim.
  nivel.gain.setValueAtTime(volume, inicio);
  if (curta) { // abafada logo, como numa tecla solta
    nivel.gain.setTargetAtTime(0, inicio + curta, 0.04);
  } else {
    nivel.gain.setValueAtTime(volume, inicio + 0.3);
    nivel.gain.exponentialRampToValueAtTime(volume * 6, inicio + 7);
    nivel.gain.linearRampToValueAtTime(0, inicio + 12);
  }
  pan.pan.value = lado;
  nota.connect(nivel).connect(pan).connect(mestre);
  nota.start(inicio);
  nota.stop(inicio + (curta ? curta + 0.4 : 12));
  return nivel;
}

// Som de abertura, sem efeitos, diferente a cada vez: um acorde de ré no piano, sem a fundamental, que pode
// ser de sétima, de nona ou com 13, e às vezes se transforma em outro; as notas saem juntas, todas
// arpejadas ou só algumas; às vezes há um trinado. Por cima, o fá natural (blue note) contra o fá# do
// acorde. O contrabaixo gravado faz a fundamental.
const ACORDES_DE_ABERTURA = {
  setima: [54, 57, 60, 62],      // fá# lá dó ré
  nona: [54, 60, 64, 69],        // fá# dó mi lá
  treze: [54, 60, 64, 69, 71],   // fá# dó mi lá si
};
// De que acorde se parte e em qual se chega (um só = não muda).
const PERCURSOS = [["setima"], ["nona"], ["treze"], ["setima", "nona"], ["setima", "nona"], ["treze", "nona"], ["treze", "setima"]];
const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];

function acordeDeAbertura() {
  if (audio?.state !== "running") return;
  const agora = audio.currentTime + 0.05;
  const [primeiro, depois] = sortear(PERCURSOS);
  const modo = sortear(["junto", "arpejo", "algumas"]);
  const soando = new Map(); // nota -> volume dela, para abafar na mudança

  const tocar = (notas, quando) => {
    let atraso = 0;
    notas.forEach((midi, i) => {
      const solta = modo === "arpejo" || (modo === "algumas" && Math.random() < 0.4);
      if (solta) atraso += 0.09 + Math.random() * 0.1;
      const inicio = quando + (solta ? atraso : Math.random() * 0.015);
      soando.set(midi, { nivel: piano(midi, inicio, 0.16, -0.5 + i * 0.25), inicio });
    });
  };
  tocar(ACORDES_DE_ABERTURA[primeiro], agora);

  // Mudança de acorde: saem as notas que não pertencem ao novo e entram só as que faltam.
  const muda = agora + 1.5 + Math.random() * 0.8;
  if (depois) {
    const novas = ACORDES_DE_ABERTURA[depois];
    for (const [midi, { nivel }] of soando) {
      if (novas.includes(midi) || !nivel) continue;
      nivel.gain.cancelScheduledValues(muda);
      nivel.gain.setTargetAtTime(0, muda, 0.08);
    }
    tocar(novas.filter((midi) => !soando.has(midi)), muda);
  }

  // Cacho: o fá natural, em uma ou duas oitavas.
  sortear([[65, 77], [65], [77]]).forEach((midi) =>
    piano(midi, agora + 0.2 + Math.random() * 0.14, 0.1, Math.random() * 1.4 - 0.7));

  // Trinado discreto (em um terço das vezes): quase sempre breve, de 3 a 5 notas; em alguns casos vai
  // morrendo, com mais notas, cada vez mais fracas e espaçadas.
  if (Math.random() < 0.35) {
    const [a, b] = sortear([[76, 77], [74, 76], [71, 72], [81, 83]]);
    const morrendo = Math.random() < 0.4;
    const quantas = morrendo ? 7 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 3);
    const lado = Math.random() * 1.2 - 0.6;
    let quando = (depois ? muda : agora) + 0.5 + Math.random() * 0.8;
    let passo = 0.07 + Math.random() * 0.02; // s por nota
    for (let i = 0; i < quantas; i++) {
      const volume = 0.028 * (morrendo ? 0.72 ** i : 1);
      piano(i % 2 ? b : a, quando, volume, lado, passo);
      quando += passo;
      if (morrendo) passo *= 1.13;
    }
  }
  const dura = (depois ? muda - agora : 0) + 12; // s: as notas do piano somem 12 s depois de tocadas
  if (!amostras.has("baixo-re")) return dura;
  const baixo = audio.createBufferSource();
  const nivel = audio.createGain();
  baixo.buffer = amostras.get("baixo-re"); // ré (D2)
  baixo.playbackRate.value = 0.5; // uma oitava abaixo
  nivel.gain.value = 0.3;
  baixo.connect(nivel).connect(mestre);
  baixo.start(agora);
  return dura;
}

// O botão de abrir só aparece quando o acorde termina de soar (com o som desligado ou sem áudio, na hora).
function mostrarBotaoNoFim(dura) {
  let mudo = false;
  try { mudo = localStorage.getItem("som") === "desligado"; } catch {}
  setTimeout(() => comecar.classList.add("pronto"), mudo ? 0 : (dura ?? 0) * 1000);
}

const entrada = document.getElementById("entrada");
let entrou = false;
function entrar() {
  if (entrou) return;
  entrou = true;
  const acendeu = () => {
    // Um som de boas-vindas: o cacho, se a ficha do meio for uma pilha; senão, o clique.
    const ficha = alvo.querySelector("article.destaque");
    if (!ficha || alvo.classList.contains("longe")) return;
    if (ficha.querySelector(".elos")) soarComElo(ficha);
    else if (ficha.querySelector(":scope > .monte")) cachoDaPilha(acervo.find((f) => f.id === ficha.dataset.id)?.paginas.length);
    else clique();
  };
  if (primeiraVisita) {
    apresentar(acendeu); // o som da ficha em foco fica para quando a apresentação fechar
    if (audio) audio.resume().then(() => pianoPronto).then(acordeDeAbertura).then(mostrarBotaoNoFim).catch(() => mostrarBotaoNoFim());
    else mostrarBotaoNoFim();
  } else {
    audio?.resume().then(acendeu).catch(() => {});
  }
  entrada.classList.add("saindo");
  setTimeout(() => {
    entrada.remove();
    (apresentacao.hidden ? alvo : apresentacao).focus();
  }, 900);
}
entrada.addEventListener("click", entrar);
// Uma tecla também entra (e não age sobre as fichas escondidas).
addEventListener("keydown", (ev) => {
  if (!entrada.isConnected || ev.ctrlKey || ev.metaKey || ev.altKey || ev.key === "Tab" || ev.key === "Escape" || /^F\d/.test(ev.key)) return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
  entrar();
}, true);
entrada.focus();

// Botão de som: liga e desliga tudo; a escolha vale também na próxima visita.
const botaoSom = document.getElementById("som");
function ligarSom(ligado, guardar) {
  botaoSom.setAttribute("aria-pressed", String(ligado));
  botaoSom.title = ligado ? "Desligar o som" : "Ligar o som";
  mestre?.gain.setTargetAtTime(ligado ? REFORCO : 0, audio.currentTime, 0.015);
  if (guardar) {
    try { localStorage.setItem("som", ligado ? "ligado" : "desligado"); } catch {} // navegação privada
  }
}
botaoSom.addEventListener("click", () => ligarSom(botaoSom.getAttribute("aria-pressed") !== "true", true));
try { if (localStorage.getItem("som") === "desligado") ligarSom(false); } catch {}

mostrar().then(async () => {
  if (history.state?.longe && alvo.children.length) aplicarModo(true);
  // Espera a primeira imagem (no máximo 1 s) para reacender já com a ficha na tela.
  const primeira = alvo.querySelector("img");
  if (primeira) {
    await Promise.race([primeira.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1000))]);
  }
  acender();
}).catch((erro) => {
  console.error(erro);
  alvo.textContent = "Não foi possível carregar as fichas.";
  acender();
});

// Fichas, links e imagens não podem ser arrastados (o arrasto desenha uma sombra do conteúdo).
addEventListener("dragstart", (ev) => ev.preventDefault());
