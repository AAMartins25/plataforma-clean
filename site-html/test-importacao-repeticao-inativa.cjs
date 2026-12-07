const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const listeners = {};
const armazenamento = new Map();
const status = {textContent:'', style:{}};
const file = {name:'curso.json', size:10, arrayBuffer:async () => new TextEncoder().encode(JSON.stringify({curso:{descricao_publica_markdown:'Descrição'},disciplinas:[]})).buffer};
const arquivo = {files:[file], addEventListener:()=>{}};
const botao = {addEventListener:(event,fn)=>{listeners[event]=fn;}, setAttribute:()=>{}, removeAttribute:()=>{}};
const elementos = {arquivoImportacao:arquivo, importarCurso:botao, statusImportacao:status};
const editor = {data:{parse:x=>x,stringify:x=>x},destroy:async()=>{}};
const respostas = [{curso_id:60,repetida:true,curso_inativo:true},{curso_id:61,repetida:false}];
const chaves=[]; let eventos=0; let uuids=0;
const context = {console, TextEncoder, TextDecoder, Uint8Array, structuredClone, setTimeout, Blob,
  crypto:{subtle:{digest:async()=>new Uint8Array([7]).buffer},randomUUID:()=>`chave-${++uuids}`},
  localStorage:{getItem:k=>armazenamento.get(k),setItem:(k,v)=>armazenamento.set(k,v)},
  document:{getElementById:id=>elementos[id],body:{appendChild:()=>{}},createElement:tag=>({style:{},setAttribute:()=>{},appendChild:()=>{},remove:()=>{},parentElement:{remove:()=>{}},content:{querySelectorAll:()=>[]}})},
  TeoriaEditor:{iniciar:async()=>editor,destruir:async()=>{}},
  TeoriaMarkdown:{converter:()=>({html:'<p>Descrição</p>',avisos:[],referencias:[]})},
  CustomEvent:function(name,opts){this.detail=opts.detail;},
};
context.window = {CKEDITOR:{ClassicEditor:{create:async()=>editor}},confirm:()=>true,
  apiPostAuth:async (url,body)=>{if(url.endsWith('/validar')) return {}; chaves.push(body.chave);return respostas.shift();},
  dispatchEvent:()=>eventos++};
vm.runInNewContext(fs.readFileSync(__dirname+'/js/admin-importar-curso.js','utf8'),context);
(async()=>{
  await listeners.click();
  assert.match(status.textContent,/inativo/); assert.match(status.textContent,/nova operação/);
  assert.equal(eventos,0); assert.equal(chaves.length,1);
  await listeners.click();
  assert.equal(chaves.length,2); assert.notEqual(chaves[0],chaves[1]);
  assert.match(status.textContent,/61 importado com sucesso/); assert.equal(eventos,1);
  console.log('Importação inativa: confirmação, nova chave e nova operação: OK');
})().catch(e=>{console.error(e); process.exitCode=1;});
