/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rolagem suave (inércia)   2) rodapé "cortina" cabe na tela?
   3) foco no rodapé   4) aparecimento ao rolar   5) botão home
   6) loja (produtos, páginas e filtros)   7) mapa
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
    const margin = parseFloat(getComputedStyle(destination).scrollMarginTop) || 0; /* espaço do menu fixo */
    smoothScrollTo(destination.getBoundingClientRect().top + window.scrollY - margin);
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
      A cada rolagem calculamos --p (0 a 1) para cada elemento marcado com data-scrub; o CSS
      transforma isso em opacidade/posição/desfoque (veja "APARECER CONFORME A ROLAGEM" no
      style.css). O elemento aparece conforme SOBE na tela e fica completo assim que está
      inteiro à vista. Atributos opcionais: data-rise (quantos px ele sobe, padrão 32) e
      data-lag (px de "atraso": usado para escalonar as colunas de uma mesma fileira). */
const easeInOut = (p) => p * p * (3 - 2 * p); /* "smoothstep": começa e termina devagar */
let scrubItems = [];

function registerScrub(el) {
  const rise = el.dataset.rise === undefined ? 32 : Number(el.dataset.rise);
  el.style.setProperty("--rise", `${rise}px`);
  scrubItems.push({ el, rise, lag: Number(el.dataset.lag || 0), p: 0 });
}
document.querySelectorAll("[data-scrub]").forEach(registerScrub);

function updateReveals() {
  scrubItems = scrubItems.filter((item) => item.el.isConnected); /* esquece cartões removidos */
  const vh = window.innerHeight;

  scrubItems.forEach((item) => {
    if (reducedMotion.matches) {
      /* quem pediu "menos movimento": tudo já aparece completo, sem efeito */
      item.p = 1;
    } else {
      /* o elemento está deslocado pelo próprio efeito; tiramos o deslocamento para medir
         onde ele ESTARIA (senão a medida e o efeito ficariam brigando) */
      const rect = item.el.getBoundingClientRect();
      const top = rect.top - (1 - item.p) * item.rise + item.lag;
      /* O item fica COMPLETO assim que está inteiro na tela (com 24px de folga embaixo), para
         nunca sobrar item "pela metade" numa área que já cabe na tela. Itens muito altos (o
         mapa) completam quando o topo chega a 60% da altura da tela. */
      const fullTop = Math.max(vh - rect.height - 24, vh * 0.6);
      /* Começa a aparecer ~14% da altura da tela antes (ou assim que entra na tela). */
      const startTop = Math.min(fullTop + vh * 0.14, vh * 0.98);
      item.p = easeInOut(clamp((startTop - top) / (startTop - fullTop), 0, 1));
    }
    item.el.style.setProperty("--p", item.p.toFixed(3));
  });
}
const requestReveals = onScrollFrame(updateReveals);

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

/* 5b) Menu na loja (segunda seção): o "Aurora" sai do centro e ocupa o lugar do "Ver tudo".
       - "in-shop" (no <body>) liga enquanto o conteúdo da loja está sob o menu: do começo dos
         produtos até o fim da seção. Fora dela (primeira e terceira seções) tudo volta ao normal.
       - O CSS faz o deslizamento com transform: translate(--dock-x, --dock-y). Aqui medimos
         essas distâncias. Usamos offsetLeft/offsetTop (posição de LAYOUT, que ignora transforms),
         senão a medida mudaria enquanto o botão se mexe. */
const topbar = document.querySelector(".topbar");
const homeButton = document.querySelector(".topbar__home");
const shopLink = document.querySelector(".topbar__link--shop");
const shopSection = document.querySelector(".shop");
const shopStart = document.getElementById("loja");

function measureDock() {
  if (!topbar || !homeButton || !shopLink) return;
  const dx = shopLink.offsetLeft - homeButton.offsetLeft;
  const dy =
    shopLink.offsetTop + shopLink.offsetHeight / 2 -
    (homeButton.offsetTop + homeButton.offsetHeight / 2);
  topbar.style.setProperty("--dock-x", `${dx}px`);
  topbar.style.setProperty("--dock-y", `${dy}px`);
}
measureDock();
window.addEventListener("resize", measureDock);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureDock);

function updateHeaderMode() {
  if (!shopSection || !shopStart) return;
  const line = 100; /* altura (px) em que o menu "termina" */
  const inShop =
    shopStart.getBoundingClientRect().top <= line &&
    shopSection.getBoundingClientRect().bottom > line;
  document.body.classList.toggle("in-shop", inShop);
}
onScrollFrame(updateHeaderMode);

/* 6) Loja (esboço): produtos, páginas e filtros.
      - Os produtos vêm da lista PAGES abaixo (24 produtos de teste, 2 páginas de 12 = 4 fileiras
        de 3). Quando houver loja de verdade, essa lista passa a vir de um servidor/arquivo.
      - Os cartões não têm animação de entrada: já estão na página (o hover dá o destaque).
      - Trocar de página: a grade some rápido, os produtos novos entram no lugar, e a página
        desliza de volta para o começo da seção (como se abrisse a página 2 do catálogo). */
const shopGrid = document.querySelector("[data-grid]");

if (shopGrid) {
  /* Só temos 3 fotos de teste: elas se repetem nos produtos */
  const PHOTOS = [
    { src: "imagens/vestido-esmeralda.jpg", w: 335, h: 597, pos: "50% 30%", alt: "Mulher de vestido longo verde-esmeralda bordado com cristais e capa de tule" },
    { src: "imagens/vestido-mare.jpg", w: 417, h: 626, pos: "50% 35%", alt: "Mulher de cabelos longos em vestido de cetim azul-petróleo, de manga longa e saia ampla" },
    { src: "imagens/vestido-jardim.jpg", w: 493, h: 740, pos: "50% 35%", alt: "Mulher de chapéu de palha e vestido curto azul-marinho com bordados coloridos" },
  ];
  /* [nome, categoria, preço no Pix, preço antigo (ou null), nota, índice da foto]  (tudo fictício) */
  const PAGES = [
    [
      ["Vestido Esmeralda", "Vestidos", 1990, 2490, 4.8, 0],
      ["Vestido Maré", "Vestidos", 630, 790, 4.7, 1],
      ["Vestido Jardim", "Vestidos", 368, 460, 4.6, 2],
      ["Blusa Alba", "Blusas", 189.9, 269.9, 4.5, 1],
      ["Saia Plissada Lua", "Saias", 259.9, null, 4.4, 2],
      ["Conjunto Brisa", "Conjuntos", 429.9, 599.9, 4.7, 0],
      ["Vestido Cais", "Vestidos", 519.9, 649.9, 4.6, 1],
      ["Calça Alfaiataria Dia", "Calças", 349.9, null, 4.3, 2],
      ["Camisa Seda Névoa", "Blusas", 399.9, 499.9, 4.8, 0],
      ["Macacão Sereno", "Conjuntos", 459.9, 659.9, 4.5, 1],
      ["Kimono Areia", "Blusas", 279.9, 349.9, 4.2, 2],
      ["Vestido Alvorada", "Vestidos", 589.9, 839.9, 4.9, 0],
    ],
    [
      ["Vestido Orquídea", "Vestidos", 479.9, 599.9, 4.6, 2],
      ["Blusa Linho Cru", "Blusas", 169.9, null, 4.4, 0],
      ["Saia Midi Sol", "Saias", 299.9, 399.9, 4.5, 1],
      ["Conjunto Maresia", "Conjuntos", 519.9, 739.9, 4.7, 2],
      ["Vestido Orvalho", "Vestidos", 559.9, null, 4.8, 1],
      ["Calça Pantalona Eva", "Calças", 389.9, 479.9, 4.3, 0],
      ["Camisa Algodão Cais", "Blusas", 219.9, 289.9, 4.5, 2],
      ["Vestido Pétala", "Vestidos", 449.9, 639.9, 4.6, 0],
      ["Saia Plissada Brisa", "Saias", 249.9, null, 4.2, 1],
      ["Macacão Estrela", "Conjuntos", 489.9, 699.9, 4.7, 2],
      ["Blusa Cetim Lua", "Blusas", 229.9, 329.9, 4.4, 1],
      ["Vestido Horizonte", "Vestidos", 619.9, 879.9, 4.9, 0],
    ],
  ];
  const total = PAGES.flat().length;
  const money = (value) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const HEART =
    '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.7 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.3 0 5.4 3.3 4.2 6.7-1.7 4.7-9.2 9.3-9.2 9.3z"></path></svg>';

  /* Monta o HTML de um cartão (um <li>) a partir de uma linha da lista */
  function makeCard([name, category, price, old, rating, photoIndex]) {
    const photo = PHOTOS[photoIndex];
    const off = old ? Math.round((1 - price / old) * 100) : 0;
    const score = String(rating).replace(".", ",");
    const card = document.createElement("li");
    card.innerHTML = `
      <article class="card">
        <div class="card__media">
          <a href="#" tabindex="-1" aria-hidden="true">
            <img src="${photo.src}" width="${photo.w}" height="${photo.h}" loading="lazy"
                 style="object-position: ${photo.pos}" alt="${photo.alt}">
          </a>
          <button class="card__fav" type="button" aria-pressed="false" aria-label="Favoritar ${name}">${HEART}</button>
        </div>
        <h3 class="card__name"><a href="#">${name}</a></h3>
        <p class="card__category">${category}</p>
        <p class="card__price">
          <strong>${money(price)} no Pix</strong>
          ${old ? `<s class="card__old">${money(old)}</s><span class="card__off">${off}% off</span>` : ""}
        </p>
        <p class="card__rating">
          <span class="stars" style="--rate:${rating}" role="img" aria-label="Nota ${score} de 5">★★★★★</span>
          <span class="card__score">${score}</span>
        </p>
      </article>`;
    return card;
  }

  let page = 0;

  function render() {
    shopGrid.replaceChildren(...PAGES[page].map(makeCard));
    const count = document.querySelector("[data-shop-count]");
    if (count) count.textContent = `Página ${page + 1} de ${PAGES.length} · ${total} produtos`;
  }

  /* Favoritar: alterna o coração (esboço: ainda não guarda em lugar nenhum) */
  shopGrid.addEventListener("click", (event) => {
    const fav = event.target.closest(".card__fav");
    if (!fav) return;
    fav.setAttribute("aria-pressed", String(fav.getAttribute("aria-pressed") !== "true"));
  });

  /* Paginação */
  const pager = document.querySelector("[data-pager]");
  const prevButton = pager.querySelector("[data-prev]");
  const nextButton = pager.querySelector("[data-next]");
  const numberButtons = [...pager.querySelectorAll("[data-page]")];
  numberButtons.forEach((button) =>
    button.setAttribute("aria-label", `Página ${Number(button.dataset.page) + 1}`),
  );

  function updatePager() {
    numberButtons.forEach((button) => {
      if (Number(button.dataset.page) === page) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    prevButton.disabled = page === 0;
    nextButton.disabled = page === PAGES.length - 1;
  }

  /* Posição (em px de rolagem) do começo da seção, descontando o espaço do menu fixo */
  function shopTop() {
    const start = document.getElementById("loja");
    const margin = parseFloat(getComputedStyle(start).scrollMarginTop) || 0;
    return start.getBoundingClientRect().top + window.scrollY - margin;
  }

  function goToPage(next) {
    if (next === page || next < 0 || next >= PAGES.length) return;
    page = next;
    updatePager();
    shopGrid.classList.add("is-swapping"); /* a grade some rápido... */
    smoothScrollTo(shopTop()); /* ...a página desliza de volta ao começo da seção... */
    setTimeout(
      () => {
        render(); /* ...e os produtos da nova página entram no lugar */
        shopGrid.classList.remove("is-swapping");
      },
      reducedMotion.matches ? 0 : 240,
    );
    /* Teclado/leitor de tela: leva o foco ao título da seção, para recomeçar dali */
    const title = document.getElementById("loja-titulo");
    title.setAttribute("tabindex", "-1");
    title.focus({ preventScroll: true });
  }

  prevButton.addEventListener("click", () => goToPage(page - 1));
  nextButton.addEventListener("click", () => goToPage(page + 1));
  numberButtons.forEach((button) =>
    button.addEventListener("click", () => goToPage(Number(button.dataset.page))),
  );

  /* Filtros: no desktop o conjunto fica aberto; no celular, fechado (acordeão "Filtros") */
  const filters = document.querySelector(".filters");
  const narrow = window.matchMedia("(max-width: 860px)");
  const syncFilters = () => {
    filters.open = !narrow.matches;
  };
  syncFilters();
  narrow.addEventListener("change", syncFilters);

  render();
  updatePager();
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
