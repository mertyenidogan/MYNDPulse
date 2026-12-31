using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Pulse {
  /// <summary>
  /// Widget'ın penceresi: çerçevesiz, görev çubuğunda durmaz. Masaüstüne tutunur (öbür pencerelerin arkasında kalır, Win+D'de kaybolmaz)
  /// ya da istenirse hep üstte durur. Yeri, takılı ekranların düzenine göre ayrı ayrı hatırlanır: geniş ekran takılınca oradaki,
  /// dizüstü tek başınayken kendi yerine geçer. Boyunu sayfa bildirir; pencere en yakın köşeden büyür.
  /// </summary>
  sealed class Pencere : SaydamPencere {
    public static readonly CultureInfo Tr = new CultureInfo("tr-TR");
    const string Host = "mynd-pulse.example", Adres = "https://" + Host + "/index.html", Baslat = @"Software\Microsoft\Windows\CurrentVersion\Run", Ad = "MYND Pulse", PulseSite = "https://www.mynd.com.tr/pulse"; const int Pay = 12, Yapis = 28, Kisayol = 1;
    readonly NotifyIcon tepsi = new NotifyIcon(); readonly ContextMenuStrip menu = new ContextMenuStrip(); readonly Sunucu sunucu; readonly Timer duzen = new Timer { Interval = 900 }, duvarBak = new Timer { Interval = 20000 };
    readonly int gorevCubugu = RegisterWindowMessage("TaskbarCreated"); Size boy = new Size(380, 170); bool goruldu, kapaniyor, onde, tasiniyor, kendim; string mod, kapsam, duvarImza, sonTon; Bitmap duvar; Rectangle duvarYeri; Giris giris; const int DuvarBol = 8;
    /// <summary>Pencereyi Windows kapattıysa (Gezgin yeniden başlayınca olur) program kendini yeniden açar</summary>
    public bool BastanAc => !kapaniyor;
    /// <summary>"yazi": zeminsiz, duvar kâğıdına yazılmış gibi; "kart": zeminli</summary>
    string Stil { get => Ayar.Oku("stil", "yazi"); set => Ayar.Yaz("stil", value); }
    static double YaziBoyu => double.TryParse(Ayar.Oku("yaziBoyu", "1"), NumberStyles.Float, CultureInfo.InvariantCulture, out double d) ? Math.Max(.7, Math.Min(2, d)) : 1;
    /// <summary>Menüden açılıp kapananlar: iki bildirim, widget'taki iki bölüm. Hepsi baştan açıktır</summary>
    static bool Acik(string k) => Ayar.Oku(k, "1") == "1"; static object Secim => new { toplanti = Acik("bildirToplanti"), teslim = Acik("bildirTeslim"), ekip = Acik("ekipBugun"), aksam = Acik("aksamOzeti") };
    bool Ustte { get => Ayar.Oku("ustte") == "1"; set => Ayar.Yaz("ustte", value ? "1" : null); }

    public Pencere() {
      mod = Ayar.Oku("mod", "normal"); kapsam = Ayar.Oku("kapsam", "ben"); Text = Ad; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); Bounds = Hesapla();
      sunucu = new Sunucu(Ayar.Oku("sunucu", Sunucu.Varsayilan), () => { try { BeginInvoke((Action)(() => Yolla(new { olay = "sunucu", sunucu = sunucu.Ozet() }))); } catch (InvalidOperationException) { } });
      menu.Font = new Font("Segoe UI", 10f); menu.ShowImageMargin = false; menu.ShowCheckMargin = true; menu.Opening += (s, e) => { MenuKur(); e.Cancel = false; };
      tepsi.Icon = Icon; tepsi.Text = Ad; tepsi.ContextMenuStrip = menu; tepsi.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) OneGetir(); }; tepsi.BalloonTipClicked += (s, e) => OneGetir(); tepsi.Visible = true;
      duzen.Tick += (s, e) => { duzen.Stop(); Yerles(); EkranBildir(); }; SystemEvents.DisplaySettingsChanged += EkranDegisti; SystemEvents.UserPreferenceChanged += TercihDegisti; duvarBak.Tick += (s, e) => TonBildir(); duvarBak.Start(); Load += async (s, e) => { Tutun(); RegisterHotKey(Handle, Kisayol, 0x4000 | 0x8 | 0x1, (int)Keys.P); await Basla(); };
    }
    async Task Basla() {
      try {
        var ort = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Yer, "veri"), new CoreWebView2EnvironmentOptions(Program.Deneme ? Environment.GetEnvironmentVariable("MYND_PULSE_BAYRAK") : null, "tr")); CoreWebView2 c = await SayfaKur(ort); Buyutme = YaziBoyu; CoreWebView2Settings a = c.Settings;
        a.AreDevToolsEnabled = Program.Deneme; a.AreDefaultContextMenusEnabled = false; a.IsStatusBarEnabled = false; a.IsZoomControlEnabled = false; a.IsPinchZoomEnabled = false; a.IsSwipeNavigationEnabled = false; a.AreBrowserAcceleratorKeysEnabled = false; a.IsPasswordAutosaveEnabled = false; a.IsGeneralAutofillEnabled = false; a.IsNonClientRegionSupportEnabled = true; // başlıktan tutup taşıma
        string surum = File.GetLastWriteTimeUtc(Path.Combine(Www, "index.html")).Ticks.ToString(); if (Ayar.Oku("surum") != surum) { await c.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); Ayar.Yaz("surum", surum); } // yeni sürümde eski sayfa önbellekten gelmesin
        c.SetVirtualHostNameToFolderMapping(Host, Www, CoreWebView2HostResourceAccessKind.DenyCors);
        c.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny; c.NewWindowRequested += (s, e) => e.Handled = true; c.NavigationStarting += (s, e) => { if (!Bizim(e.Uri)) e.Cancel = true; };
        c.WebMessageReceived += (s, e) => { if (!Bizim(e.Source)) return; string m = e.TryGetWebMessageAsString(); BeginInvoke((Action)(async () => await Cagri(m))); };
        c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke((Action)Close); };
        c.Navigate(Adres); await Task.Delay(8000); Goster();
      } catch (WebView2RuntimeNotFoundException) {
        if (MessageBox.Show("MYND Pulse, Microsoft’un ücretsiz WebView2 bileşenini kullanır ve bu bilgisayarda yok.\n\nTamam deyince indirme sayfası açılır. Kurduktan sonra MYND Pulse’ı yeniden aç.", Ad, MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK) Ac("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); Kapat();
      } catch (Exception e) when (!IsDisposed) { Program.Gunluk(e); MessageBox.Show("MYND Pulse açılamadı.\n\n" + e.Message, Ad, MessageBoxButtons.OK, MessageBoxIcon.Error); Kapat(); }
    }
    static string Www => Path.Combine(Application.StartupPath, "www");
    static bool Bizim(string u) => Uri.TryCreate(u, UriKind.Absolute, out var x) && x.Scheme == "https" && x.Host == Host;
    static void Ac(string hedef, string arg = null) { try { Process.Start(arg == null ? new ProcessStartInfo(hedef) { UseShellExecute = true } : new ProcessStartInfo(hedef, arg) { UseShellExecute = true })?.Dispose(); } catch (System.ComponentModel.Win32Exception e) { Program.Gunluk(e); } }
    void Goster() { if (goruldu || IsDisposed) return; goruldu = true; TonBildir(); }
    public void Kapat() { kapaniyor = true; Close(); }
    protected override void OnFormClosing(FormClosingEventArgs e) { base.OnFormClosing(e); if (e.CloseReason == CloseReason.WindowsShutDown || e.CloseReason == CloseReason.TaskManagerClosing || e.CloseReason == CloseReason.UserClosing) kapaniyor = true; }
    protected override void Dispose(bool d) { if (d) { SystemEvents.DisplaySettingsChanged -= EkranDegisti; SystemEvents.UserPreferenceChanged -= TercihDegisti; giris?.Dispose(); sunucu.Dispose(); duzen.Dispose(); duvarBak.Dispose(); duvar?.Dispose(); tepsi.Visible = false; tepsi.Dispose(); menu.Dispose(); } base.Dispose(d); }

    /* ---- yer: ekran düzeni başına "ekran | yatay kenar | dikey kenar | uzaklıklar" ---- */
    float Olcek { get { int d = IsHandleCreated ? GetDpiForWindow(Handle) : 0; return d > 0 ? d / 96f : 1; } }
    static string Kare(Rectangle r) => $"{r.X},{r.Y},{r.Width},{r.Height}";
    static string Duzen => "yer " + string.Join(" ", Screen.AllScreens.Select(s => Kare(s.Bounds)).OrderBy(s => s, StringComparer.Ordinal));
    /// <summary>Kayıtlı yer; bu düzen ilk kez görülüyorsa en geniş ekranın sağ üstü</summary>
    static (Screen ekran, bool sag, bool alt, int dx, int dy) Kayitli() {
      string[] p = (Ayar.Oku(Duzen) ?? "").Split('|'); if (p.Length == 5 && int.TryParse(p[3], out int dx) && int.TryParse(p[4], out int dy)) { Screen e = Screen.AllScreens.FirstOrDefault(s => Kare(s.Bounds) == p[0]); if (e != null) return (e, p[1] == "sag", p[2] == "alt", dx, dy); }
      Screen g = Screen.AllScreens.OrderByDescending(s => (long)s.WorkingArea.Width * s.WorkingArea.Height).First(); return (g, true, false, Pay * 2, Pay * 2);
    }
    static float EkranOlcegi(Screen s) { try { if (GetDpiForMonitor(MonitorFromPoint(new Point(s.Bounds.X + s.Bounds.Width / 2, s.Bounds.Y + s.Bounds.Height / 2), 2), 0, out uint x, out _) == 0) return x / 96f; } catch (DllNotFoundException) { } return 1; }
    Rectangle Hesapla() {
      var (s, sag, alt, dx, dy) = Kayitli(); Rectangle a = s.WorkingArea; float o = EkranOlcegi(s); int en = Math.Min((int)Math.Round(boy.Width * o * YaziBoyu), a.Width), yuk = Math.Min((int)Math.Round(boy.Height * o * YaziBoyu), a.Height);
      int x = sag ? a.Right - dx - en : a.X + dx, y = alt ? a.Bottom - dy - yuk : a.Y + dy, p = (int)(Pay * o); return new Rectangle(Sinirla(x, a.X + p, a.Right - p - en), Sinirla(y, a.Y + p, a.Bottom - p - yuk), en, yuk);
    }
    static int Sinirla(int v, int a, int b) => b < a ? Math.Max(a - Pay, b) : Math.Max(a, Math.Min(b, v));
    void Yerles() { if (IsDisposed || tasiniyor) return; Rectangle r = Hesapla(); if (Bounds != r) Bounds = r; Rectangle s = Hesapla(); if (Bounds != s) Bounds = s; TonBildir(); }
    /// <summary>Taşıma bitince: kenara yakınsa yapışır, yeri en yakın köşeye göre saklanır</summary>
    void YerSakla() {
      Screen s = Screen.FromRectangle(Bounds); Rectangle a = s.WorkingArea; float o = EkranOlcegi(s); int sol = Left - a.X, sagda = a.Right - Right, ust = Top - a.Y, altta = a.Bottom - Bottom, y = (int)(Yapis * o), p = (int)(Pay * o); bool sag = sagda < sol, alt = altta < ust; int dx = sag ? sagda : sol, dy = alt ? altta : ust;
      Ayar.Yaz(Duzen, string.Join("|", Kare(s.Bounds), sag ? "sag" : "sol", alt ? "alt" : "ust", (dx < y ? p : dx).ToString(CultureInfo.InvariantCulture), (dy < y ? p : dy).ToString(CultureInfo.InvariantCulture))); Yerles(); EkranBildir();
    }
    void EkranDegisti(object s, EventArgs e) { try { BeginInvoke((Action)(() => { duzen.Stop(); duzen.Start(); })); } catch (InvalidOperationException) { } }
    /// <summary>Sayfanın kullanabileceği en büyük alan (ölçeksiz piksel)</summary>
    static Size EkranAl() { Screen s = Kayitli().ekran; double o = EkranOlcegi(s) * YaziBoyu; return new Size((int)(s.WorkingArea.Width / o) - 2 * Pay, (int)(s.WorkingArea.Height / o) - 2 * Pay); }
    void EkranBildir() { Size e = EkranAl(); Yolla(new { olay = "ekran", en = e.Width, boy = e.Height }); }

    /* ---- duvar kâğıdı: yazı rengi arkasındaki resme göre ---- */
    object Ton() {
      Screen e = Screen.FromRectangle(Bounds); string z = Duvar.Imza(); if (duvar == null || z != duvarImza || duvarYeri != e.Bounds) { duvar?.Dispose(); duvar = Duvar.Ciz(e.Bounds, DuvarBol); duvarImza = z; duvarYeri = e.Bounds; }
      var r = new Rectangle((Left - e.Bounds.X) / DuvarBol, (Top - e.Bounds.Y) / DuvarBol, Width / DuvarBol, Height / DuvarBol); string renk = Ayar.Oku("renk", "oto"); var (yazi, doku, karisik) = Duvar.Olc(duvar, r, renk == "oto" ? null : renk); return new { yazi, doku = Math.Round(doku, 2), karisik };
    }
    void TonBildir() { if (!goruldu || IsDisposed || Stil != "yazi") return; object t = Ton(); string s = t.ToString(); if (s == sonTon) return; sonTon = s; Yolla(new { olay = "ton", ton = t }); }
    void TercihDegisti(object s, UserPreferenceChangedEventArgs e) { if (e.Category == UserPreferenceCategory.Desktop || e.Category == UserPreferenceCategory.General) try { BeginInvoke((Action)TonBildir); } catch (InvalidOperationException) { } }
    /// <summary>Başka pencerelerin üstündeyken yazının altına zemin gelir, yoksa okunmaz</summary>
    void OndeBildir() => Yolla(new { olay = "onde", onde = onde || Ustte });

    /* ---- katman ---- */
    void Tutun() {
      IntPtr sahip = Ustte ? IntPtr.Zero : FindWindow("Progman", null); SetWindowLongPtr(Handle, -8, sahip); // sahibi masaüstü olan pencere "Masaüstünü göster"de gizlenmez
      Sirala((IntPtr)(Ustte ? -1 : -2)); if (!Ustte && !onde) Alta(); OndeBildir();
    }
    void Sirala(IntPtr sonra, uint ek = 0x10) { kendim = true; try { SetWindowPos(Handle, sonra, 0, 0, 0, 0, 0x203 | ek); } finally { kendim = false; } } // NOSIZE | NOMOVE | NOOWNERZORDER | NOACTIVATE
    /// <summary>Masaüstünün hemen üstüne iner. Sahibi masaüstü olan pencerede HWND_BOTTOM işe yaramadığı için en alttaki programın altına konur</summary>
    void Alta() {
      IntPtr masa = FindWindow("Progman", null); if (masa == IntPtr.Zero) { Sirala((IntPtr)1); return; }
      IntPtr u = masa; for (int i = 0; i < 2000; i++) { u = GetWindow(u, 3); if (u == IntPtr.Zero) break; var s = new StringBuilder(64); GetClassName(u, s, 64); if (u != Handle && s.ToString() != "WorkerW" && IsWindowVisible(u) && !Masa(u)) break; }
      Sirala(u);
    }
    /// <summary>Raf'ın masa düzeni her zaman en alttadır; widget onun üstünde durur</summary>
    static bool Masa(IntPtr h) { var s = new StringBuilder(32); GetWindowText(h, s, 32); return s.ToString() == "MYND Masa"; }
    protected override void BaslikSagTik() { SetForegroundWindow(Handle); menu.Show(Cursor.Position); }
    public void OneGetir() { Goster(); onde = true; Sirala((IntPtr)(-1), 0x40); SetForegroundWindow(Handle); Activate(); Odakla(); OndeBildir(); }
    protected override void OnActivated(EventArgs e) { base.OnActivated(e); if (!onde && !Ustte && goruldu) BeginInvoke((Action)(() => { if (!onde && !Ustte) Alta(); })); }
    protected override void OnDeactivate(EventArgs e) { base.OnDeactivate(e); if (!onde || menu.Visible) return; onde = false; if (!Ustte) BeginInvoke((Action)Tutun); }
    [StructLayout(LayoutKind.Sequential)] struct WindowPos { public IntPtr hwnd, sonra; public int x, y, cx, cy; public uint bayrak; }
    protected override void WndProc(ref Message m) {
      if (m.Msg == 0x46 && !kendim && !onde && goruldu && !Ustte) { var p = Marshal.PtrToStructure<WindowPos>(m.LParam); if ((p.bayrak & 0x4) == 0) { p.bayrak |= 0x4; Marshal.StructureToPtr(p, m.LParam, false); } } // WM_WINDOWPOSCHANGING: tıklanınca da sırası değişmez
      else if (m.Msg == 0x231) tasiniyor = true; else if (m.Msg == 0x232) { tasiniyor = false; BeginInvoke((Action)YerSakla); }
      else if (m.Msg == 0x2E0) { float o = (m.WParam.ToInt32() & 0xFFFF) / 96f; Size = new Size((int)Math.Round(boy.Width * o * YaziBoyu), (int)Math.Round(boy.Height * o * YaziBoyu)); m.Result = IntPtr.Zero; if (!tasiniyor) EkranDegisti(null, null); return; } // WM_DPICHANGED
      else if (m.Msg == 0x312 && (int)m.WParam == Kisayol) { OneGetir(); Yolla(new { olay = "odak" }); }
      else if (m.Msg == 0x1A && (int)m.WParam == 0x2F) EkranDegisti(null, null); // görev çubuğu yer değiştirdi
      else if (m.Msg == gorevCubugu) BeginInvoke((Action)Tutun);
      base.WndProc(ref m);
    }

    /* ---- menü ---- */
    void MenuKur() {
      menu.Items.Clear(); Action<string, bool, Action> ekle = (ad, isaret, f) => menu.Items.Add(new ToolStripMenuItem(ad, null, (s, e) => f()) { Checked = isaret }); Action cizgi = () => menu.Items.Add(new ToolStripSeparator());
      ekle("Görev ekle    Win+Alt+P", false, () => { OneGetir(); Yolla(new { olay = "odak" }); }); cizgi();
      foreach (var x in new[] { new[] { "ozet", "Özet" }, new[] { "normal", "Normal" }, new[] { "detay", "Detaylı" } }) ekle(x[1], mod == x[0], () => { mod = x[0]; Ayar.Yaz("mod", mod); Yolla(new { olay = "mod", mod }); }); cizgi();
      foreach (var x in new[] { new[] { "ben", "Benim işlerim" }, new[] { "ekip", "Bütün ekip" } }) ekle(x[1], kapsam == x[0], () => { kapsam = x[0]; Ayar.Yaz("kapsam", kapsam); Yolla(new { olay = "kapsam", kapsam }); }); cizgi();
      ekle("Masaüstüne yazılmış", Stil == "yazi", () => StilSec("yazi")); ekle("Kart", Stil == "kart", () => StilSec("kart"));
      Action<string, string, string, string[][], Action> alt = (ad, k, yoksa, l, f) => { var u = new ToolStripMenuItem(ad); foreach (var x in l) u.DropDownItems.Add(new ToolStripMenuItem(x[1], null, (s, e) => { Ayar.Yaz(k, x[0]); f(); }) { Checked = Ayar.Oku(k, yoksa) == x[0] }); menu.Items.Add(u); };
      alt("Yazı boyu", "yaziBoyu", "1", new[] { new[] { "0.88", "Küçük" }, new[] { "1", "Orta" }, new[] { "1.2", "Büyük" }, new[] { "1.45", "Çok büyük" } }, () => { Buyutme = YaziBoyu; EkranBildir(); Yerles(); });
      if (Stil == "yazi") alt("Yazı rengi", "renk", "oto", new[] { new[] { "oto", "Duvar kâğıdına göre" }, new[] { "acik", "Açık" }, new[] { "koyu", "Koyu" } }, () => { sonTon = null; TonBildir(); }); cizgi();
      Action<string, string[][]> coklu = (ad, l) => { var u = new ToolStripMenuItem(ad); foreach (var x in l) u.DropDownItems.Add(new ToolStripMenuItem(x[1], null, (s, e) => { Ayar.Yaz(x[0], Acik(x[0]) ? "0" : null); Yolla(new { olay = "secim", secim = Secim }); }) { Checked = Acik(x[0]) }); menu.Items.Add(u); };
      coklu("Bildirimler", new[] { new[] { "bildirToplanti", "Toplantıya 10 dakika kala" }, new[] { "bildirTeslim", "Teslim günü sabahı" } }); coklu("Bölümler", new[] { new[] { "ekipBugun", "Ekip bugün" }, new[] { "aksamOzeti", "Akşam özeti" } }); cizgi();
      ekle("Hep üstte dur", Ustte, () => { Ustte = !Ustte; onde = false; Tutun(); }); ekle("Windows ile başlat", AcilistaVar, () => AcilistaVar = !AcilistaVar); cizgi();
      ekle("Pulse sitesini aç", false, () => Ac(PulseSite)); ekle("Sunucu klasörünü seç…", false, KlasorSec); ekle("Google hesabından çık", false, () => Yolla(new { olay = "cikis" })); cizgi(); ekle("MYND Pulse’ı kapat", false, Kapat);
    }
    void StilSec(string s) { Stil = s; sonTon = null; if (s == "kart") DoluYerler(null); TonBildir(); Yolla(new { olay = "stil", stil = s }); }
    static bool AcilistaVar {
      get { using (var k = Registry.CurrentUser.OpenSubKey(Baslat)) return k?.GetValue(Ad) is string; }
      set { using (var k = Registry.CurrentUser.CreateSubKey(Baslat)) if (value) k.SetValue(Ad, "\"" + Application.ExecutablePath + "\""); else k.DeleteValue(Ad, false); }
    }
    void KlasorSec() { using (var d = new FolderBrowserDialog { Description = "Yeni dosyaları izlenecek sunucu klasörünü seç. Widget bu klasöre yalnız bakar, hiçbir şeyi değiştirmez.", SelectedPath = Directory.Exists(sunucu.Kok) ? sunucu.Kok : "", ShowNewFolderButton = false }) if (d.ShowDialog(this) == DialogResult.OK) { Ayar.Yaz("sunucu", d.SelectedPath); sunucu.Kok = d.SelectedPath; } }

    /* ---- sayfanın istekleri (bkz. src/kabuk.ts) ---- */
    void Yolla(object o) { try { if (!IsDisposed && Sayfa != null) Sayfa.PostWebMessageAsJson(Ayar.Json.Serialize(o)); } catch (Exception e) when (e is COMException || e is InvalidOperationException) { Program.Gunluk(e); } }
    async Task Cagri(string s) {
      Veri v; try { v = Ayar.Json.Deserialize<Veri>(s); } catch (ArgumentException) { return; } if (v == null || !v.TryGetValue("n", out object n)) return;
      try { object o = Yap(v); Yolla(new { n, ok = o }); } catch (Exception e) { Program.Gunluk(e); Yolla(new { n, hata = e.Message }); } await Task.CompletedTask;
    }
    object Yap(Veri v) {
      switch (Giris.Al(v, "is")) {
        case "basla": { Size e = EkranAl(); return new { mod, kapsam, en = e.Width, boy = e.Height, sunucu = sunucu.Ozet(), stil = Stil, ton = Ton(), onde = onde || Ustte, secim = Secim }; }
        case "boy": boy = new Size(Sinirla(Convert.ToInt32(v["en"]), 200, 4000), Sinirla(Convert.ToInt32(v["boy"]), 60, 4000)); Yerles(); Goster(); return null;
        case "dolu": DoluYerler(v.TryGetValue("yerler", out object l) && l is System.Collections.IEnumerable d2 ? d2.OfType<System.Collections.IEnumerable>().Select(x => x.Cast<object>().Select(Convert.ToInt32).ToArray()).Where(x => x.Length == 4).Select(x => new Rectangle(x[0], x[1], x[2], x[3])).ToArray() : null); return null;
        case "mod": mod = Secenek(v, "mod", "ozet", "normal", "detay"); Ayar.Yaz("mod", mod); return null;
        case "kapsam": kapsam = Secenek(v, "kapsam", "ben", "ekip"); Ayar.Yaz("kapsam", kapsam); return null;
        case "bildir": tepsi.ShowBalloonTip(10000, Kisalt(Giris.Al(v, "baslik"), 60), Kisalt(Giris.Al(v, "metin"), 240), ToolTipIcon.None); return null; // Windows 10 ve 11 bunu kendi bildirimi olarak gösterir; "Rahatsız etme" açıkken göstermez
        case "menu": SetForegroundWindow(Handle); menu.Show(Cursor.Position); return null;
        case "giris": GirisBaslat(); return null;
        case "girisVazgec": giris?.Dispose(); giris = null; return null;
        case "ac": {
          string y = Giris.Al(v, "yol"); if (y == null || !sunucu.Icinde(y)) throw new InvalidOperationException("Bu yer açılamadı."); bool d = Directory.Exists(y); if (!d && !File.Exists(y)) throw new InvalidOperationException("Dosya artık yerinde değil."); Ac("explorer.exe", d ? "\"" + y + "\"" : "/select,\"" + y + "\""); return null;
        }
        default: throw new InvalidOperationException("Bilinmeyen istek.");
      }
    }
    static string Kisalt(string s, int n) => string.IsNullOrWhiteSpace(s) ? Ad : s.Length <= n ? s : s.Substring(0, n - 1) + "…";
    static string Secenek(Veri v, string k, params string[] l) { string x = Giris.Al(v, k); if (!l.Contains(x)) throw new InvalidOperationException("Bilinmeyen değer."); return x; }
    async void GirisBaslat() {
      giris?.Dispose(); Giris g; try { g = giris = new Giris(Www); } catch (Exception e) when (e is System.Net.HttpListenerException || e is System.Net.Sockets.SocketException) { Program.Gunluk(e); Yolla(new { olay = "girisBitti", hata = "Giriş sayfası açılamadı. Bilgisayarı yeniden başlatıp dene." }); return; }
      if (Program.Deneme) File.WriteAllText(Path.Combine(Program.Yer, "giris-adresi.txt"), g.Adres); else Ac(g.Adres); Veri k = null; try { k = await g.Bekle(TimeSpan.FromMinutes(10)); } catch (Exception e) { Program.Gunluk(e); } if (giris != g) return; giris = null; g.Dispose();
      if (k == null) Yolla(new { olay = "girisBitti" }); else { Yolla(new { olay = "kimlik", idToken = Giris.Al(k, "idToken"), accessToken = Giris.Al(k, "accessToken") }); OneGetir(); }
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int RegisterWindowMessage(string s);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string sinif, string ad);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr sonra, int x, int y, int cx, int cy, uint b);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint yon);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint d, int tus);
    [DllImport("user32.dll")] static extern int GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(Point p, uint b);
    [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m, int tur, out uint x, out uint y);
  }
}
