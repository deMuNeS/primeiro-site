/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rolagem suave (inércia)   2) rodapé "cortina" cabe na tela?
   3) foco no rodapé   4) aparecimento ao rolar   5) botão home
   6) vitrine guiada pela rolagem
   ========================================================= */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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
const SMOOTH_TIME = 160; // ms: quanto maior, mais "escorregadio" (e mais longa a largada e a parada)

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

function syncScroller() {
  scroller.target = scroller.a = scroller.b = window.scrollY;
  scroller.tween = null;
}

function scrollerFrame(now) {
  const dt = Math.min(now - scroller.last, 50);
  scroller.last = now;

  if (scroller.tween) {
    const t = clamp((now - scroller.tween.start) / scroller.tween.duration, 0, 1);
    /* ease-in-out cúbico: lento no começo, rápido no meio, lento no fim */
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    scroller.b = scroller.tween.from + (scroller.tween.to - scroller.tween.from) * eased;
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
    window.scrollTo({ top: to, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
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
  document.documentElement.classList.add('smooth-scroll');
  syncScroller();

  window.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.defaultPrevented) return; /* Ctrl + roda = zoom do navegador */
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; /* rolagem lateral: deixa quieto */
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
    { passive: false }
  );

  /* Se a posição mudou por outro motivo (teclado, barra de rolagem, ir para uma âncora),
     largamos o que estávamos fazendo e passamos a partir da posição real. */
  window.addEventListener(
    'scroll',
    () => {
      if (!scroller.running || Math.abs(window.scrollY - scroller.b) > 2) syncScroller();
    },
    { passive: true }
  );

  /* Cliques em links internos (#topo etc.) deslizam com a mesma curva */
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href').slice(1);
    const destination = id && document.getElementById(id);
    if (!destination) return;
    event.preventDefault();
    smoothScrollTo(destination.getBoundingClientRect().top + window.scrollY);
  });
}

/* 2) Rodapé "cortina" só funciona se o rodapé CABE na tela.
      Em janelas muito baixas ele não cabe: aí viramos um rodapé comum (no fim da página),
      que pode ser rolado normalmente. A classe "footer-static" liga esse modo no CSS. */
const footer = document.querySelector('.site-footer');
const footerInner = document.querySelector('.site-footer__inner');

function checkFooterFit() {
  const fits = footerInner.offsetHeight <= window.innerHeight + 1;
  document.body.classList.toggle('footer-static', !fits);
}

checkFooterFit();
window.addEventListener('resize', checkFooterFit);
/* Quando as fontes terminam de carregar, os textos mudam de tamanho: medimos de novo */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(checkFooterFit);

/* 3) Acessibilidade: o rodapé fica escondido atrás da página até o fim da rolagem.
      Quem navega com Tab pode "cair" nele sem ver nada. Então, se um link do rodapé
      receber foco, rolamos a página até o fim para revelá-lo. */
footer.addEventListener('focusin', () => smoothScrollTo(maxScroll()));

/* 4) Aparecimento ao rolar: cada grupo [data-appear] ganha a classe "is-in" quando
      pelo menos 20% dele aparece na tela. O CSS faz o resto (os .appear de dentro animam).
      Depois de aparecer, deixamos de observar: a animação toca uma vez só. */
const appearGroups = document.querySelectorAll('[data-appear]');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );
  appearGroups.forEach((group) => observer.observe(group));
} else {
  /* navegador muito antigo: mostra tudo de uma vez */
  appearGroups.forEach((group) => group.classList.add('is-in'));
}

/* 5) Botão "Aurora" (home) só aparece depois da primeira seção.
      Observamos o palco da foto: quando ele sai da tela por cima (descontando a altura do menu),
      ligamos "past-hero" no <body>. O CSS cuida do fade. */
const stage = document.querySelector('.stage');
if (stage && 'IntersectionObserver' in window) {
  new IntersectionObserver(
    ([entry]) => {
      const leftAbove = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      document.body.classList.toggle('past-hero', leftAbove);
    },
    { rootMargin: '-80px 0px 0px 0px' } /* 80px = altura aproximada do menu */
  ).observe(stage);
}

/* 6) Vitrine guiada pela rolagem.
      A seção tem: uma zona de transição (degradê) e depois um bloco alto onde o ".showcase__pin"
      fica grudado (sticky) no topo. Medimos QUANTO já rolamos dentro desse bloco (0 a 100%) e
      convertemos em "posição": 0 = primeira peça no centro, 1 = segunda, 2 = terceira, e
      valores no meio (0,5 = a meio caminho). Cada peça recebe sua distância até o centro
      (--offset) e o CSS a move. Como a rolagem já é suave (seção 1), o movimento também é. */
const showcase = document.querySelector('.showcase');

if (showcase) {
  const pin = showcase.querySelector('.showcase__pin');
  const blend = showcase.querySelector('.showcase__blend');
  const slides = [...showcase.querySelectorAll('.slide')];
  const total = slides.length;

  /* Faz a peça "descansar" no centro: em cada trecho de rolagem entre duas peças, os
     primeiros 20% e os últimos 20% não movem nada, e os 60% do meio fazem a troca
     (com começo e fim suaves). Assim cada peça fica parada um tempinho. */
  function shape(t) {
    const whole = Math.floor(t);
    const fraction = t - whole;
    const g = clamp((fraction - 0.2) / 0.6, 0, 1);
    return whole + g * g * (3 - 2 * g); /* smoothstep */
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
      const offset = i - position; /* negativo = à esquerda, positivo = à direita */
      const dist = Math.abs(offset);
      /* Até 1 de distância: encolhe e apaga um pouco (a "espiadinha").
         Além disso: some de vez, para não aparecer a 3ª peça já no começo. */
      const scale = 1 - 0.16 * Math.min(dist, 1);
      const alpha = dist <= 1 ? 1 - 0.55 * dist : Math.max(0, 0.45 - 0.45 * (dist - 1));

      slide.style.setProperty('--offset', offset.toFixed(4));
      slide.style.setProperty('--scale', scale.toFixed(4));
      slide.style.setProperty('--alpha', alpha.toFixed(4));
      slide.style.zIndex = Math.round(10 - dist * 3); /* a mais perto do centro fica por cima */
      slide.classList.toggle('is-active', dist < 0.5);
    });
  }

  /* Rolagem dispara muitos eventos: juntamos tudo em 1 atualização por quadro (rAF) */
  let waiting = false;
  function requestUpdate() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      update();
    });
  }
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(requestUpdate);

  /* Clicar numa peça do lado rola a página até o ponto em que ela fica no centro */
  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      if (slide.classList.contains('is-active')) return;
      const sectionTop = showcase.getBoundingClientRect().top + window.scrollY;
      smoothScrollTo(sectionTop + lead() + (i / (total - 1)) * length());
    });
  });

  update();
}
