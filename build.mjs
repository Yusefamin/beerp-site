// Builds the site from src/. Run: node build.mjs
import { readFileSync as read, writeFileSync as write, readdirSync, existsSync } from 'node:fs';
const S = 'src/screens/', ASSET = { '/_blob/059d4e03fbfcda1f0d3bf28eab0f1bfd': 'assets/beerp-ink.svg', '/_blob/d55f4f981786671c4c884826b9843661': 'assets/beerp-white.svg', '/_blob/aa57810588f5cdebd717ae5313ec2d82': 'riyal-sign.woff' };
const LINKS = { 'Main.dc.html': 'index.html', 'MainAr.dc.html': 'ar.html', 'Terms.dc.html': 'terms.html', 'TermsAr.dc.html': 'terms-ar.html' };
const all = {}, css = new Set();
for (const f of readdirSync(S)) {
  let s = read(S + f, 'utf8'); for (const k in ASSET) s = s.replaceAll(k, ASSET[k]);
  const name = f.replace('.dc.html', '');
  if (/^Main/.test(name)) for (const k in LINKS) s = s.replaceAll(`href="${k}"`, `href="${LINKS[k]}"`);
  const html = s.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1], js = s.match(/data-dc-script[^>]*>\n([\s\S]*?)<\/script>/)[1];
  for (const m of html.matchAll(/<style>([\s\S]*?)<\/style>/g)) css.add(m[1].replace(/body\{margin:0\}/g, '').trim());
  const body = html.replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
  all[name] = { uses: [...body.matchAll(/<dc-import name="(\w+)"/g)].map((m) => m[1]), code: `BeERP.add(${JSON.stringify(name)}, ${JSON.stringify(body).replaceAll('</script', '<\\/script')}, (DCLogic) => {\n${js.trim()}\nreturn Component;\n});\n` };
}
// what the first view needs; every other app screen loads after the page has shown
const core = new Set(), take = (n) => { if (core.has(n) || !all[n]) return; core.add(n); if (n !== 'Till') all[n].uses.forEach(take); };
['Main', 'SellEmpty', 'CardWaiting', 'Printing', 'Done'].forEach(take); core.delete('Main');
const rest = Object.keys(all).filter((n) => !core.has(n) && !/^Main/.test(n));
write('assets/app.js', read('src/runtime.js', 'utf8') + [...core].sort().map((n) => all[n].code).join(''));
write('assets/screens.js', rest.sort().map((n) => all[n].code).join('') + 'BeERP.ready();\n');
write('assets/page-en.js', all.Main.code); write('assets/page-ar.js', all.MainAr.code.replace('"MainAr"', '"Main"'));
const face = /@font-face\{[^}]*\}/g, faces = new Set(), rules = [...css].map((c) => c.replace(face, (m) => { faces.add(m); return ''; }).trim()).filter(Boolean);
write('assets/site.css', [...faces, 'body{margin:0}', '@view-transition{navigation:auto}', ...new Set(rules)].join('\n') + '\n');
const FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap';
const P = {
  en: { file: 'index.html', dir: 'ltr', lang: 'en', title: 'BeERP, the till that runs the whole shop', desc: 'Sell, take payment, buy from suppliers, count stock and close the day on one device. In Arabic and in English.' },
  ar: { file: 'ar.html', dir: 'rtl', lang: 'ar-SA', title: 'BeERP، كاشير يمشّي محلك كله', desc: 'بِع، واستلم الدفع، واشترِ من الموردين، وتابع مخزونك، وقفّل يومك من جهاز واحد. بالعربي وبالإنجليزي.' },
};
const head = (p, more = '') => `<!doctype html>
<html lang="${p.lang}" dir="${p.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.desc}">
<meta name="theme-color" content="#7FD6D9">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="assets/site.css">
${more}</head>
<body>
`;
for (const k in P) {
  const p = P[k], pre = `src/prerender-${k}.html`;
  write(p.file, head(p, `<meta property="og:title" content="${p.title}"><meta property="og:description" content="${p.desc}">
<link rel="alternate" hreflang="en" href="index.html"><link rel="alternate" hreflang="ar" href="ar.html">
`) + `<div id="page">${existsSync(pre) ? read(pre, 'utf8').trim() : ''}</div>
<script src="assets/app.js"></script>
<script src="assets/page-${k}.js"></script>
<script>BeERP.show('Main', document.getElementById('page')); if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); } addEventListener('load', () => { const s = document.createElement('script'); s.src = 'assets/screens.js'; document.body.append(s); });</script>
</body>
</html>
`);
}
// terms pages use the words of the app's own Terms screen
const T = read(S + 'Terms.dc.html', 'utf8').match(/const t = ar \? (\{.*?\}) : (\{.*?\});/), words = { ar: JSON.parse(T[1]), en: JSON.parse(T[2]) };
for (const k in P) {
  const w = words[k], p = { ...P[k], title: `${w.title} | BeERP`, desc: w.title };
  write(k === 'en' ? 'terms.html' : 'terms-ar.html', head(p) + `<main style="max-width:44rem;margin:0 auto;padding:32px 24px 96px;font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;color:#012A31">
<p><a href="${P[k].file}" aria-label="BeERP"><img src="assets/beerp-ink.svg" alt="BeERP" style="height:34px"></a></p>
<h1 style="margin:64px 0 8px;font-size:clamp(38px,7vw,64px);line-height:1.15">${w.title}</h1>
<p style="font-size:17px;color:#3F5F66">${w.upd}</p>
${[1, 2, 3, 4].map((i) => `<h2 style="margin:40px 0 8px;font-size:24px">${w['h' + i]}</h2>\n<p style="margin:0;font-size:19px;line-height:1.65">${w['p' + i]}</p>`).join('\n')}
</main>
</body>
</html>
`);
}
console.log(core.size + ' screens first, ' + rest.length + ' after');
