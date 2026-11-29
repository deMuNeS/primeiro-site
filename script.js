/* =========================================================
   AURORA | script.js
   JavaScript só para o que o CSS não consegue fazer sozinho.
   1) rolagem suave (inércia)   2) rodapé "cortina" cabe na tela?
   3) foco no rodapé   4) aparecimento ao rolar   5) menu por seção
   6) loja (produtos, busca, páginas e filtros)   7) mapa
   Os produtos e o cartão de produto ficam no produtos.js (carregado antes deste arquivo);
   a página de produto tem o próprio produto.js. As partes da loja só rodam quando a página
   tem a grade de produtos, então este arquivo também serve a produto.html.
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
      if (document.querySelector("dialog[open]")) {
        /* Janela aberta (carrinho, tabela de medidas): a página atrás fica parada. Só a lista de
           itens do carrinho rola, e aí deixamos o navegador cuidar (rolagem normal). */
        if (!event.target.closest(".cart__body")) event.preventDefault();
        return;
      }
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

/* 5) Menu conforme a seção em que você está.
      O <body> ganha uma classe, e o CSS faz as trocas:
      - (nenhuma)   primeira seção e o degradê até a loja: "Ver tudo" à esquerda; "Aurora" escondido.
      - "in-shop"   loja (segunda seção): "Ver tudo" some e o "Aurora" aparece NO LUGAR dele
                    (troca no mesmo ponto, sem deslizar).
      - "past-shop" terceira seção: "Ver tudo" volta e o "Aurora" vai para o centro.
      O deslizamento entre a loja e a terceira seção usa transform: translate(--dock-x, --dock-y);
      aqui medimos essas distâncias com offsetLeft/offsetTop (posição de LAYOUT, que ignora
      transforms; senão a medida mudaria enquanto o botão se mexe). */
const topbar = document.querySelector(".topbar");
const homeButton = document.querySelector(".topbar__home");
const shopLink = document.querySelector(".topbar__link--shop");
const shopSection = document.querySelector(".shop");
const shopStart = document.getElementById("loja");

function measureDock() {
  if (!topbar || !homeButton || !shopLink) return;
  const dx = shopLink.offsetLeft - homeButton.offsetLeft;
  const dy =
    shopLink.offsetTop +
    shopLink.offsetHeight / 2 -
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
  const bottom = shopSection.getBoundingClientRect().bottom;
  const inShop = shopStart.getBoundingClientRect().top <= line && bottom > line;
  document.body.classList.toggle("in-shop", inShop);
  document.body.classList.toggle("past-shop", bottom <= line);
}
onScrollFrame(updateHeaderMode);

/* 6) Loja (esboço): produtos, busca, filtros e páginas.
      - Os produtos vêm da lista PRODUCTS do produtos.js (24 produtos de teste). Quando houver
        loja de verdade, essa lista passa a vir de um servidor/arquivo.
      - Filtros (coluna da esquerda): categoria, tamanho, cor, preço, desconto, tecido, ocasião e
        coleção. Funcionam junto com a busca. Cada opção mostra quantas peças tem e fica apagada
        se não tiver nenhuma; os filtros marcados aparecem como botões acima da grade.
      - Busca (barra do menu): filtra pelo NOME do produto, sem ligar para maiúsculas nem
        acentos ("vestido" acha "Vestido Maré"). Enter busca na hora; digitar e parar por um
        instante também busca. A página desce até o catálogo e mostra só o que combina.
      - Páginas de 12 produtos (4 fileiras de 3). Trocar de página: a grade some rápido, os
        produtos novos entram no lugar e a página desliza de volta ao começo da seção. */
const shopGrid = document.querySelector("[data-grid]");

if (shopGrid) {
  const PAGE_SIZE = 12;

  /* --- Estado: o que está sendo buscado e em que página estamos --- */
  let query = "";
  let page = 0;

  /* --- Filtros ---
     Cada caixa de .filters tem um "name" (o grupo: categoria, tamanho, cor...) e um "value" (a
     opção). O FACETS (produtos.js) diz o que cada peça tem em cada grupo.
     Regra: dentro de um grupo vale QUALQUER opção marcada; entre grupos valem TODOS. */
  const filterInputs = [...document.querySelectorAll(".filters input[type='checkbox']")];
  const GROUPS = [...new Set(filterInputs.map((input) => input.name))];
  let selected = {}; /* { categoria: Set(["vestidos"]), tamanho: Set(), ... } */

  function readFilters() {
    selected = Object.fromEntries(
      GROUPS.map((group) => [
        group,
        new Set(filterInputs.filter((i) => i.name === group && i.checked).map((i) => i.value)),
      ]),
    );
  }

  /* A peça passa? Tem que combinar com a busca (no NOME) e com cada grupo que tem algo marcado.
     "skipGroup" ignora um grupo: serve para contar quantas peças uma opção teria. */
  function passes(product, skipGroup) {
    if (query && !normalize(product[0]).includes(normalize(query))) return false;
    return GROUPS.every(
      (group) =>
        group === skipGroup ||
        selected[group].size === 0 ||
        FACETS[group](product).some((value) => selected[group].has(value)),
    );
  }

  /* A lista que está valendo agora */
  function currentList() {
    return PRODUCTS.filter((product) => passes(product, null));
  }
  const pageCount = () => Math.max(1, Math.ceil(currentList().length / PAGE_SIZE));

  /* Prepara as opções: guarda o texto de cada uma (para os botões dos filtros marcados) e põe ao
     lado o número de peças, o "(9)". As pastilhas de tamanho não têm número: só ficam apagadas. */
  filterInputs.forEach((input) => {
    const label = input.closest("label");
    label.dataset.label = label.textContent.replace(/\s+/g, " ").trim();
    if (!label.classList.contains("chip")) {
      const count = document.createElement("span");
      count.className = "option__count";
      label.append(count);
    }
  });
  /* Selo com quantos filtros estão marcados: em cada grupo e no "Filtros" do celular */
  const addBadge = (summary) => {
    const badge = document.createElement("span");
    badge.className = "filter__badge";
    badge.hidden = true;
    summary.append(badge);
    return badge;
  };
  document.querySelectorAll(".filter > summary").forEach(addBadge);
  const totalBadge = addBadge(document.querySelector(".filters__summary"));
  readFilters();

  /* --- Desenho da tela --- */
  const countText = document.querySelector("[data-shop-count]");
  const searchInfo = document.querySelector("[data-search-info]");
  const searchText = document.querySelector("[data-search-text]");
  const emptyText = document.querySelector("[data-empty]");
  const activeBox = document.querySelector("[data-active-filters]");
  const activeList = document.querySelector("[data-active-list]");
  const pager = document.querySelector("[data-pager]");
  const prevButton = pager.querySelector("[data-prev]");
  const nextButton = pager.querySelector("[data-next]");

  const plural = (n) => `${n} ${n === 1 ? "produto" : "produtos"}`;

  /* Desenha a parte dos filtros: o número de cada opção (levando em conta a busca e os OUTROS
     grupos marcados), as opções sem peças apagadas, os selos e os botões dos filtros marcados */
  function updateFilterUi() {
    filterInputs.forEach((input) => {
      const label = input.closest("label");
      const total = PRODUCTS.filter(
        (product) => passes(product, input.name) && FACETS[input.name](product).includes(input.value),
      ).length;
      const count = label.querySelector(".option__count");
      if (count) count.textContent = `(${total})`;
      const none = total === 0 && !input.checked; /* sem peças: não adianta marcar */
      input.disabled = none;
      label.classList.toggle("is-empty", none);
    });

    document.querySelectorAll(".filter").forEach((group) => {
      const n = group.querySelectorAll("input:checked").length;
      const badge = group.querySelector(".filter__badge");
      badge.hidden = n === 0;
      badge.textContent = String(n);
    });

    const checked = filterInputs.filter((input) => input.checked);
    totalBadge.hidden = checked.length === 0;
    totalBadge.textContent = String(checked.length);
    activeBox.hidden = checked.length === 0;
    activeList.replaceChildren(
      ...checked.map((input) => {
        const label = input.closest("label").dataset.label;
        const text = input.name === "tamanho" ? `Tamanho ${label}` : label;
        const item = document.createElement("li");
        item.innerHTML = `<button class="shop__chip" type="button" data-group="${input.name}" data-value="${input.value}" aria-label="Remover filtro: ${text}">${text}<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"></path></svg></button>`;
        return item;
      }),
    );
  }

  function render() {
    updateFilterUi();
    const list = currentList();
    const pages = pageCount();
    page = Math.min(page, pages - 1);
    shopGrid.replaceChildren(
      ...list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(makeCard),
    );

    /* contagem no cabeçalho */
    countText.textContent =
      pages > 1 ? `Página ${page + 1} de ${pages} · ${plural(list.length)}` : plural(list.length);

    /* aviso de busca ativa + botão "Limpar busca" */
    searchInfo.hidden = !query;
    searchText.textContent = query ? `Resultados para “${query}”` : "";

    /* nenhum resultado */
    emptyText.hidden = list.length > 0;
    if (!list.length) {
      emptyText.textContent = filterInputs.some((input) => input.checked)
        ? `Nenhuma peça combina com ${query ? `“${query}” e com ` : ""}os filtros escolhidos. Tente tirar algum filtro.`
        : `Nenhum produto encontrado para “${query}”. Tente outro nome, como “vestido” ou “blusa”.`;
    }

    buildPager(pages);
  }

  /* Paginação: os botões numerados são criados conforme o número de páginas (some se só há 1) */
  function buildPager(pages) {
    pager.querySelectorAll("[data-page]").forEach((button) => button.remove());
    pager.hidden = pages <= 1;
    for (let i = 0; i < pages; i++) {
      const button = document.createElement("button");
      button.className = "pager__btn";
      button.type = "button";
      button.dataset.page = String(i);
      button.textContent = String(i + 1);
      button.setAttribute("aria-label", `Página ${i + 1}`);
      if (i === page) button.setAttribute("aria-current", "page");
      nextButton.before(button);
    }
    prevButton.disabled = page === 0;
    nextButton.disabled = page === pages - 1;
  }

  /* Posição (em px de rolagem) do começo da seção, descontando o espaço do menu fixo */
  function shopTop() {
    const margin = parseFloat(getComputedStyle(shopStart).scrollMarginTop) || 0;
    return shopStart.getBoundingClientRect().top + window.scrollY - margin;
  }

  function goToPage(next) {
    if (next === page || next < 0 || next >= pageCount()) return;
    page = next;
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
  pager.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (button) goToPage(Number(button.dataset.page));
  });

  /* --- Busca (barra do menu) --- */
  const searchForm = document.querySelector(".search");
  const searchInput = document.getElementById("busca");

  /* Aplica uma busca. "scroll" = descer até o catálogo para mostrar o resultado. */
  function applySearch(value, scroll) {
    const next = value.trim();
    if (next !== query) {
      query = next;
      page = 0;
      render();
    }
    if (scroll && query) smoothScrollTo(shopTop());
  }

  /* Enter (ou o botão de buscar do teclado do celular): busca na hora e desce até o catálogo */
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applySearch(searchInput.value, true);
    searchInput.blur(); /* no celular, fecha o teclado para ver os resultados */
  });

  /* Digitando: filtra depois de uma pausa de 0,4 s. Desce até o catálogo só se você ainda não
     estiver nele (senão a página ficaria pulando enquanto você escreve). */
  let typingTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      applySearch(searchInput.value, !document.body.classList.contains("in-shop"));
    }, 400);
  });

  /* "Limpar busca": esvazia o campo e volta a mostrar todos os produtos */
  document.querySelector("[data-search-clear]").addEventListener("click", () => {
    searchInput.value = "";
    applySearch("", false);
    if (location.search) history.replaceState(null, "", location.pathname + location.hash); /* tira o ?busca= do endereço */
    searchInput.focus({ preventScroll: true });
  });

  /* --- Filtros: marcar, tirar, limpar --- */
  let swapTimer;
  /* Os filtros mudaram: volta à página 1; a grade some rápido e volta com as peças certas.
     (A página não rola: a coluna de filtros acompanha você e você vê o resultado mudar.) */
  function filtersChanged() {
    readFilters();
    page = 0;
    updateFilterUi();
    clearTimeout(swapTimer);
    shopGrid.classList.add("is-swapping");
    swapTimer = setTimeout(
      () => {
        render();
        shopGrid.classList.remove("is-swapping");
      },
      reducedMotion.matches ? 0 : 180,
    );
  }

  document.querySelector(".filters").addEventListener("change", (event) => {
    if (event.target.matches("input[type='checkbox']")) filtersChanged();
  });

  /* Botão de um filtro marcado: tira aquele filtro */
  activeList.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-group]");
    if (!chip) return;
    const input = filterInputs.find((i) => i.name === chip.dataset.group && i.value === chip.dataset.value);
    if (!input) return;
    input.checked = false;
    filtersChanged();
    /* o botão clicado sumiu: o foco do teclado vai para o próximo (ou para o título da loja) */
    const next = activeList.querySelector("button");
    const title = document.getElementById("loja-titulo");
    title.setAttribute("tabindex", "-1");
    (next || title).focus({ preventScroll: true });
  });

  /* "Limpar filtros" tira todos (a busca fica) */
  document.querySelector("[data-filters-clear]").addEventListener("click", () => {
    filterInputs.forEach((input) => (input.checked = false));
    filtersChanged();
    const title = document.getElementById("loja-titulo");
    title.setAttribute("tabindex", "-1");
    title.focus({ preventScroll: true });
  });

  /* "Ver promoções" (botão da primeira seção, href="#loja"): recomeça a loja só com as peças em
     promoção (desconto a partir de 10%). A rolagem até a loja é feita pelo link mesmo (seção 1). */
  document.querySelectorAll("[data-promo]").forEach((link) =>
    link.addEventListener("click", () => {
      query = "";
      searchInput.value = "";
      filterInputs.forEach((input) => {
        input.disabled = false;
        input.checked = input.name === "desconto" && input.value === "10";
      });
      filtersChanged();
    }),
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

  /* Veio da página de um produto com uma busca (index.html?busca=vestido)? Aplica ao abrir.
     Se o endereço já tem "#loja", o navegador mesmo leva até lá: não precisamos rolar. */
  const incoming = new URLSearchParams(location.search).get("busca");
  if (incoming) {
    searchInput.value = incoming;
    applySearch(incoming, !location.hash);
  }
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
