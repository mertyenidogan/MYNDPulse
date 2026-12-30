/**
 * Kurulu programları derler: dist-kabuk/MYND-Eskiz-Kur.exe (Windows) ve dist-kabuk/MYND-Eskiz.apk (Android). Önce `npm run build` gerekir.
 *   node kabuk/yap.mjs [windows] [android] [--deneme]
 * Gerekenler (Ubuntu): apt install dotnet-sdk-8.0 nsis aapt zipalign apksigner dalvik-exchange openjdk-21-jdk-headless python3-pil
 * MYND_ANDROID_JAR   Android 14 sınıfları (yoksa Maven Central'dan indirilir, sağlaması denetlenir)
 * MYND_ANAHTAR       APK imza anahtarı (.p12), MYND_ANAHTAR_SIFRE şifresi. Güncellemeler aynı anahtarla imzalanmalıdır; depoya konmaz. Verilmezse geçici anahtar üretilir.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const K = dirname(fileURLToPath(import.meta.url)), KOK = dirname(K), IS = join(KOK, 'dist-kabuk', 'ara'), CIK = join(KOK, 'dist-kabuk'), www = join(IS, 'www'), A = process.argv.slice(2), deneme = A.includes('--deneme'), hepsi = !A.some((x) => !x.startsWith('--'));
const { version: SURUM } = JSON.parse(readFileSync(join(KOK, 'package.json'), 'utf8')), kos = (p, a, o = {}) => { try { return execFileSync(p, a, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8, ...o }).toString(); } catch (e) { console.error(String(e.stdout ?? '') + String(e.stderr ?? '')); throw new Error(`${p} başarısız: ${e.message.split('\n')[0]}`); } };
const gez = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? gez(p) : [p]; }), mb = (f) => `${f.slice(KOK.length + 1)}: ${(statSync(f).size / 1e6).toFixed(1)} MB`;
if (!existsSync(join(KOK, 'dist', 'index.html'))) throw new Error('Önce npm run build çalıştır.');
rmSync(IS, { recursive: true, force: true }); mkdirSync(IS, { recursive: true });
// Kabukta service worker, kurulum bildirimi ve Google'ın web dönüş sayfası kullanılmaz
cpSync(join(KOK, 'dist'), www, { recursive: true, filter: (f) => !/[\\/](sw\.js|manifest\.webmanifest|oturum\.html|ikon-\d+\.png|ikon-maske-512\.png)$/.test(f) });
writeFileSync(join(www, 'index.html'), readFileSync(join(www, 'index.html'), 'utf8').replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n?/g, ''));
const py = (kod, ...a) => kos('python3', ['-I', '-c', kod, ...a]);

if (hepsi || A.includes('windows')) {
  const ico = join(IS, 'ikon.ico'), win = join(IS, 'win'), exe = join(CIK, 'MYND-Eskiz-Kur.exe');
  py('import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],sizes=[(n,n) for n in (16,20,24,32,40,48,64,128,256)])', join(KOK, 'public', 'ikon-512.png'), ico);
  kos('dotnet', ['build', join(K, 'windows', 'MyndEskiz.csproj'), '-c', 'Release', `-p:Simge=${ico}`, `-p:Version=${SURUM}`, `-p:BaseIntermediateOutputPath=${join(IS, 'obj')}/`, '-o', win], { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } });
  rmSync(join(win, 'Microsoft.Web.WebView2.Wpf.dll'), { force: true }); cpSync(www, join(win, 'www'), { recursive: true });
  // Claude ve ChatGPT köprüsü: araç listesi ve Claude'un uzantı dosyası
  const arac = JSON.parse(readFileSync(join(K, 'windows', 'araclar.json'), 'utf8')), uz = join(IS, 'uzanti'); writeFileSync(join(win, 'araclar.json'), JSON.stringify(arac)); mkdirSync(join(uz, 'server'), { recursive: true }); cpSync(join(K, 'claude', 'index.js'), join(uz, 'server', 'index.js')); writeFileSync(join(uz, 'server', 'package.json'), '{"type":"commonjs"}'); /* üst klasörde ne olursa olsun aynı çalışsın */ cpSync(join(KOK, 'public', 'ikon-512.png'), join(uz, 'icon.png'));
  writeFileSync(join(uz, 'manifest.json'), JSON.stringify({ manifest_version: '0.3', name: 'mynd-eskiz', display_name: 'MYND Eskiz', version: SURUM, description: 'Claude, MYND Eskiz’de açık olan çizimi görür ve öneriyi programa ekler.', long_description: 'MYND Eskiz’in kurulu olduğu bilgisayarda çalışır. Claude açık paftanın görselini ve ölçülerini okur; önerilerini yeni seçenek olarak ekler. Senin çizdiğin değişmez.', author: { name: 'MYND' }, icon: 'icon.png', server: { type: 'node', entry_point: 'server/index.js', mcp_config: { command: 'node', args: ['${__dirname}/server/index.js'], env: {} } }, tools: arac.tools.map((t) => ({ name: t.name, description: t.title })), compatibility: { platforms: ['win32'], runtimes: { node: '>=16.0.0' } } }, null, 1));
  py('import sys,os,zipfile\nk=sys.argv[1]\nwith zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED) as z:\n for f in ("manifest.json","icon.png","server/index.js","server/package.json"): z.write(os.path.join(k,f),f)', uz, join(win, 'MYND-Eskiz.mcpb'));
  kos('makensis', ['-V2', `-DSURUM=${SURUM}`, `-DSIMGE=${ico}`, `-DKAYNAK=${win}`, `-DCIKTI=${exe}`, join(K, 'windows', 'kur.nsi')]); console.log(mb(exe));
}

if (hepsi || A.includes('android')) {
  const S = '14-robolectric-10818077', SHA = '94b1490a891e9be559aa35c87cd8a0c163f32d83', jar = process.env.MYND_ANDROID_JAR || join(KOK, 'node_modules', '.cache', `android-all-${S}.jar`), D = join(K, 'android'), apk = join(CIK, deneme ? 'MYND-Eskiz-deneme.apk' : 'MYND-Eskiz.apk');
  if (!existsSync(jar)) { mkdirSync(dirname(jar), { recursive: true }); kos('curl', ['-sfL', '--retry', '3', '-o', jar, `https://repo1.maven.org/maven2/org/robolectric/android-all/${S}/android-all-${S}.jar`]); }
  if (createHash('sha1').update(readFileSync(jar)).digest('hex') !== SHA) throw new Error(`${jar} sağlaması tutmuyor.`);
  const res = join(IS, 'res'), sin = join(IS, 'sinif'), ham = join(IS, 'ham.apk'), varlik = join(IS, 'varlik'); cpSync(join(D, 'res'), res, { recursive: true }); mkdirSync(join(res, 'mipmap-xxxhdpi')); mkdirSync(sin); mkdirSync(varlik); cpSync(www, join(varlik, 'www'), { recursive: true });
  // Uyarlanır simge: 108 birimlik tuvalin ortadaki 72'si görünür
  py('import sys;from PIL import Image;m=Image.open(sys.argv[1]).convert("RGBA").resize((288,288),Image.LANCZOS);t=Image.new("RGBA",(432,432),m.getpixel((0,0)));t.paste(m,(72,72));t.save(sys.argv[2])', join(KOK, 'public', 'ikon-maske-512.png'), join(res, 'mipmap-xxxhdpi', 'ikon_on.png'));
  kos('javac', ['-nowarn', '-Xlint:-options', '-encoding', 'UTF-8', '--release', '8', '-cp', jar, '-d', sin, ...gez(join(D, 'java'))]);
  kos('dalvik-exchange', ['--dex', '--min-sdk-version=26', `--output=${join(IS, 'classes.dex')}`, sin]);
  const n = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 6e4); // sürüm numarası hep artar: yenisi eskisinin üstüne kurulur
  kos('aapt', ['package', '-f', '-M', join(D, 'AndroidManifest.xml'), '-S', res, '-A', varlik, '-I', jar, '--version-code', String(n), '--version-name', SURUM, '--replace-version', ...(deneme ? ['--debug-mode'] : []), '-F', ham]);
  kos('aapt', ['add', ham, 'classes.dex'], { cwd: IS }); kos('zipalign', ['-f', '-p', '4', ham, apk]);
  let anahtar = process.env.MYND_ANAHTAR, sifre = process.env.MYND_ANAHTAR_SIFRE; if (!anahtar) { anahtar = join(IS, 'gecici.p12'); sifre = 'gecici'; console.warn('Geçici anahtarla imzalanıyor: bu .apk kurulu olanın üstüne kurulamaz.'); kos('keytool', ['-genkeypair', '-keystore', anahtar, '-storetype', 'PKCS12', '-storepass', sifre, '-alias', 'mynd', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '36500', '-dname', 'CN=Deneme']); }
  kos('apksigner', ['sign', '--ks', resolve(anahtar), '--ks-type', 'PKCS12', '--ks-pass', 'env:SIFRE', '--min-sdk-version', '26', '--v4-signing-enabled', 'false', apk], { env: { ...process.env, SIFRE: sifre } }); kos('apksigner', ['verify', '--min-sdk-version', '26', apk]); console.log(mb(apk));
}
