using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

namespace Mynd {
  /// <summary>Bir ekranın duvar kâğıdını küçük bir resim olarak verir: yazı rengi ona göre seçilir, cam zemin ondan yapılır. Yalnız okur.</summary>
  static class Duvar {
    static string Kopya => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Microsoft\Windows\Themes\TranscodedWallpaper");
    static bool Beklenen(Exception e) => e is COMException || e is IOException || e is UnauthorizedAccessException || e is ArgumentException || e is ExternalException || e is OutOfMemoryException || e is InvalidCastException;
    /// <summary>Duvar kâğıdı değişince değişen imza (slayt gösterisi de sayılır)</summary>
    public static string Imza() { try { var w = (IDesktopWallpaper)new DesktopWallpaper(); string s = w.GetPosition() + "|" + w.GetBackgroundColor(); for (uint i = 0, n = w.GetMonitorDevicePathCount(); i < n; i++) try { string y = w.GetWallpaper(w.GetMonitorDevicePathAt(i)); s += "|" + y + (File.Exists(y) ? File.GetLastWriteTimeUtc(y).Ticks : 0); } catch (COMException) { } return s + "|" + (File.Exists(Kopya) ? File.GetLastWriteTimeUtc(Kopya).Ticks : 0); } catch (Exception e) when (Beklenen(e)) { return ""; } }

    public static Bitmap Ciz(Rectangle ekran, int bol) {
      var b = new Bitmap(Math.Max(1, ekran.Width / bol), Math.Max(1, ekran.Height / bol), PixelFormat.Format32bppRgb); using (Graphics g = Graphics.FromImage(b)) {
        int yer = 4; string yol = null; uint renk = 0; Rectangle hepsi = ekran; try {
          var w = (IDesktopWallpaper)new DesktopWallpaper(); yer = w.GetPosition(); renk = w.GetBackgroundColor(); int sol = int.MaxValue, ust = int.MaxValue, sag = int.MinValue, alt = int.MinValue;
          for (uint i = 0, n = w.GetMonitorDevicePathCount(); i < n; i++) { string id = w.GetMonitorDevicePathAt(i); if (w.GetMonitorRECT(id, out Kare r) != 0) continue; sol = Math.Min(sol, r.L); ust = Math.Min(ust, r.T); sag = Math.Max(sag, r.R); alt = Math.Max(alt, r.B); if (yol == null || new Rectangle(r.L, r.T, r.R - r.L, r.B - r.T).IntersectsWith(ekran)) { string y = w.GetWallpaper(id); if (yol == null || r.L == ekran.X && r.T == ekran.Y) yol = y; } }
          if (yer == 5 && sag > sol) hepsi = Rectangle.FromLTRB(sol, ust, sag, alt); } catch (Exception e) when (Beklenen(e)) { }
        g.Clear(Color.FromArgb((int)(renk & 255), (int)(renk >> 8 & 255), (int)(renk >> 16 & 255))); if (yol == "") return b; g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.PixelOffsetMode = PixelOffsetMode.Half;
        foreach (string y in new[] { yol, Kopya }) try {
            if (y == null || !File.Exists(y)) continue; using (var f = new FileStream(y, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (Image r = Image.FromStream(f, false, false)) {
              float o = 1f / bol, w = r.Width, h = r.Height, dx = hepsi.X - ekran.X, dy = hepsi.Y - ekran.Y, W = hepsi.Width, H = hepsi.Height; RectangleF h2;
              if (yer == 2) h2 = new RectangleF(0, 0, W, H); else { float s = yer == 0 || yer == 1 ? 1 : yer == 3 ? Math.Min(W / w, H / h) : Math.Max(W / w, H / h); h2 = yer == 1 ? new RectangleF(0, 0, w, h) : new RectangleF((W - w * s) / 2, (H - h * s) / 2, w * s, h * s); }
              if (yer == 1) for (float ty = 0; ty < H; ty += h) for (float tx = 0; tx < W; tx += w) g.DrawImage(r, tx * o, ty * o, w * o, h * o); else g.DrawImage(r, (h2.X + dx) * o, (h2.Y + dy) * o, h2.Width * o, h2.Height * o);
            }
            return b;
          } catch (Exception e) when (Beklenen(e)) { }
      }
      return b;
    }
    /// <summary>Bölgenin üstüne yazılacak renk ("acik" ya da "koyu"), arkasının dokusu ve hangi renk seçilirse seçilsin bir kısmı okunmayacak kadar karışık olup olmadığı. istenen: kullanıcının seçtiği renk</summary>
    public static (string ton, double doku, bool karisik) Olc(Bitmap b, Rectangle r, string istenen = null) {
      r.Intersect(new Rectangle(0, 0, b.Width, b.Height)); if (r.Width < 1 || r.Height < 1) return (istenen ?? "acik", 0, false); double t = 0, t2 = 0, n = 0, beyaz = 0, siyah = 0; int a = Math.Max(1, Math.Max(r.Width, r.Height) / 60);
      for (int y = r.Top; y < r.Bottom; y += a) for (int x = r.Left; x < r.Right; x += a) { Color c = b.GetPixel(x, y); double l = .2126 * D(c.R) + .7152 * D(c.G) + .0722 * D(c.B); t += l; t2 += l * l; n++; if (l > .3) beyaz++; else if (l < .136) siyah++; } // 3:1'in altında kalan yerler
      double o = t / n; string ton = istenen ?? (beyaz / n <= .1 && siyah / n > .1 ? "acik" : siyah / n <= .1 && beyaz / n > .1 ? "koyu" : o < .25 ? "acik" : "koyu"); return (ton, Math.Sqrt(Math.Max(0, t2 / n - o * o)), (ton == "acik" ? beyaz : siyah) / n > .1);
    }
    static double D(byte v) { double x = v / 255.0; return x <= .04045 ? x / 12.92 : Math.Pow((x + .055) / 1.055, 2.4); }

    [ComImport, Guid("C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD")] class DesktopWallpaper { }
    [StructLayout(LayoutKind.Sequential)] struct Kare { public int L, T, R, B; }
    [ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDesktopWallpaper {
      void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string ekran, [MarshalAs(UnmanagedType.LPWStr)] string yol); [return: MarshalAs(UnmanagedType.LPWStr)] string GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string ekran); [return: MarshalAs(UnmanagedType.LPWStr)] string GetMonitorDevicePathAt(uint i); uint GetMonitorDevicePathCount();
      [PreserveSig] int GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string ekran, out Kare r); void SetBackgroundColor(uint c); uint GetBackgroundColor(); void SetPosition(int p); int GetPosition();
    }
  }
}
