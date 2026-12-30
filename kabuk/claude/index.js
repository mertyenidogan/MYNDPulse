// Claude'un bilgisayar programındaki MYND Eskiz uzantısı. Claude'un söylediklerini MYND Eskiz'e, yanıtları Claude'a taşır; kendisi hiçbir şey saklamaz.
const { spawn } = require('node:child_process'), { existsSync } = require('node:fs'), { homedir } = require('node:os'), { join } = require('node:path'), { createInterface } = require('node:readline');
const EXE = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Programs', 'MYND Eskiz', 'MYND Eskiz.exe'), YOK = 'MYND Eskiz bu bilgisayarda bulunamadı. Kurulum dosyasıyla kurup Claude’u yeniden aç.'; let c = null;
/** Program güncellenirse bağlantı kapanabilir; sıradaki istekte yeniden açılır */
function ac() {
  if (c || !existsSync(EXE)) return c; const p = spawn(EXE, ['--mcp', 'claude'], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true }); const bitti = () => { if (c === p) c = null; };
  p.on('exit', bitti); p.on('error', (e) => { console.error(e.message); bitti(); }); p.stdin.on('error', bitti); p.stdout.pipe(process.stdout, { end: false }); return (c = p);
}
createInterface({ input: process.stdin }).on('line', (s) => { const p = ac(); if (p) { p.stdin.write(s + '\n'); return; } let id; try { id = JSON.parse(s).id; } catch { return; } if (id !== undefined) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: YOK } }) + '\n'); }).on('close', () => process.exit(0));
