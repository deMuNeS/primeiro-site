/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rodapé "cortina" cabe na tela?   2) foco no rodapé
   3) animação de aparecimento ao rolar   4) carrossel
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

/* 4) Carrossel da vitrine.
      Ideia: guardamos qual peça está "ativa" (active). Para cada peça calculamos a posição
      em relação à ativa: -1 (esquerda), 0 (centro), 1 (direita). O CSS lê essa posição
      (variável --offset) e move a peça. Como a lista é circular, depois da última volta a primeira. */
const carousel = document.querySelector('.carousel');

if (carousel) {
  const slides = [...carousel.querySelectorAll('.slide')];
  const total = slides.length;
  const prevButton = carousel.querySelector('[data-prev]');
  const nextButton = carousel.querySelector('[data-next]');
  const counter = carousel.querySelector('[data-current]');
  const status = carousel.querySelector('[data-status]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;

  /* Posição da peça i em relação à ativa, de forma circular.
     Com 3 peças, o resultado é sempre -1, 0 ou 1. */
  const half = Math.floor(total / 2);
  const offsetOf = (i) => ((i - active + total + half) % total) - half;

  const pad = (n) => String(n).padStart(2, '0');

  function render(firstTime = false) {
    slides.forEach((slide, i) => {
      const offset = offsetOf(i);
      const previous = Number(slide.dataset.offset ?? offset);

      /* Mudou mais que 1 posição = é a peça que dá a volta pelo "fundo" da fila.
         Ela atravessaria a tela passando por trás da central; então a fazemos
         sumir e reaparecer (animação wrap-fade). Remover a classe e forçar um reflow
         faz a animação poder repetir a cada troca. */
      if (!firstTime && !reducedMotion.matches && Math.abs(offset - previous) > 1) {
        slide.classList.remove('is-wrapping');
        void slide.offsetWidth;
        slide.classList.add('is-wrapping');
      }

      slide.dataset.offset = offset;
      slide.style.setProperty('--offset', offset);
      slide.style.setProperty('--dist', Math.abs(offset));
      slide.classList.toggle('is-active', offset === 0);

      /* Só a peça central é "de verdade" para leitores de tela e para o teclado:
         as dos lados ficam escondidas (aria-hidden) e sem foco (inert) nos botões */
      slide.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
      slide.querySelector('.product__info').toggleAttribute('inert', offset !== 0);
    });

    counter.textContent = pad(active + 1);
    const name = slides[active].querySelector('.product__name').textContent;
    status.textContent = `${name}, ${active + 1} de ${total}`;
  }

  function go(direction) {
    active = (active + direction + total) % total;
    render();
  }

  /* Terminou a animação de "dar a volta": tira a classe, para poder repetir depois */
  slides.forEach((slide) =>
    slide.addEventListener('animationend', (event) => {
      if (event.target === slide) slide.classList.remove('is-wrapping');
    })
  );

  prevButton.addEventListener('click', () => go(-1));
  nextButton.addEventListener('click', () => go(1));

  /* Setas do teclado, quando o foco está dentro do carrossel */
  carousel.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') go(-1);
    if (event.key === 'ArrowRight') go(1);
  });

  /* Clicar numa peça lateral traz ela para o centro */
  let dragged = false;
  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      if (dragged || i === active) return;
      go(offsetOf(i)); /* offsetOf devolve -1 ou 1: exatamente a direção a seguir */
    });
  });

  /* Arrastar com o dedo/mouse: se passou de 50px para um lado, troca de peça.
     No CSS, "touch-action: pan-y" deixa a rolagem vertical da página funcionar normalmente. */
  const track = carousel.querySelector('.carousel__track');
  let startX = null;
  track.addEventListener('pointerdown', (event) => {
    startX = event.clientX;
    dragged = false;
  });
  track.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) > 50) {
      dragged = true; /* evita que o "soltar" conte também como clique */
      go(distance < 0 ? 1 : -1);
    }
  });
  track.addEventListener('pointercancel', () => (startX = null));

  render(true);
}
