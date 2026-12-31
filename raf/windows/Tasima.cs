using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32.SafeHandles;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Raf {
  /// <summary>
  /// Bütün taşımalar buradan geçer, sırayla ve tek iş parçacığında. Sıra hiç değişmez: kopyala, doğrula, asıl adını ver, günlüğe yaz,
  /// ancak ondan sonra masadaki aslı Geri Dönüşüm Kutusu'na gönder. Hangi adımda kesilirse kesilsin asıl dosya ya masada ya kutudadır.
  /// Masanın dışından bırakılan dosya yalnız kopyalanır, aslı yerinde kalır. Hedef yalnız sunucu ya da arşiv klasörünün içi olabilir; D diski olamaz.
  /// </summary>
  sealed class Tasima : IDisposable {
    public const int GunSayisi = 30; public sealed class Is { public string Yol, Klasor, Tarih; public bool Arsiv; }
    sealed class Kayit { public string id, grup, ne, kaynak, hedef, sha, acilan; public bool dizin, bitti, geri, masada; public double t; public long boy; }
    readonly string gunluk = Path.Combine(Program.Yer, "gunluk.jsonl"), yarim = Path.Combine(Program.Yer, "yarim"); readonly Dizin dizin; readonly Masa masa; readonly Func<string> arsiv; readonly Action<object> bildir;
    readonly BlockingCollection<Action> sira = new BlockingCollection<Action>(); readonly object kilit = new object(); volatile bool dur; DateTime sonBildirim;
    public bool Calisiyor { get; private set; }

    public Tasima(Dizin dizin, Masa masa, Func<string> arsiv, Action<object> bildir) {
      this.dizin = dizin; this.masa = masa; this.arsiv = arsiv; this.bildir = bildir; Directory.CreateDirectory(yarim);
      var t = new Thread(() => { Temizle(); foreach (Action a in sira.GetConsumingEnumerable()) { Calisiyor = true; try { a(); } finally { Calisiyor = false; } } }) { IsBackground = false, Name = "Tasima" }; t.SetApartmentState(ApartmentState.STA); t.Start();
    }
    Task<T> Siraya<T>(Func<T> f) { var s = new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously); sira.Add(() => { try { s.SetResult(f()); } catch (Exception e) { s.SetException(Kopya.Cevir(e)); } }); return s.Task; }
    public void Dur() => dur = true;
    public void Dispose() { dur = true; sira.CompleteAdding(); }

    /* ---- hedef denetimi ---- */
    static bool Ddiski(string y) => y.StartsWith("D:", StringComparison.OrdinalIgnoreCase) || y.StartsWith(@"\\?\D:", StringComparison.OrdinalIgnoreCase);
    /// <summary>D'ye dosya konmaz: yolu D olan da, bağlantıyla D'ye çıkan da geri çevrilir</summary>
    public static void HedefDenetle(string y) { if (Ddiski(Path.GetFullPath(y))) throw new RafHatasi("D diskine dosya konmaz. F’deki klasörü seç."); string v = y; while (v != null && !Directory.Exists(v)) v = Path.GetDirectoryName(v); if (v != null && Ddiski(Gercek(v))) throw new RafHatasi("Bu klasör D diskine bağlı; oraya dosya konmaz."); }
    static string Gercek(string klasor) { using (var h = CreateFile(klasor, 0, 7, IntPtr.Zero, 3, 0x02000000, IntPtr.Zero)) { if (h.IsInvalid) return klasor; var b = new System.Text.StringBuilder(1024); return GetFinalPathNameByHandle(h, b, b.Capacity, 0) > 0 ? b.ToString() : klasor; } }
    string HedefBul(Is i, out string acilan) {
      acilan = null; string k; if (i.Arsiv) { k = arsiv(); if (string.IsNullOrEmpty(k)) throw new RafHatasi("Arşiv klasörü seçilmemiş."); if (!Directory.Exists(Path.GetPathRoot(Path.GetFullPath(k)))) throw new RafHatasi("Arşiv klasörüne ulaşılamıyor."); i.Tarih = DateTime.Now.ToString("yyyyMMdd"); } else { k = i.Klasor; if (string.IsNullOrEmpty(k) || !dizin.Icinde(k)) throw new RafHatasi("Bu klasör sunucu klasörünün dışında."); if (!Directory.Exists(k)) throw new RafHatasi("Klasör artık yerinde değil."); }
      k = Path.GetFullPath(k).TrimEnd('\\'); HedefDenetle(k); if (i.Tarih == null) return k; if (!Regex.IsMatch(i.Tarih, @"^20\d{6}$")) throw new RafHatasi("Tarih anlaşılmadı."); string y = Path.Combine(k, i.Tarih); if (!Directory.Exists(y)) { if (File.Exists(y)) throw new RafHatasi("Bu adda bir dosya var, klasör açılamadı."); Directory.CreateDirectory(y); acilan = y; } return y;
    }

    /* ---- taşıma ---- */
    public Task<object> Tasi(List<Is> l, string grup) { dur = false; return Siraya<object>(() => { var s = new List<object>(); for (int i = 0; i < l.Count; i++) s.Add(Bir(l[i], grup, i, l.Count)); return s; }); }
    object Bir(Is i, string grup, int no, int toplam) {
      string ad = Path.GetFileName((i.Yol ?? "").TrimEnd('\\')), acilan = null, gecici = null, isaret = null; Func<string, string, string, object> son = (durum, hedef, mesaj) => new { yol = i.Yol, ad, durum, hedef, yeniAd = hedef != null && !string.Equals(Path.GetFileName(hedef), ad, StringComparison.OrdinalIgnoreCase) ? Path.GetFileName(hedef) : null, mesaj };
      try {
        if (dur) return son("atlandi", null, "Vazgeçildi"); string yol = Path.GetFullPath(i.Yol); bool klasor = Directory.Exists(yol); if (!klasor && !File.Exists(yol)) return son("atlandi", null, "Dosya artık yerinde değil."); if (yol.Length < 4 || Masa.Kalir(yol)) return son("atlandi", null, "Kısayollar ve sistem dosyaları taşınmaz."); if (Kopya.Baglanti(yol, File.GetAttributes(yol))) return son("atlandi", null, "Bu bir bağlantı, içindekiler başka yerde duruyor. Elle taşı.");
        string h = HedefBul(i, out acilan); if (string.Equals(Path.GetDirectoryName(yol), h, StringComparison.OrdinalIgnoreCase)) return son("atlandi", null, "Zaten bu klasörde."); if (klasor && (h + "\\").StartsWith(yol + "\\", StringComparison.OrdinalIgnoreCase)) return son("atlandi", null, "Klasör kendi içine konamaz."); if (h.Length + ad.Length > 245) throw new RafHatasi("Yolu çok uzun oluyor. Adını kısaltıp yeniden dene.");
        bool masadan = masa.Tasinabilir(yol) && !Ddiski(yol); long boy = klasor ? 0 : new FileInfo(yol).Length; Kopya.Ilerle ilerle = n => Bildir(grup, no, toplam, ad, boy > 0 ? (double)n / boy : 0); Bildir(grup, no, toplam, ad, 0, true);
        string kim = Guid.NewGuid().ToString("N"); Kopya.Iz iz; DateTime once;
        if (!klasor) using (FileStream f = Kopya.Ac(yol, masadan)) {
            once = File.GetLastWriteTimeUtc(yol); string ayni = Aynisi(f, h, ad); // bu klasörde birebir aynısı varsa ikinci kez konmaz
            if (ayni != null) { iz = null; f.Dispose(); if (!masadan) return son("ayni", ayni, "Bu klasörde birebir aynısı var."); var a = new Kayit { id = kim, grup = grup, ne = "ayni", kaynak = yol, hedef = ayni, boy = boy, sha = Kopya.Ozet(ayni), t = Simdi() }; Yaz(a); bool g = Kutula(a, once, boy); return son("ayni", ayni, g ? "Birebir aynısı zaten oradaydı." : "Birebir aynısı zaten orada; masadaki kaldırılamadı, duruyor."); }
            gecici = Path.Combine(h, Kopya.On + kim + ".tmp"); isaret = Isaretle(kim, gecici); iz = Kopya.Yaz(f, yol, gecici, ilerle, () => dur);
          }
        else { once = DateTime.MinValue; gecici = Path.Combine(h, Kopya.On + kim + ".tmp"); isaret = Isaretle(kim, gecici); iz = Kopya.AgacYaz(yol, gecici, masadan, n => Bildir(grup, no, toplam, ad, 0), () => dur); }
        string hedef = Kopya.Adlandir(gecici, h, ad, klasor); gecici = null; dizin.Bizim(hedef);
        var k = new Kayit { id = kim, grup = grup, ne = masadan ? "tasindi" : "kopyalandi", dizin = klasor, kaynak = yol, hedef = hedef, boy = iz.Boy, sha = iz.Sha, acilan = acilan, t = Simdi() }; acilan = null; Yaz(k);
        if (!masadan) { Bitir(k, true); return son("kopyalandi", hedef, null); }
        return Kutula(k, once, iz.Boy) ? son("tasindi", hedef, null) : son("kopyalandi", hedef, "Yerine kondu ama masadaki kaldırılamadı, o da duruyor.");
      } catch (OperationCanceledException) { return son("atlandi", null, "Vazgeçildi"); } catch (Exception e) when (!(e is OutOfMemoryException)) { return son("atlandi", null, Kopya.Cevir(e).Message); } finally { if (gecici != null) Kopya.GeciciSil(gecici); if (isaret != null && (gecici == null || !Kopya.Var(gecici))) Sil(isaret); if (acilan != null) BosKlasorSil(acilan); }
    }
    /// <summary>Aynı adlı (ya da adın sıradaki sürümü olan) dosyalardan içeriği birebir aynı olan</summary>
    static string Aynisi(FileStream f, string klasor, string ad) { string sha = null; foreach (string x in Kopya.Adlar(ad, false)) { string y = Path.Combine(klasor, x); if (!File.Exists(y)) return null; if (new FileInfo(y).Length != f.Length) continue; if (sha == null) sha = Kopya.Ozet(f); if (Kopya.Ozet(y) == sha) return y; } return null; }
    /// <summary>Masadaki aslı kutuya gönderir; kopyadan sonra değiştiyse dokunmaz</summary>
    bool Kutula(Kayit k, DateTime once, long boy) {
      bool o = false; try { if (k.dizin) { Kopya.Iz s = Kopya.AgacIzi(k.kaynak); o = s.Sha == k.sha && Kopya.Kutuya(k.kaynak); } else { var f = new FileInfo(k.kaynak); o = f.Exists && f.Length == boy && f.LastWriteTimeUtc == once && Kopya.Kutuya(k.kaynak); } } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is RafHatasi) { Program.Gunluk(e); } Bitir(k, !o); return o;
    }
    void Bildir(string grup, int no, int toplam, string ad, double oran, bool hemen = false) { if (!hemen && (DateTime.UtcNow - sonBildirim).TotalMilliseconds < 150) return; sonBildirim = DateTime.UtcNow; bildir(new { olay = "tasima", grup, sira = no, toplam, ad, oran }); }

    /* ---- geri alma ---- */
    public Task<object> GeriAl(string grup, string id) { dur = false; return Siraya<object>(() => Oku().Where(k => k.grup == grup && !k.geri && (id == null || k.id == id)).Reverse().Select(GeriBir).ToList()); }
    object GeriBir(Kayit k) {
      string ad = Path.GetFileName(k.kaynak); Func<bool, string, object> son = (oldu, mesaj) => new { k.id, ad, oldu, mesaj };
      try {
        bool aslinda = Ayni(k.kaynak, k), hedefte = Kopya.Var(k.hedef); string yeni = null;
        if (hedefte && !Ayni(k.hedef, k)) return son(false, "Sunucudaki sonradan değişmiş, dokunulmadı. İlk hali Geri Dönüşüm Kutusu’nda."); if (!hedefte && !aslinda) return son(false, "Sunucudaki yerinden kaldırılmış. İlk hali Geri Dönüşüm Kutusu’nda.");
        if (k.ne != "kopyalandi" && !aslinda) {
          string d = Path.GetDirectoryName(k.kaynak); if (!Directory.Exists(d)) d = masa.Yer; string kim = Guid.NewGuid().ToString("N"), g = Path.Combine(d, Kopya.On + kim + ".tmp"), isaret = Isaretle(kim, g);
          try { Kopya.Iz iz; if (k.dizin) iz = Kopya.AgacYaz(k.hedef, g, k.ne != "ayni", null, null); else using (FileStream f = Kopya.Ac(k.hedef, k.ne != "ayni")) iz = Kopya.Yaz(f, k.hedef, g, null, null); if (iz.Sha != k.sha) throw new RafHatasi("Sunucudaki sonradan değişmiş, dokunulmadı."); yeni = Path.GetFileName(Kopya.Adlandir(g, d, ad, k.dizin)); aslinda = true; } finally { Kopya.GeciciSil(g); Sil(isaret); }
        }
        string not = yeni != null && !string.Equals(yeni, ad, StringComparison.OrdinalIgnoreCase) ? $"Masada aynı ad vardı, “{yeni}” olarak kondu." : null; if (k.ne != "ayni" && hedefte && !Kaldir(k, aslinda)) not = "Masaya geri kondu; sunucudaki kaldırılamadı, o da duruyor.";
        Ekle(new { k.id, asama = "geri" }); if (k.acilan != null) BosKlasorSil(k.acilan); dizin.Degisti(); return son(true, not);
      } catch (Exception e) when (!(e is OutOfMemoryException)) { return son(false, Kopya.Cevir(e).Message); }
    }
    static bool Ayni(string yol, Kayit k) => k.dizin ? Directory.Exists(yol) && Kopya.AgacIzi(yol).Sha == k.sha : File.Exists(yol) && new FileInfo(yol).Length == k.boy && Kopya.Ozet(yol) == k.sha;
    /// <summary>Raf'ın koyduğu kopyayı kaldırır. Ağ diskinde kutu yoktur; orada yalnız aynısı masada doğrulanmışsa silinir.</summary>
    static bool Kaldir(Kayit k, bool asliVar) {
      string kok = Path.GetPathRoot(k.hedef); if (!kok.StartsWith(@"\\") && new DriveInfo(kok).DriveType == DriveType.Fixed) return Kopya.Kutuya(k.hedef); if (!asliVar) return false;
      try { if (k.dizin) Directory.Delete(k.hedef, true); else File.Delete(k.hedef); return true; } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Program.Gunluk(e); return false; }
    }
    static void BosKlasorSil(string y) { try { if (Directory.Exists(y) && !Directory.EnumerateFileSystemEntries(y).Any()) Directory.Delete(y); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } }

    /* ---- günlük: her satır bir adım; dosya hiç bozulmaz, en çok son satır yarım kalır ---- */
    static double Simdi() => (DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds;
    void Yaz(Kayit k) => Ekle(new { k.id, asama = "kondu", k.grup, k.ne, k.dizin, k.kaynak, k.hedef, k.sha, k.acilan, k.boy, k.t });
    void Bitir(Kayit k, bool masada) { try { Ekle(new { k.id, asama = "bitti", masada }); } catch (IOException e) { Program.Gunluk(e); } }
    void Ekle(object o) { lock (kilit) using (var f = new FileStream(gunluk, FileMode.Append, FileAccess.Write, FileShare.Read)) { byte[] b = System.Text.Encoding.UTF8.GetBytes(Ayar.Json.Serialize(o) + "\n"); f.Write(b, 0, b.Length); f.Flush(true); } }
    List<Kayit> Oku() {
      var l = new List<Kayit>(); var ara = new Dictionary<string, Kayit>(); string[] s; lock (kilit) s = File.Exists(gunluk) ? File.ReadAllLines(gunluk) : new string[0]; double sinir = Simdi() - GunSayisi * 864e5;
      foreach (string x in s) { Veri v; try { v = Ayar.Json.Deserialize<Veri>(x); } catch (ArgumentException) { continue; } string id = v == null ? null : Al(v, "id"); if (id == null) continue; switch (Al(v, "asama")) { case "kondu": var k = new Kayit { id = id, grup = Al(v, "grup"), ne = Al(v, "ne"), dizin = v["dizin"] is true, kaynak = Al(v, "kaynak"), hedef = Al(v, "hedef"), sha = Al(v, "sha"), acilan = Al(v, "acilan"), boy = Convert.ToInt64(v["boy"]), t = Convert.ToDouble(v["t"]) }; if (k.t > sinir) { l.Add(k); ara[id] = k; } break; case "bitti": if (ara.TryGetValue(id, out var b)) { b.bitti = true; b.masada = v["masada"] is true; } break; case "geri": if (ara.TryGetValue(id, out var g)) g.geri = true; break; } } return l;
    }
    public static string Al(Veri v, string k) => v.TryGetValue(k, out object x) ? x as string : null;
    public object Gecmis() => Oku().GroupBy(k => k.grup).Select(g => new { grup = g.Key, t = g.First().t, ogeler = g.Select(k => new { k.id, ad = Path.GetFileName(k.kaynak), k.hedef, k.ne, k.geri }).ToArray() }).OrderByDescending(g => g.t).Take(60).ToArray();
    /// <summary>Yarım kalmış geçici dosyaları ve 30 günü geçmiş günlük satırlarını kaldırır</summary>
    void Temizle() {
      try {
        foreach (string f in Directory.GetFiles(yarim)) { string g = File.ReadAllText(f); if (!Directory.Exists(Path.GetDirectoryName(g))) continue; Kopya.GeciciSil(g); if (!Kopya.Var(g)) Sil(f); }
        lock (kilit) { if (!File.Exists(gunluk) || new FileInfo(gunluk).Length < 1 << 18) return; var tut = new HashSet<string>(Oku().Select(k => k.id)); string y = gunluk + ".yeni"; File.WriteAllLines(y, File.ReadAllLines(gunluk).Where(s => tut.Any(s.Contains))); File.Replace(y, gunluk, null); }
      } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is ArgumentException) { Program.Gunluk(e); }
    }
    string Isaretle(string kim, string gecici) { string f = Path.Combine(yarim, kim + ".txt"); File.WriteAllText(f, gecici); return f; }
    static void Sil(string y) { try { File.Delete(y); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } }
    [DllImport("kernel32.dll", EntryPoint = "CreateFileW", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFile(string ad, uint erisim, uint paylas, IntPtr g, uint nasil, uint bayrak, IntPtr s);
    [DllImport("kernel32.dll", EntryPoint = "GetFinalPathNameByHandleW", CharSet = CharSet.Unicode, SetLastError = true)] static extern int GetFinalPathNameByHandle(SafeFileHandle h, System.Text.StringBuilder s, int n, uint b);
  }
}
