/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rodapé "cortina" cabe na tela?   2) foco no rodapé
   3) aparecimento ao rolar   4) botão home   5) vitrine guiada pela rolagem
   ========================================================= */

const footer = document.querySelector('.site-footer');
const footerInner = document.querySelector('.site-footer__inner');

/* 1) Rodapé "cortina" só funciona se o rodapé CABE na tela.
      Em janelas muito baixas ele não cabe: aí viramos um rodapé comum (no fim da página),
      que pode ser rolado normalmente. A classe "footer-static" liga esse modo no CSS. */
function checkFooterFit() {
  const fits = footerInner.offsetHeight <= window.innerHeight + 1;
  document.body.classList.toggle('footer-static', !fits);
}

checkFooterFit();
window.addEventListener('resize', checkFooterFit);
/* Quando as fontes terminam de carregar, os textos mudam de tamanho: medimos de novo */
if (document.fonts && document.fonts.ready) document.fonts.ready.then(checkFooterFit);

/* 2) Acessibilidade: o rodapé fica escondido atrás da página até o fim da rolagem.
      Quem navega com Tab pode "cair" nele sem ver nada. Então, se um link do rodapé
      receber foco, rolamos a página até o fim para revelá-lo. */
footer.addEventListener('focusin', () => {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
});

/* 3) Aparecimento ao rolar: cada grupo [data-appear] ganha a classe "is-in" quando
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

/* 4) Botão "Aurora" (home) só aparece depois da primeira seção.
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

/* 5) Vitrine guiada pela rolagem.
      A seção é bem mais alta que a tela e o ".showcase__pin" fica grudado (sticky) no topo.
      Medimos QUANTO já rolamos dentro da seção (0 a 100%) e convertemos em "posição":
      0 = primeira peça no centro, 1 = segunda, 2 = terceira, e valores no meio (0,5 = a
      meio caminho). Cada peça recebe sua distância até o centro (--offset) e o CSS a move. */
const showcase = document.querySelector('.showcase');

if (showcase) {
  const pin = showcase.querySelector('.showcase__pin');
  const carousel = showcase.querySelector('.carousel');
  const slides = [...showcase.querySelectorAll('.slide')];
  const counter = showcase.querySelector('[data-current]');
  const total = slides.length;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* Faz a peça "descansar" no centro: em cada trecho de rolagem entre duas peças, os
     primeiros 20% e os últimos 20% não movem nada, e os 60% do meio fazem a troca
     (com começo e fim suaves). Assim cada peça fica parada um tempinho, e a troca
     não parece nervosa. */
  function shape(t) {
    const whole = Math.floor(t);
    const fraction = t - whole;
    const g = clamp((fraction - 0.2) / 0.6, 0, 1);
    return whole + g * g * (3 - 2 * g); /* smoothstep */
  }

  function update() {
    const distance = showcase.offsetHeight - pin.offsetHeight; /* quanto a seção "gruda" */
    if (distance <= 0) return;
    const rect = showcase.getBoundingClientRect();
    const t = clamp(-rect.top / distance, 0, 1) * (total - 1);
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

    counter.textContent = String(Math.round(position) + 1).padStart(2, '0');
    carousel.style.setProperty('--progress', ((position + 1) / total).toFixed(4));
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
      const distance = showcase.offsetHeight - pin.offsetHeight;
      const sectionTop = showcase.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: sectionTop + (i / (total - 1)) * distance,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    });
  });

  update();
}
