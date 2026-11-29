/* =========================================================
   AURORA | paginas.js
   As páginas de conteúdo do rodapé (sobre, contato, ajuda, envios e garantia). Cada pedaço só
   roda se a página tiver o elemento correspondente:
   1) valores de frete: os textos marcados com data-price="free|fee|express" mostram os valores de
      produtos.js (assim a página e o checkout nunca ficam com números diferentes)
   2) busca da Central de ajuda (filtra as perguntas enquanto você digita)
   3) formulário de contato (monta a mensagem e abre o seu aplicativo de e-mail)
   Carregue DEPOIS do produtos.js e do script.js.
   ========================================================= */
(function () {
  /* ---------- 1) Valores de frete ---------- */
  const PRICES = { free: FREE_SHIPPING_FROM, fee: SHIPPING_FEE, express: EXPRESS_FEE };
  document.querySelectorAll("[data-price]").forEach((el) => {
    const value = PRICES[el.dataset.price];
    if (value !== undefined) el.textContent = money(value);
  });

  /* ---------- 2) Busca da Central de ajuda ----------
     Cada pergunta é um <details>. Ao digitar, escondemos as que não têm a palavra (sem ligar para
     maiúsculas nem acentos), abrimos as que têm e escondemos os grupos que ficaram vazios. */
  const search = document.querySelector("[data-faq-search]");
  if (search) {
    const groups = [...document.querySelectorAll("[data-faq-group]")];
    const empty = document.querySelector("[data-faq-empty]");
    /* Sem acentos e sem "plural": "devolução", "devoluções" e "devolucao" viram "devoluc"; "trocas"
       vira "troca". Assim quem digita no singular acha o plural, e o contrário. */
    const stem = (value) =>
      normalize(value)
        .replace(/(coes|cao)\b/g, "c")
        .replace(/(\w{3,})s\b/g, "$1");
    const text = new Map(); /* texto de cada pergunta, já simplificado (calculado uma vez) */
    document.querySelectorAll(".faq").forEach((item) => text.set(item, stem(item.textContent)));

    search.addEventListener("input", () => {
      const needle = stem(search.value);
      let found = 0;
      text.forEach((content, item) => {
        const match = !needle || content.includes(needle);
        item.hidden = !match;
        item.open = Boolean(needle) && match; /* achou: já mostra a resposta */
        if (match) found++;
      });
      groups.forEach((group) => {
        group.hidden = !group.querySelector(".faq:not([hidden])");
      });
      empty.hidden = found > 0;
    });
  }

  /* ---------- 3) Formulário de contato ----------
     Não existe servidor: o botão monta um e-mail (mailto:) e o seu aplicativo de e-mail abre com a
     mensagem pronta, só falta enviar. Os campos obrigatórios são conferidos pelo próprio navegador. */
  const form = document.querySelector("[data-contact-form]");
  if (form) {
    const note = document.querySelector("[data-contact-note]");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const subject = data.pedido ? `${data.assunto} (pedido ${data.pedido})` : data.assunto;
      const body = `${data.mensagem}\n\n--\n${data.nome}\n${data.email}`;
      location.href = `mailto:ola@aurora.example?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      note.textContent =
        "Abrimos o seu aplicativo de e-mail com a mensagem pronta. Se nada abriu, escreva para ola@aurora.example.";
    });
  }
})();
