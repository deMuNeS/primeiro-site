/* =========================================================
   AURORA | produto.js
   A página de UM produto (produto.html?p=nome-do-produto).
   O endereço diz qual peça abrir; aqui procuramos essa peça na lista do produtos.js e
   preenchemos a página: fotos, cor, tamanho, preço, frete, descrição, avaliações e sugestões.
   Tudo é fictício (esboço). Está dentro de uma função só para os nomes daqui não se misturarem
   com os do script.js (que também roda nesta página: menu, rolagem suave e rodapé).
   ========================================================= */
(function () {
  const page = document.querySelector("[data-pdp]");
  if (!page) return;

  /* Atalho: procura um elemento marcado com data-... dentro da página */
  const $ = (selector) => page.querySelector(selector);

  /* ---------- Busca do menu: abre a loja já filtrada (a loja lê ?busca=...) ---------- */
  const searchForm = document.querySelector(".search");
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = document.getElementById("busca").value.trim();
    location.href = text ? `index.html?busca=${encodeURIComponent(text)}#loja` : "index.html#loja";
  });

  /* ---------- Qual peça? Vem do endereço: produto.html?p=vestido-mare ---------- */
  const productIndex = PRODUCTS.indexOf(findProduct(new URLSearchParams(location.search).get("p")));
  if (productIndex === -1) {
    $("[data-missing]").hidden = false;
    document.title = "Peça não encontrada | Aurora";
    return;
  }
  const product = PRODUCTS[productIndex];
  const [name, category, price, old, rating, photoIndex] = product;
  $("[data-product]").hidden = false;

  /* Textos que dependem do tipo de peça (tudo inventado) */
  const CATEGORY_INFO = {
    Vestidos: {
      fabric: "Cetim de viscose com forro",
      fit: "Modelagem fluida, levemente marcada na cintura. Comprimento midi.",
      intro: "Feito para os dias em que você quer se sentir bem sem esforço. O tecido cai solto sobre o corpo, tem toque macio e não amassa fácil, do café da manhã ao jantar.",
      bullets: ["Fecho de zíper invisível nas costas", "Forro em toda a peça", "Comprimento midi"],
      care: "Lavar à mão em água fria. Não torcer nem usar alvejante. Passar do avesso, em temperatura baixa.",
    },
    Blusas: {
      fabric: "Algodão com toque de seda",
      fit: "Modelagem solta, com comprimento na altura do quadril.",
      intro: "Uma base elegante e confortável para combinar com tudo no guarda-roupa. O tecido é leve, respira bem e mantém o caimento ao longo do dia.",
      bullets: ["Gola com acabamento em viés", "Mangas levemente soltas", "Barra reta"],
      care: "Lavar à máquina no ciclo delicado, em água fria. Secar à sombra.",
    },
    Saias: {
      fabric: "Crepe leve com forro",
      fit: "Cintura alta com elástico interno. Comprimento midi.",
      intro: "Movimento suave a cada passo. A saia tem caimento fluido e cós confortável, para usar do trabalho ao fim de semana.",
      bullets: ["Cós com elástico embutido", "Forro até o joelho", "Pregas fixadas no cós"],
      care: "Lavar à mão. Secar à sombra e passar em temperatura baixa.",
    },
    Calças: {
      fabric: "Alfaiataria de viscose e linho",
      fit: "Cintura alta e perna reta, na altura do tornozelo.",
      intro: "Corte reto e limpo, que alonga a silhueta e combina com tudo. O tecido é fresco, com o toque seco da alfaiataria.",
      bullets: ["Zíper e botão frontais", "Dois bolsos laterais", "Passantes para cinto"],
      care: "Lavar à máquina no ciclo delicado, do avesso. Passar em temperatura média.",
    },
    Conjuntos: {
      fabric: "Linho misto com viscose",
      fit: "Modelagem confortável, que não marca o corpo.",
      intro: "Duas peças pensadas para combinar e também para usar separadas. Um conjunto leve e fresco, ótimo para dias quentes e viagens.",
      bullets: ["Peças vendidas juntas", "Tecido leve e respirável", "Combina com o resto da coleção"],
      care: "Lavar à mão em água fria. Não usar alvejante. Secar à sombra.",
    },
  };
  const info = CATEGORY_INFO[category];

  /* Avaliações de exemplo (nome, nota, texto, quando) */
  const REVIEWS = [
    ["Camila R.", 5, "Tecido macio e o caimento é lindo. Veste exatamente como na foto.", "há 2 semanas"],
    ["Beatriz S.", 4, "Muito confortável. Pedi o tamanho que uso e serviu bem; só achei um pouco mais longo do que esperava.", "há 1 mês"],
    ["Helena M.", 5, "Chegou rápido e bem embalado. Já uso a peça toda semana.", "há 2 meses"],
  ];

  /* Um número "sorteado", mas sempre o mesmo para a mesma peça (vem das letras do nome).
     Serve para inventar a quantidade de avaliações e quais tamanhos estão esgotados. */
  const seed = [...name].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7);
  const reviewCount = 120 + (seed % 680);
  const score = String(rating).replace(".", ",");

  /* ---------- Textos básicos ---------- */
  document.title = `${name} | Aurora`;
  document.querySelector('meta[name="description"]').content = `${name}. ${info.intro}`;
  $("[data-crumb-name]").textContent = name;
  $("[data-name]").textContent = name;
  $("[data-category]").textContent = category;

  /* Estrelas (veja .stars no CSS: --rate de 0 a 5 define quantas ficam cheias) */
  page.querySelectorAll("[data-stars], [data-stars-small]").forEach((stars) => {
    stars.textContent = "★★★★★";
    stars.style.setProperty("--rate", rating);
    stars.setAttribute("aria-label", `Nota ${score} de 5`);
  });
  $("[data-score]").textContent = score;
  $("[data-reviews-link]").textContent = `Ver avaliações (${reviewCount})`;
  $("[data-review-count]").textContent = reviewCount;

  /* Preço: no Pix, preço antigo riscado, % de desconto e parcelamento sobre o preço cheio */
  $("[data-price]").textContent = money(price);
  const oldPriceEl = $("[data-old]");
  const offEl = $("[data-off]");
  if (old) {
    oldPriceEl.textContent = money(old);
    offEl.textContent = `${Math.round((1 - price / old) * 100)}% off`;
  } else {
    oldPriceEl.hidden = true;
    offEl.hidden = true;
  }
  const full = old || price;
  $("[data-installments]").textContent = `ou ${money(full)} em até 6x de ${money(full / 6)} sem juros`;

  /* ---------- Fotos ----------
     Cada cor tem UMA foto de teste; para parecer uma galeria, cada miniatura mostra um "recorte"
     (zoom) diferente dessa foto. Quando houver mais fotos de verdade, é só trocar esta lista
     VIEWS por uma lista de arquivos. */
  const VIEWS = [
    { label: "Visão geral", zoom: 1, x: 50, y: 50 },
    { label: "Detalhe do decote", zoom: 1.45, x: 50, y: 24 },
    { label: "Detalhe do tecido", zoom: 1.45, x: 50, y: 60 },
    { label: "Detalhe da barra", zoom: 1.45, x: 50, y: 95 },
  ];
  let colorIndex = photoIndex; /* começa na cor da foto do cartão da loja */
  let viewIndex = 0;

  const thumbsEl = $("[data-thumbs]");
  const mainImage = $("[data-main-image]");
  const photoStyle = (photo, view) =>
    `object-position:${photo.pos};transform-origin:${view.x}% ${view.y}%;transform:scale(${view.zoom})`;

  function paintThumbs() {
    const photo = PHOTOS[colorIndex];
    thumbsEl.innerHTML = VIEWS.map(
      (view, i) => `
      <li>
        <button class="thumb" type="button" data-view="${i}" aria-label="${view.label}"${i === viewIndex ? ' aria-current="true"' : ""}>
          <img src="${photo.src}" width="${photo.w}" height="${photo.h}" alt="" style="${photoStyle(photo, view)}">
        </button>
      </li>`,
    ).join("");
  }

  /* Mostra a foto grande. Trocar de recorte desliza o zoom (transition no CSS); trocar de cor
     faz a foto sumir um instante e voltar já com a nova. */
  function paintMain() {
    const photo = PHOTOS[colorIndex];
    const view = VIEWS[viewIndex];
    const apply = () => {
      mainImage.src = photo.src;
      mainImage.width = photo.w;
      mainImage.height = photo.h;
      mainImage.alt = `${photo.alt}. ${view.label}.`;
      mainImage.style.cssText = photoStyle(photo, view);
      mainImage.classList.remove("is-changing");
    };
    if (mainImage.getAttribute("src") === photo.src) {
      apply();
    } else if (!mainImage.getAttribute("src") || reducedMotion.matches) {
      apply();
    } else {
      mainImage.classList.add("is-changing");
      setTimeout(apply, 200);
    }
  }

  function setView(next) {
    viewIndex = (next + VIEWS.length) % VIEWS.length;
    thumbsEl.querySelectorAll(".thumb").forEach((thumb, i) => {
      if (i === viewIndex) thumb.setAttribute("aria-current", "true");
      else thumb.removeAttribute("aria-current");
    });
    paintMain();
  }

  thumbsEl.addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-view]");
    if (thumb) setView(Number(thumb.dataset.view));
  });
  $("[data-gallery-prev]").addEventListener("click", () => setView(viewIndex - 1));
  $("[data-gallery-next]").addEventListener("click", () => setView(viewIndex + 1));

  /* ---------- Cor: as miniaturas trocam as fotos ---------- */
  const colorsEl = $("[data-colors]");
  const colorNameEl = $("[data-color-name]");
  const detailsEl = $("[data-details]");

  colorsEl.innerHTML = PHOTOS.map(
    (photo, i) => `
    <li>
      <button class="color" type="button" data-color="${i}" aria-label="Cor ${photo.color}">
        <img src="${photo.src}" width="${photo.w}" height="${photo.h}" alt="" style="object-position:${photo.pos}">
      </button>
    </li>`,
  ).join("");

  /* Lista "Ver mais detalhes": muda junto com a cor */
  function paintDetails() {
    const reference = `AUR-${String(productIndex + 1).padStart(3, "0")}`;
    detailsEl.innerHTML = [
      ...info.bullets,
      `Cor: ${PHOTOS[colorIndex].color}`,
      `Tecido: ${info.fabric}`,
      `Cuidados: ${info.care}`,
      `Referência: ${reference}`,
    ]
      .map((line) => `<li>${line}</li>`)
      .join("");
  }

  function setColor(next) {
    colorIndex = next;
    colorNameEl.textContent = PHOTOS[colorIndex].color;
    colorsEl.querySelectorAll(".color").forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === colorIndex));
    });
    paintThumbs();
    paintMain();
    paintDetails();
  }
  colorsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-color]");
    if (button) setColor(Number(button.dataset.color));
  });
  setColor(colorIndex);

  /* ---------- Tamanho ----------
     Botões de rádio (só um pode ficar marcado). Alguns tamanhos "esgotados" (inventados). */
  const SIZES = ["PP", "P", "M", "G", "GG"];
  const soldOut = new Set(SIZES.filter((size, i) => (seed + i * 3) % 5 === 0));
  if (SIZES.length - soldOut.size < 3) soldOut.clear(); /* sempre sobram opções */

  const sizesEl = $("[data-sizes]");
  const sizeError = $("[data-size-error]");
  sizesEl.innerHTML = SIZES.map((size) => {
    const out = soldOut.has(size);
    return `
      <label class="size${out ? " is-out" : ""}">
        <input type="radio" name="tamanho" value="${size}"${out ? " disabled" : ""}>
        <span>${size}</span>
        ${out ? '<span class="visually-hidden">(esgotado)</span>' : ""}
      </label>`;
  }).join("");
  sizesEl.addEventListener("change", () => {
    sizeError.hidden = true;
  });

  /* Tabela de medidas (janela <dialog>) */
  const sizesDialog = document.querySelector("[data-sizes-dialog]");
  page.querySelectorAll("[data-open-sizes]").forEach((button) =>
    button.addEventListener("click", () => sizesDialog.showModal()),
  );
  /* clicar fora do conteúdo (na parte escura) também fecha */
  sizesDialog.addEventListener("click", (event) => {
    if (event.target === sizesDialog) sizesDialog.close();
  });

  /* ---------- Adicionar ao carrinho (esboço: o carrinho de verdade vem depois) ---------- */
  const addButton = $("[data-add]");
  const addLabel = $("[data-add-label]");
  let addTimer;
  addButton.addEventListener("click", () => {
    const chosen = sizesEl.querySelector("input:checked");
    if (!chosen) {
      /* sem tamanho: avisa, balança as opções e, se elas estão fora da tela, leva até elas */
      sizeError.hidden = false;
      sizesEl.classList.remove("is-shaking");
      void sizesEl.offsetWidth; /* "reinicia" a animação, para balançar de novo a cada clique */
      sizesEl.classList.add("is-shaking");
      const box = document.getElementById("tamanho").getBoundingClientRect();
      if (box.top < 100 || box.bottom > window.innerHeight) smoothScrollTo(box.top + window.scrollY - 140);
      return;
    }
    addLabel.textContent = `Adicionado: tamanho ${chosen.value} ✓`;
    addButton.classList.add("is-done");
    clearTimeout(addTimer);
    addTimer = setTimeout(() => {
      addLabel.textContent = "Adicionar ao carrinho";
      addButton.classList.remove("is-done");
    }, 2400);
  });

  /* Favoritos (esboço: ainda não guarda em lugar nenhum) */
  const favButton = $("[data-fav]");
  favButton.addEventListener("click", () => {
    favButton.setAttribute("aria-pressed", String(favButton.getAttribute("aria-pressed") !== "true"));
  });

  /* ---------- Compartilhar ---------- */
  $("[data-share-whatsapp]").href = `https://wa.me/?text=${encodeURIComponent(`${name} | Aurora\n${location.href}`)}`;
  const copyButton = $("[data-copy-link]");
  let copyTimer;
  copyButton.addEventListener("click", async () => {
    let text = "Link copiado!";
    try {
      await navigator.clipboard.writeText(location.href);
    } catch {
      text = "Copie o endereço na barra do navegador";
    }
    copyButton.textContent = text;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copyButton.textContent = "Copiar link"), 2200);
  });

  /* ---------- Frete (simulação) ---------- */
  const cepInput = $("#cep");
  const shipResult = $("[data-ship-result]");
  /* Vai formatando enquanto digita: 01310100 -> 01310-100 */
  cepInput.addEventListener("input", () => {
    const digits = cepInput.value.replace(/\D/g, "").slice(0, 8);
    cepInput.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  });
  $("[data-ship-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    const digits = cepInput.value.replace(/\D/g, "");
    shipResult.classList.toggle("is-error", digits.length !== 8);
    if (digits.length !== 8) {
      shipResult.textContent = "Digite um CEP com 8 números.";
      return;
    }
    const days = 3 + (Number(digits[0]) % 4); /* de 3 a 6 dias úteis (inventado, depende do 1º número) */
    const cost = price >= 400 ? "Frete grátis" : money(19.9);
    shipResult.textContent = `Entrega em ${days} a ${days + 2} dias úteis · ${cost} (simulação)`;
  });

  /* ---------- Descrição ---------- */
  $("[data-description]").textContent = `${info.intro} ${info.fit}`;

  /* ---------- Avaliações: o link das estrelas, lá em cima, abre a lista (e a rolagem suave do
     script.js leva até ela) ---------- */
  const reviewsBox = $("[data-reviews]");
  $("[data-rating-link]").addEventListener("click", () => {
    reviewsBox.open = true;
  });
  $("[data-review-list]").innerHTML = REVIEWS.map(
    ([author, stars, text, when]) => `
    <li class="review">
      <p class="review__top">
        <span class="stars" style="--rate:${stars}" role="img" aria-label="Nota ${stars} de 5">★★★★★</span>
        <strong>${author}</strong>
        <span class="review__when">${when}</span>
      </p>
      <p class="review__text">${text}</p>
    </li>`,
  ).join("");

  /* ---------- Você também pode gostar: primeiro peças da mesma categoria ---------- */
  const others = PRODUCTS.filter((item) => item !== product);
  const suggestions = [
    ...others.filter((item) => item[1] === category),
    ...others.filter((item) => item[1] !== category),
  ].slice(0, 8);
  const relatedList = $("[data-related]");
  relatedList.replaceChildren(...suggestions.map(makeCard));

  const relatedPrev = $("[data-related-prev]");
  const relatedNext = $("[data-related-next]");
  const scrollRelated = (direction) =>
    relatedList.scrollBy({
      left: direction * relatedList.clientWidth * 0.9,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  relatedPrev.addEventListener("click", () => scrollRelated(-1));
  relatedNext.addEventListener("click", () => scrollRelated(1));

  /* As setas se apagam quando não há mais para onde ir */
  function updateRelatedArrows() {
    relatedPrev.disabled = relatedList.scrollLeft < 4;
    relatedNext.disabled = relatedList.scrollLeft + relatedList.clientWidth >= relatedList.scrollWidth - 4;
  }
  relatedList.addEventListener("scroll", updateRelatedArrows, { passive: true });
  window.addEventListener("resize", updateRelatedArrows);
  updateRelatedArrows();
})();
