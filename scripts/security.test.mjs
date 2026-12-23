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
    const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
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
  assert.ok(policy.includes('style-src '+hashes(atlas.match(/<style>([\s\S]*?)<\/style>/)[1])));
  assert.equal((atlas.match(/\bdetectIPOrigin\(/g)||[]).length, 2); // declaration and click
  assert.ok(atlas.includes("$('detectOrigin').addEventListener('click',()=>detectIPOrigin(true))"));
});

// Exercise the shipped functions, not copies, with in-memory storage and UI stubs.
function fixture() {
  const slice = (a,b) => {
    const i=atlas.indexOf(a), j=atlas.indexOf(b,i+1);
    assert.ok(i>=0 && j>i, 'Missing atlas code: '+a);
    return atlas.slice(i,j);
  };
  const saved = [], prompts = [], ui = {};
  const context = {
    state: {ratings:{example:{interest:3}},legacy:{version:1,scores:{A:4}}},
    saved, prompts, allow:false, storageOK:true, lockedRecord:null, STORAGE:'test',
    localStorage:{setItem:(_,json)=>saved.push(JSON.parse(json))},
    $:()=>ui, ask:msg=>{prompts.push(msg);return context.allow;}, tr:text=>text,
    toast:()=>{}, renderActive:()=>{}, renderBackupStatus:()=>{}
  };
  runInNewContext(
    slice('function isRecord(value)', 'let embedded=')+
    slice('function persist(next)', 'function rating(id)')+
    slice('function csvCell(v)', 'function exportCSV()')+
    slice('async function importJSONV6(file)', 'function renderImportPreview()'), context);
  context.open = data => context.importJSONV6({size:200,text:async()=>JSON.stringify(data)});
  return context;
}

test('invalid or inconsistent records cannot overwrite a backup', async () => {
  const app=fixture();
  app.allow=true;
  let nested={};
  for(let i=0;i<40;i++)nested={nested};
  for(const data of [{version:1},{scores:'not records'},{scores:{}},{version:9,scores:{B:5}},
                     {version:1,schemaVersion:2,scores:{B:5}},{version:1,scores:{B:5},nested}]) {
    await app.open(data);
  }
  assert.equal(app.prompts.length,0);
  assert.equal(app.saved.length,0);
  assert.equal(app.state.legacy.scores.A,4);
});

test('cancel, write failure and recovery mode preserve legacy data; consent replaces only legacy data', async () => {
  const app=fixture(), incoming={version:1,scores:{B:5}};
  await app.open(incoming);
  assert.equal(app.prompts.length,1);
  assert.equal(app.saved.length,0);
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
