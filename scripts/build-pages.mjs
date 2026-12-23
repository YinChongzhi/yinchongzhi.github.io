// Generate static language versions from the two root pages; run with Node, no install.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = name => readFileSync(resolve(base, name), 'utf8');
const write = (name, value) => {
  const file = resolve(base, name);
  mkdirSync(dirname(file), {recursive:true});
  writeFileSync(file, value);
};
const dict = name => JSON.parse(read(name).replace(/^window\.\w+ = /,'').trim().replace(/;$/,''));
const home = dict('assets/research-copy.js');
const demo = dict('assets/tpht/copy.js');
const labels = {en:'EN', 'zh-Hans':'简', 'zh-Hant':'繁', ja:'日', ko:'한', ar:'ع'};
const locales = Object.keys(labels);
const origin = 'https://yinchongzhi.github.io/';
const urls = [];
// GitHub Pages serves static HTML. Keep the policy ahead of any executable
// content, including the first-paint theme script in the downloadable atlas.
function withPolicy(html, kind) {
  const atlas = kind === 'atlas';
  const charset = '<meta charset="utf-8">';
  if (!html.includes(charset)) throw Error('Missing charset in '+kind);
  const digest = body => "'sha256-"+createHash('sha256').update(body.replace(/\r\n?/g,'\n')).digest('base64')+"'";
  let scripts = "'self'", styles = "'self'";
  if (atlas) {
    const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(([,attrs]) => !attrs.includes('type="application/json"'));
    const css = [...html.matchAll(/<style id="atlasStyle">([\s\S]*?)<\/style>/gi)];
    if (blocks.length !== 3 || blocks[0][1] !== ' id="atlasTheme"' || blocks[1][1] !== ' data-mirror-runtime' ||
        blocks[2][1] !== ' id="atlasCode"' || css.length !== 1 || (html.match(/<style\b/gi)||[]).length !== 1) throw Error('Review changes to atlas scripts or styles');
    scripts = blocks.map(([, ,code]) => digest(code)).join(' ');
    styles = digest(css[0][1]);
    // Keep the downloadable atlas in sync with the source generator.
    // Pin only its three trusted code elements. Never authorize extra blocks.
    const atlasRules = [
      "default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
      "frame-src 'none'", "worker-src 'none'", "script-src "+scripts, "script-src-attr 'none'",
      "style-src "+styles, "style-src-attr 'none'", "img-src data: https://tile.openstreetmap.org",
      "connect-src 'self' https://get.geojs.io/v1/ip/geo.json"
    ];
    const meta = /<meta id="atlasPolicy" http-equiv="Content-Security-Policy" content="[^"]+">/g;
    if ((html.match(meta)||[]).length !== 1 || !html.startsWith(charset+'<meta id="atlasPolicy"',html.indexOf(charset)) ||
        !html.includes('<meta name="referrer" content="strict-origin">')) throw Error('Review atlas policy markup');
    return html.replace(meta, '<meta id="atlasPolicy" http-equiv="Content-Security-Policy" content="'+atlasRules.join('; ')+'">');
  }
  const rules = [
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-src 'none'",
    "form-action 'none'", 'script-src '+scripts, "script-src-attr 'none'",
    'style-src '+styles, "style-src-attr 'none'", "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
  ];
  if (kind === 'home') rules.push("media-src 'self' https://zenodo.org");
  if (kind === 'tpht') rules.push("media-src 'self' blob:");
  const policy = '<meta http-equiv="Content-Security-Policy" content="'+rules.join('; ')+'">';
  const referrer = '<meta name="referrer" content="no-referrer">';
  return html.replace(/\n  <meta (?:http-equiv="Content-Security-Policy"|name="referrer") content="[^"]*">/g,'')
    .replace(charset, charset+'\n  '+policy+'\n  '+referrer);
}
const escape = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function textContent(template, copy) {
  function value(key) {
    if (typeof copy[key] !== 'string') throw Error('Missing copy: '+key);
    // Translations use only these two formatting elements, including in RTL text.
    if (copy[key].replace(/<span>|<\/span>|<bdi dir="ltr">|<\/bdi>/g,'').includes('<')) {
      throw Error('Unexpected markup in translation: '+key);
    }
    return copy[key];
  }
  // data-copy marks leaf elements; inline formatting may use different child tags.
  let markup = template.replace(/<([\w-]+)( [^>]*?\bdata-copy="(\w+)"[^>]*)>[\s\S]*?<\/\1>/g,
    (_,tag,attrs,key)=>'<'+tag+attrs+'>'+value(key)+'</'+tag+'>');
  return markup.replace(/<[\w-]+ [^>]*?data-copy-(aria|alt)="(\w+)"[^>]*>/g, (tag, kind, key)=>{
    const attr = kind === 'aria' ? 'aria-label' : 'alt';
    const pattern = new RegExp(' '+attr+'="[^"]*"');
    return tag.replace(pattern,'').replace(/>$/, ' '+attr+'="'+escape(value(key))+'">');
  });
}

for (const dir of ['', 'tpht/']) {
  const source = read(dir+'index.html');
  const path = lang => dir + (lang ? lang.toLowerCase()+'/' : '');
  const alternate = [...locales,''].map(l=>'  <link rel="alternate" hreflang="'+(l||'x-default')+'" href="'+origin+path(l)+'">').join('\n');
  for (const locale of ['',...locales]) {
    const lang = locale || 'en';
    const url = origin+path(locale);
    const copy = dir ? {...demo[lang], languageTriggerAria:home[lang].languageTriggerAria} : home[lang];
    const title = dir ? 'TPHT · '+copy.title+' — Chongzhi Yin' : copy.pageTitle;
    const description = dir ? copy.lead : copy.metaDescription;
    const htmlAttrs = ' lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'" data-theme-mode="system" data-language="'+lang+'"'+(locale ? ' data-locale="'+lang+'"' : '');
    let out = textContent(source,copy)
      .replace(/<html[^>]*>/, '<html'+htmlAttrs+'>')
      .replace(/<title>.*?<\/title>/,'<title>'+escape(title)+'</title>')
      .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="'+escape(description)+'">')
      .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="'+escape(description)+'">')
      .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="'+escape(title)+'">')
      .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="'+url+'">')
      .replace(/^  <link rel="alternate".*\n/gm,'')
      .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="'+url+'">\n'+alternate)
      .replace(/(data-current-language[^>]*>)[^<]*/, '$1'+labels[lang])
      .replace(/<button [^>]*data-lang="([^"]+)"[^>]*>/g, (s,l)=>s.replace(' class="active"', '').replace('<button ',l===lang?'<button class="active" ':'<button ').replace(/aria-pressed="\w+"/,'aria-pressed="'+(l===lang)+'"'))
      .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(s,body)=>{
        const data=JSON.parse(body);
        if(data['@type']!=='ProfilePage') return s;
        Object.assign(data,{url, inLanguage:lang});
        return '<script type="application/ld+json">\n    '+JSON.stringify(data,null,2).replaceAll('\n','\n    ')+'\n  </script>';
      });
    if(locale) {
      out=out.replace(/(src|href|poster)="((?:\.\.\/)?assets\/)/g,'$1="../$2')
        .replace('data-explore href="tpht/"','data-explore href="../tpht/'+locale.toLowerCase()+'/"')
        .replace('data-profile href="../"','data-profile href="../../'+locale.toLowerCase()+'/"');
    }
    if (!dir) {
      const target = locale && (lang.startsWith('zh') ? 'zh' : lang === 'ja' ? 'ja' : 'en');
      out = out.replace(/(data-atlas-link href="https:\/\/yinchongzhi\.github\.io\/japan-travel\/)(?:\?lang=\w+)?"/, '$1'+(target ? '?lang='+target : '')+'"');
    }
    write(path(locale)+'index.html', withPolicy(out, dir ? 'tpht' : 'home'));
    urls.push(url);
  }
}
for (const [file,kind] of [['japan-travel/index.html','atlas'],['impossible-station/index.html','station']]) {
  const html = read(file);
  const secured = withPolicy(html,kind);
  if (html !== secured) write(file, secured);
}
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  [...urls, origin+'japan-travel/'].map(url=>'  <url><loc>'+url+'</loc><lastmod>'+(url.startsWith(origin+'tpht/') ? '2026-12-12' : url===origin+'japan-travel/' ? '2026-12-23' : '2026-12-18')+'</lastmod></url>').join('\n')+'\n</urlset>\n');
console.log('Built '+urls.length+' pages.');
