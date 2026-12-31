using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Mynd.Raf {
  /// <summary>Windows kabuğundan istenenler: gerçek simge ve küçük resimler, dosyanın kendi sağ tık menüsü, sürükleyip bırakma. Dosyaya kendisi dokunmaz; ne yapılacaksa Windows yapar.</summary>
  static class Kabuk {
    /* ---- masaüstünün dosya olmayan simgeleri ---- */
    static readonly string[] Ozeller = { "{20D04FE0-3AEA-1069-A2D8-08002B30309D}", "{59031A47-3F72-44A7-89C5-5595FE6B30EE}", "{F02C1A0D-BE21-4350-88B0-7367FC96EF3C}", "{5399E694-6CE5-4D6C-8FCE-1D8870FDCBA0}", "{645FF040-5081-101B-9F08-00AA002F954E}" };
    /// <summary>Kullanıcının masaüstünde açık olanlar: Bu Bilgisayar, Geri Dönüşüm Kutusu… Seçim Windows'un kendi ayarından okunur</summary>
    public static IEnumerable<(string ad, string yol)> Ozel() {
      foreach (string k in Ozeller) {
        bool gizli = k != Ozeller[4]; using (var r = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\HideDesktopIcons\NewStartPanel")) if (r?.GetValue(k) is int v) gizli = v != 0;
        if (gizli) continue; string ad = null; try { if (Al<IShellItem>("::" + k) is IShellItem o && o.GetDisplayName(0, out IntPtr p) == 0) { ad = Marshal.PtrToStringUni(p); Marshal.FreeCoTaskMem(p); } } catch (COMException) { } if (!string.IsNullOrEmpty(ad)) yield return (ad, "::" + k);
      }
    }
    public static bool OzelMi(string y) => y != null && y.StartsWith("::", StringComparison.Ordinal) && Ozeller.Contains(y.Substring(2), StringComparer.OrdinalIgnoreCase);
    static T Al<T>(string yol) where T : class { Guid g = typeof(T).GUID; return SHCreateItemFromParsingName(yol, IntPtr.Zero, ref g, out object o) == 0 ? o as T : null; }

    /* ---- simgeler: kabuk eklentileri tek iş parçacığı ister, bu yüzden kendi kuyruğunda ---- */
    static readonly System.Collections.Concurrent.BlockingCollection<Action> sira = new System.Collections.Concurrent.BlockingCollection<Action>(); static readonly Dictionary<string, byte[]> bellek = new Dictionary<string, byte[]>();
    static Kabuk() { for (int i = 0; i < 2; i++) { var t = new Thread(() => { foreach (var a in sira.GetConsumingEnumerable()) a(); }) { IsBackground = true, Name = "simge" }; t.SetApartmentState(ApartmentState.STA); t.Start(); } }
    /// <summary>Dosyanın Windows'taki simgesi ya da küçük resmi, PNG olarak; alınamazsa null</summary>
    public static Task<byte[]> Simge(string yol, int boy, string surum) {
      string a = yol + "|" + boy + "|" + surum; lock (bellek) if (bellek.TryGetValue(a, out var b)) return Task.FromResult(b); var s = new TaskCompletionSource<byte[]>();
      sira.Add(() => { byte[] y = null; try { y = SimgeAl(yol, boy); } catch (Exception e) { Program.Gunluk(e); } if (y != null) lock (bellek) { if (bellek.Count > 1500) bellek.Clear(); bellek[a] = y; } s.TrySetResult(y); }); return s.Task;
    }
    static byte[] SimgeAl(string yol, int boy) {
      var f = Al<IShellItemImageFactory>(yol); if (f == null) return null; IntPtr h = IntPtr.Zero; try {
        int k = f.GetImage(new Olcu { en = boy, boy = boy }, 0, out h); if (k != 0 || h == IntPtr.Zero) k = f.GetImage(new Olcu { en = boy, boy = boy }, 4, out h); if (k != 0 || h == IntPtr.Zero) return null; // önce küçük resim, olmazsa simge
        if (GetObject(h, Marshal.SizeOf(typeof(Dib)), out Dib d) == 0 || d.bit != 32 || d.bits == IntPtr.Zero) using (var b = Image.FromHbitmap(h)) return Png(b);
        int en = d.en, yuk = Math.Abs(d.boy); using (var b = new Bitmap(en, yuk, PixelFormat.Format32bppPArgb)) {
          var kilit = b.LockBits(new Rectangle(0, 0, en, yuk), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb); var satir = new int[en]; bool saydam = false; var hepsi = new int[en * yuk]; Marshal.Copy(d.bits, hepsi, 0, hepsi.Length); foreach (int p in hepsi) if ((p & 0xFF000000) != 0) { saydam = true; break; }
          for (int y = 0; y < yuk; y++) { Array.Copy(hepsi, (d.yon > 0 ? yuk - 1 - y : y) * en, satir, 0, en); if (!saydam) for (int x = 0; x < en; x++) satir[x] |= unchecked((int)0xFF000000); Marshal.Copy(satir, 0, kilit.Scan0 + y * kilit.Stride, en); } b.UnlockBits(kilit); return Png(b);
        }
      } finally { if (h != IntPtr.Zero) DeleteObject(h); Marshal.FinalReleaseComObject(f); }
    }
    static byte[] Png(Image b) { using (var m = new MemoryStream()) { b.Save(m, ImageFormat.Png); return m.ToArray(); } }

    /* ---- sağ tık: Windows'un kendi menüsü, başına bizim maddelerimiz eklenerek ---- */
    public class Madde { public string id, ad; public bool isaret; public List<Madde> alt; }
    static IContextMenu2 acik2; static IContextMenu3 acik3;
    /// <summary>Alt menüler (Birlikte aç, Gönder…) pencereye gelen iletilerle dolar</summary>
    public static bool MenuIletisi(ref Message m) { if (m.Msg != 0x117 && m.Msg != 0x2B && m.Msg != 0x2C && m.Msg != 0x120) return false; try { if (acik3 != null) { acik3.HandleMenuMsg2((uint)m.Msg, m.WParam, m.LParam, out IntPtr r); m.Result = r; return true; } if (acik2 != null) { acik2.HandleMenuMsg((uint)m.Msg, m.WParam, m.LParam); return true; } } catch (COMException) { } return false; }
    /// <summary>Menüyü gösterir. Bizim maddemiz seçilirse kimliğini, "Yeniden adlandır" seçilirse "ad" verir; öbürlerini Windows yapar</summary>
    public static string SagTik(IntPtr pencere, string[] yollar, List<Madde> bizim, Point yer) {
      IntPtr menu = CreatePopupMenu(); var altlar = new List<IntPtr>(); var kimlik = new List<string>(); object kabuk = null; try {
        Doldur(menu, bizim, kimlik, altlar); if (bizim.Count > 0) AppendMenu(menu, 0x800, UIntPtr.Zero, null); const uint Ilk = 5000; Guid ui = new Guid("3981E225-F559-11D3-8E3A-00C04F6837D5"), cm = typeof(IContextMenu).GUID; var dizi = Dizi(yollar); IContextMenu c = null;
        if (dizi != null && dizi.BindToHandler(IntPtr.Zero, ref ui, ref cm, out kabuk) == 0) { c = kabuk as IContextMenu; acik3 = kabuk as IContextMenu3; acik2 = kabuk as IContextMenu2; c?.QueryContextMenu(menu, (uint)GetMenuItemCount(menu), Ilk, 0x7FFF, 0x10 /* CANRENAME */ | ((Control.ModifierKeys & Keys.Shift) != 0 ? 0x100u : 0)); }
        SetForegroundWindow(pencere); uint s = TrackPopupMenuEx(menu, 0x100 /* RETURNCMD */ | 0x2, yer.X, yer.Y, pencere, IntPtr.Zero); if (s == 0) return null; if (s < Ilk) return kimlik[(int)s - 1]; if (c == null) return null;
        var ad = new StringBuilder(128); if (c.GetCommandString((UIntPtr)(s - Ilk), 4 /* VERBW */, IntPtr.Zero, ad, 128) == 0 && ad.ToString().Equals("rename", StringComparison.OrdinalIgnoreCase)) return "ad";
        Cagir(c, pencere, (IntPtr)(s - Ilk), yer); return null;
      } finally { acik2 = null; acik3 = null; DestroyMenu(menu); if (kabuk != null) Marshal.FinalReleaseComObject(kabuk); }
    }
    static void Doldur(IntPtr menu, List<Madde> l, List<string> kimlik, List<IntPtr> altlar) { foreach (var m in l) { if (m.ad == "-") AppendMenu(menu, 0x800, UIntPtr.Zero, null); else if (m.alt != null) { IntPtr a = CreatePopupMenu(); altlar.Add(a); Doldur(a, m.alt, kimlik, altlar); AppendMenu(menu, 0x10, (UIntPtr)(ulong)a.ToInt64(), m.ad.Replace("&", "&&")); } else { kimlik.Add(m.id); AppendMenu(menu, m.isaret ? 8u : 0, (UIntPtr)(uint)kimlik.Count, m.ad.Replace("&", "&&")); } } }
    static void Cagir(IContextMenu c, IntPtr pencere, IntPtr is_, Point yer) { var k = new Komut { boy = Marshal.SizeOf(typeof(Komut)), bayrak = 0x4000 | 0x20000000 /* UNICODE | PTINVOKE */, pencere = pencere, ne = is_, neW = is_, goster = 1, yer = yer }; int r = c.InvokeCommand(ref k); if (r < 0 && r != unchecked((int)0x800704C7)) Program.Gunluk(Marshal.GetExceptionForHR(r)); }
    /// <summary>Geri Dönüşüm Kutusu'na, Windows'un kendi sorusuyla</summary>
    public static void Sil(IntPtr pencere, string[] yollar) { Guid ui = new Guid("3981E225-F559-11D3-8E3A-00C04F6837D5"), cm = typeof(IContextMenu).GUID; var d = Dizi(yollar); if (d == null || d.BindToHandler(IntPtr.Zero, ref ui, ref cm, out object o) != 0 || !(o is IContextMenu c)) return; IntPtr menu = CreatePopupMenu(), ad = Marshal.StringToHGlobalAnsi("delete"), adW = Marshal.StringToHGlobalUni("delete"); try { c.QueryContextMenu(menu, 0, 1, 0x7FFF, 0); var k = new Komut { boy = Marshal.SizeOf(typeof(Komut)), bayrak = 0x4000, pencere = pencere, ne = ad, neW = adW, goster = 1 }; c.InvokeCommand(ref k); } finally { DestroyMenu(menu); Marshal.FreeHGlobal(ad); Marshal.FreeHGlobal(adW); Marshal.FinalReleaseComObject(o); } }
    static IShellItemArray Dizi(string[] yollar) {
      var l = new List<IntPtr>(); try { foreach (string y in yollar) if (SHParseDisplayName(y, IntPtr.Zero, out IntPtr p, 0, out _) == 0) l.Add(p); if (l.Count == 0) return null; return SHCreateShellItemArrayFromIDLists((uint)l.Count, l.ToArray(), out IShellItemArray a) == 0 ? a : null; } finally { foreach (IntPtr p in l) Marshal.FreeCoTaskMem(p); }
    }

    /* ---- sürükleme ---- */
    /// <summary>Dosyaları Windows'un kendi sürüklemesiyle tutar: başka programa, Gezgin'e ya da Raf'taki bir projeye bırakılabilir</summary>
    public static void Surukle(IntPtr pencere, string[] yollar) { Guid dt = new Guid("B8C0BD9F-ED24-455C-83E6-D5390C4FE8C4"), id = typeof(System.Runtime.InteropServices.ComTypes.IDataObject).GUID; var a = Dizi(yollar); if (a == null || a.BindToHandler(IntPtr.Zero, ref dt, ref id, out object o) != 0) return; try { SHDoDragDrop(pencere, (System.Runtime.InteropServices.ComTypes.IDataObject)o, IntPtr.Zero, 7, out _); } finally { Marshal.FinalReleaseComObject(o); } }
    /// <summary>Klasörün, Gezgin'de üstüne bırakılınca çalışan alıcısı: taşıma mı kopya mı olacağına ve ad çakışmasına Windows karar verir</summary>
    public static IDropTarget Alici(string klasor) { Guid ui = new Guid("3981E225-F559-11D3-8E3A-00C04F6837D5"), dt = typeof(IDropTarget).GUID; var i = Al<IShellItem>(klasor); return i != null && i.BindToHandler(IntPtr.Zero, ref ui, ref dt, out object o) == 0 ? o as IDropTarget : null; }
    public static IDropTargetHelper Resimci() { try { return (IDropTargetHelper)new DragDropHelper(); } catch (COMException) { return null; } }

    [StructLayout(LayoutKind.Sequential)] public struct Olcu { public int en, boy; }
    [StructLayout(LayoutKind.Sequential)] struct Dib { public int tur, en, boy, satir; public ushort kat, bit; public IntPtr bits; public int bas, dEn, yon; public ushort dKat, dBit; public int sik, dBoy, x, y, k1, k2, m1, m2, m3; public IntPtr kesit; public int kayma; }
    [StructLayout(LayoutKind.Sequential)] public struct Komut { public int boy; public uint bayrak; public IntPtr pencere, ne; [MarshalAs(UnmanagedType.LPStr)] public string arg, klasor; public int goster, tus; public IntPtr simge; [MarshalAs(UnmanagedType.LPStr)] public string baslik; public IntPtr neW; [MarshalAs(UnmanagedType.LPWStr)] public string argW, klasorW, baslikW; public Point yer; }
    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItem { [PreserveSig] int BindToHandler(IntPtr b, ref Guid ne, ref Guid tur, [MarshalAs(UnmanagedType.IUnknown)] out object o); [PreserveSig] int GetParent(out IShellItem u); [PreserveSig] int GetDisplayName(uint t, out IntPtr ad); [PreserveSig] int GetAttributes(uint m, out uint a); [PreserveSig] int Compare(IShellItem o, uint i, out int s); }
    [ComImport, Guid("BCC18B79-BA16-442F-80C4-8A59C30C463B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItemImageFactory { [PreserveSig] int GetImage(Olcu o, int bayrak, out IntPtr h); }
    [ComImport, Guid("B63EA76D-1F85-456F-A19C-48159EFA858B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItemArray { [PreserveSig] int BindToHandler(IntPtr b, ref Guid ne, ref Guid tur, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
    [ComImport, Guid("000214E4-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IContextMenu { [PreserveSig] int QueryContextMenu(IntPtr m, uint sira, uint ilk, uint son, uint b); [PreserveSig] int InvokeCommand(ref Komut k); [PreserveSig] int GetCommandString(UIntPtr i, uint t, IntPtr r, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder ad, uint n); }
    [ComImport, Guid("000214F4-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IContextMenu2 { [PreserveSig] int QueryContextMenu(IntPtr m, uint sira, uint ilk, uint son, uint b); [PreserveSig] int InvokeCommand(ref Komut k); [PreserveSig] int GetCommandString(UIntPtr i, uint t, IntPtr r, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder ad, uint n); [PreserveSig] int HandleMenuMsg(uint m, IntPtr w, IntPtr l); }
    [ComImport, Guid("BCFCE0A0-EC17-11D0-8D10-00A0C90F2719"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IContextMenu3 { [PreserveSig] int QueryContextMenu(IntPtr m, uint sira, uint ilk, uint son, uint b); [PreserveSig] int InvokeCommand(ref Komut k); [PreserveSig] int GetCommandString(UIntPtr i, uint t, IntPtr r, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder ad, uint n); [PreserveSig] int HandleMenuMsg(uint m, IntPtr w, IntPtr l); [PreserveSig] int HandleMenuMsg2(uint m, IntPtr w, IntPtr l, out IntPtr r); }
    [ComImport, Guid("00000122-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IDropTarget { [PreserveSig] int DragEnter(System.Runtime.InteropServices.ComTypes.IDataObject d, uint tus, long yer, ref uint etki); [PreserveSig] int DragOver(uint tus, long yer, ref uint etki); [PreserveSig] int DragLeave(); [PreserveSig] int Drop(System.Runtime.InteropServices.ComTypes.IDataObject d, uint tus, long yer, ref uint etki); }
    [ComImport, Guid("4657278A-411B-11D2-839A-00C04FD918D0")] class DragDropHelper { }
    [ComImport, Guid("4657278B-411B-11D2-839A-00C04FD918D0"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IDropTargetHelper { [PreserveSig] int DragEnter(IntPtr h, System.Runtime.InteropServices.ComTypes.IDataObject d, ref Point p, uint etki); [PreserveSig] int DragLeave(); [PreserveSig] int DragOver(ref Point p, uint etki); [PreserveSig] int Drop(System.Runtime.InteropServices.ComTypes.IDataObject d, ref Point p, uint etki); [PreserveSig] int Show(bool g); }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHCreateItemFromParsingName(string y, IntPtr b, ref Guid g, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHParseDisplayName(string y, IntPtr b, out IntPtr p, uint i, out uint o);
    [DllImport("shell32.dll")] static extern int SHCreateShellItemArrayFromIDLists(uint n, IntPtr[] p, out IShellItemArray a);
    [DllImport("shell32.dll")] static extern int SHDoDragDrop(IntPtr h, System.Runtime.InteropServices.ComTypes.IDataObject d, IntPtr kaynak, uint etki, out uint sonuc);
    [DllImport("gdi32.dll", EntryPoint = "GetObjectW")] static extern int GetObject(IntPtr h, int n, out Dib d);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr CreatePopupMenu();
    [DllImport("user32.dll")] static extern bool DestroyMenu(IntPtr m);
    [DllImport("user32.dll")] static extern int GetMenuItemCount(IntPtr m);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool AppendMenu(IntPtr m, uint b, UIntPtr i, string ad);
    [DllImport("user32.dll")] static extern uint TrackPopupMenuEx(IntPtr m, uint b, int x, int y, IntPtr h, IntPtr p);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  }
}
