/**
 * Windows programını derler: dist-widget/MYND-Pulse-Widget-Kur.exe
 *   node yap.mjs            pulse-ayar.json varsa Pulse'a bağlanan, yoksa deneme verili paket
 *   node yap.mjs --deneme   her durumda deneme verili paket (GitHub'daki denemeler bunu kullanır)
 * Gerekenler (Ubuntu): apt install dotnet-sdk-8.0 nsis python3-pil
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const K = dirname(fileURLToPath(import.meta.url)), CIK = join(K, 'dist-widget'), IS = join(CIK, 'ara'), win = join(IS, 'win'), ico = join(IS, 'ikon.ico'), ayar = join(K, 'pulse-ayar.json'), deneme = process.argv.includes('--deneme') || !existsSync(ayar), exe = join(CIK, `MYND-Pulse-Widget-Kur${deneme ? '-deneme' : ''}.exe`);
const { version } = JSON.parse(readFileSync(join(K, 'package.json'), 'utf8')), kos = (p, a, o = {}) => { try { return execFileSync(p, a, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8, ...o }).toString(); } catch (e) { console.error(String(e.stdout ?? '') + String(e.stderr ?? '')); throw new Error(`${p} başarısız`); } };
rmSync(IS, { recursive: true, force: true }); mkdirSync(IS, { recursive: true });
kos('npm', ['run', 'build'], { cwd: K, shell: process.platform === 'win32' });
kos('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],sizes=[(n,n) for n in (16,20,24,32,40,48,64,128,256)])', join(K, 'windows', 'ikon.png'), ico]);
kos('dotnet', ['build', join(K, 'windows', 'MyndPulse.csproj'), '-c', 'Release', `-p:Simge=${ico}`, `-p:Version=${version}`, `-p:BaseIntermediateOutputPath=${join(IS, 'obj')}/`, '-o', win], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } });
for (const x of ['Wpf', 'WinForms']) rmSync(join(win, `Microsoft.Web.WebView2.${x}.dll`), { force: true }); cpSync(join(K, 'dist'), join(win, 'www'), { recursive: true });
if (!deneme) { const a = JSON.parse(readFileSync(ayar, 'utf8')); if (!a.firebase?.apiKey || !a.firebase.projectId || !Array.isArray(a.yoneticiler) || a.emulator) throw new Error('pulse-ayar.json eksik ya da deneme ayarı içeriyor.'); cpSync(ayar, join(win, 'www', 'pulse-ayar.json')); }
kos('makensis', ['-V2', `-DSURUM=${version}`, `-DSIMGE=${ico}`, `-DKAYNAK=${win}`, `-DCIKTI=${exe}`, join(K, 'windows', 'kur.nsi')]);
console.log(`${exe.slice(K.length + 1)}: ${(statSync(exe).size / 1e6).toFixed(1)} MB${deneme ? ' (deneme verili, Pulse’a bağlanmaz)' : ''}`);
