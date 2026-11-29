/* =========================================================
   AURORA | produtos.js
   Os produtos (fictícios) e as funções que a loja (index.html) e a página de produto
   (produto.html) usam em comum. Carregue ESTE arquivo antes do script.js.
   Quando houver uma loja de verdade, é aqui que a lista passaria a vir de um servidor.
   ========================================================= */

/* Só temos 3 fotos de teste: elas se repetem nos produtos. "color" é o nome da cor da peça
   que aparece na foto e "key" é o código dela no filtro de cores da loja. */
const PHOTOS = [
  { src: "imagens/vestido-esmeralda.jpg", w: 335, h: 597, pos: "50% 30%", color: "Esmeralda", key: "esmeralda", alt: "Mulher de vestido longo verde-esmeralda bordado com cristais e capa de tule" },
  { src: "imagens/vestido-mare.jpg", w: 417, h: 626, pos: "50% 35%", color: "Azul-petróleo", key: "petroleo", alt: "Mulher de cabelos longos em vestido de cetim azul-petróleo, de manga longa e saia ampla" },
  { src: "imagens/vestido-jardim.jpg", w: 493, h: 740, pos: "50% 35%", color: "Azul-marinho", key: "marinho", alt: "Mulher de chapéu de palha e vestido curto azul-marinho com bordados coloridos" },
];

/* [nome, categoria, preço no Pix, preço antigo (ou null), nota, índice da foto,
    tecido, ocasiões, coleção]  (tudo fictício; os três últimos alimentam os filtros da loja) */
const PRODUCTS = [
  ["Vestido Esmeralda", "Vestidos", 1990, 2490, 4.8, 0, "cetim", ["festa"], "atemporais"],
  ["Vestido Maré", "Vestidos", 630, 790, 4.7, 1, "cetim", ["festa"], "atemporais"],
  ["Vestido Jardim", "Vestidos", 368, 460, 4.6, 2, "algodao", ["dia-a-dia", "viagem"], "verao-26"],
  ["Blusa Alba", "Blusas", 189.9, 269.9, 4.5, 1, "algodao", ["dia-a-dia", "trabalho"], "essenciais"],
  ["Saia Plissada Lua", "Saias", 259.9, null, 4.4, 2, "cetim", ["trabalho", "festa"], "atemporais"],
  ["Conjunto Brisa", "Conjuntos", 429.9, 599.9, 4.7, 0, "linho", ["viagem", "dia-a-dia"], "verao-26"],
  ["Vestido Cais", "Vestidos", 519.9, 649.9, 4.6, 1, "linho", ["viagem", "dia-a-dia"], "verao-26"],
  ["Calça Alfaiataria Dia", "Calças", 349.9, null, 4.3, 2, "linho", ["trabalho"], "essenciais"],
  ["Camisa Seda Névoa", "Blusas", 399.9, 499.9, 4.8, 0, "seda", ["trabalho", "festa"], "atemporais"],
  ["Macacão Sereno", "Conjuntos", 459.9, 659.9, 4.5, 1, "linho", ["dia-a-dia", "viagem"], "verao-26"],
  ["Kimono Areia", "Blusas", 279.9, 349.9, 4.2, 2, "seda", ["viagem"], "verao-26"],
  ["Vestido Alvorada", "Vestidos", 589.9, 839.9, 4.9, 0, "seda", ["festa"], "atemporais"],
  ["Vestido Orquídea", "Vestidos", 479.9, 599.9, 4.6, 2, "algodao", ["dia-a-dia"], "essenciais"],
  ["Blusa Linho Cru", "Blusas", 169.9, null, 4.4, 0, "linho", ["dia-a-dia", "viagem"], "essenciais"],
  ["Saia Midi Sol", "Saias", 299.9, 399.9, 4.5, 1, "algodao", ["dia-a-dia", "trabalho"], "verao-26"],
  ["Conjunto Maresia", "Conjuntos", 519.9, 739.9, 4.7, 2, "linho", ["viagem"], "verao-26"],
  ["Vestido Orvalho", "Vestidos", 559.9, null, 4.8, 1, "cetim", ["festa", "trabalho"], "atemporais"],
  ["Calça Pantalona Eva", "Calças", 389.9, 479.9, 4.3, 0, "algodao", ["trabalho", "dia-a-dia"], "essenciais"],
  ["Camisa Algodão Cais", "Blusas", 219.9, 289.9, 4.5, 2, "algodao", ["dia-a-dia"], "essenciais"],
  ["Vestido Pétala", "Vestidos", 449.9, 639.9, 4.6, 0, "seda", ["festa"], "verao-26"],
  ["Saia Plissada Brisa", "Saias", 249.9, null, 4.2, 1, "cetim", ["dia-a-dia"], "essenciais"],
  ["Macacão Estrela", "Conjuntos", 489.9, 699.9, 4.7, 2, "seda", ["festa"], "atemporais"],
  ["Blusa Cetim Lua", "Blusas", 229.9, 329.9, 4.4, 1, "cetim", ["trabalho", "festa"], "atemporais"],
  ["Vestido Horizonte", "Vestidos", 619.9, 879.9, 4.9, 0, "seda", ["festa", "viagem"], "verao-26"],
];

/* Nomes dos tecidos (a página do produto mostra em "Tecido") */
const FABRIC_NAMES = { linho: "Linho", algodao: "Algodão", cetim: "Cetim", seda: "Seda" };
/* --- Ajudantes --- */
const money = (value) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/* Tira acentos e maiúsculas: "VESTIDO", "vestído" e "Vestido" viram todos "vestido" */
const normalize = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/* "Vestido Maré" -> "vestido-mare": o nome do produto vira o endereço da página dele */
const slugify = (name) => normalize(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const productUrl = (product) => `produto.html?p=${slugify(product[0])}`;
const findProduct = (slug) => PRODUCTS.find((product) => slugify(product[0]) === slug);

/* Tamanhos à venda, frete e quantidade máxima por item: usados pela página do produto e pelo
   carrinho (valores de teste). */
const SIZES = ["PP", "P", "M", "G", "GG"];
const FREE_SHIPPING_FROM = 400; /* frete grátis a partir de R$ 400 (no Pix) */
const SHIPPING_FEE = 19.9; /* entrega padrão abaixo do valor do frete grátis */
const EXPRESS_FEE = 39.9; /* entrega expressa */

/* Um número "sorteado", mas sempre o mesmo para o mesmo nome (vem das letras do nome). Serve para
   inventar a quantidade de avaliações e quais tamanhos estão esgotados. */
const nameSeed = (name) => [...name].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7);

/* Tamanhos esgotados de uma peça (inventados, mas sempre os mesmos para a mesma peça) */
function soldOutSizes(product) {
  const seed = nameSeed(product[0]);
  const out = new Set(SIZES.filter((size, i) => (seed + i * 3) % 5 === 0));
  if (SIZES.length - out.size < 3) out.clear(); /* sempre sobram opções */
  return out;
}

/* ---------- Filtros da loja ----------
   Cada grupo de filtro (o "name" dos checkboxes no index.html) sabe dizer, para uma peça, quais
   códigos ela tem (os "value" dos checkboxes). Regra: dentro de um grupo vale QUALQUER um dos
   marcados (Vestidos OU Blusas); entre grupos valem TODOS (Vestidos E Linho E até R$ 300). */
const discountOf = (product) => (product[3] ? Math.round((1 - product[2] / product[3]) * 100) : 0);

const FACETS = {
  categoria: (product) => [slugify(product[1])],
  /* só os tamanhos que ainda não esgotaram */
  tamanho: (product) => {
    const out = soldOutSizes(product);
    return SIZES.filter((size) => !out.has(size)).map((size) => size.toLowerCase());
  },
  cor: (product) => [PHOTOS[product[5]].key],
  preco: (product) => {
    const price = product[2];
    return [price <= 300 ? "ate-300" : price <= 600 ? "300-600" : price <= 1000 ? "600-1000" : "1000-mais"];
  },
  /* "a partir de 20%" vale para peças com 20% ou mais (uma peça de 30% passa em 10, 20 e 30) */
  desconto: (product) => [10, 20, 30].filter((min) => discountOf(product) >= min).map(String),
  tecido: (product) => [product[6]],
  ocasiao: (product) => product[7],
  colecao: (product) => [product[8]],
};

/* Ícone da sacola (o mesmo do carrinho do menu) */
const CART_ICON =
  '<svg class="cart__icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 8h13l1 12.5h-15z"></path><path d="M9 8V7a3 3 0 0 1 6 0v1"></path></svg>';

/* Monta o HTML de um cartão (um <li>) a partir de uma linha da lista.
   O link do NOME cobre o cartão inteiro (veja .card__link no CSS): clicar em qualquer ponto abre
   a página do produto. O botão de carrinho (só aparece no hover) coloca a peça no carrinho: o
   carrinho.js escuta cliques em qualquer elemento com data-add-to-cart="id-da-peca". */
function makeCard(product) {
  const [name, category, price, old, rating, photoIndex] = product;
  const photo = PHOTOS[photoIndex];
  const url = productUrl(product);
  const off = old ? Math.round((1 - price / old) * 100) : 0;
  const score = String(rating).replace(".", ",");
  const card = document.createElement("li");
  card.innerHTML = `
    <article class="card">
      <div class="card__media">
        <img src="${photo.src}" width="${photo.w}" height="${photo.h}" loading="lazy"
             style="object-position: ${photo.pos}" alt="${photo.alt}">
        <button class="card__cart" type="button" data-add-to-cart="${slugify(name)}" aria-label="Adicionar ${name} ao carrinho">${CART_ICON}</button>
      </div>
      <h3 class="card__name"><a class="card__link" href="${url}">${name}</a></h3>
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
