/* =========================================================
   AURORA | carrinho.js
   O carrinho de compras, usado pela página inicial e pela página do produto.
   1) a LISTA de itens, guardada no navegador (localStorage): fecha a aba, volta depois e
      os itens continuam lá; e vale para as duas páginas
   2) a JANELA LATERAL do carrinho (criada aqui mesmo, então o HTML não se repete nas páginas)
   3) o botão do menu, que mostra quantos itens há e abre a janela
   4) o POP-UP "adicionado ao carrinho": aparece por alguns segundos quando uma peça entra
   5) a porta de entrada do CHECKOUT ("Prosseguir com a compra" leva ao checkout.html) e a
      pequena API que o checkout.js usa: Cart.items(), Cart.totals(), Cart.clear(), Cart.onChange()
   Quem quiser colocar algo no carrinho chama  Cart.add("vestido-mare", "M")  ou usa um botão
   com  data-add-to-cart="vestido-mare"  (o cartão da loja faz isso).
   Carregue DEPOIS do produtos.js e do script.js.
   ========================================================= */
const Cart = (function () {
  const KEY = "aurora-carrinho"; /* nome com que a lista é guardada no navegador */
  const MAX_QTY = 10; /* máximo de unidades por linha */
  const BRL = (cents) => money(cents / 100); /* contas em CENTAVOS (sem erro de arredondamento) */
  const cents = (value) => Math.round(value * 100);
  const itemsLabel = (n) => `${n} ${n === 1 ? "item" : "itens"}`;

  const CLOSE_ICON =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"></path></svg>';
  const TRASH_ICON =
    '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"></path></svg>';

  /* ---------- 1) A LISTA ----------
     Cada linha: { id: "vestido-mare", size: "M" (ou null = ainda sem tamanho), qty: 2 }.
     A mesma peça em tamanhos diferentes são linhas diferentes. */
  let items = [];
  let justAdded = ""; /* linha recém-adicionada: ganha um destaque rápido */
  let flagMissing = false; /* depois de "Prosseguir" sem tamanho: marca as linhas que faltam */
  let focusAfter = ""; /* onde devolver o foco do teclado depois de redesenhar a janela */
  const listeners = []; /* funções avisadas a cada mudança (Cart.onChange) */

  const lineKey = (id, size) => `${id}|${size || ""}`;
  const keyOf = (item) => lineKey(item.id, item.size);
  const findLine = (key) => items.find((item) => keyOf(item) === key);

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
      items = (Array.isArray(saved) ? saved : [])
        .filter((item) => item && findProduct(item.id) && Number.isInteger(item.qty))
        .map((item) => ({
          id: item.id,
          size: SIZES.includes(item.size) ? item.size : null,
          qty: clamp(item.qty, 1, MAX_QTY),
        }));
    } catch {
      items = []; /* lista estragada ou navegador sem armazenamento: começa vazia */
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* sem armazenamento (aba anônima, por exemplo): o carrinho vale só até recarregar */
    }
  }

  /* Contas do carrinho. "full" = preço cheio, "pix" = preço no Pix (o que a loja mostra). */
  function totals() {
    let count = 0;
    let full = 0;
    let pix = 0;
    for (const item of items) {
      const [, , price, old] = findProduct(item.id);
      count += item.qty;
      full += cents(old || price) * item.qty;
      pix += cents(price) * item.qty;
    }
    const shipping = !items.length || pix >= cents(FREE_SHIPPING_FROM) ? 0 : cents(SHIPPING_FEE);
    return { count, full, pix, shipping, total: pix + shipping };
  }

  /* Tudo que muda a lista passa por aqui: guarda e redesenha */
  function changed() {
    save();
    render();
  }

  function add(id, size = null, qty = 1) {
    if (!findProduct(id)) return;
    const line = items.find((item) => item.id === id && item.size === size);
    if (line) line.qty = Math.min(MAX_QTY, line.qty + qty);
    else items.push({ id, size, qty: Math.min(MAX_QTY, qty) });
    justAdded = lineKey(id, size);
    changed();
    /* Aviso de que deu certo: um pop-up que some sozinho. Se a janela do carrinho já está aberta
       (adicionando uma sugestão), não precisa: a lista mesma mostra a peça entrando. */
    if (!drawer.open) showToast(id, size);
  }

  function setQty(key, qty) {
    const line = findLine(key);
    if (!line) return;
    line.qty = clamp(qty, 1, MAX_QTY); /* o foco do teclado volta sozinho ao botão (veja render) */
    changed();
  }

  function setSize(key, size) {
    const line = findLine(key);
    if (!line) return;
    line.size = size || null;
    /* se já existe uma linha igual (mesma peça e tamanho), junta as duas */
    const twin = items.find((item) => item !== line && item.id === line.id && item.size === line.size);
    if (twin) {
      /* a linha que vem primeiro na lista fica com a soma; a outra some */
      const keep = items.indexOf(twin) < items.indexOf(line) ? twin : line;
      const drop = keep === twin ? line : twin;
      keep.qty = Math.min(MAX_QTY, twin.qty + line.qty);
      items.splice(items.indexOf(drop), 1);
    }
    focusAfter = `size:${lineKey(line.id, line.size)}`;
    changed();
  }

  function removeLine(row, key) {
    const finish = () => {
      items = items.filter((item) => keyOf(item) !== key);
      focusAfter = "first-remove";
      changed();
    };
    if (reducedMotion.matches) return finish();
    row.classList.add("is-leaving"); /* some deslizando; depois a lista é refeita */
    setTimeout(finish, 260);
  }

  /* Sugestões: peças que ainda não estão no carrinho, de categorias variadas, começando pelas
     categorias que o carrinho ainda NÃO tem (um vestido combina com saia, blusa...) e pelas de
     melhor nota. */
  function suggestions() {
    const inCart = new Set(items.map((item) => item.id));
    const cartCategories = new Set(items.map((item) => findProduct(item.id)[1]));
    const pool = PRODUCTS.filter((product) => !inCart.has(slugify(product[0]))).sort((a, b) => b[4] - a[4]);
    const fresh = pool.filter((product) => !cartCategories.has(product[1]));
    const picks = [];
    const take = (list, onePerCategory) => {
      for (const product of list) {
        if (picks.length >= 3) return;
        if (picks.includes(product)) continue;
        if (onePerCategory && picks.some((other) => other[1] === product[1])) continue;
        picks.push(product);
      }
    };
    take(fresh, true);
    take(pool, true);
    take(pool, false);
    return picks;
  }

  /* ---------- 2) A JANELA LATERAL ----------
     É um <dialog> (a janela nativa do HTML): showModal() abre por cima de tudo, escurece o resto,
     prende o Tab dentro dela e o Esc fecha. */
  const drawer = document.createElement("dialog");
  drawer.className = "cart";
  drawer.setAttribute("aria-labelledby", "carrinho-titulo");
  drawer.innerHTML = `
    <div class="cart__panel">
      <header class="cart__head">
        <h2 class="cart__title" id="carrinho-titulo">Seu carrinho <span class="cart__count" data-cart-count></span></h2>
        <button class="cart__close" type="button" data-cart-close aria-label="Fechar carrinho">${CLOSE_ICON}</button>
      </header>

      <div class="cart__body">
        <p class="cart__ship" data-cart-ship>
          <span data-cart-ship-text></span>
          <span class="cart__bar" aria-hidden="true"><span data-cart-bar></span></span>
        </p>

        <ul class="cart__items" data-cart-items></ul>

        <div class="cart__empty" data-cart-empty>
          <p class="cart__empty-title">Seu carrinho está vazio</p>
          <p>Que tal começar por uma destas peças?</p>
        </div>

        <section class="cart__suggest" aria-labelledby="carrinho-sugestoes" data-cart-suggest-box>
          <h3 class="cart__suggest-title" id="carrinho-sugestoes">Sugestões para você</h3>
          <ul class="cart__suggest-list" data-cart-suggest></ul>
        </section>
      </div>

      <footer class="cart__foot">
        <div data-cart-summary></div>
        <p class="cart__error" role="alert" data-cart-error hidden></p>
        <button class="buy wipe" type="button" data-cart-checkout>Prosseguir com a compra</button>
        <button class="cart__continue" type="button" data-cart-close>Continuar comprando</button>
      </footer>
    </div>`;
  document.body.append(drawer);
  const $ = (selector) => drawer.querySelector(selector);

  /* Uma linha do carrinho */
  function lineHtml(item) {
    const product = findProduct(item.id);
    const [name, category, price, old, , photoIndex] = product;
    const photo = PHOTOS[photoIndex];
    const key = keyOf(item);
    const url = productUrl(product);
    const out = soldOutSizes(product);
    const missing = flagMissing && !item.size;
    const options = SIZES.map(
      (size) =>
        `<option value="${size}"${size === item.size ? " selected" : ""}${out.has(size) ? " disabled" : ""}>${size}${out.has(size) ? " (esgotado)" : ""}</option>`,
    ).join("");
    return `
      <li class="citem${key === justAdded ? " is-new" : ""}${missing ? " is-missing" : ""}" data-key="${key}">
        <a class="citem__photo" href="${url}" tabindex="-1" aria-hidden="true">
          <img src="${photo.src}" width="${photo.w}" height="${photo.h}" alt="" style="object-position:${photo.pos}">
        </a>
        <div>
          <h3 class="citem__name"><a href="${url}">${name}</a></h3>
          <p class="citem__meta">${category} · ${photo.color}</p>
          <label class="citem__size">
            <span>Tamanho</span>
            <select class="citem__select" data-size data-focus="size:${key}" aria-label="Tamanho de ${name}">
              <option value=""${item.size ? "" : " selected"}>Escolha</option>
              ${options}
            </select>
          </label>
          <div class="citem__bottom">
            <div class="qty" role="group" aria-label="Quantidade de ${name}">
              <button type="button" data-dec data-focus="dec:${key}" aria-label="Diminuir a quantidade"${item.qty <= 1 ? " disabled" : ""}>−</button>
              <output>${item.qty}</output>
              <button type="button" data-inc data-focus="inc:${key}" aria-label="Aumentar a quantidade"${item.qty >= MAX_QTY ? " disabled" : ""}>+</button>
            </div>
            <p class="citem__price">
              <strong>${BRL(cents(price) * item.qty)}</strong>
              ${old ? `<s>${BRL(cents(old) * item.qty)}</s>` : ""}
            </p>
          </div>
        </div>
        <button class="citem__remove" type="button" data-remove data-focus="remove:${key}" aria-label="Remover ${name} do carrinho">${TRASH_ICON}</button>
      </li>`;
  }

  /* Uma sugestão (linha pequena com botão "Adicionar") */
  function suggestionHtml(product) {
    const [name, , price, old, , photoIndex] = product;
    const photo = PHOTOS[photoIndex];
    const id = slugify(name);
    const url = productUrl(product);
    return `
      <li class="sug">
        <a class="sug__photo" href="${url}" tabindex="-1" aria-hidden="true">
          <img src="${photo.src}" width="${photo.w}" height="${photo.h}" alt="" style="object-position:${photo.pos}" loading="lazy">
        </a>
        <div>
          <h4 class="sug__name"><a href="${url}">${name}</a></h4>
          <p class="sug__price"><strong>${money(price)}</strong>${old ? ` <s>${money(old)}</s>` : ""}</p>
        </div>
        <button class="sug__add" type="button" data-sug-add="${id}" data-focus="sug:${id}" aria-label="Adicionar ${name} ao carrinho">Adicionar</button>
      </li>`;
  }

  /* Redesenha a janela e o número do menu a partir da lista */
  let lastCount = null;
  function render() {
    /* quem estava com o foco (teclado) volta a ficar com ele depois do redesenho */
    let wanted = focusAfter;
    if (!wanted && drawer.open && drawer.contains(document.activeElement)) {
      wanted = document.activeElement.dataset.focus || "";
    }
    focusAfter = "";

    const t = totals();
    const empty = items.length === 0;

    /* o número no botão do carrinho, no menu */
    document.querySelectorAll("[data-cart-open]").forEach((button) => {
      button.setAttribute("aria-label", `Abrir carrinho, ${itemsLabel(t.count)}`);
      const badge = button.querySelector("[data-cart-badge]");
      if (!badge) return;
      badge.hidden = t.count === 0;
      badge.textContent = t.count > 99 ? "99+" : String(t.count);
      if (lastCount !== null && t.count !== lastCount) {
        badge.classList.remove("is-pop"); /* "reinicia" o pulinho a cada mudança */
        void badge.offsetWidth;
        badge.classList.add("is-pop");
      }
    });
    lastCount = t.count;

    $("[data-cart-count]").textContent = empty ? "" : `(${itemsLabel(t.count)})`;

    /* barra do frete grátis */
    const target = cents(FREE_SHIPPING_FROM);
    $("[data-cart-ship]").hidden = empty;
    $("[data-cart-ship-text]").innerHTML =
      t.pix >= target
        ? "<strong>Você ganhou frete grátis!</strong>"
        : `Faltam <strong>${BRL(target - t.pix)}</strong> para o frete grátis.`;
    $("[data-cart-bar]").style.setProperty("--p", Math.min(1, t.pix / target).toFixed(3));

    /* linhas, sugestões e estado vazio */
    $("[data-cart-items]").innerHTML = items.map(lineHtml).join("");
    $("[data-cart-empty]").hidden = !empty;
    const picks = suggestions();
    $("[data-cart-suggest-box]").hidden = picks.length === 0;
    $("[data-cart-suggest]").innerHTML = picks.map(suggestionHtml).join("");

    /* resumo de preços */
    const summary = $("[data-cart-summary]");
    summary.hidden = empty;
    const installmentBase = t.full + t.shipping;
    summary.innerHTML = empty
      ? ""
      : `
      <dl class="cart__sum">
        <div><dt>Subtotal</dt><dd>${BRL(t.full)}</dd></div>
        ${t.full > t.pix ? `<div class="is-discount"><dt>Desconto no Pix</dt><dd>−${BRL(t.full - t.pix)}</dd></div>` : ""}
        <div><dt>Frete</dt><dd>${t.shipping ? BRL(t.shipping) : "Grátis"}</dd></div>
        <div class="is-total"><dt>Total no Pix</dt><dd>${BRL(t.total)}</dd></div>
      </dl>
      <p class="cart__installments">ou ${BRL(installmentBase)} em até 6x de ${BRL(installmentBase / 6)} sem juros</p>`;

    /* aviso de tamanho que falta (só depois de tentar prosseguir) */
    const missing = items.filter((item) => !item.size);
    if (!missing.length) flagMissing = false;
    const error = $("[data-cart-error]");
    error.hidden = !(flagMissing && missing.length);
    if (!error.hidden) {
      const names = [...new Set(missing.map((item) => findProduct(item.id)[0]))];
      error.textContent = `Escolha o tamanho para continuar: ${names.join(", ")}.`;
    }

    $("[data-cart-checkout]").hidden = empty;
    justAdded = "";

    if (drawer.open && wanted) restoreFocus(wanted);
    listeners.forEach((listener) => listener()); /* avisa quem está de olho (a página de checkout) */
  }

  function restoreFocus(id) {
    let target;
    if (id === "first-remove") {
      target = $("[data-remove]") || $("[data-cart-close]");
    } else {
      target = drawer.querySelector(`[data-focus="${id}"]`);
      if (target && target.disabled) {
        /* o "−" fica apagado em 1 unidade (e o "+" no máximo): o foco vai para o botão do lado */
        const other = id.startsWith("dec:") ? `inc:${id.slice(4)}` : `dec:${id.slice(4)}`;
        target = drawer.querySelector(`[data-focus="${other}"]`);
      }
    }
    if (target && !target.disabled) target.focus({ preventScroll: true });
  }

  /* Abrir e fechar (fechar desliza para fora antes de fechar de verdade) */
  function openDrawer() {
    if (drawer.open) return;
    drawer.classList.remove("is-closing");
    drawer.showModal();
  }
  function closeDrawer() {
    if (!drawer.open || drawer.classList.contains("is-closing")) return;
    justAdded = "";
    if (reducedMotion.matches) {
      drawer.close();
      return;
    }
    drawer.classList.add("is-closing");
    const finish = () => {
      if (!drawer.classList.contains("is-closing")) return;
      drawer.classList.remove("is-closing");
      drawer.close();
    };
    drawer.addEventListener("animationend", (event) => event.target === drawer && finish(), { once: true });
    setTimeout(finish, 450); /* garantia, se o navegador não avisar o fim da animação */
  }

  /* "Prosseguir com a compra": exige tamanho em todas as peças e leva ao checkout.html */
  function checkout() {
    if (items.some((item) => !item.size)) {
      flagMissing = true;
      render();
      const first = drawer.querySelector(".citem.is-missing [data-size]");
      if (first) {
        first.scrollIntoView({ block: "center", behavior: reducedMotion.matches ? "auto" : "smooth" });
        first.focus({ preventScroll: true });
      }
      return;
    }
    /* Tudo certo: vai para o checkout (se já estamos nele, só fecha a janela) */
    if (document.querySelector("[data-checkout-page]")) closeDrawer();
    else location.href = "checkout.html";
  }

  /* Cliques dentro da janela (um ouvinte só, que descobre o que foi clicado) */
  drawer.addEventListener("click", (event) => {
    const target = event.target;
    if (target === drawer) return closeDrawer(); /* clicou no escuro, fora do painel */
    if (target.closest("[data-cart-close]")) return closeDrawer();
    if (target.closest("[data-cart-checkout]")) return checkout();

    const suggestion = target.closest("[data-sug-add]");
    if (suggestion) {
      focusAfter = `inc:${lineKey(suggestion.dataset.sugAdd, null)}`;
      return add(suggestion.dataset.sugAdd);
    }

    const row = target.closest(".citem");
    if (!row) return;
    const key = row.dataset.key;
    const line = findLine(key);
    if (!line) return;
    if (target.closest("[data-inc]")) setQty(key, line.qty + 1);
    else if (target.closest("[data-dec]")) setQty(key, line.qty - 1);
    else if (target.closest("[data-remove]")) removeLine(row, key);
  });
  drawer.addEventListener("change", (event) => {
    const select = event.target.closest("[data-size]");
    if (select) setSize(select.closest(".citem").dataset.key, select.value);
  });
  /* Esc: em vez do fechamento seco do navegador, usamos o nosso (com a animação) */
  drawer.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDrawer();
  });

  /* ---------- O POP-UP "ADICIONADO AO CARRINHO" ----------
     Um aviso pequeno no canto de cima, perto do carrinho: aparece, fica alguns segundos e some.
     Se você passa o mouse (ou foca nele com o Tab), ele espera; Esc também o fecha. O botão "Ver
     carrinho" abre a janela. Só existe um por vez: adicionar de novo troca o conteúdo. */
  const TOAST_MS = 4000; /* quanto tempo fica na tela */
  const CHECK_ICON =
    '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>';
  const toast = document.createElement("div");
  toast.className = "toast glass";
  toast.hidden = true;
  toast.innerHTML = `
    <span class="toast__photo"><img alt="" width="44" height="56"></span>
    <p class="toast__text"><strong data-toast-name></strong><span data-toast-sub></span></p>
    <button class="toast__action" type="button" data-toast-open>Ver carrinho</button>`;
  /* Leitores de tela: um aviso falado, separado do visual (o visual não é uma "região viva") */
  const toastLive = document.createElement("div");
  toastLive.className = "visually-hidden";
  toastLive.setAttribute("role", "status");
  document.body.append(toast, toastLive);

  let toastTimer;
  let toastLeaveTimer;
  const hideToast = () => {
    clearTimeout(toastTimer);
    if (toast.hidden || toast.classList.contains("is-leaving")) return;
    if (reducedMotion.matches) {
      toast.hidden = true;
      return;
    }
    toast.classList.add("is-leaving"); /* some desfocando e subindo um pouco (veja .toast no CSS) */
    toastLeaveTimer = setTimeout(() => {
      toast.hidden = true;
      toast.classList.remove("is-leaving");
    }, 380);
  };
  const armToast = (ms) => {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms);
  };

  function showToast(id, size) {
    const [name, , , , , photoIndex] = findProduct(id);
    const photo = PHOTOS[photoIndex];
    const image = toast.querySelector("img");
    image.src = photo.src;
    image.style.objectPosition = photo.pos;
    toast.querySelector("[data-toast-name]").textContent = name;
    toast.querySelector("[data-toast-sub]").innerHTML = `${CHECK_ICON}Adicionado ao carrinho${size ? ` · Tam. ${size}` : ""}`;
    toastLive.textContent = "";
    setTimeout(() => (toastLive.textContent = `${name} adicionado ao carrinho`), 50);

    const alreadyVisible = !toast.hidden && !toast.classList.contains("is-leaving");
    clearTimeout(toastLeaveTimer);
    toast.classList.remove("is-leaving", "is-in", "is-bump");
    toast.hidden = false;
    void toast.offsetWidth; /* "reinicia" a animação */
    toast.classList.add(alreadyVisible ? "is-bump" : "is-in"); /* já aberto: só dá um pulinho */
    armToast(TOAST_MS);
  }

  /* Parado enquanto o mouse ou o foco estão em cima; depois de sair, mais um instante e some */
  toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
  toast.addEventListener("pointerleave", () => armToast(1500));
  toast.addEventListener("focusin", () => clearTimeout(toastTimer));
  toast.addEventListener("focusout", () => armToast(1500));
  toast.addEventListener("click", (event) => {
    if (!event.target.closest("[data-toast-open]")) return;
    hideToast();
    render();
    openDrawer();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !toast.hidden && !drawer.open) hideToast();
  });

  /* ---------- 3) BOTÕES DA PÁGINA ----------
     Botão do menu (data-cart-open) abre a janela; qualquer botão com data-add-to-cart="id" coloca
     a peça no carrinho (sem tamanho: a pessoa escolhe na janela, antes de prosseguir). */
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-cart-open]")) {
      render();
      openDrawer();
      return;
    }
    const button = event.target.closest("[data-add-to-cart]");
    if (button && !drawer.contains(button)) {
      event.preventDefault();
      add(button.dataset.addToCart);
    }
  });

  /* Carrinho mudou em outra aba, ou voltamos a esta página pelo botão "voltar": relê a lista */
  const reload = () => {
    load();
    render();
  };
  window.addEventListener("storage", (event) => event.key === KEY && reload());
  window.addEventListener("pageshow", (event) => event.persisted && reload());

  load();
  render();

  /* O que as outras páginas podem usar */
  return {
    add,
    open: openDrawer,
    close: closeDrawer,
    items: () => items.map((item) => ({ ...item })) /* cópia: quem usa não mexe na lista */,
    totals,
    clear() {
      items = [];
      flagMissing = false;
      changed();
    },
    onChange: (listener) => listeners.push(listener),
  };
})();
