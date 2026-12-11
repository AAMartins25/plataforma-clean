const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const root = __dirname;
const artifacts = process.env.HOME_FILTER_ARTIFACTS;
if (artifacts) fs.mkdirSync(artifacts, { recursive: true });
const courses = [
  {
    id: 1,
    nome: "Pedagogo Pinhais",
    ativo: true,
    publicado: true,
    uf: "PR",
    orgao: "PREFEITURA DE PINHAIS",
    ano: 2026,
    cargo: "Pedagogo",
  },
  {
    id: 2,
    nome: "Professor Pinhais",
    ativo: true,
    publicado: true,
    uf: "PR",
    orgao: "PREFEITURA DE PINHAIS",
    ano: 2026,
    cargo: "Professor",
  },
  {
    id: 3,
    nome: "Professor São Jorge",
    ativo: true,
    publicado: true,
    uf: "PR",
    orgao: "PREFEITURA DE SÃO JORGE DO IVAÍ",
    ano: 2026,
  },
  {
    id: 4,
    nome: "Auditor Nacional",
    ativo: true,
    publicado: true,
    uf: "NACIONAL",
    orgao: "RECEITA FEDERAL",
    ano: 2026,
  },
  {
    id: 5,
    nome: "Curso Amazonas",
    ativo: true,
    publicado: true,
    uf: "AM",
    orgao: "GOVERNO DO AMAZONAS",
    ano: 2026,
  },
];
const server = http.createServer((req, res) => {
  const file = path.resolve(
    root,
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (
    !file.startsWith(root + "/") ||
    !fs.existsSync(file) ||
    fs.statSync(file).isDirectory()
  )
    return res.writeHead(404).end();
  res.setHeader(
    "Content-Type",
    {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css",
      ".js": "application/javascript",
      ".svg": "image/svg+xml",
    }[path.extname(file)] || "application/octet-stream",
  );
  res.end(fs.readFileSync(file));
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_BIN,
    args: ["--no-sandbox"],
  });
  const assert = require("assert/strict");
  for (const width of [1366, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    let data = [
      ...courses,
      {
        id: 6,
        nome: "Legado",
        ativo: true,
        publicado: true,
        uf: null,
        orgao: null,
      },
      { id: 7, nome: "Inativo", ativo: false, uf: "SC", orgao: "INATIVO" },
      {
        id: 8,
        nome: "Professor Outro",
        ativo: true,
        publicado: true,
        uf: "PR",
        orgao: "  prefeitura   de pinhais  ",
      },
    ];
    await page.route("**/*", (r) =>
      new URL(r.request().url()).origin === origin
        ? r.continue()
        : r.fulfill({
            json:
              new URL(r.request().url()).pathname === "/cursos-publicos"
                ? data
                : [],
          }),
    );
    await page.goto(origin + "/index.html");
    await page.locator(".curso-publico-card").first().waitFor();
    const u = page.locator("#filtro-ufs button"),
      o = page.locator("#filtro-orgaos button"),
      cards = page.locator(".curso-publico-card");
    assert.deepEqual(await u.allTextContents(), [
      "Todos",
      "AM",
      "PR",
      "NACIONAL",
    ]);
    assert.equal(await page.locator("#filtro-orgaos").isHidden(), true);
    assert.equal(await cards.count(), 4);
    if (artifacts)
      await page.screenshot({
        path: path.join(artifacts, `depois-todos-${width}.png`),
        fullPage: true,
      });
    await u.getByText("PR", { exact: true }).click();
    assert.equal(await cards.count(), 4);
    assert.deepEqual(await o.allTextContents(), ["Todos", "PREFEITURA DE PINHAIS", "PREFEITURA DE SÃO JORGE DO IVAÍ"]);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('#filtro-orgaos button[aria-pressed="true"]').count(), 1);
    const estilos = await page.evaluate(() => {
      const uf = document.querySelector('#filtro-ufs button[aria-pressed="true"]');
      const orgao = document.querySelector('#filtro-orgaos button');
      const estilo = getComputedStyle(orgao);
      return {
        alturaUf: uf.getBoundingClientRect().height,
        alturaOrgao: orgao.getBoundingClientRect().height,
        icone: getComputedStyle(orgao, '::before').content,
        raio: estilo.borderRadius,
        fundo: estilo.backgroundColor,
        largura: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.ok(Math.abs(estilos.alturaUf - (width === 1366 ? 29.328125 : 32.359375)) < 0.1);
    assert.ok(Math.abs(estilos.alturaOrgao - (width === 1366 ? 23.328125 : 25.671875)) < 0.1);
    assert.equal(estilos.icone, "none");
    assert.equal(estilos.raio, "999px");
    assert.equal(estilos.fundo, "rgb(150, 190, 250)");
    assert.equal(estilos.largura, true);
    assert.equal(
      await u.getByText("PR", { exact: true }).getAttribute("aria-pressed"),
      "true",
    );
    if (artifacts)
      await page.screenshot({
        path: path.join(artifacts, `depois-pr-${width}.png`),
        fullPage: true,
      });
    await o.getByText("PREFEITURA DE PINHAIS", { exact: true }).click();
    assert.equal(await cards.count(), 3);
    assert.equal(await o.first().getAttribute("aria-pressed"), "false");
    assert.equal(await page.locator('#filtro-orgaos button[aria-pressed="true"]').count(), 1);
    if (artifacts)
      await page.screenshot({
        path: path.join(artifacts, `depois-pinhais-${width}.png`),
        fullPage: true,
      });
    await page.locator("#buscaCurso").fill("Pedagogo");
    assert.equal(await cards.count(), 1);
    await page.locator("#buscaCurso").fill("inexistente");
    assert.equal(await cards.count(), 0);
    assert.equal(
      await o
        .getByText("PREFEITURA DE PINHAIS", { exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    await o.first().focus();
    await page.keyboard.press("Space");
    assert.equal(await page.locator("#buscaCurso").inputValue(), "inexistente");
    assert.equal(await cards.count(), 0);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    await page.locator("#buscaCurso").fill("");
    assert.equal(await cards.count(), 4);
    await o.getByText("PREFEITURA DE PINHAIS", { exact: true }).click();
    await o.getByText("PREFEITURA DE SÃO JORGE DO IVAÍ").click();
    assert.equal(await cards.count(), 1);
    await o.getByText("PREFEITURA DE SÃO JORGE DO IVAÍ").click();
    assert.equal(await cards.count(), 4);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    await o.getByText("PREFEITURA DE PINHAIS", { exact: true }).click();
    await u.getByText("AM", { exact: true }).click();
    assert.deepEqual(await o.allTextContents(), ["Todos", "GOVERNO DO AMAZONAS"]);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    assert.equal(await cards.count(), 1);
    await u.getByText("NACIONAL").click();
    assert.equal(await cards.count(), 1);
    assert.deepEqual(await o.allTextContents(), ["Todos", "RECEITA FEDERAL"]);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    if (artifacts)
      await page.screenshot({
        path: path.join(artifacts, `depois-nacional-${width}.png`),
        fullPage: true,
      });
    await page.locator("#buscaCurso").fill("Pedagogo");
    await u.getByText("Todos").click();
    assert.equal(await cards.count(), 1);
    assert.equal(await page.locator("#buscaCurso").inputValue(), "Pedagogo");
    assert.equal(await page.locator("#filtro-orgaos").isHidden(), true);
    await page.locator("#buscaCurso").fill("");
    const verificarAlinhamento = async (nome) => {
      const botao = await page.getByRole("button", { name: nome, exact: true }).boundingBox();
      const cartao = await cards.first().boundingBox();
      assert.ok(Math.abs(botao.x + botao.width - cartao.x - cartao.width) < 1);
    };
    const clicarBotao = async (nome) => {
      const botao = page.getByRole("button", { name: nome, exact: true });
      if (width >= 1024) return botao.click();
      await botao.scrollIntoViewIfNeeded();
      const area = await botao.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const ultimo = document.querySelector(".curso-publico-card:last-child").getBoundingClientRect();
        const pseudo = getComputedStyle(el, "::after");
        const estilo = getComputedStyle(el);
        const acima = -parseFloat(pseudo.top) - parseFloat(estilo.borderTopWidth);
        const abaixo = -parseFloat(pseudo.bottom) - parseFloat(estilo.borderBottomWidth);
        const busca = document.querySelector("#buscaCurso").getBoundingClientRect();
        const x = r.left + r.width / 2;
        const yAcima = r.top - acima + 1, yAbaixo = r.bottom + abaixo - 1;
        return { x, yAcima, yAbaixo, altura: r.height + acima + abaixo,
          distanciaCartao: r.top - acima - ultimo.bottom, distanciaBusca: busca.top - r.bottom - abaixo,
          alvoAcima: document.elementFromPoint(x, yAcima)?.closest("button") === el,
          alvoAbaixo: document.elementFromPoint(x, yAbaixo)?.closest("button") === el };
      });
      assert.ok(area.altura >= 44);
      assert.ok(area.distanciaCartao >= 0 && area.distanciaBusca >= 0);
      assert.ok(area.alvoAcima && area.alvoAbaixo);
      await page.mouse.click(area.x, nome === "Mostrar mais" ? area.yAcima : area.yAbaixo);
    };
    await verificarAlinhamento("Mostrar mais");
    await clicarBotao("Mostrar mais");
    assert.equal(await cards.count(), 7);
    await verificarAlinhamento("Mostrar menos");
    if (artifacts) await page.screenshot({ path: path.join(artifacts, `expandido-${width}.png`), fullPage: true });
    await clicarBotao("Mostrar menos");
    assert.equal(await cards.count(), 4);
    await page.getByRole("button", { name: "Mostrar mais", exact: true }).click();
    assert.deepEqual(
      await cards.locator(".curso-publico-nome").allTextContents(),
      data
        .filter((c) => c.ativo)
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .map((c) => c.nome),
    );
    assert.equal(
      await cards.first().getAttribute("href"),
      `curso-info.html?curso_id=4&curso_nome=${encodeURIComponent("Auditor Nacional")}`,
    );
    await u.getByText("PR", { exact: true }).focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await u.getByText("PR", { exact: true }).getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.evaluate(() => {
      cursosPublicosCache = [
        { id: 20, nome: "Único", ativo: true, uf: "SC", orgao: "ÓRGÃO" },
      ];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    assert.deepEqual(await u.allTextContents(), ["Todos", "SC"]);
    assert.equal(await page.locator("#filtro-orgaos").isHidden(), true);
    await u.getByText("SC").click();
    assert.equal(await o.count(), 2);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    await o.nth(1).focus();
    await page.keyboard.press("Enter");
    assert.equal(await o.nth(1).getAttribute("aria-pressed"), "true");
    await page.evaluate(() => {
      cursosPublicosCache = [
        { id: 21, nome: "Outro", ativo: true, uf: "SC", orgao: "OUTRO" },
      ];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    assert.equal(await u.getByText("SC").getAttribute("aria-pressed"), "true");
    assert.equal(await cards.count(), 1);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    assert.equal(await o.nth(1).getAttribute("aria-pressed"), "false");
    assert.equal(await page.locator('#filtro-orgaos button[aria-pressed="true"]').count(), 1);
    await page.evaluate(() => {
      cursosPublicosCache = [];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    assert.deepEqual(await u.allTextContents(), ["Todos"]);
    assert.equal(await cards.count(), 0);
    assert.equal(await page.locator("#filtro-orgaos").isHidden(), true);
    // Um órgão cadastrado como "Todos" continua distinto da opção funcional.
    await page.evaluate(() => {
      cursosPublicosCache = [
        { id: 22, nome: "Curso A", ativo: true, uf: "AM", orgao: "Todos" },
        { id: 23, nome: "Curso B", ativo: true, uf: "AM", orgao: null },
      ];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    await u.getByText("AM", { exact: true }).click();
    assert.deepEqual(await o.allTextContents(), ["Todos", "Todos"]);
    assert.equal(await cards.count(), 2);
    await o.nth(1).focus();
    await page.keyboard.press("Enter");
    assert.equal(await cards.count(), 1);
    assert.equal(await o.nth(1).getAttribute("aria-pressed"), "true");
    assert.equal(await o.nth(1).evaluate(el => el === document.activeElement), true);
    await o.first().click();
    assert.equal(await cards.count(), 2);
    assert.equal(await o.first().getAttribute("aria-pressed"), "true");
    const nomeExtenso =
      "Curso  de Educação — Professor & Gestão <2026>: conhecimentos específicos para a administração pública municipal";
    await page.evaluate((nome) => {
      cursosPublicosCache = [
        {
          id: 30,
          nome,
          ativo: true,
          uf: "PR",
          orgao: "Órgão",
          ano: 2026,
          cargo: "Texto diferente",
        },
        { id: 31, nome: "Nome curto", ativo: true },
      ];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    }, nomeExtenso);
    const extenso = cards.filter({
      has: page.locator(".curso-publico-nome", {
        hasText: "conhecimentos específicos",
      }),
    });
    assert.equal(
      await extenso.locator(".curso-publico-nome").textContent(),
      nomeExtenso,
    );
    assert.equal(await extenso.locator(".home-course-meta").count(), 0);
    assert.equal(
      await extenso.locator(".home-course-icon img").getAttribute("src"),
      "assets/book-check-course.svg?v=3",
    );
    assert.equal(await extenso.locator(".home-course-content img").count(), 0);
    const dimensoes = await extenso.evaluate((card) => {
      const nome = card.querySelector(".curso-publico-nome");
      const icone = card.querySelector(".home-course-icon");
      const range = document.createRange();
      range.selectNodeContents(nome);
      const texto = nome.getBoundingClientRect();
      const livro = icone.getBoundingClientRect();
      const estilo = getComputedStyle(nome);
      return {
        linhas: range.getClientRects().length,
        centro: Math.abs(
          texto.top + texto.height / 2 - livro.top - livro.height / 2,
        ),
        textoCabe: nome.scrollWidth <= nome.clientWidth,
        espacos: estilo.whiteSpace,
        transbordou: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert.equal(dimensoes.espacos, "pre-wrap");
    assert.equal(dimensoes.textoCabe, true);
    assert.equal(dimensoes.transbordou, false);
    assert.ok(dimensoes.centro < 1);
    if (width <= 390) assert.ok(dimensoes.linhas > 1);
    const curto = cards.filter({
      has: page.locator(".curso-publico-nome", { hasText: "Nome curto" }),
    });
    assert.equal(
      await curto.locator(".curso-publico-nome").evaluate((nome) => {
        const range = document.createRange();
        range.selectNodeContents(nome);
        return range.getClientRects().length;
      }),
      1,
    );
    if (artifacts)
      await page.screenshot({
        path: path.join(artifacts, `nomes-${width}.png`),
        fullPage: true,
      });
    await page.close();
  }
  await browser.close();
  server.close();
  console.log("Filtros, pesquisa, atualização, teclado e responsividade: OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
