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
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Raf {
  /// <summary>
  /// Raf'ın penceresi: çerçevesiz, görev çubuğunda durmaz. Masaüstüne tutunur (öbür pencerelerin arkasında kalır, Win+D'de kaybolmaz)
  /// ya da istenirse hep üstte durur. Yeri, takılı ekranların düzenine göre ayrı ayrı hatırlanır: geniş ekran takılınca oradaki,
  /// dizüstü tek başınayken kendi yerine geçer. Boyunu sayfa bildirir; pencere en yakın köşeden büyür.
  /// </summary>
  sealed class Pencere : Form {
    public static readonly CultureInfo Tr = new CultureInfo("tr-TR");
    const string Host = "mynd-raf.example", Adres = "https://" + Host + "/index.html", Baslat = @"Software\Microsoft\Windows\CurrentVersion\Run", Ad = "MYND Raf", VarsayilanArsiv = @"F:\_Masaüstü EX"; const int Pay = 12, Yapis = 28, Kisayol = 1;
    readonly WebView2 w; readonly NotifyIcon tepsi = new NotifyIcon(); readonly ContextMenuStrip menu = new ContextMenuStrip(); readonly Dizin dizin; readonly Masa masa; readonly Tasima tasima; readonly Timer duzen = new Timer { Interval = 900 };
    readonly int gorevCubugu = RegisterWindowMessage("TaskbarCreated"); Size boy = new Size(400, 600); bool goruldu, kapaniyor, onde, tasiniyor, kendim, diyalog; string kisayolAdi = "";
    /// <summary>Pencereyi Windows kapattıysa (Gezgin yeniden başlayınca olur) program kendini yeniden açar</summary>
    public bool BastanAc => !kapaniyor;
    bool SimgeGizli { get => Ayar.Oku("simgeGizli") == "1"; set { Ayar.Yaz("simgeGizli", value ? "1" : null); Masa.Simgeler(!value); Yolla(new { olay = "simge", gizli = value }); } }
    static string Arsiv => Ayar.Oku("arsiv", VarsayilanArsiv);
    bool Ustte { get => Ayar.Oku("ustte") == "1"; set => Ayar.Yaz("ustte", value ? "1" : null); }

    public Pencere() {
      Text = Ad; Color zemin = Koyu ? Color.FromArgb(22, 24, 26) : Color.White; BackColor = zemin; AutoScaleMode = AutoScaleMode.None; FormBorderStyle = FormBorderStyle.None; MaximizeBox = MinimizeBox = false; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; Opacity = 0; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      w = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = zemin }; Controls.Add(w); Bounds = Hesapla();
      dizin = new Dizin(Ayar.Oku("sunucu", Dizin.Varsayilan), () => Haber(() => dizin == null ? null : new { olay = "raf", raf = dizin.Ozet() })); masa = new Masa(() => Haber(() => masa == null ? null : new { olay = "masa", masa = masa.Ogeler() })); tasima = new Tasima(dizin, masa, () => Arsiv, o => Haber(() => o));
      menu.Font = new Font("Segoe UI", 10f); menu.ShowImageMargin = false; menu.ShowCheckMargin = true; menu.Opening += (s, e) => { MenuKur(); e.Cancel = false; };
      tepsi.Icon = Icon; tepsi.Text = Ad; tepsi.ContextMenuStrip = menu; tepsi.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) OneGetir(); }; tepsi.Visible = true;
      duzen.Tick += (s, e) => { duzen.Stop(); Yerles(); EkranBildir(); }; SystemEvents.DisplaySettingsChanged += EkranDegisti; Load += async (s, e) => { Tutun(); KisayolKur(); if (SimgeGizli) Masa.Simgeler(false); await Basla(); };
    }
    static bool Koyu { get { using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")) return k?.GetValue("AppsUseLightTheme") is int i && i == 0; } }
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x80; /* WS_EX_TOOLWINDOW: Alt+Tab'da görünmez */ p.ClassStyle |= 0x20000; /* gölge (Windows 10) */ return p; } }
    protected override bool ShowWithoutActivation => true;
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); int yuvarla = 2; try { DwmSetWindowAttribute(Handle, 33, ref yuvarla, 4); } catch (DllNotFoundException) { } }

    async Task Basla() {
      try {
        var ort = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Yer, "veri"), new CoreWebView2EnvironmentOptions(Program.Deneme ? Environment.GetEnvironmentVariable("MYND_RAF_BAYRAK") : null, "tr")); await w.EnsureCoreWebView2Async(ort); CoreWebView2 c = w.CoreWebView2; CoreWebView2Settings a = c.Settings;
        a.AreDevToolsEnabled = Program.Deneme; a.AreDefaultContextMenusEnabled = false; a.IsStatusBarEnabled = false; a.IsZoomControlEnabled = false; a.IsPinchZoomEnabled = false; a.IsSwipeNavigationEnabled = false; a.AreBrowserAcceleratorKeysEnabled = false; a.IsPasswordAutosaveEnabled = false; a.IsGeneralAutofillEnabled = false; a.IsNonClientRegionSupportEnabled = true; // başlıktan tutup taşıma
        string surum = File.GetLastWriteTimeUtc(Path.Combine(Www, "index.html")).Ticks.ToString(); if (Ayar.Oku("surum") != surum) { await c.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache); Ayar.Yaz("surum", surum); } // yeni sürümde eski sayfa önbellekten gelmesin
        c.SetVirtualHostNameToFolderMapping(Host, Www, CoreWebView2HostResourceAccessKind.DenyCors);
        c.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny; c.NewWindowRequested += (s, e) => e.Handled = true; c.NavigationStarting += (s, e) => { if (!Bizim(e.Uri)) e.Cancel = true; };
        c.WebMessageReceived += (s, e) => { if (!Bizim(e.Source)) return; string m = e.TryGetWebMessageAsString(); var y = e.AdditionalObjects?.OfType<CoreWebView2File>().Select(f => f.Path).Where(f => !string.IsNullOrEmpty(f)).ToArray(); BeginInvoke((Action)(async () => await Cagri(m, y))); };
        c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke((Action)Close); };
        c.Navigate(Adres); await Task.Delay(8000); Goster();
      } catch (WebView2RuntimeNotFoundException) {
        if (MessageBox.Show("MYND Raf, Microsoft’un ücretsiz WebView2 bileşenini kullanır ve bu bilgisayarda yok.\n\nTamam deyince indirme sayfası açılır. Kurduktan sonra MYND Raf’ı yeniden aç.", Ad, MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK) Ac("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); Kapat();
      } catch (Exception e) when (!IsDisposed) { Program.Gunluk(e); MessageBox.Show("MYND Raf açılamadı.\n\n" + e.Message, Ad, MessageBoxButtons.OK, MessageBoxIcon.Error); Kapat(); }
    }
    static string Www => Path.Combine(Application.StartupPath, "www");
    static bool Bizim(string u) => Uri.TryCreate(u, UriKind.Absolute, out var x) && x.Scheme == "https" && x.Host == Host;
    static void Ac(string hedef, string arg = null) { try { Process.Start(arg == null ? new ProcessStartInfo(hedef) { UseShellExecute = true } : new ProcessStartInfo(hedef, arg) { UseShellExecute = true })?.Dispose(); } catch (System.ComponentModel.Win32Exception e) { Program.Gunluk(e); } }
    void Goster() { if (goruldu || IsDisposed) return; goruldu = true; Opacity = 1; }
    public void Kapat() { kapaniyor = true; Close(); }
    protected override void OnFormClosing(FormClosingEventArgs e) { base.OnFormClosing(e); if (e.CloseReason == CloseReason.WindowsShutDown || e.CloseReason == CloseReason.TaskManagerClosing || e.CloseReason == CloseReason.UserClosing) kapaniyor = true; }
    protected override void Dispose(bool d) { if (d) { SystemEvents.DisplaySettingsChanged -= EkranDegisti; if (SimgeGizli) Masa.Simgeler(true); tasima.Dispose(); masa.Dispose(); dizin.Dispose(); duzen.Dispose(); tepsi.Visible = false; tepsi.Dispose(); menu.Dispose(); } base.Dispose(d); }

    /* ---- yer: ekran düzeni başına "ekran | yatay kenar | dikey kenar | uzaklıklar" ---- */
    float Olcek { get { int d = IsHandleCreated ? GetDpiForWindow(Handle) : 0; return d > 0 ? d / 96f : 1; } }
    static string Kare(Rectangle r) => $"{r.X},{r.Y},{r.Width},{r.Height}";
    static string Duzen => "yer " + string.Join(" ", Screen.AllScreens.Select(s => Kare(s.Bounds)).OrderBy(s => s, StringComparer.Ordinal));
    /// <summary>Kayıtlı yer; bu düzen ilk kez görülüyorsa en geniş ekranın sol üstü</summary>
    static (Screen ekran, bool sag, bool alt, int dx, int dy) Kayitli() {
      string[] p = (Ayar.Oku(Duzen) ?? "").Split('|'); if (p.Length == 5 && int.TryParse(p[3], out int dx) && int.TryParse(p[4], out int dy)) { Screen e = Screen.AllScreens.FirstOrDefault(s => Kare(s.Bounds) == p[0]); if (e != null) return (e, p[1] == "sag", p[2] == "alt", dx, dy); }
      Screen g = Screen.AllScreens.OrderByDescending(s => (long)s.WorkingArea.Width * s.WorkingArea.Height).First(); return (g, false, false, Pay * 2, Pay * 2);
    }
    static float EkranOlcegi(Screen s) { try { if (GetDpiForMonitor(MonitorFromPoint(new Point(s.Bounds.X + s.Bounds.Width / 2, s.Bounds.Y + s.Bounds.Height / 2), 2), 0, out uint x, out _) == 0) return x / 96f; } catch (DllNotFoundException) { } return 1; }
    Rectangle Hesapla() {
      var (s, sag, alt, dx, dy) = Kayitli(); Rectangle a = s.WorkingArea; float o = EkranOlcegi(s); int en = Math.Min((int)Math.Round(boy.Width * o), a.Width), yuk = Math.Min((int)Math.Round(boy.Height * o), a.Height);
      int x = sag ? a.Right - dx - en : a.X + dx, y = alt ? a.Bottom - dy - yuk : a.Y + dy, p = (int)(Pay * o); return new Rectangle(Sinirla(x, a.X + p, a.Right - p - en), Sinirla(y, a.Y + p, a.Bottom - p - yuk), en, yuk);
    }
    static int Sinirla(int v, int a, int b) => b < a ? Math.Max(a - Pay, b) : Math.Max(a, Math.Min(b, v));
    void Yerles() { if (IsDisposed || tasiniyor) return; Rectangle r = Hesapla(); if (Bounds != r) Bounds = r; Rectangle s = Hesapla(); if (Bounds != s) Bounds = s; }
    /// <summary>Taşıma bitince: kenara yakınsa yapışır, yeri en yakın köşeye göre saklanır</summary>
    void YerSakla() {
      Screen s = Screen.FromRectangle(Bounds); Rectangle a = s.WorkingArea; float o = EkranOlcegi(s); int sol = Left - a.X, sagda = a.Right - Right, ust = Top - a.Y, altta = a.Bottom - Bottom, y = (int)(Yapis * o), p = (int)(Pay * o); bool sag = sagda < sol, alt = altta < ust; int dx = sag ? sagda : sol, dy = alt ? altta : ust;
      Ayar.Yaz(Duzen, string.Join("|", Kare(s.Bounds), sag ? "sag" : "sol", alt ? "alt" : "ust", (dx < y ? p : dx).ToString(CultureInfo.InvariantCulture), (dy < y ? p : dy).ToString(CultureInfo.InvariantCulture))); Yerles(); EkranBildir();
    }
    void EkranDegisti(object s, EventArgs e) { try { BeginInvoke((Action)(() => { duzen.Stop(); duzen.Start(); })); } catch (InvalidOperationException) { } }
    /// <summary>Sayfanın kullanabileceği en büyük alan (ölçeksiz piksel)</summary>
    static Size EkranAl() { Screen s = Kayitli().ekran; float o = EkranOlcegi(s); return new Size((int)(s.WorkingArea.Width / o) - 2 * Pay, (int)(s.WorkingArea.Height / o) - 2 * Pay); }
    void EkranBildir() { Size e = EkranAl(); Yolla(new { olay = "ekran", en = e.Width, boy = e.Height }); }

    /* ---- katman ---- */
    void Tutun() {
      IntPtr sahip = Ustte ? IntPtr.Zero : FindWindow("Progman", null); SetWindowLongPtr(Handle, -8, sahip); // sahibi masaüstü olan pencere "Masaüstünü göster"de gizlenmez
      Sirala((IntPtr)(Ustte ? -1 : -2)); if (!Ustte && !onde) Alta();
    }
    void Sirala(IntPtr sonra, uint ek = 0x10) { kendim = true; try { SetWindowPos(Handle, sonra, 0, 0, 0, 0, 0x203 | ek); } finally { kendim = false; } } // NOSIZE | NOMOVE | NOOWNERZORDER | NOACTIVATE
    /// <summary>Masaüstünün hemen üstüne iner. Sahibi masaüstü olan pencerede HWND_BOTTOM işe yaramadığı için en alttaki programın altına konur</summary>
    void Alta() {
      IntPtr masa = FindWindow("Progman", null); if (masa == IntPtr.Zero) { Sirala((IntPtr)1); return; }
      IntPtr u = masa; for (int i = 0; i < 2000; i++) { u = GetWindow(u, 3); if (u == IntPtr.Zero) break; var s = new StringBuilder(64); GetClassName(u, s, 64); if (u != Handle && s.ToString() != "WorkerW" && IsWindowVisible(u)) break; }
      Sirala(u);
    }
    public void OneGetir() { Goster(); onde = true; Sirala((IntPtr)(-1), 0x40); SetForegroundWindow(Handle); Activate(); w.Focus(); }
    protected override void OnActivated(EventArgs e) { base.OnActivated(e); if (!onde && !Ustte && goruldu) BeginInvoke((Action)(() => { if (!onde && !Ustte) Alta(); })); }
    protected override void OnDeactivate(EventArgs e) { base.OnDeactivate(e); if (!onde || menu.Visible || diyalog) return; onde = false; if (!Ustte) BeginInvoke((Action)Tutun); }
    [StructLayout(LayoutKind.Sequential)] struct WindowPos { public IntPtr hwnd, sonra; public int x, y, cx, cy; public uint bayrak; }
    protected override void WndProc(ref Message m) {
      if (m.Msg == 0x46 && !kendim && !onde && goruldu && !Ustte) { var p = Marshal.PtrToStructure<WindowPos>(m.LParam); if ((p.bayrak & 0x4) == 0) { p.bayrak |= 0x4; Marshal.StructureToPtr(p, m.LParam, false); } } // WM_WINDOWPOSCHANGING: tıklanınca da sırası değişmez
      else if (m.Msg == 0x231) tasiniyor = true; else if (m.Msg == 0x232) { tasiniyor = false; BeginInvoke((Action)YerSakla); }
      else if (m.Msg == 0x2E0) { float o = (m.WParam.ToInt32() & 0xFFFF) / 96f; Size = new Size((int)Math.Round(boy.Width * o), (int)Math.Round(boy.Height * o)); m.Result = IntPtr.Zero; if (!tasiniyor) EkranDegisti(null, null); return; } // WM_DPICHANGED
      else if (m.Msg == 0x312 && (int)m.WParam == Kisayol) { OneGetir(); Yolla(new { olay = "odak" }); }
      else if (m.Msg == 0x1A && (int)m.WParam == 0x2F) EkranDegisti(null, null); // görev çubuğu yer değiştirdi
      else if (m.Msg == gorevCubugu) BeginInvoke((Action)(async () => { Tutun(); await Task.Delay(3000); if (SimgeGizli && !IsDisposed) Masa.Simgeler(false); }));
      base.WndProc(ref m);
    }

    /// <summary>Win+Alt+R; onu başka program (Xbox oyun çubuğu) tutuyorsa Ctrl+Alt+R</summary>
    void KisayolKur() { if (RegisterHotKey(Handle, Kisayol, 0x4000 | 0x8 | 0x1, (int)Keys.R)) kisayolAdi = "Win+Alt+R"; else if (RegisterHotKey(Handle, Kisayol, 0x4000 | 0x2 | 0x1, (int)Keys.R)) kisayolAdi = "Ctrl+Alt+R"; }

    /* ---- menü ---- */
    void MenuKur() {
      menu.Items.Clear(); Action<string, bool, Action> ekle = (ad, isaret, f) => menu.Items.Add(new ToolStripMenuItem(ad, null, (s, e) => f()) { Checked = isaret }); Action cizgi = () => menu.Items.Add(new ToolStripSeparator()); Action<string> git = x => { OneGetir(); Yolla(new { olay = "git", yer = x }); };
      ekle("Dosya ara" + (kisayolAdi == "" ? "" : "    " + kisayolAdi), false, () => git("ara")); ekle("Masayı toparla", false, () => git("toparla")); ekle("Son taşımalar", false, () => git("gecmis")); cizgi();
      ekle("Masaüstü simgelerini gizle", SimgeGizli, () => SimgeGizli = !SimgeGizli); ekle("Hep üstte dur", Ustte, () => { Ustte = !Ustte; onde = false; Tutun(); }); ekle("Windows ile başlat", AcilistaVar, () => AcilistaVar = !AcilistaVar); cizgi();
      ekle("Sunucu klasörünü seç…", false, () => KlasorSec("Projelerin durduğu sunucu klasörünü seç.", dizin.Kok, y => { Ayar.Yaz("sunucu", y); dizin.Kok = y; })); ekle("Masa arşivi klasörünü seç…", false, () => KlasorSec("Masadan kaldırılan program artıkları ve ekran görüntüleri bu klasörde, gün gün saklanır.", Arsiv, y => { Ayar.Yaz("arsiv", y); Yolla(new { olay = "arsiv", arsiv = y }); })); cizgi(); ekle("MYND Raf’ı kapat", false, Kapat);
    }
    static bool AcilistaVar {
      get { using (var k = Registry.CurrentUser.OpenSubKey(Baslat)) return k?.GetValue(Ad) is string; }
      set { using (var k = Registry.CurrentUser.CreateSubKey(Baslat)) if (value) k.SetValue(Ad, "\"" + Application.ExecutablePath + "\""); else k.DeleteValue(Ad, false); }
    }
    void KlasorSec(string soz, string simdiki, Action<string> sec) {
      diyalog = true; try { using (var d = new FolderBrowserDialog { Description = soz, SelectedPath = Directory.Exists(simdiki) ? simdiki : "" }) if (d.ShowDialog(this) == DialogResult.OK) try { Tasima.HedefDenetle(d.SelectedPath); sec(d.SelectedPath); } catch (RafHatasi e) { MessageBox.Show(this, e.Message, Ad, MessageBoxButtons.OK, MessageBoxIcon.Information); } } finally { diyalog = false; }
    }

    /* ---- sayfanın istekleri (bkz. src/kabuk.ts) ---- */
    void Haber(Func<object> o) { try { object x = o(); if (x != null) BeginInvoke((Action)(() => Yolla(x))); } catch (InvalidOperationException) { } }
    void Yolla(object o) { try { if (!IsDisposed && w.CoreWebView2 != null) w.CoreWebView2.PostWebMessageAsJson(Ayar.Json.Serialize(o)); } catch (Exception e) when (e is COMException || e is InvalidOperationException) { Program.Gunluk(e); } }
    async Task Cagri(string s, string[] birakilan) {
      Veri v; try { v = Ayar.Json.Deserialize<Veri>(s); } catch (ArgumentException) { return; } if (v == null || !v.TryGetValue("n", out object n)) return;
      try { object o = await Yap(v, birakilan); Yolla(new { n, ok = o }); } catch (Exception e) { Yolla(new { n, hata = Kopya.Cevir(e).Message }); }
    }
    static string Al(Veri v, string k) => Tasima.Al(v, k);
    static string[] Dizi(Veri v, string k) => v.TryGetValue(k, out object x) && x is System.Collections.IEnumerable l && !(x is string) ? l.OfType<string>().ToArray() : new string[0];
    async Task<object> Yap(Veri v, string[] birakilan) {
      switch (Al(v, "is")) {
        case "basla": { Size e = EkranAl(); return new { en = e.Width, boy = e.Height, raf = await Task.Run(() => dizin.Ozet()), masa = masa.Ogeler(), kisayol = kisayolAdi, arsiv = Arsiv, simgeGizli = SimgeGizli }; }
        case "boy": boy = new Size(Sinirla(Convert.ToInt32(v["en"]), 200, 4000), Sinirla(Convert.ToInt32(v["boy"]), 60, 4000)); Yerles(); Goster(); return null;
        case "one": OneGetir(); return null;
        case "menu": SetForegroundWindow(Handle); menu.Show(Cursor.Position); return null;
        case "listele": { string y = Al(v, "yol"); return await Task.Run(() => dizin.Listele(y)); }
        case "baktim": { string y = Al(v, "yol"); if (dizin.Icinde(y)) dizin.Baktim(y); return null; }
        case "ara": { string m = Al(v, "metin"); return await Task.Run(() => dizin.Ara_(m)); }
        case "iz": { string[] k = Dizi(v, "kokler"), z = Dizi(v, "sozcukler"); return await Task.Run(() => dizin.Iz(k, z)); }
        case "tasi": return await tasima.Tasi(Isler(v), Al(v, "grup") ?? Guid.NewGuid().ToString("N"));
        case "birak": { string k = Al(v, "klasor"), t = Al(v, "tarih"); return await tasima.Tasi((birakilan ?? new string[0]).Select(y => new Tasima.Is { Yol = y, Klasor = k, Tarih = t }).ToList(), Al(v, "grup") ?? Guid.NewGuid().ToString("N")); }
        case "ikon": SimgeGizli = v.TryGetValue("goster", out object g) && g is false; return null;
        case "durdur": tasima.Dur(); return null;
        case "geriAl": return await tasima.GeriAl(Al(v, "grup"), Al(v, "id"));
        case "gecmis": return await Task.Run(() => tasima.Gecmis());
        case "ac": case "goster": {
          string y = Al(v, "yol"); if (y == null || !(dizin.Icinde(y) || string.Equals(y, dizin.Kok, StringComparison.OrdinalIgnoreCase) || masa.Icinde(y) || Dizin.Altinda(y, Arsiv))) throw new RafHatasi("Bu yer açılamadı."); bool d = Directory.Exists(y); if (!d && !File.Exists(y)) throw new RafHatasi("Dosya artık yerinde değil.");
          if (d) Ac("explorer.exe", "\"" + y + "\""); else if (Al(v, "is") == "goster" || Calisir.Contains(Path.GetExtension(y).ToLowerInvariant()) && !masa.Icinde(y)) Ac("explorer.exe", "/select,\"" + y + "\""); else Ac(y); return null;
        }
        default: throw new RafHatasi("Bilinmeyen istek.");
      }
    }
    /// <summary>Sunucuda duran programlar tıklayınca çalışmaz, klasöründe gösterilir</summary>
    static readonly string[] Calisir = ".exe .msi .bat .cmd .com .scr .ps1 .vbs .js .jse .wsf .hta .reg .lnk .url".Split(' ');
    static List<Tasima.Is> Isler(Veri v) => (v.TryGetValue("isler", out object x) && x is System.Collections.IEnumerable l ? l.OfType<Veri>() : new Veri[0]).Select(o => new Tasima.Is { Yol = Al(o, "yol"), Klasor = Al(o, "klasor"), Tarih = Al(o, "tarih"), Arsiv = o.TryGetValue("arsiv", out object a) && a is true }).ToList();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int RegisterWindowMessage(string s);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string sinif, string ad);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr sonra, int x, int y, int cx, int cy, uint b);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint yon);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint d, int tus);
    [DllImport("user32.dll")] static extern int GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(Point p, uint b);
    [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m, int tur, out uint x, out uint y);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);
  }
}
