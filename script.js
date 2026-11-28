/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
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
