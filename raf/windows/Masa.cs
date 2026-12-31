using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace Mynd.Raf {
  /// <summary>
  /// Kullanıcının masaüstü: üstündekileri listeler, değişince haber verir, Windows'un masaüstü simgelerini gizleyip gösterir.
  /// Gizlemek yalnız simge listesinin görünürlüğünü kapatır; hiçbir dosya ve Windows ayarı değişmez, Raf kapanınca simgeler geri gelir.
  /// </summary>
  sealed class Masa : IDisposable {
    static readonly HashSet<string> Kisa = new HashSet<string>(new[] { ".lnk", ".url", ".appref-ms", ".pif", ".website" }, StringComparer.OrdinalIgnoreCase);
    public readonly string Yer = Program.Deneme && Environment.GetEnvironmentVariable("MYND_RAF_MASA") is string d ? d : Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Ortak = Program.Deneme && Environment.GetEnvironmentVariable("MYND_RAF_MASA") != null ? null : Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
    readonly List<FileSystemWatcher> izci = new List<FileSystemWatcher>(); readonly Timer bildir;
    public Masa(Action degisti) {
      bildir = new Timer(_ => degisti()); FileSystemEventHandler f = (s, e) => { if (!Path.GetFileName(e.FullPath).StartsWith(Kopya.On, StringComparison.Ordinal)) Haber(); };
      foreach (string y in new[] { Yer, Ortak }) if (!string.IsNullOrEmpty(y) && Directory.Exists(y)) try { var w = new FileSystemWatcher(y) { NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.LastWrite }; w.Created += f; w.Deleted += f; w.Changed += f; w.Renamed += (s, e) => Haber(); w.EnableRaisingEvents = true; izci.Add(w); } catch (Exception e) when (e is IOException || e is ArgumentException || e is UnauthorizedAccessException) { Program.Gunluk(e); }
    }
    void Haber() { try { bildir.Change(500, Timeout.Infinite); } catch (ObjectDisposedException) { } }
    /// <summary>Masadan hiç kaldırılmayanlar: kısayollar, gizli ve sistem dosyaları</summary>
    public static bool Kalir(string y) { try { return Kisa.Contains(Path.GetExtension(y)) && !Directory.Exists(y) || (File.GetAttributes(y) & (FileAttributes.Hidden | FileAttributes.System)) != 0; } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { return true; } }
    public bool Tasinabilir(string y) => Dizin.Altinda(y, Yer);
    public bool Icinde(string y) => Tasinabilir(y) || Dizin.Altinda(y, Ortak);
    public object[] Ogeler() {
      var l = new List<object>(); var var_ = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
      foreach (string k in new[] { Yer, Ortak }) if (!string.IsNullOrEmpty(k)) try {
            foreach (FileSystemInfo f in new DirectoryInfo(k).EnumerateFileSystemInfos()) {
              if ((f.Attributes & (FileAttributes.Hidden | FileAttributes.System)) != 0 || f.Name.StartsWith(Kopya.On, StringComparison.Ordinal)) continue; bool dizin = f is DirectoryInfo, kisa = !dizin && Kisa.Contains(f.Extension); if (k == Ortak && !kisa || !var_.Add(f.Name)) continue;
              l.Add(new { ad = f.Name, yol = f.FullName, tur = dizin ? "klasor" : kisa ? "kisayol" : "dosya", boy = dizin ? 0 : ((FileInfo)f).Length, zaman = Dizin.Ms(f.LastWriteTimeUtc.Ticks) });
            }
          } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Program.Gunluk(e); }
      return l.ToArray();
    }
    public void Dispose() { bildir.Dispose(); foreach (var w in izci) w.Dispose(); }

    /* ---- Windows'un masaüstü simgeleri ---- */
    static IntPtr Liste() {
      IntPtr p = FindWindow("Progman", null), v = FindWindowEx(p, IntPtr.Zero, "SHELLDLL_DefView", null); if (v == IntPtr.Zero) EnumWindows((h, _) => { var b = new StringBuilder(64); GetClassName(h, b, 64); if (b.ToString() != "WorkerW") return true; v = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null); return v == IntPtr.Zero; }, IntPtr.Zero); return v == IntPtr.Zero ? v : FindWindowEx(v, IntPtr.Zero, "SysListView32", null);
    }
    public static bool Simgeler(bool goster) { IntPtr l = Liste(); if (l == IntPtr.Zero) return false; ShowWindow(l, goster ? 5 : 0); return true; }
    delegate bool Say(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(Say f, IntPtr l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string sinif, string ad);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr u, IntPtr sonra, string sinif, string ad);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
  }
}
