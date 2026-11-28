/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rolagem suave (inércia)   2) rodapé "cortina" cabe na tela?
   3) foco no rodapé   4) aparecimento ao rolar   5) botão home
   6) vitrine guiada pela rolagem
   ========================================================= */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* 1) ROLAGEM SUAVE COM INÉRCIA
      Sem isto, cada "clique" da roda do mouse pula uns 100px de uma vez (rolagem "travada").
      Aqui interceptamos a roda e, em vez de pular, fazemos a página DESLIZAR até o destino.

      Como funciona: a roda só muda o DESTINO (target). A cada quadro (~60x por segundo),
      uma posição "a" anda uma fração do caminho até o destino, e uma posição "b" anda uma
      fração do caminho até "a". Quem rola a página é o "b". Duas suavizações em sequência
      formam uma curva em "S": começa devagar, acelera no meio e termina devagar,
      como um gráfico de velocidade.

      Não mexemos em: toque no celular (já tem inércia própria), teclado, barra de rolagem
      e zoom (Ctrl + roda). E quem pediu "menos movimento" no sistema fica com a rolagem normal. */
const scroller = {
  enabled: false,
  running: false,
  target: 0,
  a: 0,
  b: 0,
  last: 0,
  tween: null, // animação com duração fixa (usada em saltos: home, clicar numa peça...)
};
const SMOOTH_TIME = 100; // ms: quanto maior, mais "escorregadio" (e mais longa a largada e a parada)

const maxScroll = () =>
  document.documentElement.scrollHeight - window.innerHeight;

function syncScroller() {
  scroller.target = scroller.a = scroller.b = window.scrollY;
  scroller.tween = null;
}

function scrollerFrame(now) {
  const dt = Math.min(now - scroller.last, 50);
  scroller.last = now;

  if (scroller.tween) {
    const t = clamp(
      (now - scroller.tween.start) / scroller.tween.duration,
      0,
      1,
    );
    /* ease-in-out cúbico: lento no começo, rápido no meio, lento no fim */
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    scroller.b =
      scroller.tween.from + (scroller.tween.to - scroller.tween.from) * eased;
    scroller.a = scroller.target = scroller.b;
    if (t >= 1) scroller.tween = null;
  } else {
    /* 1 - e^(-dt/T): a mesma "fração do caminho" mesmo se um quadro demorar mais */
    const k = 1 - Math.exp(-dt / SMOOTH_TIME);
    scroller.a += (scroller.target - scroller.a) * k;
    scroller.b += (scroller.a - scroller.b) * k;
  }

  const arrived =
    !scroller.tween &&
    Math.abs(scroller.target - scroller.b) < 0.4 &&
    Math.abs(scroller.a - scroller.b) < 0.4;
  if (arrived) scroller.b = scroller.a = scroller.target;

  window.scrollTo(0, scroller.b);

  if (arrived) {
    scroller.running = false;
  } else {
    requestAnimationFrame(scrollerFrame);
  }
}

function startScroller() {
  if (scroller.running) return;
  scroller.running = true;
  scroller.last = performance.now();
  requestAnimationFrame(scrollerFrame);
}

/* Rola até uma posição (em px) com animação suave. Serve para o botão home, para clicar numa
   peça da vitrine etc. Se o motor estiver desligado, usa a rolagem suave do navegador. */
function smoothScrollTo(y) {
  const to = clamp(y, 0, maxScroll());
  if (!scroller.enabled) {
    window.scrollTo({
      top: to,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
    return;
  }
  const from = window.scrollY;
  const distance = Math.abs(to - from);
  if (distance < 1) return;
  scroller.b = scroller.a = scroller.target = from;
  scroller.tween = {
    from,
    to,
    start: performance.now(),
    /* saltos longos demoram mais, mas com teto: de 0,9s a 2,2s */
    duration: clamp(600 + distance * 0.35, 900, 2200),
  };
  startScroller();
}

if (!reducedMotion.matches) {
  scroller.enabled = true;
  document.documentElement.classList.add("smooth-scroll");
  syncScroller();

  window.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.defaultPrevented)
        return; /* Ctrl + roda = zoom do navegador */
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return; /* rolagem lateral: deixa quieto */
      /* deltaMode: 0 = pixels, 1 = linhas, 2 = páginas. Convertemos tudo para pixels */
      let delta = event.deltaY;
      if (event.deltaMode === 1) delta *= 40;
      if (event.deltaMode === 2) delta *= window.innerHeight;

      event.preventDefault(); /* impede o pulo nativo; quem rola agora somos nós */
      if (scroller.tween) {
        /* a pessoa girou a roda durante um salto automático: ela assume o controle */
        scroller.target = scroller.b;
        scroller.tween = null;
      }
      scroller.target = clamp(scroller.target + delta, 0, maxScroll());
      startScroller();
    },
    { passive: false },
  );

  /* Se a posição mudou por outro motivo (teclado, barra de rolagem, ir para uma âncora),
     largamos o que estávamos fazendo e passamos a partir da posição real. */
  window.addEventListener(
    "scroll",
    () => {
      if (!scroller.running || Math.abs(window.scrollY - scroller.b) > 2)
        syncScroller();
    },
    { passive: true },
  );

  /* Cliques em links internos (#topo etc.) deslizam com a mesma curva */
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const destination = id && document.getElementById(id);
    if (!destination) return;
    event.preventDefault();
    smoothScrollTo(destination.getBoundingClientRect().top + window.scrollY);
  });
}

/* 2) Rodapé "cortina" só funciona se o rodapé CABE na tela.
      Em janelas muito baixas ele não cabe: aí viramos um rodapé comum (no fim da página),
      que pode ser rolado normalmente. A classe "footer-static" liga esse modo no CSS. */
const footer = document.querySelector(".site-footer");
const footerInner = document.querySelector(".site-footer__inner");

function checkFooterFit() {
  const fits = footerInner.offsetHeight <= window.innerHeight + 1;
  document.body.classList.toggle("footer-static", !fits);
}

checkFooterFit();
window.addEventListener("resize", checkFooterFit);
/* Quando as fontes terminam de carregar, os textos mudam de tamanho: medimos de novo */
if (document.fonts && document.fonts.ready)
  document.fonts.ready.then(checkFooterFit);

/* 3) Acessibilidade: o rodapé fica escondido atrás da página até o fim da rolagem.
      Quem navega com Tab pode "cair" nele sem ver nada. Então, se um link do rodapé
      receber foco, rolamos a página até o fim para revelá-lo. */
footer.addEventListener("focusin", () => smoothScrollTo(maxScroll()));

/* Ajudante: roda uma função a cada rolagem/redimensionamento, no máximo 1 vez por quadro.
   (A rolagem dispara muitos eventos; assim juntamos tudo numa atualização só.) */
function onScrollFrame(callback) {
  let waiting = false;
  const request = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      callback();
    });
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(request);
  callback();
  return request;
}

/* 4) Aparecer CONFORME A ROLAGEM (e não por tempo, nem ao abrir a página).
      A cada rolagem calculamos --p (0 a 1) para cada elemento; o CSS transforma isso em
      opacidade/posição/desfoque (veja "APARECER CONFORME A ROLAGEM" no style.css).
      - [data-reveal="A B"]: itens da vitrine. Usam o progresso da seção inteira (s): o bloco
        da vitrine entra pela base da tela (s = 0) até ficar grudado no topo (s = 1);
        cada item aparece entre A e B.
      - [data-scrub]: itens de seções comuns. Aparecem conforme SOBEM na tela. */
const easeInOut = (p) => p * p * (3 - 2 * p); /* "smoothstep": começa e termina devagar */
const revealPin = document.querySelector(".showcase__pin");
const revealItems = [...document.querySelectorAll("[data-reveal]")].map(
  (el) => {
    const [from, to] = el.dataset.reveal.split(" ").map(Number);
    return { el, from, to };
  },
);
const scrubItems = [...document.querySelectorAll("[data-scrub]")].map((el) => {
  const rise = el.dataset.rise === undefined ? 32 : Number(el.dataset.rise);
  el.style.setProperty("--rise", `${rise}px`);
  return { el, rise, p: 0 };
});
const setProgress = (el, p) => el.style.setProperty("--p", p.toFixed(3));

function updateReveals() {
  if (reducedMotion.matches) {
    /* quem pediu "menos movimento": tudo já aparece completo, sem efeito */
    [...revealItems, ...scrubItems].forEach(({ el }) => setProgress(el, 1));
    return;
  }
  const vh = window.innerHeight;

  if (revealPin) {
    const s = 1 - clamp(revealPin.getBoundingClientRect().top / vh, 0, 1);
    revealItems.forEach(({ el, from, to }) =>
      setProgress(el, easeInOut(clamp((s - from) / (to - from), 0, 1))),
    );
  }

  scrubItems.forEach((item) => {
    /* o elemento está deslocado pelo próprio efeito; tiramos o deslocamento para medir
       onde ele ESTARIA (senão a medida e o efeito ficariam brigando) */
    const rect = item.el.getBoundingClientRect();
    const top = rect.top - (1 - item.p) * item.rise;
    /* O item fica COMPLETO assim que está inteiro na tela (com 24px de folga embaixo), para
       nunca sobrar texto "pela metade" numa seção que já cabe na tela. Itens muito altos (o mapa)
       completam quando o topo chega a 60% da altura da tela. */
    const fullTop = Math.max(vh - rect.height - 24, vh * 0.6);
    /* Começa a aparecer ~14% da altura da tela antes (ou assim que entra na tela). Curto e ágil. */
    const startTop = Math.min(fullTop + vh * 0.14, vh * 0.98);
    item.p = easeInOut(clamp((startTop - top) / (startTop - fullTop), 0, 1));
    setProgress(item.el, item.p);
  });
}
onScrollFrame(updateReveals);

/* 5) Botão "Aurora" (home) só aparece depois da primeira seção.
      Observamos o palco da foto: quando ele sai da tela por cima (descontando a altura do menu),
      ligamos "past-hero" no <body>. O CSS cuida do fade. */
const stage = document.querySelector(".stage");
if (stage && "IntersectionObserver" in window) {
  new IntersectionObserver(
    ([entry]) => {
      const leftAbove =
        !entry.isIntersecting && entry.boundingClientRect.top < 0;
      document.body.classList.toggle("past-hero", leftAbove);
    },
    { rootMargin: "-80px 0px 0px 0px" } /* 80px = altura aproximada do menu */,
  ).observe(stage);
}

/* 6) Vitrine guiada pela rolagem.
      A seção tem: uma zona de transição (degradê) e depois um bloco alto onde o ".showcase__pin"
      fica grudado (sticky) no topo. Medimos QUANTO já rolamos dentro desse bloco (0 a 100%) e
      convertemos em "posição": 0 = primeira peça no centro, 1 = segunda, 2 = terceira, e
      valores no meio (0,5 = a meio caminho). Cada peça recebe sua distância até o centro
      (--offset) e o CSS a move. Como a rolagem já é suave (seção 1), o movimento também é. */
const showcase = document.querySelector(".showcase");

if (showcase) {
  const pin = showcase.querySelector(".showcase__pin");
  const blend = showcase.querySelector(".showcase__blend");
  const slides = [...showcase.querySelectorAll(".slide")];
  const moreButton = showcase.querySelector(".carousel__more");
  const total = slides.length;

  /* Suaviza a troca: em cada trecho de rolagem entre duas peças, só os primeiros e os últimos
     8% ficam parados (um "respiro" mínimo para a peça assentar no centro); os 84% do meio
     fazem a troca, com começo e fim suaves. Antes eram 20% de cada lado, e a vitrine parecia
     "travada" em cada peça. */
  const REST = 0.08;
  function shape(t) {
    const whole = Math.floor(t);
    const fraction = t - whole;
    return whole + easeInOut(clamp((fraction - REST) / (1 - 2 * REST), 0, 1));
  }

  /* Onde o bloco grudado começa e quanto ele dura (em px de rolagem, dentro da seção) */
  const lead = () => blend.offsetHeight;
  const length = () => showcase.offsetHeight - lead() - pin.offsetHeight;

  function update() {
    if (length() <= 0) return;
    const rect = showcase.getBoundingClientRect();
    const t = clamp((-rect.top - lead()) / length(), 0, 1) * (total - 1);
    const position = shape(t);

    slides.forEach((slide, i) => {
      const offset =
        i - position; /* negativo = à esquerda, positivo = à direita */
      const dist = Math.abs(offset);
      /* Até 1 de distância: encolhe e apaga um pouco (a "espiadinha").
         Além disso: some de vez, para não aparecer a 3ª peça já no começo. */
      const scale = 1 - 0.16 * Math.min(dist, 1);
      const alpha =
        dist <= 1 ? 1 - 0.55 * dist : Math.max(0, 0.45 - 0.45 * (dist - 1));

      slide.style.setProperty("--offset", offset.toFixed(4));
      slide.style.setProperty("--scale", scale.toFixed(4));
      slide.style.setProperty("--alpha", alpha.toFixed(4));
      slide.style.zIndex = Math.round(
        10 - dist * 3,
      ); /* a mais perto do centro fica por cima */
      slide.classList.toggle("is-active", dist < 0.5);
    });

    /* Botão "Ver mais": aparece nos últimos 40% do caminho até a última peça */
    const more = easeInOut(clamp((position - (total - 1.4)) / 0.4, 0, 1));
    moreButton.style.setProperty("--more", more.toFixed(3));
    moreButton.classList.toggle("is-on", more > 0.02);
  }

  onScrollFrame(update);

  /* Clicar numa peça do lado rola a página até o ponto em que ela fica no centro */
  slides.forEach((slide, i) => {
    slide.addEventListener("click", () => {
      if (slide.classList.contains("is-active")) return;
      const sectionTop = showcase.getBoundingClientRect().top + window.scrollY;
      smoothScrollTo(sectionTop + lead() + (i / (total - 1)) * length());
    });
  });
}

/* 7) Mapa: só responde ao mouse/toque depois de um clique nele (senão o mapa "engole" a roda
      do mouse e a página para de rolar). Sai do modo interativo quando o mouse sai de cima
      ou quando se clica fora (no celular, onde não existe "sair de cima"). */
const map = document.querySelector(".map");
if (map) {
  map.addEventListener("click", () => map.classList.add("is-active"));
  map.addEventListener("mouseleave", () => map.classList.remove("is-active"));
  document.addEventListener("click", (event) => {
    if (!map.contains(event.target)) map.classList.remove("is-active");
  });
}
