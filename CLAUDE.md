# Aurora: loja fictícia de moda feminina

Site em HTML, CSS e JavaScript puros (sem framework, sem build). O dono está aprendendo: explique o
que fizer, comente o código em português e prefira soluções simples.

## Como rodar
Servidor local: `py -3 -m http.server 5500` na pasta do projeto (veja `.claude/launch.json`),
depois abra http://localhost:5500. Deploy: GitHub (`origin/main`) e Netlify.

## Páginas e scripts
- `index.html`: hero, loja (filtros, busca, paginação), mapa. Script: `script.js`
- `produto.html` + `produto.js`: página de produto (`?p=slug-do-nome`)
- `checkout.html` + `checkout.js`: checkout de demonstração (nada é cobrado nem guardado)
- `sobre`, `contato`, `ajuda`, `envios`, `garantia` (.html) + `paginas.js`: páginas do rodapé
- `produtos.js`: dados dos produtos, filtros e valores de frete (fonte única; carregue antes dos outros)
- `carrinho.js`: carrinho (localStorage), janela lateral e pop-up de item adicionado
- `style.css`: todo o CSS, em seções comentadas
- Ordem dos scripts: produtos.js, script.js, carrinho.js, depois o da página

## Convenções
- Textos e comentários em português (BR), com acentos.
- Cores e tempos vêm das variáveis em `:root` (`--color-*`, `--dur-*`, `--ease-*`); não use valores soltos.
- O menu (topbar) e o rodapé em cortina estão copiados em todas as páginas: mudou um, mude todos.
- Acessibilidade: respeitar `prefers-reduced-motion`, foco visível, `aria-label` em botões de ícone.
- Mobile: conferir 360 px e 320 px (sem rolagem lateral; o rodapé em cortina precisa caber na tela).
- Contas de dinheiro em centavos (inteiros).
- Commits em português, terminando com a linha `Co-Authored-By`.

## Decisões já tomadas
- Sem favoritos e sem conta de usuário.
- Só existe a foto enviada por peça (3 fotos de teste se repetem nos produtos).
- Textos institucionais e políticas são inventados; trocar pelos reais antes de ir ao ar.

## Experimentos (Three.js etc.)
Trabalhar na branch `experimento-3d` ou em `experimentos/`, sem mexer nos arquivos principais até
dar certo. Manter o site leve: nada de biblioteca pesada na página inicial sem medir o ganho.
