const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = __dirname;
const html = fs.readFileSync(path.join(root,'admin/criar-curso-completo.html'),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<link\b[^>]*>/gi, '');
const scripts = ['js/vendor/markdown-it-15.0.3.min.js','js/vendor/dompurify-3.4.17.min.js','js/vendor/katex/katex.min.js','js/teoria-matematica.js','js/editor-teoria-matematica.js','js/teoria-imagens.js','js/editor-teoria-imagens.js','js/editor-teoria-markdown.js','js/editor-teoria.js'];
function zipFile(name, content) {
 const n=Buffer.from(name), d=Buffer.from(content); let crc=0xffffffff;
 for(const b of d){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^(-(crc&1)&0xedb88320);} crc=(crc^0xffffffff)>>>0;
 const local=Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20,4); local.writeUInt32LE(crc,14); local.writeUInt32LE(d.length,18); local.writeUInt32LE(d.length,22); local.writeUInt16LE(n.length,26);
 const central=Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20,4); central.writeUInt16LE(20,6); central.writeUInt32LE(crc,16); central.writeUInt32LE(d.length,20); central.writeUInt32LE(d.length,24); central.writeUInt16LE(n.length,28);
 const end=Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1,8); end.writeUInt16LE(1,10); end.writeUInt32LE(central.length+n.length,12); end.writeUInt32LE(local.length+n.length+d.length,16);
 return Buffer.concat([local,n,d,central,n,end]);
}
const original = JSON.parse(fs.readFileSync(path.join(root,'../docs/importacao-baterias/exemplo.json')));
(async () => { let browser;
 try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
  for (const width of [320,768,1366]) {
   const page = await browser.newPage({viewport:{width,height:900}});
   const errors=[]; page.on('pageerror',e=>errors.push(e.message));
   await page.setContent(html);
   for (const css of ['style.css','admin-responsivo.css','admin-shell.css','gestao-cursos.css','admin-cabecalho-padrao.css']) await page.addStyleTag({path:path.join(root,'css',css)});
   await page.addScriptTag({path:process.env.CKEDITOR_TEST_JS});
   for (const script of scripts) await page.addScriptTag({path:path.join(root,script)});
   await page.evaluate((doc)=>{
    window.RESUMAO_CKEDITOR_LICENSE_KEY='GPL';
    window.apiGetAuth=async()=>[]; window.apiPostAuth=async()=>({}); window.apiPutAuth=async()=>({}); window.apiDeleteAuth=async()=>({});
    window.GestaoCursos={carregar:async()=>{},encerrarEdicao:()=>{}};
    window.DescricaoPublicaEditor={}; window.originalTeste=doc;
    window.TeoriaImagens.api=async (url,form)=>{
     if(url.endsWith('/preparar')) return {original:window.originalTeste,imagens:{'imagens/a.png':'12345678-1234-4234-8234-123456789abc'}};
     if(window.falhar) throw Error('Erro simulado no servidor');
     window.enviado=JSON.parse(await form.get('convertido').text()); return {id:2,titulo:'Questões II',ordem:2};
    };
   }, original);
   await page.addScriptTag({path:path.join(root,'js/admin-criar-curso-completo.js')});
   await page.evaluate(async()=>{document.getElementById('boxConteudo').style.display='block'; document.getElementById('areaAulas').style.display='block'; await window.abrirQuestoesAula(1,'Aula'); let el=document.getElementById('areaConteudoAula'); while(el){ if(getComputedStyle(el).display==='none') el.style.display='block'; el=el.parentElement; }});
   assert.equal(await page.getByText('Importar bateria de questões', {exact:true}).isVisible(), true);
   const input=page.locator('#boxConteudoAula input[type=file]');
   await input.setInputFiles({name:'bateria.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))});
   await page.waitForFunction(()=>document.querySelector('#statusImportacaoBateria')?.textContent.includes('importada com sucesso'),null,{timeout:30000});
   assert.match(await page.locator('#statusImportacaoBateria').textContent(),/Questões II/);
   assert.equal(await page.evaluate(()=>window.enviado.questoes.length),10);
   await page.evaluate(()=>{window.originalTeste.questoes[0].enunciado_markdown='Texto ![figura](imagens/a.png)';});
   await input.setInputFiles({name:'bateria.zip',mimeType:'application/zip',buffer:zipFile('bateria.json',JSON.stringify(original))});
   await page.waitForFunction(()=>document.querySelector('#statusImportacaoBateria')?.textContent.includes('importada com sucesso'),null,{timeout:30000});
   assert.match(await page.evaluate(()=>window.enviado.questoes[0].enunciado_markdown),/midias\/imagens/);
   await input.setInputFiles({name:'invalido.json',mimeType:'application/json',buffer:Buffer.from('{')});
   await page.waitForFunction(()=>document.querySelector('#statusImportacaoBateria')?.textContent.includes('Falha ao importar'),null,{timeout:30000});
   await page.evaluate(()=>{window.falhar=true;});
   await input.setInputFiles({name:'bateria.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))});
   await page.waitForFunction(()=>document.querySelector('#statusImportacaoBateria')?.textContent.includes('Erro simulado no servidor'),null,{timeout:30000});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}px: JSON, ZIP, sucesso, erro e largura`);
   await page.close();
  }
 } finally {if(browser) await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
