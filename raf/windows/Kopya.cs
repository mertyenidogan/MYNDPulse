using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32.SafeHandles;

namespace Mynd.Raf {
  /// <summary>Kullanıcıya olduğu gibi gösterilen, beklenen durumlar (dosya açık, yer yok…)</summary>
  sealed class RafHatasi : Exception { public RafHatasi(string m) : base(m) { } }

  /// <summary>
  /// Tek bir dosyayı ya da klasörü güvenle kopyalar: hedefte geçici adla yazar, diske indirir, baştan okuyup SHA-256 ile karşılaştırır,
  /// ancak o zaman asıl adını verir. Var olan hiçbir adın üstüne yazmaz. Kaynağa hiç dokunmaz.
  /// </summary>
  static class Kopya {
    const int Parca = 1 << 20; public const string On = "~raf-";
    static readonly Regex Gunlu = new Regex(@"^(.*(?<!\d)20\d{6})(?:-(\d{1,2}))?$"), Parantez = new Regex(@"^(.*\S) \((\d{1,3})\)$");
    public sealed class Iz { public long Boy; public string Sha; public DateTime Zaman; }
    public delegate void Ilerle(long okunan);

    /// <summary>Kaynağı, kopya bitene dek kimsenin değiştiremeyeceği biçimde açar. Sonra yerinden kaldırılacaksa silinebilir olduğu da baştan anlaşılır.</summary>
    public static FileStream Ac(string yol, bool kalkacak) {
      if (Kilitli(yol)) throw new RafHatasi("Dosya açık. Kapatıp yeniden dene."); SafeFileHandle h = CreateFile(yol, 0x80000000 | (kalkacak ? 0x00010000u : 0), 1, IntPtr.Zero, 3, 0x08000000, IntPtr.Zero);
      if (h.IsInvalid) { int e = Marshal.GetLastWin32Error(); h.Dispose(); throw Cevir(new Win32Exception(e), e); } return new FileStream(h, FileAccess.Read, Parca);
    }
    /// <summary>AutoCAD açık çizimin yanına .dwl bırakır; çizim salt okunur açılmış olsa da bekleriz</summary>
    static bool Kilitli(string yol) { if (!yol.EndsWith(".dwg", StringComparison.OrdinalIgnoreCase)) return false; string k = Path.ChangeExtension(yol, ".dwl"); if (!File.Exists(k)) return false; try { using (new FileStream(k, FileMode.Open, FileAccess.ReadWrite, FileShare.None)) return false; } catch (IOException) { return true; } catch (UnauthorizedAccessException) { return true; } }
    public static RafHatasi Cevir(Exception e, int kod = 0) {
      if (e is RafHatasi r) return r; if (kod == 0) kod = e is Win32Exception w ? w.NativeErrorCode : e.HResult & 0xFFFF;
      switch (kod) {
        case 32: case 33: return new RafHatasi("Dosya açık. Kapatıp yeniden dene."); case 2: case 3: return new RafHatasi("Dosya artık yerinde değil."); case 5: return new RafHatasi("Bu dosya için izin yok."); case 39: case 112: return new RafHatasi("Hedef diskte yer kalmamış.");
        case 206: return new RafHatasi("Yolu çok uzun oluyor. Adını kısaltıp yeniden dene."); case 53: case 59: case 64: case 67: case 121: case 1231: return new RafHatasi("Sunucuyla bağlantı koptu."); case 362: case 389: case 395: case 396: case 397: case 398: case 404: return new RafHatasi("Dosya henüz bu bilgisayara inmemiş (OneDrive).");
        default: Program.Gunluk(e); return new RafHatasi("Yapılamadı: " + e.Message);
      }
    }
    public static string Ozet(string yol, Func<bool> dur = null) { using (var f = new FileStream(yol, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete, Parca, FileOptions.SequentialScan)) return Ozet(f, null, null, dur); }
    public static string Ozet(Stream f) { f.Position = 0; return Ozet(f, null, null, null); }
    static string Ozet(Stream f, Stream hedef, Ilerle ilerle, Func<bool> dur) {
      using (var s = SHA256.Create()) { var b = new byte[Parca]; long n = 0; int k; while ((k = f.Read(b, 0, b.Length)) > 0) { if (dur != null && dur()) throw new OperationCanceledException(); s.TransformBlock(b, 0, k, null, 0); hedef?.Write(b, 0, k); n += k; ilerle?.Invoke(n); } s.TransformFinalBlock(b, 0, 0); return string.Concat(s.Hash.Select(x => x.ToString("x2"))); }
    }

    /// <summary>Dosyayı hedefteki geçici ada yazar ve doğrular. Olmazsa geçici dosyayı kaldırır, kaynak olduğu gibi kalır.</summary>
    public static Iz Yaz(FileStream kaynak, string yol, string gecici, Ilerle ilerle, Func<bool> dur) {
      long boy = kaynak.Length; DateTime zaman = File.GetLastWriteTimeUtc(yol); string sha; bool tamam = false; kaynak.Position = 0;
      try {
        using (var h = new FileStream(gecici, FileMode.CreateNew, FileAccess.Write, FileShare.None, Parca)) { sha = Ozet(kaynak, h, ilerle, dur); h.Flush(true); }
        if (Program.Deneme && Environment.GetEnvironmentVariable("MYND_RAF_BOZ") is string boz && Path.GetFileName(yol) == boz) using (var h = new FileStream(gecici, FileMode.Open, FileAccess.Write)) { h.Position = h.Length / 2; h.WriteByte(0xEE); } // deneme: yolda bozulan kopya
        if (new FileInfo(gecici).Length != boy || Ozet(gecici, dur) != sha) throw new RafHatasi("Kopya asılla aynı çıkmadı; masadaki dosyaya dokunulmadı."); IndirmeIzi(yol, gecici); File.SetLastWriteTimeUtc(gecici, zaman); tamam = true; return new Iz { Boy = boy, Sha = sha, Zaman = zaman };
      } finally { if (!tamam) try { File.Delete(gecici); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Program.Gunluk(e); } }
    }
    /// <summary>İnternetten inen dosyanın Windows güvenlik işaretini taşır</summary>
    static void IndirmeIzi(string yol, string hedef) {
      try { byte[] b; using (var h = CreateFile(yol + ":Zone.Identifier", 0x80000000, 1, IntPtr.Zero, 3, 0, IntPtr.Zero)) { if (h.IsInvalid) return; using (var f = new FileStream(h, FileAccess.Read)) { b = new byte[Math.Min(f.Length, 65536)]; int n = f.Read(b, 0, b.Length); Array.Resize(ref b, n); } } using (var h = CreateFile(hedef + ":Zone.Identifier", 0x40000000, 0, IntPtr.Zero, 2, 0, IntPtr.Zero)) if (!h.IsInvalid) using (var f = new FileStream(h, FileAccess.Write)) f.Write(b, 0, b.Length); } catch (IOException) { }
    }
    /// <summary>Aynı ad doluysa boş olan sıradaki: tarihle bitiyorsa 20270111-1, değilse "Plan (1)". İkisi de listede yeni sürüm sayılır.</summary>
    public static IEnumerable<string> Adlar(string ad, bool klasor) {
      yield return ad; string u = klasor ? "" : Path.GetExtension(ad), g = klasor ? ad : Path.GetFileNameWithoutExtension(ad); if (g.Length == 0) { g = ad; u = ""; } Match t = Gunlu.Match(g), p = Parantez.Match(g);
      if (t.Success) for (int i = t.Groups[2].Success ? int.Parse(t.Groups[2].Value) + 1 : 1; i < 1000; i++) yield return t.Groups[1].Value + "-" + i + u;
      else { string k = p.Success ? p.Groups[1].Value : g; for (int i = p.Success ? int.Parse(p.Groups[2].Value) + 1 : 1; i < 1000; i++) yield return k + " (" + i + ")" + u; }
    }
    /// <summary>Başka yeri gösteren bağlantı mı (junction, symlink)? OneDrive klasörleri de aynı özniteliği taşır ama bağlantı değildir; farkı etiketteki "ad vekili" biti söyler</summary>
    public static bool Baglanti(string y, FileAttributes a) { if ((a & FileAttributes.ReparsePoint) == 0) return false; IntPtr h = FindFirstFile(y.TrimEnd('\\'), out Bulunan b); if (h == (IntPtr)(-1)) return true; FindClose(h); return (b.etiket & 0x20000000) != 0; }
    public static bool Var(string y) => File.Exists(y) || Directory.Exists(y);
    /// <summary>Geçici adı asıl ada çevirir. Taşıma var olan adın üstüne yazmaz; araya giren olursa sıradaki ada geçer.</summary>
    public static string Adlandir(string gecici, string klasor, string ad, bool dizin) {
      foreach (string x in Adlar(ad, dizin)) { string h = Path.Combine(klasor, x); if (Var(h)) continue; try { if (dizin) Directory.Move(gecici, h); else File.Move(gecici, h); return h; } catch (IOException) when (Var(h) && Var(gecici)) { } } throw new RafHatasi("Bu klasörde aynı adda çok dosya var.");
    }

    /* ---- klasörler: bütünüyle geçici adda kurulur, her dosyası ayrı ayrı doğrulanır ---- */
    public static List<string> Agac(string kok) {
      var l = new List<string>(); var k = new Stack<string>(); k.Push(kok); while (k.Count > 0) { string d = k.Pop(); foreach (string x in Directory.GetFileSystemEntries(d)) { var a = File.GetAttributes(x); if (Baglanti(x, a)) throw new RafHatasi("İçinde başka yere bağlı klasör var; bunu elle taşı."); if ((a & FileAttributes.Directory) != 0) { k.Push(x); l.Add(x.Substring(kok.Length + 1) + "\\"); } else l.Add(x.Substring(kok.Length + 1)); if (l.Count > 20000) throw new RafHatasi("Klasör çok büyük; bunu elle taşı."); } } l.Sort(StringComparer.Ordinal); return l;
    }
    /// <summary>Klasörün tek satırlık özeti: içindeki her yolun, boyun ve SHA'nın özeti</summary>
    public static string AgacOzeti(IEnumerable<string> satirlar) { using (var s = SHA256.Create()) return string.Concat(s.ComputeHash(Encoding.UTF8.GetBytes(string.Join("\n", satirlar))).Select(x => x.ToString("x2"))); }
    public static Iz AgacYaz(string kaynak, string gecici, bool kalkacak, Ilerle ilerle, Func<bool> dur) {
      List<string> l = Agac(kaynak); var satir = new List<string>(); long toplam = 0; Directory.CreateDirectory(gecici); bool tamam = false; var acik = new List<FileStream>();
      try {
        // Önce hepsi tutulur: biri bile açıksa hiçbir şey kopyalanmaz (çok dosyalı klasörde tutamaç yetsin diye 2.000'e kadar)
        if (l.Count <= 2000) foreach (string x in l) acik.Add(x.EndsWith("\\") ? null : Ac(Path.Combine(kaynak, x), kalkacak));
        for (int i = 0; i < l.Count; i++) { string x = l[i], h = Path.Combine(gecici, x); if (h.Length > 250) throw new RafHatasi("Yolu çok uzun oluyor. Adını kısaltıp yeniden dene."); if (x.EndsWith("\\")) { Directory.CreateDirectory(h); satir.Add(x); continue; } FileStream f = acik.Count > i ? acik[i] : Ac(Path.Combine(kaynak, x), kalkacak); try { Iz z = Yaz(f, Path.Combine(kaynak, x), h, n => ilerle?.Invoke(toplam + n), dur); toplam += z.Boy; satir.Add(x + "|" + z.Boy + "|" + z.Sha); } finally { f.Dispose(); } }
        foreach (string x in l.Where(x => !x.EndsWith("\\"))) if ((File.GetAttributes(Path.Combine(kaynak, x)) & FileAttributes.Hidden) != 0) File.SetAttributes(Path.Combine(gecici, x), FileAttributes.Hidden);
        if (!Agac(kaynak).SequenceEqual(l)) throw new RafHatasi("Klasör kopyalanırken değişti; masadakine dokunulmadı."); tamam = true; return new Iz { Boy = toplam, Sha = AgacOzeti(satir), Zaman = DateTime.UtcNow };
      } finally { foreach (var f in acik) f?.Dispose(); if (!tamam) GeciciSil(gecici); }
    }
    public static Iz AgacIzi(string kok, Func<bool> dur = null) { long t = 0; var s = new List<string>(); foreach (string x in Agac(kok)) if (x.EndsWith("\\")) s.Add(x); else { string y = Path.Combine(kok, x); long b = new FileInfo(y).Length; t += b; s.Add(x + "|" + b + "|" + Ozet(y, dur)); } return new Iz { Boy = t, Sha = AgacOzeti(s) }; }
    /// <summary>Yalnız Raf'ın kendi geçici adını taşıyan dosya ya da klasörü kaldırır</summary>
    public static void GeciciSil(string y) { try { if (!Path.GetFileName(y).StartsWith(On, StringComparison.Ordinal)) return; if (Directory.Exists(y)) Directory.Delete(y, true); else if (File.Exists(y)) File.Delete(y); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Program.Gunluk(e); } }

    /// <summary>Geri Dönüşüm Kutusu'na gönderir. Kutuya sığmayacaksa Windows kendisi sorar; olmadıysa false.</summary>
    public static bool Kutuya(string yol) { var s = new ShFile { is_ = 3, from = yol + "\0", bayrak = 0x40 | 0x10 | 0x4 | 0x400 | 0x4000 | 0x2000 }; int k = SHFileOperation(ref s); if (k != 0) Program.Gunluk(new IOException($"Geri Dönüşüm Kutusu {k}: {yol}")); return k == 0 && !s.iptal && !Var(yol); }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct ShFile { public IntPtr h; public uint is_; [MarshalAs(UnmanagedType.LPWStr)] public string from; [MarshalAs(UnmanagedType.LPWStr)] public string to; public ushort bayrak; [MarshalAs(UnmanagedType.Bool)] public bool iptal; public IntPtr harita; [MarshalAs(UnmanagedType.LPWStr)] public string baslik; }
    [DllImport("shell32.dll", EntryPoint = "SHFileOperationW", CharSet = CharSet.Unicode)] static extern int SHFileOperation(ref ShFile s);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode, Pack = 4)] struct Bulunan { public uint oznitelik; public long z1, z2, z3; public uint boyUst, boyAlt, etiket, r1; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string ad; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)] public string kisa; }
    [DllImport("kernel32.dll", EntryPoint = "FindFirstFileW", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr FindFirstFile(string y, out Bulunan b);
    [DllImport("kernel32.dll")] static extern bool FindClose(IntPtr h);
    [DllImport("kernel32.dll", EntryPoint = "CreateFileW", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFile(string ad, uint erisim, uint paylas, IntPtr g, uint nasil, uint bayrak, IntPtr s);
  }
}
