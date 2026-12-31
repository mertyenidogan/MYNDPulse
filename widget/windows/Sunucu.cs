using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;

namespace Mynd.Pulse {
  /// <summary>
  /// Sunucudaki proje klasörlerini izler ve son iki haftada gelen dosyaları bildirir. Yalnız okur; hiçbir dosyaya, klasöre yazmaz.
  /// Bütün klasörler açılışta ve saatte bir, arka planda düşük öncelikle taranır; arada gelenleri Windows'un kendi bildirimi yakalar.
  /// </summary>
  sealed class Sunucu : IDisposable {
    public const string Varsayilan = @"F:\01_MYND"; const int GunSayisi = 14, EnCok = 24; static readonly TimeSpan Ara = TimeSpan.FromHours(1), Yeniden = TimeSpan.FromMinutes(2);
    static readonly HashSet<string> Turler = new HashSet<string>("dwg dxf dgn rvt rfa rte ifc skp 3dm max pln pla nwd nwc pdf doc docx xls xlsx xlsm ppt pptx odt ods jpg jpeg png tif tiff heic psd psb ai indd eps svg mp4 mov zip rar 7z kml kmz".Split(' '), StringComparer.OrdinalIgnoreCase);
    static readonly HashSet<string> Gecilen = new HashSet<string>(new[] { "node_modules", "$RECYCLE.BIN", "System Volume Information", "__pycache__", "Backup", "Yedek", "Temp", "obj", "bin" }, StringComparer.OrdinalIgnoreCase);
    static readonly Regex ProjeAdi = new Regex(@"^(\d{2,4})[_ \-]+([\p{L}\d]{2,6})(?=[_ \-]|$)", RegexOptions.Compiled);
    public sealed class Klasor { public string kod { get; set; } public string no { get; set; } public string yol { get; set; } }
    public sealed class Dosya { public string ad { get; set; } public string yer { get; set; } public string kod { get; set; } public double zaman { get; set; } public int sayi { get; set; } public string yol { get; set; } }
    readonly struct Yeni { public readonly string Yol; public readonly DateTime Zaman; public Yeni(string y, DateTime z) { Yol = y; Zaman = z; } }

    readonly object kilit = new object(); readonly Dictionary<string, DateTime> son = new Dictionary<string, DateTime>(StringComparer.OrdinalIgnoreCase); readonly AutoResetEvent uyan = new AutoResetEvent(false); readonly Timer bildir; readonly Action degisti;
    List<Klasor> klasorler = new List<Klasor>(); FileSystemWatcher izci; string kok, durum = "taraniyor"; volatile bool bitti; volatile int surum;
    public Sunucu(string kok, Action degisti) { this.kok = kok; this.degisti = degisti; bildir = new Timer(_ => { if (!bitti) this.degisti(); }); new Thread(Calis) { IsBackground = true, Priority = ThreadPriority.Lowest, Name = "Sunucu" }.Start(); }
    public string Kok { get { lock (kilit) return kok; } set { lock (kilit) { kok = value; son.Clear(); klasorler = new List<Klasor>(); durum = "taraniyor"; surum++; } uyan.Set(); degisti(); } }
    void Haber(int ms = 1500) { try { bildir.Change(ms, Timeout.Infinite); } catch (ObjectDisposedException) { } }

    void Calis() {
      while (!bitti) {
        int s = surum; string k = Kok; bool tamam = false; try { tamam = Tara(k, s); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is ArgumentException || e is NotSupportedException) { Program.Gunluk(e); }
        if (bitti) return; if (s != surum) continue; lock (kilit) durum = tamam ? "hazir" : "yok"; Haber(0); uyan.WaitOne(tamam ? Ara : Yeniden);
      }
    }
    /// <summary>Proje klasörleri kökün kendisinde ya da bir altında (…\MYND_Projects) aranır</summary>
    static List<Klasor> ProjeleriBul(string k) {
      Func<string, List<Klasor>> al = d => { try { return Directory.EnumerateDirectories(d).Select(y => new { y, m = ProjeAdi.Match(Path.GetFileName(y)) }).Where(x => x.m.Success).Select(x => new Klasor { no = x.m.Groups[1].Value, kod = x.m.Groups[2].Value.ToUpper(Pencere.Tr), yol = x.y }).ToList(); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { return new List<Klasor>(); } };
      var l = al(k); if (l.Count >= 3) return l; try { foreach (string d in Directory.EnumerateDirectories(k)) if (Path.GetFileName(d).IndexOf("proje", StringComparison.OrdinalIgnoreCase) >= 0 || Path.GetFileName(d).IndexOf("project", StringComparison.OrdinalIgnoreCase) >= 0) l.AddRange(al(d)); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } return l;
    }
    bool Tara(string k, int s) {
      if (!Directory.Exists(k)) { Izle(null); return false; } Izle(k);
      var p = ProjeleriBul(k); lock (kilit) klasorler = p; Haber(200);
      DateTime sinir = DateTime.UtcNow.AddDays(-GunSayisi); var bulunan = new Dictionary<string, DateTime>(StringComparer.OrdinalIgnoreCase); var kuyruk = new Stack<DirectoryInfo>(); foreach (var x in p.Count > 0 ? p.Select(x => x.yol) : new[] { k }.AsEnumerable()) kuyruk.Push(new DirectoryInfo(x)); int n = 0;
      while (kuyruk.Count > 0) {
        if (bitti || s != surum) return true; DirectoryInfo d = kuyruk.Pop();
        try {
          foreach (FileSystemInfo f in d.EnumerateFileSystemInfos()) {
            if ((f.Attributes & (FileAttributes.Hidden | FileAttributes.System | FileAttributes.ReparsePoint)) != 0) continue;
            if (f is DirectoryInfo a) { if (!Gecilen.Contains(a.Name) && !a.Name.StartsWith(".")) kuyruk.Push(a); } else if (Uygun(f.Name)) { DateTime z = f.LastWriteTimeUtc > f.CreationTimeUtc ? f.LastWriteTimeUtc : f.CreationTimeUtc; if (z > sinir) bulunan[f.FullName] = z; }
          }
        } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
        if (++n % 200 == 0) Thread.Sleep(20); // ağ diskini ve bilgisayarı yormasın
      }
      lock (kilit) { if (s != surum) return true; foreach (var x in son) if (x.Value > sinir && !bulunan.ContainsKey(x.Key) && File.Exists(x.Key)) bulunan[x.Key] = x.Value; son.Clear(); foreach (var x in bulunan) son[x.Key] = x.Value; } return true;
    }
    static bool Uygun(string ad) => !ad.StartsWith("~") && !ad.StartsWith(".") && ad.IndexOf("_recover", StringComparison.OrdinalIgnoreCase) < 0 && Turler.Contains(Path.GetExtension(ad).TrimStart('.'));
    void Izle(string k) {
      if (izci != null && k != null && string.Equals(izci.Path, k, StringComparison.OrdinalIgnoreCase) && izci.EnableRaisingEvents) return; izci?.Dispose(); izci = null; if (k == null) return;
      try { var w = new FileSystemWatcher(k) { IncludeSubdirectories = true, InternalBufferSize = 65536, NotifyFilter = NotifyFilters.FileName | NotifyFilters.LastWrite }; w.Created += (s, e) => Geldi(e.FullPath); w.Changed += (s, e) => Geldi(e.FullPath); w.Renamed += (s, e) => { Gitti(e.OldFullPath); Geldi(e.FullPath); }; w.Deleted += (s, e) => Gitti(e.FullPath); w.Error += (s, e) => { try { w.EnableRaisingEvents = false; } catch (Exception x) when (x is IOException || x is ObjectDisposedException) { } uyan.Set(); }; w.EnableRaisingEvents = true; izci = w; } catch (Exception e) when (e is IOException || e is ArgumentException || e is UnauthorizedAccessException) { Program.Gunluk(e); }
    }
    bool Atla(string y) { string k = Kok; return y.Length <= k.Length || y.Substring(k.Length).Split('\\').Any(p => Gecilen.Contains(p) || p.StartsWith(".")); }
    void Geldi(string y) { if (!Uygun(Path.GetFileName(y)) || Atla(y)) return; lock (kilit) son[y] = DateTime.UtcNow; Haber(); }
    void Gitti(string y) { bool v; lock (kilit) v = son.Remove(y); if (v) Haber(); }

    /// <summary>Aynı klasöre gelen dosyalar tek satırda toplanır</summary>
    public object Ozet() {
      lock (kilit) {
        var p = klasorler; var l = son.Select(x => new Yeni(x.Key, x.Value)).GroupBy(x => Path.GetDirectoryName(x.Yol), StringComparer.OrdinalIgnoreCase).Select(g => { Yeni y = g.OrderByDescending(x => x.Zaman).First(); Klasor k = p.FirstOrDefault(x => y.Yol.StartsWith(x.yol + "\\", StringComparison.OrdinalIgnoreCase)); return new Dosya { ad = Path.GetFileName(y.Yol), yer = Path.GetFileName(g.Key), kod = k?.kod ?? "", zaman = (y.Zaman - new DateTime(1970, 1, 1)).TotalMilliseconds, sayi = g.Count(), yol = y.Yol }; }).OrderByDescending(x => x.zaman).Take(EnCok).ToArray();
        return new { kok, durum = durum == "taraniyor" && l.Length > 0 ? "hazir" : durum, dosyalar = l, klasorler = p.ToArray() };
      }
    }
    /// <summary>Sayfanın açmasına izin verilen yollar: yalnız izlenen kökün altı</summary>
    public bool Icinde(string y) { try { return Path.GetFullPath(y).StartsWith(Path.GetFullPath(Kok).TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase); } catch (Exception e) when (e is ArgumentException || e is NotSupportedException || e is PathTooLongException) { return false; } }
    public void Dispose() { bitti = true; uyan.Set(); bildir.Dispose(); izci?.Dispose(); }
  }
}
