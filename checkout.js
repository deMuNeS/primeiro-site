/* =========================================================
   AURORA | checkout.js
   A página de checkout (checkout.html): finalizar a compra.
   1) o RESUMO do pedido, que acompanha o carrinho (Cart.onChange) e as escolhas de entrega,
      pagamento e cupom; 2) MÁSCARAS e VALIDAÇÕES dos campos (CPF, CEP, cartão...);
   3) a tela de PEDIDO CONFIRMADO (com um QR Code de exemplo para o Pix).
   É uma DEMONSTRAÇÃO: nada é cobrado nem enviado. Os dados digitados (e os do cartão, em especial)
   ficam só na tela: não vão para servidor nenhum e não são guardados. Só o resumo do pedido, SEM
   dados pessoais, fica na aba (sessionStorage) para a confirmação sobreviver a um "recarregar".
   Usa o Cart do carrinho.js (carregado antes deste arquivo).
   ========================================================= */
(function () {
  const page = document.querySelector("[data-checkout-page]");
  if (!page) return;

  const $ = (selector) => page.querySelector(selector);
  const $$ = (selector) => [...page.querySelectorAll(selector)];

  /* ---------- Valores de teste ---------- */
  /* (O frete padrão e a entrega expressa, FREE_SHIPPING_FROM, SHIPPING_FEE e EXPRESS_FEE, vêm do
     produtos.js: a página "Envios e devoluções" usa os mesmos valores.) */
  const COUPON = { code: "BEMVINDA", rate: 0.05 }; /* o cupom citado na página do produto: 5% */
  const ORDER_KEY = "aurora-pedido";
  const cents = (value) => Math.round(value * 100); /* contas em CENTAVOS: sem erro de arredondamento */
  const BRL = (centsValue) => money(centsValue / 100);
  const digits = (text) => text.replace(/\D/g, "");

  const form = $("[data-form]");
  const selected = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
  let couponOn = false; /* cupom aplicado? */
  let confirmed = false; /* já mostrando o "pedido confirmado"? (então o carrinho vazio não importa) */

  /* ---------- Contas ---------- */
  function shippingCents(method, t) {
    if (method === "retirada") return 0;
    if (method === "expressa") return cents(EXPRESS_FEE);
    /* entrega padrão: grátis a partir de R$ 400 em compras (preço no Pix), como no carrinho */
    return t.pix >= cents(FREE_SHIPPING_FROM) ? 0 : cents(SHIPPING_FEE);
  }

  /* Tudo que muda o valor: o preço do Pix só vale pagando no Pix; cartão e boleto pagam o preço cheio. */
  function pricing() {
    const t = Cart.totals(); /* { full, pix, ... } em centavos */
    const payment = selected("pagamento");
    const delivery = selected("entrega");
    const base = payment === "pix" ? t.pix : t.full;
    const coupon = couponOn ? Math.round(base * COUPON.rate) : 0;
    const shipping = shippingCents(delivery, t);
    return {
      t,
      payment,
      delivery,
      full: t.full,
      saved: payment === "pix" ? t.full - t.pix : 0 /* desconto do Pix */,
      coupon,
      shipping,
      total: base - coupon + shipping,
    };
  }

  /* ---------- Desenho do resumo ---------- */
  function itemHtml(line, payment) {
    const product = findProduct(line.id);
    const [name, category, price, old, , photoIndex] = product;
    const photo = PHOTOS[photoIndex];
    const isPix = payment === "pix";
    const now = cents(isPix ? price : old || price) * line.qty;
    const was = isPix && old ? `<s>${BRL(cents(old) * line.qty)}</s>` : "";
    const size = line.size
      ? `Tam. ${line.size}`
      : '<span class="sitem__warn">Escolha o tamanho</span>';
    return `
      <li class="sitem">
        <span class="sitem__photo"><img src="${photo.src}" width="${photo.w}" height="${photo.h}" alt="" style="object-position:${photo.pos}"></span>
        <span class="sitem__info">
          <strong class="sitem__name">${name}</strong>
          <span class="sitem__meta">${category} · ${size} · Qtd ${line.qty}</span>
        </span>
        <span class="sitem__price"><strong>${BRL(now)}</strong>${was}</span>
      </li>`;
  }

  function sumHtml(data, extra) {
    const rows = [`<div><dt>Subtotal</dt><dd>${BRL(data.full)}</dd></div>`];
    if (data.saved > 0) rows.push(`<div class="is-discount"><dt>Desconto no Pix</dt><dd>−${BRL(data.saved)}</dd></div>`);
    if (data.coupon > 0) rows.push(`<div class="is-discount"><dt>Cupom ${COUPON.code}</dt><dd>−${BRL(data.coupon)}</dd></div>`);
    rows.push(`<div><dt>Frete</dt><dd>${data.shipping ? BRL(data.shipping) : "Grátis"}</dd></div>`);
    rows.push(`<div class="is-total"><dt>Total</dt><dd>${BRL(data.total)}</dd></div>`);
    return `<dl class="cart__sum">${rows.join("")}</dl>${extra ? `<p class="cart__installments">${extra}</p>` : ""}`;
  }

  const installmentsSelect = $("[data-installments]");
  const installmentsCount = () => Number(installmentsSelect.value) || 1;
  /* As opções de parcela são criadas uma vez; depois só trocamos o texto (o valor muda com o total) */
  installmentsSelect.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"></option>`).join("");

  function render() {
    if (confirmed) {
      /* o carrinho foi mexido depois da compra (peça nova): recomeça o checkout */
      if (Cart.items().length) location.reload();
      return;
    }
    const lines = Cart.items();
    const empty = lines.length === 0;
    $("[data-empty]").hidden = !empty;
    $("[data-checkout]").hidden = empty;
    if (empty) return;

    const p = pricing();

    /* preço de cada forma de entrega */
    $$("[data-delivery-price]").forEach((el) => {
      const cost = shippingCents(el.dataset.deliveryPrice, p.t);
      el.textContent = cost ? BRL(cost) : "Grátis";
      el.classList.toggle("is-free", cost === 0);
    });

    /* parcelas */
    [...installmentsSelect.options].forEach((option) => {
      const n = Number(option.value);
      option.textContent = `${n}x de ${BRL(p.total / n)} sem juros`;
    });

    /* itens e preços */
    $("[data-summary-items]").innerHTML = lines.map((line) => itemHtml(line, p.payment)).join("");
    $("[data-summary-mini]").textContent = BRL(p.total);
    const extra =
      p.payment === "cartao"
        ? `em ${installmentsCount()}x de ${BRL(p.total / installmentsCount())} sem juros`
        : p.payment === "pix"
          ? p.saved > 0
            ? `Pagando no Pix você economiza ${BRL(p.saved)}`
            : ""
          : "Boleto: vence em 3 dias";
    $("[data-summary-sum]").innerHTML = sumHtml(p, extra);

    /* peça sem tamanho: avisa (o tamanho se escolhe na janela do carrinho) */
    const missing = [...new Set(lines.filter((line) => !line.size).map((line) => findProduct(line.id)[0]))];
    $("[data-summary-note]").textContent = missing.length
      ? `Falta escolher o tamanho de: ${missing.join(", ")}. Use “Editar o carrinho”.`
      : "";
  }
  Cart.onChange(render);

  /* Mostra/esconde os campos conforme a entrega e o pagamento escolhidos */
  function syncPanels() {
    $("[data-address]").hidden = selected("entrega") === "retirada";
    $("[data-card]").hidden = selected("pagamento") !== "cartao";
    $("[data-pay-note]").textContent = {
      pix: "O QR Code do Pix aparece ao finalizar. As peças são separadas assim que o pagamento é confirmado.",
      cartao: "",
      boleto: "O boleto é gerado ao finalizar e vence em 3 dias. As peças são separadas após a confirmação do pagamento.",
    }[selected("pagamento")];
  }
  form.addEventListener("change", (event) => {
    if (event.target.name === "entrega" || event.target.name === "pagamento") syncPanels();
    if (["entrega", "pagamento", "parcelas"].includes(event.target.name)) render();
  });

  /* Resumo: no celular começa fechado (só o total); no computador fica sempre aberto */
  const summaryBox = $("[data-summary-box]");
  const narrow = window.matchMedia("(max-width: 860px)");
  summaryBox.open = !narrow.matches;
  narrow.addEventListener("change", () => (summaryBox.open = !narrow.matches ? true : summaryBox.open));
  summaryBox.querySelector("summary").addEventListener("click", (event) => {
    if (!narrow.matches) event.preventDefault();
  });
  $("[data-open-cart]").addEventListener("click", () => Cart.open());

  /* ---------- Cupom ---------- */
  const couponForm = $("[data-coupon-form]");
  const couponInput = $("#c-cupom");
  const couponButton = $("[data-coupon-button]");
  const couponMsg = $("[data-coupon-msg]");
  const setCouponMsg = (text, kind) => {
    couponMsg.textContent = text;
    couponMsg.className = `coupon__msg${kind ? ` is-${kind}` : ""}`;
  };
  couponForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (couponOn) {
      /* o botão virou "Remover" */
      couponOn = false;
      couponInput.value = "";
      couponInput.readOnly = false;
      couponButton.textContent = "Aplicar";
      setCouponMsg("", "");
    } else {
      const code = couponInput.value.trim().toUpperCase();
      if (!code) return setCouponMsg("Digite o código do cupom.", "error");
      if (code !== COUPON.code) return setCouponMsg("Cupom inválido ou expirado.", "error");
      couponOn = true;
      couponInput.value = code;
      couponInput.readOnly = true;
      couponButton.textContent = "Remover";
      setCouponMsg(`Cupom ${code} aplicado: ${COUPON.rate * 100}% de desconto.`, "ok");
    }
    render();
  });

  /* ---------- Máscaras ----------
     Enquanto a pessoa digita, só ficam os números e entram os pontos, traços e espaços. O "0" do
     modelo é o lugar de um número; qualquer outro símbolo é copiado. */
  function pattern(numbers, model) {
    let out = "";
    let i = 0;
    for (const symbol of model) {
      if (i >= numbers.length) break;
      out += symbol === "0" ? numbers[i++] : symbol;
    }
    return out;
  }
  const MASKS = {
    cpf: (d) => pattern(d.slice(0, 11), "000.000.000-00"),
    cep: (d) => pattern(d.slice(0, 8), "00000-000"),
    tel: (d) => pattern(d.slice(0, 11), d.length > 10 ? "(00) 00000-0000" : "(00) 0000-0000"),
    cartao: (d) => d.slice(0, 19).replace(/(.{4})/g, "$1 ").trim(),
    validade: (d) => pattern(d.slice(0, 4), "00/00"),
    cvv: (d) => d.slice(0, 4),
  };
  form.addEventListener("input", (event) => {
    const input = event.target;
    if (input.dataset.mask) input.value = MASKS[input.dataset.mask](digits(input.value));
    if (input.getAttribute("aria-invalid") === "true") validate(input); /* corrigindo: o erro some */
  });

  /* ---------- Validações ---------- */
  function validCpf(value) {
    const d = digits(value);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false; /* 11 números e não todos iguais */
    /* os dois últimos números são "dígitos verificadores", calculados com os anteriores */
    const check = (length) => {
      let sum = 0;
      for (let i = 0; i < length; i++) sum += Number(d[i]) * (length + 1 - i);
      const rest = (sum * 10) % 11;
      return rest === 10 ? 0 : rest;
    };
    return check(9) === Number(d[9]) && check(10) === Number(d[10]);
  }
  /* Algoritmo de Luhn: o jeito de saber se o número de um cartão "fecha" (detecta erros de digitação) */
  function validLuhn(numbers) {
    let sum = 0;
    let double = false;
    for (let i = numbers.length - 1; i >= 0; i--) {
      let n = Number(numbers[i]);
      if (double) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
      double = !double;
    }
    return sum % 10 === 0;
  }
  function validExpiry(value) {
    const [month, year] = [Number(value.slice(0, 2)), Number(value.slice(3, 5))];
    if (value.length !== 5 || month < 1 || month > 12) return false;
    const endOfMonth = new Date(2000 + year, month, 1); /* primeiro dia do mês seguinte */
    return endOfMonth > new Date();
  }
  const filled = (message) => (value) => (value.trim() ? "" : message);

  const RULES = {
    "c-email": (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Digite um e-mail válido, como nome@email.com."),
    "c-nome": (v) => (v.trim().split(/\s+/).filter(Boolean).length >= 2 ? "" : "Digite nome e sobrenome."),
    "c-cpf": (v) => (validCpf(v) ? "" : "Digite um CPF válido."),
    "c-tel": (v) => ([10, 11].includes(digits(v).length) ? "" : "Digite o telefone com DDD."),
    "c-cep": (v) => (digits(v).length === 8 ? "" : "Digite um CEP com 8 números."),
    "c-rua": filled("Digite a rua."),
    "c-numero": filled("Digite o número (ou “s/n”)."),
    "c-bairro": filled("Digite o bairro."),
    "c-cidade": filled("Digite a cidade."),
    "c-uf": (v) => (v ? "" : "Escolha o estado."),
    "c-cartao": (v) => {
      const d = digits(v);
      return d.length >= 13 && d.length <= 19 && validLuhn(d) ? "" : "Confira o número do cartão.";
    },
    "c-cartao-nome": (v) => (v.trim().split(/\s+/).filter(Boolean).length >= 2 ? "" : "Digite o nome como está no cartão."),
    "c-validade": (v) => (validExpiry(v) ? "" : "Confira a validade (MM/AA)."),
    "c-cvv": (v) => ([3, 4].includes(digits(v).length) ? "" : "Digite o código de 3 ou 4 números."),
  };

  function setError(input, message) {
    const box = input.closest(".field").querySelector(".field__error");
    if (!box) return;
    box.id = box.id || `${input.id}-erro`;
    box.textContent = message;
    box.hidden = !message;
    input.setAttribute("aria-invalid", String(Boolean(message)));
    if (message) input.setAttribute("aria-describedby", box.id);
    else input.removeAttribute("aria-describedby");
  }
  function validate(input) {
    const message = RULES[input.id] ? RULES[input.id](input.value) : "";
    setError(input, message);
    return !message;
  }
  /* campos que valem agora (os de um painel escondido não contam) */
  const activeFields = () => $$("[data-validate]").filter((input) => !input.closest("[hidden]"));

  /* Ao sair de um campo preenchido, confere na hora */
  form.addEventListener("focusout", (event) => {
    if (event.target.matches("[data-validate]") && event.target.value.trim()) validate(event.target);
  });

  /* ---------- Finalizar ---------- */
  const formError = $("[data-form-error]");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    formError.hidden = true;

    const lines = Cart.items();
    if (!lines.length) return render();

    const missing = [...new Set(lines.filter((line) => !line.size).map((line) => findProduct(line.id)[0]))];
    if (missing.length) {
      formError.textContent = `Escolha o tamanho para continuar: ${missing.join(", ")}. Use “Editar o carrinho”.`;
      formError.hidden = false;
      return;
    }

    const invalid = activeFields().filter((input) => !validate(input)); /* confere TODOS (sem parar no primeiro) */
    if (invalid.length) {
      formError.textContent = "Confira os campos destacados em vermelho.";
      formError.hidden = false;
      invalid[0].focus();
      return;
    }
    placeOrder();
  });

  function placeOrder() {
    const p = pricing();
    const order = {
      number: `AUR-${String(Date.now()).slice(-6)}`,
      createdAt: Date.now(),
      payment: p.payment,
      delivery: p.delivery,
      installments: p.payment === "cartao" ? installmentsCount() : 1,
      lines: Cart.items(),
      full: p.full,
      saved: p.saved,
      coupon: p.coupon,
      shipping: p.shipping,
      total: p.total,
    };
    /* Só o resumo do pedido (SEM nome, CPF, endereço nem cartão) fica na aba */
    try {
      sessionStorage.setItem(ORDER_KEY, JSON.stringify(order));
    } catch {
      /* sem armazenamento: a confirmação só não sobrevive a um "recarregar" */
    }
    confirmed = true;
    Cart.clear(); /* o pedido foi feito: o carrinho esvazia */
    showConfirmation(order);
  }

  /* ---------- Pedido confirmado ---------- */
  /* Gerador de números "aleatórios" que dá sempre a mesma sequência para a mesma semente: assim o
     QR Code e os códigos de exemplo não mudam a cada recarregamento. */
  function mulberry32(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fakeDigits = (seed, length) => {
    const random = mulberry32(seed + 7);
    let out = "";
    while (out.length < length) out += Math.floor(random() * 10);
    return out;
  };

  /* Um "QR Code" de exemplo: três quadrados de canto e o resto sorteado. NÃO é lido por câmera. */
  function qrSvg(seed) {
    const N = 25;
    const random = mulberry32(seed);
    const corners = [[0, 0], [N - 7, 0], [0, N - 7]];
    let path = "";
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let dark;
        const corner = corners.find(([cx, cy]) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7);
        if (corner) {
          const dx = x - corner[0];
          const dy = y - corner[1];
          dark = dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
        } else if ((x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8)) {
          dark = false; /* respiro em volta dos cantos */
        } else {
          dark = random() > 0.5;
        }
        if (dark) path += `M${x + 2} ${y + 2}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${N + 4} ${N + 4}" role="img" aria-label="QR Code de exemplo (não funciona)"><rect width="${N + 4}" height="${N + 4}" fill="#fff"/><path d="${path}" fill="#3b2f2b"/></svg>`;
  }

  function showConfirmation(order) {
    confirmed = true;
    const seed = Number(order.number.slice(4)) || 1;
    const lines = order.lines;

    $("[data-head]").hidden = true;
    $("[data-empty]").hidden = true;
    $("[data-checkout]").hidden = true;
    const box = $("[data-confirm]");
    box.hidden = false;
    $("[data-order-number]").textContent = order.number;

    /* texto principal e bloco de pagamento, conforme a forma de pagamento */
    const lead = $("[data-confirm-lead]");
    const pay = $("[data-confirm-pay]");
    if (order.payment === "pix") {
      const code = `00020101021126${fakeDigits(seed, 22)}5204000053039865802BR5906AURORA6009SAO PAULO6304${fakeDigits(seed + 1, 4)}`;
      lead.textContent = "Falta só pagar: escaneie o QR Code ou copie o código do Pix. As peças são separadas assim que o pagamento for confirmado.";
      pay.innerHTML = `
        <h3 class="confirm__label">Pague com Pix · ${BRL(order.total)}</h3>
        <div class="qr">${qrSvg(seed)}</div>
        <p class="code" data-copy-text>${code}</p>
        <button class="ship__button" type="button" data-copy>Copiar código Pix</button>
        <p class="confirm__small">O QR Code e o código são de exemplo e não funcionam.</p>`;
    } else if (order.payment === "boleto") {
      const d = fakeDigits(seed, 47);
      const number = `${d.slice(0, 5)}.${d.slice(5, 10)} ${d.slice(10, 15)}.${d.slice(15, 21)} ${d.slice(21, 26)}.${d.slice(26, 32)} ${d[32]} ${d.slice(33)}`;
      const due = new Date(order.createdAt + 3 * 24 * 60 * 60 * 1000).toLocaleDateString("pt-BR");
      lead.textContent = `Pague o boleto até ${due}. As peças são separadas assim que o pagamento for confirmado.`;
      pay.innerHTML = `
        <h3 class="confirm__label">Boleto · ${BRL(order.total)} · vence em ${due}</h3>
        <p class="code" data-copy-text>${number}</p>
        <button class="ship__button" type="button" data-copy>Copiar número do boleto</button>
        <p class="confirm__small">O número é de exemplo e não funciona.</p>`;
    } else {
      const n = order.installments;
      lead.textContent = "Pagamento aprovado. Já estamos separando as suas peças com carinho.";
      pay.innerHTML = `
        <h3 class="confirm__label">Pagamento aprovado</h3>
        <p class="confirm__text"><strong>${n}x de ${BRL(order.total / n)}</strong> sem juros · total ${BRL(order.total)}</p>`;
    }

    $("[data-confirm-delivery]").textContent = {
      padrao: "Entrega padrão no endereço informado, em 3 a 6 dias úteis.",
      expressa: "Entrega expressa no endereço informado, em 1 a 2 dias úteis.",
      retirada: "Retire na loja: Rua das Acácias, 128 · Pinheiros, São Paulo/SP. Pronto em 2 dias úteis; leve um documento com foto.",
    }[order.delivery];
    $("[data-confirm-items]").innerHTML = lines.map((line) => itemHtml(line, order.payment)).join("");
    $("[data-confirm-sum]").innerHTML = sumHtml(order);

    /* leva a pessoa ao topo e o leitor de tela ao título */
    smoothScrollTo(0);
    $("#confirmacao-titulo").focus({ preventScroll: true });
  }

  /* "Copiar": copia o texto do bloco .code mais próximo */
  page.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy]");
    if (!button) return;
    const original = button.textContent;
    let text = "Copiado!";
    try {
      await navigator.clipboard.writeText(button.parentElement.querySelector("[data-copy-text]").textContent);
    } catch {
      text = "Selecione e copie o texto acima";
    }
    button.textContent = text;
    setTimeout(() => (button.textContent = original), 2200);
  });

  /* ---------- Começo ---------- */
  /* Há um pedido recém-feito nesta aba e o carrinho está vazio? Mostra a confirmação de novo (foi só
     um "recarregar"). Se há peças no carrinho, é uma compra nova: esquece o pedido anterior. */
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(ORDER_KEY) || "null");
  } catch {
    saved = null;
  }
  if (saved && saved.number && Cart.items().length === 0) {
    showConfirmation(saved);
  } else {
    try {
      sessionStorage.removeItem(ORDER_KEY);
    } catch {
      /* tudo bem */
    }
    syncPanels();
    render();
  }
})();
