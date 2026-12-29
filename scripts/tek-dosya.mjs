// claude.ai yayını için bütün uygulamayı tek HTML dosyasında toplar.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const d = 'dist-tek/', a = readdirSync(d + 'assets'), js = a.filter((f) => f.endsWith('.js')), css = a.filter((f) => f.endsWith('.css'));
if (js.length !== 1) throw new Error('Tek JS dosyası bekleniyordu: ' + js.join(', '));
const J = readFileSync(d + 'assets/' + js[0], 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), C = css.map((f) => readFileSync(d + 'assets/' + f, 'utf8')).join('\n');
if (/url\((?!["']?data:)/.test(C)) throw new Error('CSS dışarıdan dosya istiyor.');
const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>MYND Eskiz</title>
<meta name="claude:search" content="Mimari eskiz programı: plan ve 3B yapı üzerinde kalem, duvar, ölçü, not ve tefriş; kesit, görünüş, güneş ve gölge; öneri ve revizyon, BIM ve DXF aktarımı, Claude ile yerleşim önerisi. Tablet, telefon ve bilgisayarda eşitlenir.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<style>${C}</style>
</head>
<body>
<div id="kok"></div>
<script type="module">${J}</script>
</body>
</html>
`;
writeFileSync(d + 'index.html', html); console.log(`dist-tek/index.html: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
