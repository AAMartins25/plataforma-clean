// API inteiramente simulada; não acessa produção nem copia disciplinas reais.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = __dirname;
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + new URL(req.url, 'http://local').pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html');
  res.end(fs.readFileSync(file));
});
(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.cursos = [{id:1,nome:'Origem',ativo:true}, ...Array.from({length:300}, (_,i)=>({id:i+2,nome:`Curso ${i+1} com nome comprido para verificar a apresentação completa`,ativo:true})), {id:500,nome:'RESUMÃO RECENSEADOR IBGE 2026',ativo:true}, {id:501,nome:'Inativo',ativo:false}, {id:502,nome:'<img src=x onerror=window.injetado=true>',ativo:true}];
      window.calls=[]; window.alertas=[]; window.aceitar=true; window.espera=null; window.pendente=null; window.falhar=false;
      window.alert=m=>alertas.push(m); window.confirm=()=>aceitar; window.requireAdmin=async()=>true;
      const api=async(method,url,data)=>{
        calls.push({method,url,data});
        if (url==='/cursos' && espera==='lista') await new Promise(resolve=>pendente=resolve);
        if (url==='/cursos' && falhar==='lista') throw Error('Falha na lista');
        if (url==='/cursos' || url==='/admin/cursos') return structuredClone(cursos);
        if (url.endsWith('/config-publica')) return {publicado:false,descricao_publica:'',tempos_acesso:[]};
        if (url.endsWith('/disciplinas-proprias')) return [{id:26,nome:'Direitos Humanos'}];
        if (url==='/admin/disciplinas/26/copiar') {
          if (espera==='copiar') await new Promise(resolve=>pendente=resolve);
          if (falhar==='copiar') throw Error('POST -> 409\n{"detail":"Estrutura incompatível."}');
          return {nova_disciplina_nome:'Direitos Humanos',curso_destino_nome:'RESUMÃO RECENSEADOR IBGE 2026'};
        }
        return [];
      };
      window.apiGetAuth=url=>api('GET',url); window.apiPostAuth=(url,data)=>api('POST',url,data); window.apiPutAuth=(url,data)=>api('PUT',url,data); window.apiDeleteAuth=url=>api('DELETE',url);
      window.DescricaoPublicaEditor={carregar:async()=>{},bloquear(){},limpar(){},obter:()=>''};
    });
    await page.route('**/*', route=>{
      const u=new URL(route.request().url());
      if (u.origin!==origin) return route.abort();
      if (/\/(app|admin|sessao|admin-acesso|editor-descricao-publica)\.js$/.test(u.pathname)) return route.fulfill({contentType:'text/javascript',body:''});
      return route.continue();
    });
    await page.goto(origin+'/admin/criar-curso-completo.html');
    await page.waitForFunction(()=>document.getElementById('cursoExistenteSelect').options.length>1);
    await page.selectOption('#cursoExistenteSelect','1'); await page.click('#btnUsarCursoExistente');
    await page.waitForFunction(()=>document.querySelector('#listaDisciplinasCurso')?.textContent.includes('Direitos Humanos'));
    const abrir=()=>page.getByRole('button',{name:'Copiar disciplina',exact:true}).first().click();
    for (const width of [320,390,768,1366]) {
      await page.setViewportSize({width,height:800}); await abrir();
      await page.waitForSelector('#dialogCopiarDisciplina[open]');
      assert.equal(await page.locator('#listaDestinoDisciplina input').count(),302);
      assert.equal(await page.locator('#listaDestinoDisciplina img').count(),0);
      assert.equal(await page.evaluate(()=>window.injetado),undefined);
      assert.equal(await page.locator('#confirmarCopiaDisciplina').isDisabled(),true);
      await page.fill('#pesquisaDestinoDisciplina','resumao ibge');
      assert.equal(await page.locator('#listaDestinoDisciplina input').count(),1);
      assert.equal(await page.locator('#listaDestinoDisciplina label').innerText(),'RESUMÃO RECENSEADOR IBGE 2026');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.locator('#dialogCopiarDisciplina').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
      await page.fill('#pesquisaDestinoDisciplina','sem correspondência');
      assert.match(await page.locator('#resultadoDestinoDisciplina').innerText(),/Nenhum curso/);
      await page.fill('#pesquisaDestinoDisciplina','resumao');
      await page.locator('#listaDestinoDisciplina input').check();
      await page.evaluate(()=>window.aceitar=false); await page.click('#confirmarCopiaDisciplina');
      assert.equal(await page.evaluate(()=>calls.filter(c=>c.method==='POST').length),0);
      await page.click('#cancelarCopiaDisciplina'); assert.equal(await page.locator('#dialogCopiarDisciplina').isVisible(),false);
    }
    await abrir(); await page.fill('#pesquisaDestinoDisciplina','resumao'); await page.locator('#listaDestinoDisciplina input').check();
    await page.evaluate(()=>{window.aceitar=true;window.falhar='copiar'}); await page.click('#confirmarCopiaDisciplina');
    await page.waitForFunction(()=>document.querySelector('#mensagemCopiaDisciplina').textContent.includes('Estrutura incompatível'));
    await page.evaluate(()=>{window.falhar=false;window.espera='copiar'}); await page.click('#confirmarCopiaDisciplina');
    await page.waitForFunction(()=>!!window.pendente); assert.equal(await page.locator('#confirmarCopiaDisciplina').isDisabled(),true);
    await page.evaluate(()=>{window.espera=null;window.pendente();window.pendente=null}); await page.waitForSelector('#dialogCopiarDisciplina[open]',{state:'detached'});
    const posts=await page.evaluate(()=>calls.filter(c=>c.method==='POST'));
    assert.deepEqual(posts.map(c=>[c.url,c.data]),[['/admin/disciplinas/26/copiar',{curso_destino_id:500}],['/admin/disciplinas/26/copiar',{curso_destino_id:500}]]);
    assert.match((await page.evaluate(()=>alertas)).at(-1),/Disciplina copiada com sucesso/);
    // Trocar o curso durante uma listagem pendente não pode abrir o diálogo antigo.
    await page.evaluate(()=>{window.espera='lista'}); await abrir(); await page.waitForFunction(()=>!!window.pendente);
    await page.selectOption('#cursoExistenteSelect','2'); await page.click('#btnUsarCursoExistente');
    await page.evaluate(()=>{window.espera=null;window.pendente();window.pendente=null}); await page.waitForTimeout(100);
    assert.equal(await page.locator('#dialogCopiarDisciplina').isVisible(),false);
    assert.deepEqual(errors, []);
    console.log('OK: 302 destinos simulados, pesquisa, responsividade, confirmação, erros e contexto; nenhuma API de produção.');
  } finally { await browser?.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
