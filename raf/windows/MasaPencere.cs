using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Raf {
  /// <summary>
  /// Masa düzeni: bir ekranın çalışma alanını kaplayan, zeminsiz, en alttaki pencere. Masaüstündekileri gruplar hâlinde gösterir (src/masa).
  /// Boş yerleri tıklamayı Windows masaüstüne geçirir; oraya çift tıklayınca bütün gruplar kaybolur, bir daha tıklayınca geri gelir.
  /// Yalnız görünümdür: dosyalar masaüstünde durduğu yerde kalır.
  /// </summary>
  sealed class MasaPencere : SaydamPencere {
    public const string Baslik = "MYND Masa"; const string Ikon = "https://ikon.mynd-raf.example";
    readonly Pencere raf; readonly Masa masa; readonly Dizin dizin; readonly Tasima tasima; readonly Timer duvarBak = new Timer { Interval = 20000 }, duzen = new Timer { Interval = 700 }; readonly ContextMenuStrip menu = new ContextMenuStrip();
    bool kendim, hazir, suruyor, kapandi; string imza; int sonTik; Point sonYer; string[] tutulan; Kabuk.IDropTarget alici; Kabuk.IDropTargetHelper resimci; Veri durum = new Veri();
    static string Dosya => Path.Combine(Program.Yer, "masa.json");
    /// <summary>Tepsi menüsündeki işaretler için sayfanın son bildirdiği durum</summary>
    public bool Durum(string k) => durum.TryGetValue(k, out object v) && (v is true || v is int n && n > 0);

    public MasaPencere(Pencere r, Masa m, Dizin d, Tasima t) {
      raf = r; masa = m; dizin = d; tasima = t; Text = Baslik; Yapiskan = false; Bounds = Alan(); AllowDrop = true; DoluYerler(new Rectangle[0]); menu.Font = new Font("Segoe UI", 10f); menu.ShowImageMargin = false; menu.ShowCheckMargin = true;
      duvarBak.Tick += (s, e) => DuvarBak(); duzen.Tick += (s, e) => { duzen.Stop(); Yerles(); EkranBildir(); };
    }
    /// <summary>Alt+F4 masayı boşaltmasın: yalnız menüden kapanır</summary>
    protected override void OnFormClosing(FormClosingEventArgs e) { if (e.CloseReason == CloseReason.UserClosing) e.Cancel = true; base.OnFormClosing(e); }
    protected override void Dispose(bool d) { if (d) { kapandi = true; duvarBak.Dispose(); duzen.Dispose(); menu.Dispose(); } base.Dispose(d); }

    /// <summary>Pencere tutamağı; kapandıysa boş</summary>
    public IntPtr Tutamak => IsDisposed || !IsHandleCreated ? IntPtr.Zero : Handle;

    /* ---- yer ---- */
    /// <summary>Seçilen ekran; seçilmediyse ya da takılı değilse en geniş olan</summary>
    public static Screen Ekran() => Screen.AllScreens.FirstOrDefault(s => Pencere.Kare(s.Bounds) == Ayar.Oku("masaEkran")) ?? Screen.AllScreens.OrderByDescending(s => (long)s.WorkingArea.Width * s.WorkingArea.Height).First();
    static Rectangle Alan() => Ekran().WorkingArea;
    public void Yerles() { if (IsDisposed) return; Rectangle a = Alan(); if (Bounds != a) Bounds = a; if (Bounds != a) Bounds = a; Alta(); DuvarBak(); }
    public void EkranDegisti() { duzen.Stop(); duzen.Start(); }
    float Olcek => Pencere.EkranOlcegi(Ekran());
    Veri EkranBilgi() {
      Rectangle a = Alan(); float o = Olcek; var e = new List<object>(); foreach (Rectangle r in new[] { raf.Visible ? raf.Bounds : Rectangle.Empty, PulseYeri() }) if (!r.IsEmpty && r.IntersectsWith(a)) e.Add(new { x = (int)((r.X - a.X) / o), y = (int)((r.Y - a.Y) / o), en = (int)(r.Width / o), boy = (int)(r.Height / o) });
      return new Veri { ["en"] = (int)(a.Width / o), ["boy"] = (int)(a.Height / o), ["ekran"] = $"{a.Width}x{a.Height}@{Math.Round(o * 100)}", ["engeller"] = e.ToArray() };
    }
    static Rectangle PulseYeri() { IntPtr h = FindWindow(null, "MYND Pulse"); return h != IntPtr.Zero && IsWindowVisible(h) && GetWindowRect(h, out Kutu r) ? Rectangle.FromLTRB(r.L, r.T, r.R, r.B) : Rectangle.Empty; }
    void EkranBildir() { if (!hazir) return; var b = EkranBilgi(); b["olay"] = "masaEkran"; Yolla(b); }
    void DuvarBak() { if (!hazir || IsDisposed) return; string i = DuvarAdresi(); if (i == imza) return; imza = i; Yolla(new { olay = "duvar", duvar = i }); }
    static string DuvarAdresi() => $"{Ikon}/duvar?k={(uint)Duvar.Imza().GetHashCode()}-{Pencere.Kare(Ekran().Bounds)}";

    /* ---- katman: her şeyin altında, masaüstünün hemen üstünde ---- */
    public void Alta() {
      if (!IsHandleCreated) return; IntPtr p = FindWindow("Progman", null); SetWindowLongPtr(Handle, -8, p); IntPtr u = p; for (int i = 0; i < 2000 && u != IntPtr.Zero; i++) { u = GetWindow(u, 3); if (u == IntPtr.Zero) break; var s = new StringBuilder(64); GetClassName(u, s, 64); if (u != Handle && s.ToString() != "WorkerW" && IsWindowVisible(u)) break; }
      kendim = true; try { SetWindowPos(Handle, u == IntPtr.Zero ? (IntPtr)1 : u, 0, 0, 0, 0, 0x213); } finally { kendim = false; }
    }
    protected override void OnActivated(EventArgs e) { base.OnActivated(e); if (hazir) BeginInvoke((Action)Alta); }
    protected override void WndProc(ref Message m) {
      if (m.Msg == 0x46 && !kendim && hazir) { var p = Marshal.PtrToStructure<Pencere.WindowPos>(m.LParam); if ((p.bayrak & 0x4) == 0) { p.bayrak |= 0x4; Marshal.StructureToPtr(p, m.LParam, false); } }
      else if (m.Msg == 0x2E0) { m.Result = IntPtr.Zero; EkranDegisti(); return; }
      else if (Kabuk.MenuIletisi(ref m)) return;
      base.WndProc(ref m);
    }
    /// <summary>Boş masaüstüne çift tık: hepsini gizle, bir daha: geri getir</summary>
    protected override void SolBasildi() {
      if (!hazir || suruyor) return; Point p = Cursor.Position; int t = Environment.TickCount; bool cift = unchecked(t - sonTik) <= SystemInformation.DoubleClickTime && Math.Abs(p.X - sonYer.X) <= SystemInformation.DoubleClickSize.Width && Math.Abs(p.Y - sonYer.Y) <= SystemInformation.DoubleClickSize.Height;
      if (!Masaustu(p)) { sonTik = 0; return; } if (!cift) { sonTik = t; sonYer = p; return; } sonTik = 0; Komut("hepsi");
    }
    static bool Masaustu(Point p) { IntPtr h = GetAncestor(WindowFromPoint(p), 2); var s = new StringBuilder(64); GetClassName(h, s, 64); return s.ToString() == "Progman" || s.ToString() == "WorkerW"; }

    /* ---- sayfa ---- */
    public async Task Basla(CoreWebView2Environment ort) {
      Show(); Alta(); CoreWebView2 c = await SayfaKur(ort); if (kapandi) return; Pencere.SayfaHazirla(c, m => Cagri(m)); c.AddWebResourceRequestedFilter(Ikon + "/*", CoreWebView2WebResourceContext.All);
      c.WebResourceRequested += async (s, e) => { using (e.GetDeferral()) try { byte[] b = await Resim(new Uri(e.Request.Uri)); e.Response = b == null ? ort.CreateWebResourceResponse(null, 404, "Yok", "") : ort.CreateWebResourceResponse(new MemoryStream(b), 200, "OK", "Content-Type: image/" + (b[0] == 0xFF ? "jpeg" : "png") + "\nCache-Control: max-age=86400\nAccess-Control-Allow-Origin: *"); } catch (Exception x) when (!(x is OutOfMemoryException)) { Program.Gunluk(x); } };
      c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); };
      c.Navigate(Pencere.Adres + "?masa"); duvarBak.Start();
    }
    async Task<byte[]> Resim(Uri u) {
      var q = u.Query.TrimStart('?').Split('&').Select(x => x.Split(new[] { '=' }, 2)).Where(x => x.Length == 2).ToDictionary(x => x[0], x => Uri.UnescapeDataString(x[1]));
      if (u.AbsolutePath == "/duvar") { Rectangle r = Ekran().Bounds, a = Alan(); return await Task.Run(() => { using (Bitmap b = Duvar.Ciz(r, 6)) using (Bitmap k = b.Clone(new Rectangle((a.X - r.X) / 6, (a.Y - r.Y) / 6, Math.Max(1, a.Width / 6), Math.Max(1, a.Height / 6)), PixelFormat.Format24bppRgb)) using (var m = new MemoryStream()) { k.Save(m, ImageFormat.Jpeg); return m.ToArray(); } }); }
      if (u.AbsolutePath != "/i" || !q.TryGetValue("y", out string y) || !Bizim(y)) return null; int.TryParse(q.TryGetValue("b", out string n) ? n : "", out int boy); return await Kabuk.Simge(y, Math.Max(16, Math.Min(256, (int)(boy * Math.Max(1, Olcek / 1.5f)))), q.TryGetValue("z", out string z) ? z : "");
    }
    /// <summary>Sayfa yalnız masadakilere ve sunucu klasörünün içine dokunabilir</summary>
    bool Bizim(string y) => Kabuk.OzelMi(y) || masa.Icinde(y) || dizin.Icinde(y);
    string[] Bizimkiler(Veri v) { var l = Pencere.Dizi(v, "yollar").Where(Bizim).ToArray(); if (l.Length == 0) throw new RafHatasi("Bu öğe artık yerinde değil."); return l; }
    public void Yolla(object o) { try { if (!IsDisposed && Sayfa != null) Sayfa.PostWebMessageAsJson(Ayar.Json.Serialize(o)); } catch (Exception e) when (e is COMException || e is InvalidOperationException) { Program.Gunluk(e); } }
    public void Komut(string ne) => Yolla(new { olay = "komut", ne });
    async void Cagri(string s) {
      Veri v; try { v = Ayar.Json.Deserialize<Veri>(s); } catch (ArgumentException) { return; } if (v == null || !v.TryGetValue("n", out object n)) return;
      try { object o = await Yap(v); Yolla(new { n, ok = o }); } catch (Exception e) { Yolla(new { n, hata = Kopya.Cevir(e).Message }); }
    }
    static List<Kabuk.Madde> Maddeler(object x) => x is System.Collections.IEnumerable l ? l.OfType<Veri>().Select(m => new Kabuk.Madde { id = Tasima.Al(m, "id"), ad = Tasima.Al(m, "ad"), isaret = m.TryGetValue("isaret", out object i) && i is true, alt = m.TryGetValue("alt", out object a) && a != null ? Maddeler(a) : null }).ToList() : new List<Kabuk.Madde>();
    async Task<object> Yap(Veri v) {
      switch (Tasima.Al(v, "is")) {
        case "masaBasla": { imza = DuvarAdresi(); hazir = true; var b = EkranBilgi(); b["duzen"] = null; try { b["duzen"] = File.ReadAllText(Dosya); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { } b["ogeler"] = masa.Ogeler(true); b["raf"] = await Task.Run(() => dizin.Ozet()); b["duvar"] = imza; b["ikon"] = Ikon; return b; }
        case "dolu": DoluYerler(v.TryGetValue("yerler", out object l) && l is System.Collections.IEnumerable d2 ? d2.OfType<System.Collections.IEnumerable>().Select(x => x.Cast<object>().Select(Convert.ToInt32).ToArray()).Where(x => x.Length == 4).Select(x => new Rectangle(x[0], x[1], x[2], x[3])).ToArray() : new Rectangle[0]); return null;
        case "masaYaz": { string s = Tasima.Al(v, "duzen"); if (s == null || s.Length > 4000000) return null; durum = v.TryGetValue("durum", out object x) && x is Veri u ? u : durum; string g = Dosya + ".yeni"; File.WriteAllText(g, s); if (File.Exists(Dosya)) File.Replace(g, Dosya, Dosya + ".onceki"); else File.Move(g, Dosya); return null; }
        case "ac": { string y = Tasima.Al(v, "yol"); if (Kabuk.OzelMi(y)) Pencere.Ac("explorer.exe", "shell:" + y); else raf.YerAc(y, false); return null; }
        case "listele": { string y = Tasima.Al(v, "yol"); return await Task.Run(() => dizin.Listele(y)); }
        case "klasorSec": return raf.SunucuKlasoruSec();
        case "tasi": return await raf.Tasi(v);
        case "geriAl": return await tasima.GeriAl(Tasima.Al(v, "grup"), null);
        case "adDegistir": masa.AdDegistir(Tasima.Al(v, "yol"), Tasima.Al(v, "ad")); return null;
        case "sil": { var l2 = Bizimkiler(v).Where(y => masa.Icinde(y)).ToArray(); if (l2.Length > 0) Kabuk.Sil(Handle, l2); return null; }
        case "sagTik": { var y = Bizimkiler(v); FareBirak(); return Kabuk.SagTik(Handle, y, Maddeler(v.TryGetValue("maddeler", out object x) ? x : null), Cursor.Position); }
        case "secim": FareBirak(); return await Secim(Maddeler(v.TryGetValue("maddeler", out object z) ? z : null));
        case "surukle": { var y = Bizimkiler(v); if (suruyor) return null; BeginInvoke((Action)(() => Surukle(y))); return null; }
        default: throw new RafHatasi("Bilinmeyen istek.");
      }
    }
    Task<string> Secim(List<Kabuk.Madde> l) {
      var s = new TaskCompletionSource<string>(); menu.Items.Clear(); Action<ToolStripItemCollection, List<Kabuk.Madde>> doldur = null;
      doldur = (k, m) => { foreach (var x in m) if (x.ad == "-") k.Add(new ToolStripSeparator()); else { var t = new ToolStripMenuItem(x.ad.Replace("&", "&&")) { Checked = x.isaret }; if (x.alt != null) { doldur(t.DropDownItems, x.alt); ((ToolStripDropDownMenu)t.DropDown).ShowImageMargin = false; ((ToolStripDropDownMenu)t.DropDown).ShowCheckMargin = true; } else { string id = x.id; t.Click += (a, b) => s.TrySetResult(id); } k.Add(t); } }; doldur(menu.Items, l);
      ToolStripDropDownClosedEventHandler kapat = null; kapat = (a, b) => { menu.Closed -= kapat; BeginInvoke((Action)(() => s.TrySetResult(null))); }; menu.Closed += kapat; SetForegroundWindow(Handle); menu.Show(Cursor.Position); return s.Task;
    }

    /* ---- sürükleme: masadan dışarı, dışarıdan bir gruba, gruptan gruba ---- */
    void Surukle(string[] y) { suruyor = true; tutulan = y; HepsiDolu = true; try { FareBirak(); Kabuk.Surukle(Handle, y); } finally { suruyor = false; tutulan = null; HepsiDolu = false; Yolla(new { olay = "ustBitti" }); } }
    static System.Runtime.InteropServices.ComTypes.IDataObject Com(DragEventArgs e) => e.Data as System.Runtime.InteropServices.ComTypes.IDataObject;
    (double x, double y) Ic(DragEventArgs e) { Point p = PointToClient(new Point(e.X, e.Y)); float o = Olcek; return (p.X / o, p.Y / o); }
    bool sagla; /// <summary>Bırakıldığı an tuş artık basılı değildir; Windows menü açmasın diye hangi tuşla sürüklendiği saklanır</summary>
    uint Tus(DragEventArgs e) { if ((e.KeyState & 3) != 0) sagla = (e.KeyState & 2) != 0; return (uint)(e.KeyState & ~3) | (sagla ? 2u : 1u); }
    static long Pt(DragEventArgs e) => (uint)e.X | (long)e.Y << 32;
    void Resimle(Action<Kabuk.IDropTargetHelper> f) { try { if (resimci == null) resimci = Kabuk.Resimci(); if (resimci != null) f(resimci); } catch (Exception e) when (e is COMException || e is InvalidCastException) { } }
    protected override void OnDragEnter(DragEventArgs e) { base.OnDragEnter(e); alici = null; if (!suruyor && Com(e) != null && e.Data.GetDataPresent(DataFormats.FileDrop)) { alici = Kabuk.Alici(masa.Yer); if (alici != null) { uint k = (uint)e.AllowedEffect; sagla = false; alici.DragEnter(Com(e), Tus(e), Pt(e), ref k); } } Uzerinde(e); Resimle(r => { var p = new Point(e.X, e.Y); r.DragEnter(Handle, Com(e), ref p, (uint)e.Effect); }); }
    protected override void OnDragOver(DragEventArgs e) { base.OnDragOver(e); Uzerinde(e); Resimle(r => { var p = new Point(e.X, e.Y); r.DragOver(ref p, (uint)e.Effect); }); }
    void Uzerinde(DragEventArgs e) { if (suruyor) e.Effect = (e.AllowedEffect & DragDropEffects.Move) != 0 ? DragDropEffects.Move : DragDropEffects.Copy; else if (alici != null) { uint k = (uint)e.AllowedEffect; alici.DragOver(Tus(e), Pt(e), ref k); e.Effect = (DragDropEffects)k; } else { e.Effect = DragDropEffects.None; return; } var (x, y) = Ic(e); Yolla(new { olay = "ust", x, y }); }
    protected override void OnDragLeave(EventArgs e) { base.OnDragLeave(e); alici?.DragLeave(); alici = null; Yolla(new { olay = "ustBitti" }); Resimle(r => r.DragLeave()); }
    protected override void OnDragDrop(DragEventArgs e) {
      base.OnDragDrop(e); Resimle(r => { var p = new Point(e.X, e.Y); r.Drop(Com(e), ref p, (uint)e.Effect); }); var (x, y) = Ic(e); string[] l = suruyor ? tutulan : e.Data.GetData(DataFormats.FileDrop) as string[] ?? new string[0];
      if (suruyor) e.Effect = DragDropEffects.None; // yalnız grup değişti; kaynağa "taşındı" denirse dosya silinebilir
      else if (alici != null) { uint k = (uint)e.AllowedEffect; alici.DragOver(Tus(e), Pt(e), ref k); alici.Drop(Com(e), Tus(e), Pt(e), ref k); e.Effect = (DragDropEffects)k; alici = null; }
      Yolla(new { olay = "birakti", x, y, kendi = suruyor, yollar = l });
    }

    [StructLayout(LayoutKind.Sequential)] struct Kutu { public int L, T, R, B; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string sinif, string ad);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out Kutu r);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint yon);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr sonra, int x, int y, int cx, int cy, uint b);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint n);
  }
}
