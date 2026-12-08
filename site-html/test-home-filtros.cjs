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
  for (const width of [1366, 390]) {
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
    assert.equal(await o.count(), 2);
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
    await page.locator("#buscaCurso").fill("");
    await o.getByText("PREFEITURA DE SÃO JORGE DO IVAÍ").click();
    assert.equal(await cards.count(), 1);
    await o.getByText("PREFEITURA DE SÃO JORGE DO IVAÍ").click();
    assert.equal(await cards.count(), 4);
    await u.getByText("NACIONAL").click();
    assert.equal(await cards.count(), 1);
    assert.deepEqual(await o.allTextContents(), ["RECEITA FEDERAL"]);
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
    await page.getByRole("button", { name: "Mais cursos" }).click();
    assert.equal(await cards.count(), 7);
    assert.deepEqual(
      await cards.locator(".curso-publico-nome").allTextContents(),
      data
        .filter((c) => c.ativo)
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .map((c) => c.cargo || c.nome),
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
    assert.equal(await o.count(), 1);
    await o.first().click();
    await page.evaluate(() => {
      cursosPublicosCache = [
        { id: 21, nome: "Outro", ativo: true, uf: "SC", orgao: "OUTRO" },
      ];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    assert.equal(await u.getByText("SC").getAttribute("aria-pressed"), "true");
    assert.equal(await cards.count(), 1);
    assert.equal(await o.first().getAttribute("aria-pressed"), "false");
    await page.evaluate(() => {
      cursosPublicosCache = [];
      renderizarFiltrosCursosPublicos();
      renderizarCursosPublicos();
    });
    assert.deepEqual(await u.allTextContents(), ["Todos"]);
    assert.equal(await cards.count(), 0);
    assert.equal(await page.locator("#filtro-orgaos").isHidden(), true);
    await page.close();
  }
  await browser.close();
  server.close();
  console.log("Filtros, pesquisa, atualização, teclado e responsividade: OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
