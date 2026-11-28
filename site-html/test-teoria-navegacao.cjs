// Navegação real em Chromium com materiais e imagens locais; nenhuma API de produção.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = __dirname;
const fonte = fs.readFileSync(path.join(root, 'teoria.html'), 'utf8');
const funcoes = fonte.slice(fonte.indexOf('    function limparTextoTeoria('), fonte.indexOf('    async function abrirSecaoTeoria('));
let pagina = fonte.slice(0, fonte.indexOf('  <script src="js/vendor/katex'))
  .replace(/<script[^>]*src=[^>]+><\/script>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '');
pagina += ['js/vendor/katex/katex.min.js', 'js/teoria-matematica.js', 'js/teoria-imagens.js', 'js/teoria-tabelas.js'].map(s=>`<script src="/${s}"></script>`).join('') + `<script>
const API_BASE=location.origin; localStorage.setItem('access_token','teste');
let paginasTeoria=[],paginaTeoriaAtual=0,aulaAtualId=1;
function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
function contextoAcessoQuery(){return '';}
${funcoes}
window.mostrar=lista=>{paginasTeoria=construirPaginasTeoria(lista);paginaTeoriaAtual=0;renderizarPaginaTeoria();return paginasTeoria.length;};
window.estado=()=>({atual:paginaTeoriaAtual,total:paginasTeoria.length,paginas:paginasTeoria.map(p=>p.conteudo)});
</script></body></html>`;
const id='12345678-1234-4123-8123-123456789abc', src=`/midias/imagens/${id}`;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP04AAAAASUVORK5CYII=','base64');
const requests=[];
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://local'); requests.push([req.method,u.pathname]);
  if(u.pathname==='/') {res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(pagina);}
  if(u.pathname==='/aulas/1/imagens/assinaturas') {res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({imagens:[{src,url:'/teste.png'}]}));}
  if(u.pathname==='/teste.png'){res.setHeader('Content-Type','image/png');return res.end(png);}
  const file=path.resolve(root,'.'+u.pathname);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory())return res.writeHead(404).end();
  res.setHeader('Content-Type',({'.css':'text/css','.js':'text/javascript','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
 for(const width of [320,390,768,1366]){
  const page=await browser.newPage({viewport:{width,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await page.goto(origin);
  for(const total of [1,2,4]){
   const materials=Array.from({length:total},(_,i)=>({conteudo_formato:'html_v1',conteudo:`<p><strong>Página ${i+1}</strong> <em>itálico</em> <u>sublinhado</u> ${'Conteúdo longo. '.repeat(100)}</p>${i===0?`<img src="${src}" alt="Imagem de teste"><table><tr><td>tabela</td></tr></table><p><span class="ro-math-inline">x^2</span></p>`:''}`}));
   assert.equal(await page.evaluate(m=>mostrar(m),materials),total);
   const original=await page.evaluate(()=>estado().paginas);
   for(let i=0;i<total;i++){
    assert.equal(await page.locator('#paginacao_teoria').innerText(),`${i+1}/${total}`);
    assert.equal(await page.getByRole('button',{name:'Página anterior'}).count(),i>0?1:0);
    assert.equal(await page.getByRole('button',{name:'Próxima página'}).count(),i<total-1?1:0);
    await page.locator('.teoria-texto-conteudo').waitFor({state:'visible'});
    assert.match(await page.locator('.teoria-texto-conteudo strong').first().innerText(),new RegExp(`Página ${i+1}`));
    assert.equal(await page.locator('.teoria-texto-conteudo em').count(),1);assert.equal(await page.locator('.teoria-texto-conteudo u').count(),1);
    if(i===0){assert.equal(await page.locator('.teoria-texto-conteudo table').count(),1);assert.equal(await page.locator('.katex').count(),1);await page.waitForFunction(()=>document.querySelector('.teoria-texto-conteudo img')?.naturalWidth>0);}
    if(i>0&&i<total-1){const a=await page.getByRole('button',{name:'Página anterior'}).boundingBox(),b=await page.getByRole('button',{name:'Próxima página'}).boundingBox(),card=await page.locator('#detalhes_aula > .card').boundingBox();assert.ok(a.x+a.width<=b.x&&Math.abs(a.y-b.y)<1&&Math.abs(b.x+b.width-card.x-card.width)<1);}
    if(i<total-1){await page.getByRole('button',{name:'Próxima página'}).click();await page.waitForFunction(()=>Math.abs(scrollY-Math.min(Math.max(0,scrollY+document.querySelector('#detalhes_aula').getBoundingClientRect().top),document.documentElement.scrollHeight-innerHeight))<3, null, {timeout:4000}).catch(async e=>{console.log(await page.evaluate(()=>({scrollY,top:document.querySelector('#detalhes_aula').getBoundingClientRect().top,height:document.documentElement.scrollHeight,innerHeight})));throw e;});}
   }
   for(let i=total-2;i>=0;i--){await page.getByRole('button',{name:'Página anterior'}).click();assert.equal(await page.locator('#paginacao_teoria').innerText(),`${i+1}/${total}`);await page.waitForFunction(()=>Math.abs(scrollY-Math.min(Math.max(0,scrollY+document.querySelector('#detalhes_aula').getBoundingClientRect().top),document.documentElement.scrollHeight-innerHeight))<3, null, {timeout:4000}).catch(async e=>{console.log(await page.evaluate(()=>({scrollY,top:document.querySelector('#detalhes_aula').getBoundingClientRect().top,height:document.documentElement.scrollHeight,innerHeight})));throw e;});}
   assert.deepEqual(await page.evaluate(()=>estado().paginas),original);
   await page.waitForFunction(()=>document.querySelector('.teoria-texto-conteudo img')?.naturalWidth>0);
   assert.equal(await page.locator('.teoria-texto-conteudo table').count(),1);
   assert.equal(await page.locator('.katex').count(),1);
  }
  assert.equal(await page.evaluate(()=>mostrar([{conteudo_formato:'texto_puro',conteudo:'Primeira '+ 'a'.repeat(2600)+'\n\nSegunda '+ 'b'.repeat(2600)}])),2);
  await page.getByRole('button',{name:'Próxima página'}).click();assert.match(await page.locator('.teoria-paragrafo').innerText(),/^Segunda/);
  await page.getByRole('button',{name:'Página anterior'}).click();assert.match(await page.locator('.teoria-paragrafo').innerText(),/^Primeira/);
  assert.deepEqual(errors,[]);await page.close();console.log(`${width}px: páginas única, dupla e múltiplas, avanço e retorno OK`);
 }
 assert.equal(requests.some(([method,url])=>method!=='GET'&&!url.includes('/imagens/assinaturas')),false,'navegação não altera progresso');
 }finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
