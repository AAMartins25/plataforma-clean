const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = __dirname;
const campanha = '/concursopinhais2026';
const campanhaSaoJorge = '/concursosjdoivai';
const courses = [
  ...['Alfa', 'Beta', 'Gama', 'Delta', 'Épsilon'].map((nome, i) => ({id: i + 1, nome, ativo: true, publicado: true, uf: ' pr ', orgao: ' Prefeitura   de Pinhais ', ano: 2026})),
  {id: 6, nome: 'Pinhais antigo', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS', ano: 2025},
  {id: 7, nome: 'Pinhais futuro', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS', ano: 2027},
  {id: 8, nome: 'Outro órgão', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE SÃO JORGE', ano: 2026},
  {id: 9, nome: 'Outro município', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS NOVA', ano: 2026},
  {id: 10, nome: 'Outro estado', ativo: true, publicado: true, uf: 'SP', orgao: 'PREFEITURA DE PINHAIS', ano: 2026},
  {id: 11, nome: 'Nacional', ativo: true, publicado: true, uf: 'NACIONAL', orgao: 'RECEITA', ano: 2026},
  {id: 12, nome: 'Inativo', ativo: false, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS', ano: 2026},
  {id: 13, nome: 'Não publicado', ativo: true, publicado: false, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS', ano: 2026},
  {id: 14, nome: 'Sem ano', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE PINHAIS', ano: null},
];
const server = http.createServer((req, res) => {
  let pathname = new URL(req.url, 'http://localhost').pathname;
  if ([campanha, campanha + '/', campanhaSaoJorge, campanhaSaoJorge + '/', '/'].includes(pathname)) pathname = '/index.html';
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', ({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml'})[path.extname(file)] || 'application/octet-stream');
  res.end(fs.readFileSync(file));
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_BIN, args:['--no-sandbox']});
  try {
    for (const width of [1366, 390, 320]) {
      const page = await browser.newPage({viewport:{width, height:900}, reducedMotion:'reduce'});
      let data = courses;
      const failures = [], errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 400) failures.push(r.url()); });
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        if (url.pathname === '/cursos-publicos') { await new Promise(r => setTimeout(r, 100)); return route.fulfill({json:data}); }
        return route.fulfill({json:[]});
      });
      const cards = page.locator('.curso-publico-card');
      const uf = name => page.locator('#filtro-ufs').getByRole('button',{name, exact:true});
      const orgao = name => page.locator('#filtro-orgaos').getByRole('button',{name, exact:true});
      const names = async () => cards.locator('.curso-publico-nome').allTextContents();
      for (const normal of ['/', '/index.html']) {
        await page.goto(origin + normal); await cards.first().waitFor();
        assert.equal(await uf('Todos').getAttribute('aria-pressed'), 'true');
        assert.equal(await cards.count(), 4);
      }
      for (const suffix of ['', '/']) {
        await page.goto(origin + campanha + suffix);
        assert.equal(await cards.count(), 0);
        await cards.first().waitFor();
        assert.equal(page.url(), origin + campanha + suffix);
        assert.equal(await uf('PR').getAttribute('aria-pressed'), 'true');
        assert.equal(await orgao('Prefeitura de Pinhais').getAttribute('aria-pressed'), 'true');
        assert.equal(await orgao('Todos').getAttribute('aria-pressed'), 'false');
        assert.equal(await orgao('PREFEITURA DE SÃO JORGE').count(), 1);
        const sorted = courses.slice(0,5).map(c => c.nome).sort((a,b) => a.localeCompare(b));
        assert.deepEqual(await names(), sorted.slice(0,4));
        assert.match(await cards.first().getAttribute('href'), /^curso-info\.html\?curso_id=/);
        assert.equal(new URL(await cards.first().getAttribute('href'), await page.evaluate(() => document.baseURI)).pathname, '/curso-info.html');
        assert.equal(await page.locator('.home-course-icon img').first().evaluate(e => e.complete && e.naturalWidth > 0), true);
        await cards.first().click();
        assert.equal(new URL(page.url()).pathname, '/curso-info.html');
        await page.goto(origin + campanha + suffix); await cards.first().waitFor();
        await page.getByRole('button',{name:'Mostrar mais',exact:true}).click();
        assert.deepEqual(await names(), sorted);
        await page.getByRole('button',{name:'Mostrar menos',exact:true}).click();
        assert.equal(await cards.count(),4);
        await page.locator('#buscaCurso').fill('Alfa'); assert.deepEqual(await names(), ['Alfa']);
        await page.locator('#buscaCurso').fill('');
        await page.reload(); await cards.first().waitFor(); assert.equal(await uf('PR').getAttribute('aria-pressed'),'true');
        assert.deepEqual(await names(), sorted.slice(0,4));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (process.env.CAMPANHA_ARTIFACTS) await page.screenshot({path:path.join(process.env.CAMPANHA_ARTIFACTS,`campanha-${width}${suffix ? '-barra' : ''}.png`),fullPage:true});
      }
      for (const [grupo, escolha, esperado] of [
        ['orgao','Todos','Pinhais antigo'], ['orgao','PREFEITURA DE SÃO JORGE','Outro órgão'],
        ['uf','SP','Outro estado'], ['uf','NACIONAL','Nacional'], ['uf','Todos','Pinhais antigo'],
      ]) {
        await page.goto(origin + campanha); await cards.first().waitFor();
        await (grupo === 'uf' ? uf(escolha) : orgao(escolha)).click();
        assert.equal(new URL(page.url()).pathname, '/');
        if (await page.getByRole('button',{name:'Mostrar mais',exact:true}).count()) await page.getByRole('button',{name:'Mostrar mais',exact:true}).click();
        assert.ok((await names()).includes(esperado), `${escolha}: ${await names()}`);
      }
      data = courses.filter(c => !(c.ativo && c.publicado && c.uf.trim().toUpperCase() === 'PR' && c.orgao.trim().replace(/\s+/g, ' ').toUpperCase() === 'PREFEITURA DE PINHAIS' && c.ano === 2026));
      await page.goto(origin + campanha); await page.locator('#filtro-ufs button').first().waitFor();
      assert.equal(await cards.count(), 0);
      assert.equal(await page.locator('#lista-cursos-publicos').innerText(), 'Nenhum curso encontrado.');
      assert.equal(await orgao('PREFEITURA DE PINHAIS').getAttribute('aria-pressed'), 'true');
      const saoJorge = [
        ...['MOTORISTA SÃO JORGE DO IVAÍ - PR 2026', 'PROFESSOR SÃO JORGE DO IVAÍ - PR 2026', 'Auxiliar', 'Educador', 'Zelador'].map((nome, i) => ({id: 20 + i, nome, ativo: true, publicado: true, uf: ' pr ', orgao: ' prefeitura  de são jorge do ivaí ', ano: 2026})),
        {id: 25, nome: 'São Jorge antigo', ativo: true, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE SÃO JORGE DO IVAÍ', ano: 2025},
        {id: 26, nome: 'São Jorge inativo', ativo: false, publicado: true, uf: 'PR', orgao: 'PREFEITURA DE SÃO JORGE DO IVAÍ', ano: 2026},
        {id: 27, nome: 'São Jorge não publicado', ativo: true, publicado: false, uf: 'PR', orgao: 'PREFEITURA DE SÃO JORGE DO IVAÍ', ano: 2026},
        {id: 28, nome: 'São Jorge outro estado', ativo: true, publicado: true, uf: 'SP', orgao: 'PREFEITURA DE SÃO JORGE DO IVAÍ', ano: 2026},
      ];
      data = [...courses, ...saoJorge];
      const esperadosSaoJorge = saoJorge.slice(0,5).map(c => c.nome).sort((a,b) => a.localeCompare(b));
      for (const suffix of ['', '/']) {
        await page.goto(origin + campanhaSaoJorge + suffix);
        assert.equal(await cards.count(), 0);
        await cards.first().waitFor();
        assert.equal(page.url(), origin + campanhaSaoJorge + suffix);
        assert.equal(await uf('PR').getAttribute('aria-pressed'), 'true');
        assert.equal(await orgao('prefeitura de são jorge do ivaí').getAttribute('aria-pressed'), 'true');
        assert.equal(await orgao('Todos').getAttribute('aria-pressed'), 'false');
        assert.deepEqual(await names(), esperadosSaoJorge.slice(0,4));
        assert.equal(await page.locator('.home-course-icon img').first().evaluate(e => e.complete && e.naturalWidth > 0), true);
        await cards.first().click(); assert.equal(new URL(page.url()).pathname, '/curso-info.html');
        await page.goto(origin + campanhaSaoJorge + suffix); await cards.first().waitFor();
        await page.getByRole('button',{name:'Mostrar mais',exact:true}).click();
        assert.deepEqual(await names(), esperadosSaoJorge);
        await page.getByRole('button',{name:'Mostrar menos',exact:true}).click(); assert.equal(await cards.count(), 4);
        await page.locator('#buscaCurso').fill('MOTORISTA'); assert.deepEqual(await names(), [saoJorge[0].nome]);
        await page.reload(); await cards.first().waitFor(); assert.deepEqual(await names(), esperadosSaoJorge.slice(0,4));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (process.env.CAMPANHA_ARTIFACTS) await page.screenshot({path:path.join(process.env.CAMPANHA_ARTIFACTS,`sao-jorge-${width}${suffix ? '-barra' : ''}.png`),fullPage:true});
      }
      for (const [grupo, escolha, esperado] of [
        ['orgao','Todos','São Jorge antigo'], ['orgao','Prefeitura de Pinhais','Pinhais antigo'],
        ['uf','SP','São Jorge outro estado'], ['uf','NACIONAL','Nacional'], ['uf','Todos','São Jorge antigo'],
      ]) {
        await page.goto(origin + campanhaSaoJorge); await cards.first().waitFor();
        await (grupo === 'uf' ? uf(escolha) : orgao(escolha)).click();
        assert.equal(new URL(page.url()).pathname, '/');
        if (await page.getByRole('button',{name:'Mostrar mais',exact:true}).count()) await page.getByRole('button',{name:'Mostrar mais',exact:true}).click();
        assert.ok((await names()).includes(esperado), `${escolha}: ${await names()}`);
      }
      data = [...courses, ...saoJorge.slice(0,2)];
      await page.goto(origin + campanhaSaoJorge); await cards.first().waitFor();
      assert.deepEqual(await names(), saoJorge.slice(0,2).map(c => c.nome).sort((a,b) => a.localeCompare(b)));
      assert.equal(await page.getByRole('button',{name:'Mostrar mais',exact:true}).count(), 0);
      data = courses;
      await page.goto(origin + campanhaSaoJorge); await page.locator('#filtro-ufs button').first().waitFor();
      assert.equal(await cards.count(), 0);
      assert.equal(await page.locator('#lista-cursos-publicos').innerText(), 'Nenhum curso encontrado.');
      assert.equal(await orgao('PREFEITURA DE SÃO JORGE DO IVAÍ').getAttribute('aria-pressed'), 'true');
      data = [];
      await page.goto(origin + campanhaSaoJorge); await page.locator('#filtro-ufs button').first().waitFor();
      assert.equal(await orgao('PREFEITURA DE SÃO JORGE DO IVAÍ').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#lista-cursos-publicos').innerText(), 'Nenhum curso encontrado.');
      data = [];
      await page.goto(origin + campanha); await page.locator('#filtro-ufs button').first().waitFor();
      assert.equal(await uf('PR').getAttribute('aria-pressed'), 'true');
      assert.equal(await orgao('PREFEITURA DE PINHAIS').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#lista-cursos-publicos').innerText(), 'Nenhum curso encontrado.');
      await orgao('Todos').click();
      assert.equal(new URL(page.url()).pathname, '/');
      assert.equal(await uf('Todos').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(errors, []); assert.deepEqual(failures, []);
      await page.close(); console.log(`${width}px: campanha, filtros, recursos e navegação OK`);
    }
    const response = await fetch(origin + '/curso-info.html'); assert.equal(response.status,200);
    assert.equal((await fetch(origin + '/rota-inexistente')).status,404);
    assert.equal((await fetch(origin + '/concursosaojorgedoivai2026')).status,404);
    assert.equal((await fetch(origin + '/concursosaojorgedoivai2026/')).status,404);
  } finally { await browser.close(); server.close(); }
})().catch(e => {console.error(e); process.exitCode=1;});
