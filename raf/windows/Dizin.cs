using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

namespace Mynd.Raf {
  /// <summary>
  /// Sunucudaki proje klasörlerinin bellekteki dizini: projeler, klasörler, dosya adları ve zamanları. Yalnız okur; ad değiştirmez, dosya açmaz.
  /// Açılışta ve saatte bir düşük öncelikle taranır, arada olanı Windows'un kendi bildirimi ekler.
  /// </summary>
  sealed class Dizin : IDisposable {
    public const string Varsayilan = @"F:\01_MYND"; const int YeniGun = 3, EnCokGun = 14; static readonly TimeSpan Ara = TimeSpan.FromHours(1), Yeniden = TimeSpan.FromMinutes(2);
    static readonly HashSet<string> Gecilen = new HashSet<string>(new[] { "node_modules", "$RECYCLE.BIN", "System Volume Information", "__pycache__", "obj", "bin" }, StringComparer.OrdinalIgnoreCase);
    static readonly Regex ProjeAdi = new Regex(@"^(?!0+[_ \-])(\d{2,4})[_ \-]+([\p{L}\d]{2,6})(?=[_ \-]|$)", RegexOptions.Compiled), Yan = new Regex(@"(^~|^\.|\.(bak|dwl2?|sv\$|ac\$|tmp|temp|skb|err|dmp|lck|laccdb|log|ini|db)$|_recover)", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    struct Dosya { public long Zaman; public string Duz; }
    sealed class Klasor { public string Yol, Proje, Bir; public readonly Dictionary<string, Dosya> D = new Dictionary<string, Dosya>(StringComparer.OrdinalIgnoreCase); }
    readonly object kilit = new object(); Dictionary<string, Klasor> k = new Dictionary<string, Klasor>(StringComparer.OrdinalIgnoreCase); List<string> projeler = new List<string>(); readonly Dictionary<string, double> bakis; readonly HashSet<string> bizim = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    readonly AutoResetEvent uyan = new AutoResetEvent(false); readonly Timer bildir, tekrar; readonly Action degisti; readonly string bakisYeri = Path.Combine(Program.Yer, "bakis.json"); FileSystemWatcher izci; string kok, durum = "taraniyor"; volatile bool bitti; volatile int surum;

    public Dizin(string kok, Action degisti) {
      this.kok = kok; this.degisti = degisti; bildir = new Timer(_ => { if (!bitti) this.degisti(); }); tekrar = new Timer(_ => uyan.Set());
      try { bakis = Ayar.Json.Deserialize<Dictionary<string, double>>(File.ReadAllText(bakisYeri)); } catch (Exception e) when (e is IOException || e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException) { } bakis = bakis ?? new Dictionary<string, double>();
      new Thread(Calis) { IsBackground = true, Priority = ThreadPriority.Lowest, Name = "Dizin" }.Start();
    }
    public string Kok { get { lock (kilit) return kok; } set { lock (kilit) { kok = value; k = new Dictionary<string, Klasor>(StringComparer.OrdinalIgnoreCase); projeler = new List<string>(); durum = "taraniyor"; surum++; } uyan.Set(); degisti(); } }
    void Haber(int ms = 1500) { try { bildir.Change(ms, Timeout.Infinite); } catch (ObjectDisposedException) { } }
    public void Degisti() => Haber(300);
    static bool Beklenen(Exception e) => e is IOException || e is UnauthorizedAccessException || e is ArgumentException || e is NotSupportedException;

    /// <summary>src/ad.ts içindeki duz() ile aynı: küçük harf, Türkçe işaretsiz, yalnız harf ve rakam</summary>
    public static string Duz(string s) => Sade(s, false);
    static string Sade(string s, bool ayrac) { var b = new StringBuilder(s.Length); foreach (char c in s.ToLower(Pencere.Tr).Normalize(NormalizationForm.FormD)) if (c >= '\u0300' && c <= '\u036f') continue; else if (c == 'ı') b.Append('i'); else if (char.IsLetterOrDigit(c)) b.Append(c); else if (ayrac) b.Append(' '); return b.ToString(); }

    void Calis() { while (!bitti) { int s = surum; bool tamam = false; try { tamam = Tara(Kok, s); } catch (Exception e) when (Beklenen(e)) { Program.Gunluk(e); } if (bitti) return; if (s != surum) continue; lock (kilit) durum = tamam ? "hazir" : "yok"; Haber(0); uyan.WaitOne(tamam ? Ara : Yeniden); } }
    /// <summary>Proje klasörleri kökün kendisinde ya da bir altında (…\MYND_Projects) aranır</summary>
    static List<string> ProjeleriBul(string kok) {
      Func<string, List<string>> al = d => { try { return Directory.EnumerateDirectories(d).Where(y => ProjeAdi.IsMatch(Path.GetFileName(y))).ToList(); } catch (Exception e) when (Beklenen(e)) { return new List<string>(); } };
      var l = al(kok); if (l.Count >= 3) return l; try { foreach (string d in Directory.EnumerateDirectories(kok)) { string a = Path.GetFileName(d); if (a.IndexOf("proje", StringComparison.OrdinalIgnoreCase) >= 0 || a.IndexOf("project", StringComparison.OrdinalIgnoreCase) >= 0) l.AddRange(al(d)); } } catch (Exception e) when (Beklenen(e)) { } return l;
    }
    static Klasor Yap(string yol, List<string> p) { string x = p.FirstOrDefault(y => yol.Length >= y.Length && yol.StartsWith(y, StringComparison.OrdinalIgnoreCase) && (yol.Length == y.Length || yol[y.Length] == '\\')); if (x == null) return null; int n = yol.Length > x.Length ? yol.IndexOf('\\', x.Length + 1) : -1; return new Klasor { Yol = yol, Proje = x, Bir = yol.Length == x.Length ? "" : n < 0 ? yol : yol.Substring(0, n) }; }
    bool Tara(string kk, int s) {
      if (!Directory.Exists(kk)) { Izle(null); return false; } Izle(kk); var p = ProjeleriBul(kk); var yeni = new Dictionary<string, Klasor>(StringComparer.OrdinalIgnoreCase); bool ilk; lock (kilit) ilk = k.Count == 0; int n = 0;
      if (ilk) { foreach (string x in p) { yeni[x] = Yap(x, p); try { foreach (string y in Directory.EnumerateDirectories(x)) if (Gorunur(new DirectoryInfo(y))) yeni[y] = Yap(y, p); } catch (Exception e) when (Beklenen(e)) { } } lock (kilit) { if (s != surum) return true; projeler = p; k = yeni; } Haber(0); yeni = new Dictionary<string, Klasor>(StringComparer.OrdinalIgnoreCase); } // önce klasörler görünür, dosyalar arkadan gelir
      var kuyruk = new Stack<DirectoryInfo>(p.Select(x => new DirectoryInfo(x)));
      while (kuyruk.Count > 0) {
        if (bitti || s != surum) return true; DirectoryInfo d = kuyruk.Pop(); Klasor q = Yap(d.FullName, p); if (q == null) continue; yeni[q.Yol] = q;
        try { foreach (FileSystemInfo f in d.EnumerateFileSystemInfos()) if (!Gorunur(f)) continue; else if (f is DirectoryInfo a) kuyruk.Push(a); else q.D[f.Name] = new Dosya { Zaman = Math.Max(f.LastWriteTimeUtc.Ticks, f.CreationTimeUtc.Ticks), Duz = Duz(f.Name) }; } catch (Exception e) when (Beklenen(e)) { }
        if (++n % 200 == 0) Thread.Sleep(20); // ağ diskini ve bilgisayarı yormasın
      }
      lock (kilit) { if (s != surum) return true; projeler = p; k = yeni; } return true;
    }
    static bool Gorunur(FileSystemInfo f) => (f.Attributes & (FileAttributes.Hidden | FileAttributes.System)) == 0 && !f.Name.StartsWith(Kopya.On, StringComparison.Ordinal) && (!(f is DirectoryInfo) || !Kopya.Baglanti(f.FullName, f.Attributes) && !Gecilen.Contains(f.Name) && !f.Name.StartsWith("."));

    void Izle(string kk) {
      if (izci != null && kk != null && string.Equals(izci.Path, kk, StringComparison.OrdinalIgnoreCase) && izci.EnableRaisingEvents) return; izci?.Dispose(); izci = null; if (kk == null) return;
      try { var w = new FileSystemWatcher(kk) { IncludeSubdirectories = true, InternalBufferSize = 65536, NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.LastWrite }; w.Created += (s, e) => Geldi(e.FullPath); w.Changed += (s, e) => Geldi(e.FullPath, true); w.Renamed += (s, e) => { Gitti(e.OldFullPath); Geldi(e.FullPath); }; w.Deleted += (s, e) => Gitti(e.FullPath); w.Error += (s, e) => { try { w.EnableRaisingEvents = false; } catch (Exception x) when (x is IOException || x is ObjectDisposedException) { } uyan.Set(); }; w.EnableRaisingEvents = true; izci = w; } catch (Exception e) when (Beklenen(e)) { Program.Gunluk(e); }
    }
    void Geldi(string y, bool degisen = false) {
      string ad = Path.GetFileName(y), d = Path.GetDirectoryName(y); if (ad.StartsWith(Kopya.On, StringComparison.Ordinal) || y.Split('\\').Any(p => Gecilen.Contains(p) || p.StartsWith("."))) return; long z;
      try { var a = File.GetAttributes(y); if ((a & FileAttributes.Directory) != 0) { if (degisen) return; bool alt = Directory.EnumerateFileSystemEntries(y).Any(); lock (kilit) { if (alt || string.Equals(d, kok, StringComparison.OrdinalIgnoreCase) || projeler.Count == 0 || projeler.Any(p => string.Equals(Path.GetDirectoryName(p), d, StringComparison.OrdinalIgnoreCase))) tekrar.Change(4000, Timeout.Infinite); else if (!k.ContainsKey(y) && Yap(y, projeler) is Klasor q) k[y] = q; } Haber(); return; } if ((a & (FileAttributes.Hidden | FileAttributes.System)) != 0) return; z = Math.Max(File.GetLastWriteTimeUtc(y).Ticks, File.GetCreationTimeUtc(y).Ticks); } catch (Exception e) when (Beklenen(e)) { return; }
      lock (kilit) { if (!k.TryGetValue(d, out Klasor q)) { q = Yap(d, projeler); if (q == null) return; k[d] = q; } q.D[ad] = new Dosya { Zaman = z, Duz = Duz(ad) }; } Haber();
    }
    void Gitti(string y) { bool v = false; string d = Path.GetDirectoryName(y); lock (kilit) { if (k.TryGetValue(d, out Klasor q)) v = q.D.Remove(Path.GetFileName(y)); if (!v && k.ContainsKey(y)) { v = true; foreach (string x in k.Keys.Where(x => x.Equals(y, StringComparison.OrdinalIgnoreCase) || x.StartsWith(y + "\\", StringComparison.OrdinalIgnoreCase)).ToList()) k.Remove(x); projeler.RemoveAll(x => x.Equals(y, StringComparison.OrdinalIgnoreCase)); } } if (v) Haber(); }

    /* ---- yeni sayısı: o klasöre son bakıştan sonra gelenler (hiç bakılmadıysa son 3 gün, en çok 14 gün) ---- */
    public static double Ms(long ticks) => (ticks - 621355968000000000L) / 1e4;
    double Esik(string bir) { double simdi = Ms(DateTime.UtcNow.Ticks); return bakis.TryGetValue(bir.ToLowerInvariant(), out double b) ? Math.Max(b, simdi - EnCokGun * 864e5) : simdi - YeniGun * 864e5; }
    bool YeniMi(Klasor q, string ad, Dosya f, double esik) => Ms(f.Zaman) > esik && !Yan.IsMatch(ad) && !(bizim.Count > 0 && BizimMi(Path.Combine(q.Yol, ad)));
    bool BizimMi(string y) { for (string x = y; x != null && x.Length > 3; x = Path.GetDirectoryName(x)) if (bizim.Contains(x)) return true; return false; }
    /// <summary>Raf'ın kendi koyduğu dosya "yeni" sayılmaz</summary>
    public void Bizim(string y) { lock (kilit) bizim.Add(y); }
    public void Baktim(string bir) { lock (kilit) { bakis[bir.ToLowerInvariant()] = Ms(DateTime.UtcNow.Ticks); try { File.WriteAllText(bakisYeri, Ayar.Json.Serialize(bakis)); } catch (Exception e) when (Beklenen(e)) { Program.Gunluk(e); } } Haber(0); }

    /* ---- sayfanın sordukları ---- */
    public object Ozet() {
      lock (kilit) {
        var p = projeler.ToDictionary(x => x, x => new { son = new long[1], bir = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase), alt = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase) }, StringComparer.OrdinalIgnoreCase); long yarin = DateTime.UtcNow.AddDays(1).Ticks; int sayi = 0; var esik = new Dictionary<string, double>();
        foreach (Klasor q in k.Values) {
          if (!p.TryGetValue(q.Proje, out var o)) continue; if (q.Bir != "" && !o.bir.ContainsKey(q.Bir)) o.bir[q.Bir] = 0; if (q.Bir != "" && q.Yol.Length > q.Bir.Length && q.Yol.IndexOf('\\', q.Bir.Length + 1) < 0 && !Regex.IsMatch(Path.GetFileName(q.Yol), @"^\d{6,8}")) { if (!o.alt.TryGetValue(q.Bir, out var l)) o.alt[q.Bir] = l = new List<string>(); if (l.Count < 40) l.Add(q.Yol); }
          double e; if (!esik.TryGetValue(q.Bir, out e)) esik[q.Bir] = e = Esik(q.Bir == "" ? q.Yol : q.Bir); foreach (var f in q.D) { sayi++; if (f.Value.Zaman > o.son[0] && f.Value.Zaman < yarin && !Yan.IsMatch(f.Key)) o.son[0] = f.Value.Zaman; if (q.Bir != "" && YeniMi(q, f.Key, f.Value, e)) o.bir[q.Bir]++; }
        }
        return new { kok, durum = durum == "taraniyor" && projeler.Count > 0 ? "hazir" : durum, tamam = durum == "hazir", sayi, projeler = p.Select(x => new { ad = Path.GetFileName(x.Key), yol = x.Key, son = x.Value.son[0] > 0 ? Ms(x.Value.son[0]) : 0, izler = new string[0], klasorler = x.Value.bir.OrderBy(b => b.Key, StringComparer.OrdinalIgnoreCase).Select(b => new { ad = Path.GetFileName(b.Key), yol = b.Key, yeni = b.Value, altlar = (x.Value.alt.TryGetValue(b.Key, out var l) ? l : new List<string>()).OrderBy(y => y, StringComparer.OrdinalIgnoreCase).Select(y => new { ad = Path.GetFileName(y), yol = y }).ToArray() }).ToArray() }).ToArray() };
      }
    }
    /// <summary>Klasörün o anki içi; dizinden değil doğrudan diskten okunur</summary>
    public object Listele(string yol) {
      if (!Icinde(yol)) throw new RafHatasi("Bu yer sunucu klasörünün dışında."); var d = new DirectoryInfo(yol); if (!d.Exists) throw new RafHatasi("Klasör artık yerinde değil."); Klasor q; double esik; lock (kilit) { q = Yap(d.FullName.TrimEnd('\\'), projeler) ?? new Klasor { Yol = d.FullName, Bir = "" }; esik = Esik(q.Bir); }
      var kl = new List<object>(); var ds = new List<object>(); int n = 0; foreach (FileSystemInfo f in d.EnumerateFileSystemInfos()) { if (!Gorunur(f)) continue; if (++n > 3000) break; if (f is DirectoryInfo a) { int y = 0; lock (kilit) foreach (Klasor x in k.Values) if (x.Yol.Length >= a.FullName.Length && x.Yol.StartsWith(a.FullName, StringComparison.OrdinalIgnoreCase) && (x.Yol.Length == a.FullName.Length || x.Yol[a.FullName.Length] == '\\')) y += x.D.Count(z => YeniMi(x, z.Key, z.Value, esik)); kl.Add(new { ad = a.Name, yol = a.FullName, yeni = y }); } else { var b = (FileInfo)f; var z = new Dosya { Zaman = Math.Max(b.LastWriteTimeUtc.Ticks, b.CreationTimeUtc.Ticks) }; bool y; lock (kilit) y = q.Bir != "" && YeniMi(q, b.Name, z, esik); ds.Add(new { ad = b.Name, yol = b.FullName, boy = b.Length, zaman = Ms(b.LastWriteTimeUtc.Ticks), yeni = y }); } }
      return new { klasorler = kl, dosyalar = ds, cok = n > 3000 };
    }
    public object Ara_(string metin) {
      string[] s = (metin ?? "").Split(new[] { ' ', '_', '-', '.' }, StringSplitOptions.RemoveEmptyEntries).Select(Duz).Where(x => x.Length > 0).ToArray(); if (s.Length == 0) return new object[0]; lock (kilit) return k.Values.SelectMany(q => q.D.Where(f => !Yan.IsMatch(f.Key) && s.All(x => f.Value.Duz.Contains(x))).Select(f => new { q, f })).OrderByDescending(x => x.f.Value.Zaman).Take(200).Select(x => new { ad = x.f.Key, yol = Path.Combine(x.q.Yol, x.f.Key), zaman = Ms(x.f.Value.Zaman), boy = 0 }).ToArray();
    }
    /// <summary>Toparla için: adı verilen kökle başlayan dosyalar ve yalnız tek projede geçen sözcükler</summary>
    public object Iz(string[] kokler, string[] sozcukler) {
      kokler = kokler.Where(x => x.Length > 3).Distinct().Take(200).ToArray(); sozcukler = sozcukler.Where(x => x.Length > 2).Distinct().Take(400).ToArray(); var benzer = new List<object>(); var sayi = kokler.ToDictionary(x => x, x => 0); var iz = sozcukler.ToDictionary(x => x, x => new Dictionary<string, int>());
      lock (kilit) foreach (Klasor q in k.Values) foreach (var f in q.D) {
            foreach (string x in kokler) if (sayi[x] < 200 && f.Value.Duz.StartsWith(x, StringComparison.Ordinal)) { sayi[x]++; benzer.Add(new { ad = f.Key, yol = Path.Combine(q.Yol, f.Key), zaman = Ms(f.Value.Zaman) }); break; }
            string sade = null; foreach (string x in sozcukler) { if (f.Value.Duz.IndexOf(x, StringComparison.Ordinal) < 0) continue; if (sade == null) sade = " " + Sade(f.Key, true) + " "; if (!Tam(sade, x)) continue; var o = iz[x]; o.TryGetValue(q.Proje, out int n); o[q.Proje] = n + 1; }
          }
      return new { benzer, izler = iz.Where(x => x.Value.Count == 1 && x.Value.Values.First() > 1).Select(x => new { sozcuk = x.Key, proje = x.Value.Keys.First() }).ToArray() };
    }
    static bool Tam(string s, string x) { bool r = char.IsDigit(x[0]); for (int i = s.IndexOf(x, StringComparison.Ordinal); i > 0; i = s.IndexOf(x, i + 1, StringComparison.Ordinal)) { char a = s[i - 1], b = s[i + x.Length]; if (r ? !char.IsDigit(a) && !char.IsDigit(b) : !char.IsLetter(a) && !char.IsLetter(b)) return true; } return false; }
    public bool Icinde(string y) => Altinda(y, Kok);
    public static bool Altinda(string y, string kok) { try { return !string.IsNullOrEmpty(y) && !string.IsNullOrEmpty(kok) && Path.GetFullPath(y).StartsWith(Path.GetFullPath(kok).TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase); } catch (Exception e) when (Beklenen(e)) { return false; } }
    public void Dispose() { bitti = true; uyan.Set(); bildir.Dispose(); tekrar.Dispose(); izci?.Dispose(); }
  }
}
