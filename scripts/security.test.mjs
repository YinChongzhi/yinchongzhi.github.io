// Offline release checks for the static Pages tree. No dependencies or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const locales = ['', 'ar/', 'en/', 'ja/', 'ko/', 'zh-hans/', 'zh-hant/'];
const atlas = read('japan-travel/index.html');
const hashes = text => "'sha256-"+createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('base64')+"'";

test('all published pages set a restrictive policy before their first script', () => {
  for (const dir of [...locales, ...locales.map(l=>'tpht/'+l), 'impossible-station/', 'japan-travel/']) {
    const html = read(dir+'index.html');
    const meta = html.match(/<meta (?:id="atlasPolicy" )?http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(meta && meta.index < html.indexOf('<script'), dir);
    const rules = meta[1].split('; ');
    for (const name of ['default-src','base-uri','object-src','form-action','frame-src','script-src-attr']) {
      assert.ok(rules.includes(name+" 'none'"), dir+name);
    }
    assert.doesNotMatch(meta[1], /unsafe-inline|unsafe-eval|\*/);
    assert.ok(html.includes('<meta name="referrer"'), dir);
    if (dir !== 'japan-travel/') {
      assert.ok(rules.includes("script-src 'self'"));
      assert.ok(rules.includes("style-src 'self'"));
      assert.ok(rules.includes("connect-src 'self'"));
    }
  }
});

test('the published atlas is empty of personal state and has matching hashes', () => {
  assert.equal(atlas.match(/id="embeddedState">([^<]*)<\/script>/)[1], '{}');
  const policy = atlas.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1].split('; ');
  const scripts = [...atlas.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([,attrs])=>!attrs.includes('type="application/json"'));
  assert.equal(scripts.length, 3);
  assert.ok(policy.includes('script-src '+scripts.map(m=>hashes(m[2])).join(' ')));
  assert.ok(policy.includes('style-src '+hashes(atlas.match(/<style id="atlasStyle">([\s\S]*?)<\/style>/)[1])));
  for (const rule of ["worker-src 'none'", "style-src-attr 'none'", "img-src data: https://tile.openstreetmap.org",
    "connect-src 'self' https://get.geojs.io/v1/ip/geo.json"]) assert.ok(policy.includes(rule),rule);
  assert.equal((atlas.match(/http-equiv="Content-Security-Policy"/g)||[]).length,1);
  assert.ok(atlas.includes("if(autoIpEnabled)detectIPOrigin()"));
  assert.ok(atlas.includes("localStorage.getItem(IP_PREFERENCE)==='on'"));
  assert.ok(atlas.includes("$('detectOrigin').addEventListener('click',()=>detectIPOrigin(true))"));
});

// Exercise the shipped functions, not copies, with in-memory storage and UI stubs.
function fixture() {
  const slice = (a,b) => {
    const i=atlas.indexOf(a), j=atlas.indexOf(b,i+1);
    assert.ok(i>=0 && j>i, 'Missing atlas code: '+a);
    return atlas.slice(i,j);
  };
  const saved = [], prompts = [];
  const dialog = {open:false, dataset:{}, showModal(){this.open=true;},close(){this.open=false;}};
  const controls = {importDialog:dialog,importError:{},importFile:{},saveStatus:{}};
  const context = {
    state: {ratings:{example:{interest:3}},legacy:{version:1,scores:{A:4}}},
    saved, prompts, allow:false, storageOK:true, lockedRecord:null, STORAGE:'test',
    atlasTopLevel:true,protectSavedCopy:false,pendingImport:null,importEpoch:0,
    prefById:new Map(),spotById:new Map(),localStorage:{setItem:(_,json)=>saved.push(JSON.parse(json))},
    $:id=>controls[id], ask:msg=>{prompts.push(msg);return context.allow;}, tr:text=>text,
    textHTML:String,esc:String,toast:()=>{}, renderActive:()=>{}, renderBackupStatus:()=>{}
  };
  runInNewContext(
    slice('function record(value)', 'let embedded=')+
    slice('function persist(next)', 'function rating(id)')+
    slice('function csvCell(v)', 'function exportCSV()')+
    slice('async function importJSONV6(file)', 'function initializeV6()'), context);
  context.open = async data => {
    await context.importJSONV6({name:'test.json',size:200,text:async()=>JSON.stringify(data)});
    if(dialog.open)context.applyImport();
  };
  context.dialog=dialog;
  return context;
}

test('opening the atlas cannot enable automatic IP lookup without a prior opt-in', () => {
  const source=atlas.slice(atlas.indexOf('const IP_PREFERENCE='),atlas.indexOf('function compactGeoStatus'));
  for(const preference of [null,'off','unknown','on']){
    const requests=[], toggle={addEventListener(){}};
    const context={DATA:{assetMode:'mirror'},location:{protocol:'https:'},$:()=>toggle,
      localStorage:{getItem:()=>preference},detectIPOrigin:()=>requests.push('ip')};
    runInNewContext(source+';setupAutoIp();if(autoIpEnabled)detectIPOrigin();', context);
    assert.equal(requests.length,preference==='on'?1:0);
    assert.equal(toggle.checked,preference==='on');
  }
});

test('invalid or inconsistent records cannot overwrite a backup', async () => {
  const app=fixture();
  app.allow=true;
  let nested={};
  for(let i=0;i<40;i++)nested={nested};
  for(const data of [{version:1},{scores:'not records'},{scores:{}},{version:9,scores:{B:5}},
                     {version:1,schemaVersion:2,scores:{B:5}},{version:1,scores:{B:5},nested}]) {
    await app.open(data);
  }
  assert.equal(app.dialog.open,false);
  assert.equal(app.prompts.length,0);
  assert.equal(app.saved.length,0);
  assert.equal(app.state.legacy.scores.A,4);
});

test('cancel, write failure and recovery mode preserve legacy data; consent replaces only legacy data', async () => {
  const app=fixture(), incoming={version:1,scores:{B:5}};
  await app.open(incoming);
  assert.equal(app.prompts.length,1);
  assert.equal(app.saved.length,0);
  assert.equal(app.dialog.open,true);
  app.allow=true;
  const store=app.localStorage;
  app.localStorage={setItem(){throw Error('Unavailable')}};
  await app.open(incoming);
  assert.equal(app.state.legacy.scores.A,4);
  app.localStorage=store;
  app.lockedRecord='unreadable';
  await app.open(incoming);
  assert.equal(app.saved.length,0);
  assert.equal(app.state.legacy.scores.A,4);
  app.lockedRecord=null;
  await app.open(incoming);
  assert.equal(app.dialog.open,false);
  assert.equal(app.saved.length,1);
  assert.equal(app.saved[0].legacy.scores.B,5);
  assert.equal(app.state.ratings.example.interest,3);
});

test('CSV text keeps quotes and guards leading whitespace and formula markers', () => {
  const {csvCell}=fixture();
  assert.equal(csvCell('A "note"'), '"A ""note"""');
  for (const text of ['  +5','\t4','  ＝4','－3','@name']) {
    assert.ok(csvCell(text).startsWith("\"'"));
  }
});
