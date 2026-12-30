using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Mynd.Eskiz {
  using Veri = Dictionary<string, object>;

  /// <summary>MYND Eskiz'in Windows kabuğu. Programın kendisi www klasöründeki sayfadır; burası ona klasör, dosya ve Google girişi verir (bkz. src/kabuk.ts).</summary>
  static class Program {
    static readonly string Boru = "MyndEskiz.Ac." + WindowsIdentity.GetCurrent().User.Value; public const string Yeniden = "--yeniden";
    public static readonly string Yer = Environment.GetEnvironmentVariable("MYND_ESKIZ_VERI") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MYND Eskiz");

    [STAThread] static void Main(string[] a) { if (a.Length > 0 && a[0] == "--mcp") Mcp.Calis(a.Length > 1 ? a[1] : ""); else if (a.Length > 0 && a[0] == "--birak") Birak(); else Pencereli(a); }
    [MethodImpl(MethodImplOptions.NoInlining)] static void Birak() { try { Pencere.GptBirak(); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } }
    [MethodImpl(MethodImplOptions.NoInlining)] static void Pencereli(string[] a) { // --mcp ile çalışırken WebView2 dosyaları hiç yüklenmesin: kurulum onları yenileyebilsin
      string[] dosyalar = a.Where(File.Exists).Select(Path.GetFullPath).ToArray();
      using (var tek = new Mutex(false, Mcp.Kilit)) {
        bool ilk; try { ilk = tek.WaitOne(a.Contains(Yeniden) ? 8000 : 0); } catch (AbandonedMutexException) { ilk = true; } if (!ilk) { OburuneVer(dosyalar); return; }
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Directory.CreateDirectory(Yer); Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException); Application.ThreadException += (s, e) => Gunluk(e.Exception);
        var p = new Pencere(dosyalar); p.Shown += (s, e) => { Task.Run(() => Dinle(p)); Task.Factory.StartNew(() => Mcp.Dinle(p), TaskCreationOptions.LongRunning); }; Application.Run(p); tek.ReleaseMutex();
      }
    }
    public static void Gunluk(Exception e) { try { File.AppendAllText(Path.Combine(Yer, "hata.txt"), $"{DateTime.Now:s} {e}\r\n"); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { } }
    /// <summary>Program zaten açıksa dosyaları ona verir ve onu öne getirir</summary>
    static void OburuneVer(string[] d) {
      try { AllowSetForegroundWindow(-1); using (var b = new NamedPipeClientStream(".", Boru, PipeDirection.Out)) { b.Connect(3000); using (var y = new StreamWriter(b, new UTF8Encoding(false))) y.Write(string.Join("\n", d)); } } catch (Exception e) when (e is IOException || e is TimeoutException || e is UnauthorizedAccessException) { }
    }
    static void Dinle(Pencere p) {
      while (true) try { using (var b = new NamedPipeServerStream(Boru, PipeDirection.In, 1)) { b.WaitForConnection(); string s; using (var o = new StreamReader(b, Encoding.UTF8)) s = o.ReadToEnd(); p.BeginInvoke((Action)(() => p.Ac(s.Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries).Where(File.Exists).ToArray()))); } } catch (InvalidOperationException) { if (p.IsDisposed) return; Thread.Sleep(500); } catch (IOException) { Thread.Sleep(500); }
    }
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int s);
  }

  class Vazgecti : Exception { }

  /// <summary>Bu bilgisayara özel küçük ayarlar: ayar.json</summary>
  static class Ayar {
    static readonly string Dosya = Path.Combine(Program.Yer, "ayar.json"); static readonly object Kilit = new object(); static Veri v;
    public static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 32 };
    static Veri Hepsi() { if (v == null) try { v = Json.Deserialize<Veri>(File.ReadAllText(Dosya)); } catch (Exception e) when (e is IOException || e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException) { } return v ?? (v = new Veri()); }
    public static string Oku(string k) { lock (Kilit) return Hepsi().TryGetValue(k, out var x) ? x as string : null; }
    public static void Yaz(string k, string d) { lock (Kilit) { var h = Hepsi(); if (d == null) h.Remove(k); else h[k] = d; string g = Dosya + ".yeni"; File.WriteAllText(g, Json.Serialize(h)); if (File.Exists(Dosya)) File.Replace(g, Dosya, null); else File.Move(g, Dosya); } }
  }

  class Pencere : Form {
    const string Host = "mynd-eskiz.example", Adres = "https://" + Host + "/index.html"; // klasör adresi (…/) sayfayı açmaz
    readonly WebView2 w = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(238, 241, 246) };
    readonly List<string> gelen = new List<string>(), okunan = new List<string>(); readonly bool deneme = Environment.GetEnvironmentVariable("MYND_ESKIZ_DENEME") == "1";
    bool hazir, kapanir; TcpListener dinleyen; FormBorderStyle eskiKenar; FormWindowState eskiHal;

    public Pencere(string[] dosyalar) {
      gelen.AddRange(dosyalar); Text = "MYND Eskiz"; BackColor = Color.FromArgb(238, 241, 246); AutoScaleMode = AutoScaleMode.Dpi; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); MinimumSize = new Size(420, 420);
      Rectangle e = Screen.PrimaryScreen.WorkingArea; StartPosition = FormStartPosition.Manual; Bounds = new Rectangle(e.X + e.Width / 12, e.Y + e.Height / 14, e.Width * 10 / 12, e.Height * 12 / 14); string y = Ayar.Oku("pencere"); bool tam = true;
      if (y != null) { int[] n = y.Split(' ').Select(s => int.TryParse(s, out int i) ? i : 0).ToArray(); if (n.Length == 5) { var r = new Rectangle(n[0], n[1], n[2], n[3]); if (r.Width > 300 && r.Height > 300 && Screen.AllScreens.Any(s => Rectangle.Intersect(s.WorkingArea, r).Width > 120 && Rectangle.Intersect(s.WorkingArea, r).Height > 80)) Bounds = r; tam = n[4] == 1; } }
      if (tam) WindowState = FormWindowState.Maximized; Controls.Add(w); Load += async (s, o) => await Basla();
    }

    async Task Basla() {
      try {
        var ort = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Yer, "veri"), new CoreWebView2EnvironmentOptions(deneme ? Environment.GetEnvironmentVariable("MYND_ESKIZ_BAYRAK") : null, "tr")); await w.EnsureCoreWebView2Async(ort); CoreWebView2 c = w.CoreWebView2; CoreWebView2Settings a = c.Settings;
        a.AreDevToolsEnabled = deneme; a.IsStatusBarEnabled = false; a.IsZoomControlEnabled = false; a.IsPinchZoomEnabled = false; a.IsSwipeNavigationEnabled = false; a.AreBrowserAcceleratorKeysEnabled = false; a.IsPasswordAutosaveEnabled = false; a.IsGeneralAutofillEnabled = false;
        string surum = File.GetLastWriteTimeUtc(Path.Combine(Www, "index.html")).Ticks.ToString(); if (Ayar.Oku("surum") != surum) { await c.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); Ayar.Yaz("surum", surum); } // yeni sürüm kurulunca eski sayfa önbellekten gelmesin
        c.SetVirtualHostNameToFolderMapping(Host, Www, CoreWebView2HostResourceAccessKind.DenyCors);
        c.PermissionRequested += (s, e) => { if (Bizim(e.Uri)) e.State = CoreWebView2PermissionState.Allow; };
        c.NewWindowRequested += (s, e) => { e.Handled = true; Disarda(e.Uri); }; c.NavigationStarting += (s, e) => { if (!Bizim(e.Uri)) { e.Cancel = true; Disarda(e.Uri); } };
        c.WebMessageReceived += (s, e) => { if (!Bizim(e.Source)) return; string m = e.TryGetWebMessageAsString(); BeginInvoke((Action)(async () => await Cagri(m))); }; // pencere açan işler olayın içinde beklemesin
        c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) { kapanir = true; BeginInvoke((Action)(() => { Process.Start(new ProcessStartInfo(Application.ExecutablePath, Program.Yeniden) { UseShellExecute = false })?.Dispose(); Close(); })); } };
        c.Navigate(Adres); w.Focus();
      } catch (WebView2RuntimeNotFoundException) {
        if (MessageBox.Show(this, "MYND Eskiz, Microsoft’un ücretsiz WebView2 bileşenini kullanır ve bu bilgisayarda yok.\n\nTamam deyince indirme sayfası açılır. Kurduktan sonra MYND Eskiz’i yeniden aç.", "MYND Eskiz", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK) Disarda("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); kapanir = true; Close();
      } catch (Exception e) { Program.Gunluk(e); MessageBox.Show(this, "MYND Eskiz açılamadı.\n\n" + e.Message, "MYND Eskiz", MessageBoxButtons.OK, MessageBoxIcon.Error); kapanir = true; Close(); }
    }
    static string Www => Path.Combine(Application.StartupPath, "www");
    static bool Bizim(string u) => Uri.TryCreate(u, UriKind.Absolute, out var x) && x.Scheme == "https" && x.Host == Host;
    static void Disarda(string u) { if (Uri.TryCreate(u, UriKind.Absolute, out var x) && (x.Scheme == "https" || x.Scheme == "http" || x.Scheme == "mailto")) try { Process.Start(new ProcessStartInfo(x.AbsoluteUri) { UseShellExecute = true })?.Dispose(); } catch (System.ComponentModel.Win32Exception) { } }

    /* ---- pencere ---- */
    protected override bool ProcessCmdKey(ref Message m, Keys k) { if (k == Keys.F11) { TamEkran(); return true; } return base.ProcessCmdKey(ref m, k); }
    void TamEkran() { if (FormBorderStyle != FormBorderStyle.None) { eskiKenar = FormBorderStyle; eskiHal = WindowState; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized; } else { FormBorderStyle = eskiKenar; WindowState = eskiHal; } }
    protected override void OnFormClosing(FormClosingEventArgs e) {
      base.OnFormClosing(e); if (!e.Cancel) try { Rectangle r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; if (FormBorderStyle != FormBorderStyle.None) Ayar.Yaz("pencere", $"{r.X} {r.Y} {r.Width} {r.Height} {(WindowState == FormWindowState.Maximized ? 1 : 0)}"); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { }
      if (kapanir || !hazir || e.CloseReason == CloseReason.WindowsShutDown) { DinlemeyiBirak(); return; } e.Cancel = true; kapanir = true; Yolla(new { olay = "kapan" }); // son çizgi diske yazılsın
      var t = new System.Windows.Forms.Timer { Interval = 2000 }; t.Tick += (s, o) => { t.Dispose(); Close(); }; t.Start();
    }
    public void Ac(string[] d) { One(); if (d.Length == 0) return; gelen.AddRange(d); if (hazir) Yolla(new { olay = "gelen" }); }
    void One() { if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Maximized; Activate(); SetForegroundWindow(Handle); }
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);

    /* ---- sayfanın istekleri ---- */
    void Yolla(object o) { try { if (!IsDisposed && w.CoreWebView2 != null) w.CoreWebView2.PostWebMessageAsJson(Ayar.Json.Serialize(o)); } catch (Exception e) when (e is COMException || e is InvalidOperationException) { Program.Gunluk(e); } }
    async Task Cagri(string s) {
      Veri v; try { v = Ayar.Json.Deserialize<Veri>(s); } catch (ArgumentException) { return; } if (v == null || !v.TryGetValue("n", out object n)) return;
      try { object o = await Yap(v); Yolla(new { n, ok = o }); } catch (Vazgecti) { Yolla(new { n, hata = "", vazgecti = true }); } catch (Exception e) { Yolla(new { n, hata = e.Message }); }
    }
    /* ---- Claude ve ChatGPT: istek sayfaya gider, yanıtı beklenir (bkz. Mcp.cs, src/mcp.ts) ---- */
    readonly Dictionary<long, TaskCompletionSource<string>> aiBekler = new Dictionary<long, TaskCompletionSource<string>>(); TaskCompletionSource<bool> aiHazir = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously); long aiNo;
    public async Task<string> AiSor(string istek) {
      if (await Task.WhenAny(aiHazir.Task, Task.Delay(45000)) != aiHazir.Task) return Mcp.Olmadi("MYND Eskiz hâlâ açılıyor. Biraz sonra yeniden dene.");
      var y = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously); long no = Interlocked.Increment(ref aiNo); BeginInvoke((Action)(() => { aiBekler[no] = y; Yolla(new { olay = "ai", no, istek }); }));
      if (await Task.WhenAny(y.Task, Task.Delay(100000)) != y.Task) y.TrySetResult(Mcp.Olmadi("MYND Eskiz yanıt vermedi; kullanıcı programa baksın. " + Mcp.Belki)); BeginInvoke((Action)(() => aiBekler.Remove(no))); return await y.Task;
    }
    /// <summary>Claude'un uzantı dosyası (.mcpb); açılınca Claude kurulum penceresini gösterir</summary>
    static string Uzanti => Path.Combine(Application.StartupPath, "MYND-Eskiz.mcpb");
    static void ClaudeBagla() { using (var k = Microsoft.Win32.Registry.ClassesRoot.OpenSubKey(".mcpb")) if (k == null) throw new InvalidOperationException("Bu bilgisayarda Claude programı bulunamadı. claude.ai/download adresinden kur, bir kez aç, sonra yeniden dene."); Process.Start(new ProcessStartInfo(Uzanti) { UseShellExecute = true })?.Dispose(); }
    /// <summary>ChatGPT'nin bilgisayar programı bağlantılarını bu dosyadan okur. Metni sayfa hazırlar (src/ai-bagla.ts).</summary>
    static string GptAyar { get { string k = Environment.GetEnvironmentVariable("CODEX_HOME"); return Path.Combine(string.IsNullOrEmpty(k) ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".codex") : k, "config.toml"); } }
    /// <summary>Program kaldırılırken: ChatGPT'ye eklenen bölüm yazdığımız gibi duruyorsa çıkarılır, kişi değiştirdiyse dokunulmaz</summary>
    public static void GptBirak() {
      string y = GptAyar; if (!File.Exists(y)) return; string m = File.ReadAllText(y); foreach (string n in new[] { "\r\n", "\n" }) { string b = "[mcp_servers.mynd-eskiz]" + n + "command = '" + Application.ExecutablePath + "'" + n + "args = ['--mcp', 'chatgpt']" + n; int i = m.IndexOf(b, StringComparison.Ordinal); if (i < 0 || i > 0 && m[i - 1] != '\n') continue; string s = m.Substring(i + b.Length), o = m.Substring(0, i); if (s.TrimStart('\r', '\n').Length > 0 && !s.TrimStart('\r', '\n').StartsWith("[") || (o + s).Contains("mynd-eskiz")) return; GptYaz(m, o.TrimEnd('\r', '\n') + (o.Trim().Length > 0 ? n : "") + (s.Trim().Length > 0 ? n + s.TrimStart('\r', '\n') : "")); return; }
    }
    static object GptOku() { string y = GptAyar; return new { yol = y, exe = Application.ExecutablePath, var = Directory.Exists(Path.GetDirectoryName(y)), metin = File.Exists(y) ? File.ReadAllText(y) : "" }; }
    static void GptYaz(string eski, string yeni) { string y = GptAyar, g = y + ".mynd-yeni"; bool v = File.Exists(y); if ((v ? File.ReadAllText(y) : "") != eski) throw new IOException("ChatGPT ayar dosyası bu sırada değişti. Yeniden dene."); File.WriteAllText(g, yeni, new UTF8Encoding(false)); if (v) File.Replace(g, y, y + ".mynd-yedek"); else File.Move(g, y); }

    static long Say(Veri v, string k) => Convert.ToInt64(v[k]);
    static string Ara(Veri v) => Path.Combine(Program.Yer, "ara", Say(v, "no") + ".tmp");
    static string Al(Veri v, string k) => v.TryGetValue(k, out object o) ? o as string : null;
    async Task<object> Yap(Veri v) {
      switch (Al(v, "is")) {
        case "klasor": return Klasor;
        case "klasorSec": return KlasorSec();
        case "klasorSifirla": Ayar.Yaz("klasor", null); return Klasor;
        case "klasorAc": Directory.CreateDirectory(Klasor); Process.Start(new ProcessStartInfo(Klasor) { UseShellExecute = true })?.Dispose(); return null;
        case "parca": { string y = Ara(v), b = Al(v, "b64"); bool ilk = Say(v, "yer") == 0; await Task.Run(() => { byte[] d = Convert.FromBase64String(b); Directory.CreateDirectory(Path.GetDirectoryName(y)); using (var f = new FileStream(y, ilk ? FileMode.Create : FileMode.Append, FileAccess.Write)) f.Write(d, 0, d.Length); }); return null; }
        case "kaydet": { string k = Klasor, ad = Al(v, "ad"), y = Ara(v); return await Task.Run(() => Kaydet(k, ad, y)); }
        case "gelen": { hazir = true; string[] l = gelen.ToArray(); gelen.Clear(); if (l.Length == 0) return null; int n = okunan.Count; okunan.AddRange(l); return new { metin = "", dosyalar = l.Select((f, i) => new { ad = Path.GetFileName(f), tur = "", no = n + i, boy = new FileInfo(f).Length }).ToArray() }; }
        case "gelenParca": { string y = okunan[(int)Say(v, "no")]; long i = Say(v, "yer"); int boy = (int)Say(v, "boy"); return await Task.Run(() => { using (var f = new FileStream(y, FileMode.Open, FileAccess.Read, FileShare.ReadWrite)) { f.Position = i; var b = new byte[Math.Min(boy, Math.Max(0, f.Length - i))]; int o = 0; for (int r; o < b.Length && (r = f.Read(b, o, b.Length - o)) > 0;) o += r; return Convert.ToBase64String(b, 0, o); } }); }
        case "oku": { string g = Ayar.Oku("gizli:" + Al(v, "ad")); if (g == null) return null; try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(g), null, DataProtectionScope.CurrentUser)); } catch (Exception e) when (e is CryptographicException || e is FormatException) { return null; } }
        case "sakla": { string d = Al(v, "deger"); Ayar.Yaz("gizli:" + Al(v, "ad"), d == null ? null : Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(d), null, DataProtectionScope.CurrentUser))); return null; }
        case "pano": return Clipboard.ContainsText() ? Clipboard.GetText() : "";
        case "giris": return await Giris(Al(v, "url"));
        case "gonder": return await Gonder(Al(v, "url"), Al(v, "govde"));
        case "aiHazir": foreach (var y in aiBekler.Values) y.TrySetResult(Mcp.Olmadi("MYND Eskiz bu sırada yenilendi. " + Mcp.Belki)); aiHazir.TrySetResult(true); return null; // sayfa yeniden yüklendiyse eski istekler yanıtsız kalmasın
        case "aiYanit": { if (aiBekler.TryGetValue(Say(v, "no"), out var y)) y.TrySetResult(Al(v, "yanit")); return null; }
        case "claudeBagla": ClaudeBagla(); return null;
        case "claudeDosya": Process.Start("explorer.exe", "/select,\"" + Uzanti + "\"")?.Dispose(); return null;
        case "gptOku": return GptOku();
        case "gptYaz": GptYaz(Al(v, "eski"), Al(v, "yeni")); return null;
        case "kapandi": BeginInvoke((Action)Close); return null;
        default: throw new InvalidOperationException("Bilinmeyen iş: " + Al(v, "is"));
      }
    }

    /* ---- çıktı klasörü: MYND Köprü ile aynı kural ---- */
    static string Klasor { get { string s = Ayar.Oku("klasor"); if (s != null) return s; string k = @"F:\outputs"; return Path.Combine(Directory.Exists(k) ? Path.Combine(k, "eskiz") : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "MYND Eskiz"), "cikti"); } }
    string KlasorSec() { string y = Klasor; while (!Directory.Exists(y) && Path.GetDirectoryName(y) != null) y = Path.GetDirectoryName(y); string s = KlasorPenceresi.Sor(Handle, "Dışa aktarılan dosyalar nereye yazılsın?", y); if (s == null) throw new Vazgecti(); Ayar.Yaz("klasor", s); return s; }
    static string Kaydet(string k, string ad, string ara) {
      foreach (char c in Path.GetInvalidFileNameChars()) ad = ad.Replace(c, '_'); Directory.CreateDirectory(k); int n = ad.EndsWith(".bim.json", StringComparison.OrdinalIgnoreCase) ? ad.Length - 9 : ad.Length - Path.GetExtension(ad).Length;
      for (int i = 1; ; i++) { string y = Path.Combine(k, i > 1 ? $"{ad.Substring(0, n)} ({i}){ad.Substring(n)}" : ad); if (File.Exists(y) || Directory.Exists(y)) continue; try { File.Copy(ara, y, false); } catch (IOException) when (File.Exists(y) && new FileInfo(y).Length != new FileInfo(ara).Length) { File.Delete(y); throw; } File.Delete(ara); return y; }
    }

    /* ---- Google girişi: kişinin kendi tarayıcısında açılır, 127.0.0.1'e döner ---- */
    void DinlemeyiBirak() { var d = dinleyen; dinleyen = null; d?.Stop(); }
    async Task<object> Giris(string url) {
      DinlemeyiBirak(); var s = new TcpListener(IPAddress.Loopback, 0); s.Start(8); int port = ((IPEndPoint)s.LocalEndpoint).Port; var u = new Uri(url.Replace("__PORT__", port.ToString()));
      if (u.Host != "accounts.google.com" && !(deneme && u.IsLoopback)) { s.Stop(); throw new InvalidOperationException("İzin verilmeyen adres."); } dinleyen = s;
      try {
        Disarda(u.AbsoluteUri); var son = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously); _ = Task.Run(async () => { try { while (true) { TcpClient c = await s.AcceptTcpClientAsync(); _ = Task.Run(() => { string q = Karsila(c); if (q != null) son.TrySetResult(q); }); } } catch (Exception e) when (e is ObjectDisposedException || e is SocketException || e is InvalidOperationException) { son.TrySetException(new Vazgecti()); } });
        if (await Task.WhenAny(son.Task, Task.Delay(TimeSpan.FromMinutes(10))) != son.Task) throw new TimeoutException("Giriş süresi doldu. Yeniden dene."); string sorgu = await son.Task; One(); return new { sorgu, port };
      } finally { s.Stop(); if (dinleyen == s) dinleyen = null; }
    }
    /// <summary>Tarayıcının açtığı bağlantıyı yanıtlar; Google'ın dönüşüyse sorgusunu verir</summary>
    static string Karsila(TcpClient c) {
      try { using (c) { c.ReceiveTimeout = c.SendTimeout = 20000; NetworkStream a = c.GetStream(); var g = new StreamReader(a, Encoding.ASCII); string[] p = (g.ReadLine() ?? "").Split(' '); while (!string.IsNullOrEmpty(g.ReadLine())) { } // istek sonuna dek okunmazsa tarayıcı “bağlantı kesildi” der
        string y = p.Length > 1 ? p[1] : ""; bool o = y.StartsWith("/?") && y.Contains("state=");
        byte[] b = Encoding.UTF8.GetBytes(o ? "<!DOCTYPE html><html lang=tr><meta charset=utf-8><title>MYND Eskiz</title><body style='font:18px system-ui;margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:10px;color:#1d2433;background:#eef1f6'><b>Giriş tamamlandı</b><span>Bu sekmeyi kapatıp MYND Eskiz’e dönebilirsin.</span></body></html>" : ""); byte[] h = Encoding.ASCII.GetBytes($"HTTP/1.1 {(o ? "200 OK" : "404 Not Found")}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {b.Length}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        a.Write(h, 0, h.Length); a.Write(b, 0, b.Length); a.Flush(); return o ? y.Substring(2) : null; } } catch (Exception e) when (e is IOException || e is SocketException || e is InvalidOperationException) { return null; }
    }
    static readonly HttpClient Ag = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
    static async Task<object> Gonder(string url, string govde) {
      var u = new Uri(url); if (u.Scheme != "https" || u.Host != "oauth2.googleapis.com") throw new InvalidOperationException("İzin verilmeyen adres.");
      try { using (var r = await Ag.PostAsync(u, new StringContent(govde, Encoding.UTF8, "application/x-www-form-urlencoded"))) return new { durum = (int)r.StatusCode, metin = await r.Content.ReadAsStringAsync() }; } catch (Exception e) when (e is HttpRequestException || e is TaskCanceledException) { throw new IOException("Google’a ulaşılamadı."); }
    }
  }

  /// <summary>Windows'un güncel klasör seçicisi (WinForms'unki eski ağaç penceresini açar)</summary>
  static class KlasorPenceresi {
    public static string Sor(IntPtr p, string baslik, string ilk) {
      var d = (IFileDialog)new FileOpenDialog(); try { d.GetOptions(out uint o); d.SetOptions(o | 0x20 | 0x40); d.SetTitle(baslik); if (SHCreateItemFromParsingName(ilk, IntPtr.Zero, typeof(IShellItem).GUID, out IShellItem k) == 0) d.SetFolder(k); if (d.Show(p) != 0) return null; d.GetResult(out IShellItem s); s.GetDisplayName(0x80058000, out string y); return y; } finally { Marshal.FinalReleaseComObject(d); }
    }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHCreateItemFromParsingName(string y, IntPtr b, [MarshalAs(UnmanagedType.LPStruct)] Guid g, out IShellItem i);
    [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")] class FileOpenDialog { }
    [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFileDialog {
      [PreserveSig] int Show(IntPtr p); void SetFileTypes(uint n, IntPtr t); void SetFileTypeIndex(uint i); void GetFileTypeIndex(out uint i); void Advise(IntPtr e, out uint c); void Unadvise(uint c); void SetOptions(uint o); void GetOptions(out uint o); void SetDefaultFolder(IShellItem i); void SetFolder(IShellItem i); void GetFolder(out IShellItem i); void GetCurrentSelection(out IShellItem i); void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string s); void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string s); void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string s); void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string s); void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string s); void GetResult(out IShellItem i);
    }
    [ComImport, Guid("43826d1e-e718-42ee-bc55-a1e261c37bfe"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItem { void BindToHandler(IntPtr b, IntPtr h, IntPtr r, out IntPtr v); void GetParent(out IShellItem i); void GetDisplayName(uint t, [MarshalAs(UnmanagedType.LPWStr)] out string s); }
  }
}
