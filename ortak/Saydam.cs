using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace Mynd {
  /// <summary>
  /// Gerçekten saydam pencere: sayfanın boş yerlerinden masaüstü olduğu gibi görünür, yazılar duvar kâğıdının üstüne yazılmış gibi durur.
  /// Bunun için WebView2, pencerenin içine değil DirectComposition ağacına bağlanır; fare ve odak elle iletilir.
  /// Sayfa dolu yerlerini bildirirse geri kalanı tıklamayı da geçirir: boş yere basınca arkadaki masaüstü tıklanmış olur.
  /// </summary>
  class SaydamPencere : Form {
    CoreWebView2CompositionController k; IDCompositionDevice aygit; IDCompositionTarget hedef; object gorsel; Rectangle[] dolu; bool gecirgen, odakta, izliyor; readonly Timer bak = new Timer { Interval = 45 };
    /// <summary>Fare dolu bir yere girdiyse pencereden çıkana dek bütün pencere tıklanır kalsın mı</summary>
    protected bool Yapiskan = true;
    bool hepsi; /// <summary>Kendi sürüklemesi sürerken bütün pencere alıcıdır</summary>
    protected bool HepsiDolu { set { hepsi = value; Bak(); } }
    protected CoreWebView2 Sayfa => k?.CoreWebView2;
    protected double Buyutme { get => k?.ZoomFactor ?? 1; set { if (k != null && Math.Abs(k.ZoomFactor - value) > .001) k.ZoomFactor = value; } }

    protected SaydamPencere() { AutoScaleMode = AutoScaleMode.None; FormBorderStyle = FormBorderStyle.None; MaximizeBox = MinimizeBox = false; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; bak.Tick += (s, e) => { bak.Stop(); Bak(); }; }
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x200000 /* NOREDIRECTIONBITMAP: pencerenin kendi zemini yok */ | 0x80000 /* LAYERED: tıklama geçirebilsin */ | 0x80 /* TOOLWINDOW: Alt+Tab'da görünmez */; return p; } }
    protected override bool ShowWithoutActivation => true;
    protected override void OnPaintBackground(PaintEventArgs e) { }
    protected override void OnHandleCreated(EventArgs e) {
      base.OnHandleCreated(e); SetLayeredWindowAttributes(Handle, 0, 255, 2); var a = new[] { new HamAygit { sayfa = 1, tur = 2, bayrak = 0x100, pencere = Handle } }; RegisterRawInputDevices(a, 1, Marshal.SizeOf(typeof(HamAygit))); // fare, pencere tıklama geçirirken de izlenir
    }
    protected async Task<CoreWebView2> SayfaKur(CoreWebView2Environment ort) {
      k = await ort.CreateCoreWebView2CompositionControllerAsync(Handle); k.DefaultBackgroundColor = Color.Transparent; Guid g = typeof(IDCompositionDevice).GUID;
      Marshal.ThrowExceptionForHR(DCompositionCreateDevice2(IntPtr.Zero, ref g, out aygit)); Marshal.ThrowExceptionForHR(aygit.CreateTargetForHwnd(Handle, true, out hedef)); Marshal.ThrowExceptionForHR(aygit.CreateVisual(out gorsel)); Marshal.ThrowExceptionForHR(hedef.SetRoot(gorsel)); k.RootVisualTarget = gorsel; Marshal.ThrowExceptionForHR(aygit.Commit());
      k.CursorChanged += (s, e) => { if (!gecirgen && Bounds.Contains(Cursor.Position)) SetCursor(k.Cursor); }; k.GotFocus += (s, e) => odakta = true; k.LostFocus += (s, e) => odakta = false; k.Bounds = new Rectangle(Point.Empty, ClientSize); k.IsVisible = true; return k.CoreWebView2;
    }
    protected void Odakla() { if (k != null && !odakta) try { k.MoveFocus(CoreWebView2MoveFocusReason.Programmatic); } catch (Exception e) when (e is ArgumentException || e is COMException || e is InvalidOperationException) { } }
    protected override void OnSizeChanged(EventArgs e) { base.OnSizeChanged(e); if (k != null && ClientSize.Width > 0) k.Bounds = new Rectangle(Point.Empty, ClientSize); }
    protected override void OnMove(EventArgs e) { base.OnMove(e); k?.NotifyParentWindowPositionChanged(); }
    protected override void OnActivated(EventArgs e) { base.OnActivated(e); Odakla(); }
    protected override void OnVisibleChanged(EventArgs e) { base.OnVisibleChanged(e); if (k != null) k.IsVisible = Visible; }
    protected override void Dispose(bool d) { if (d) { bak.Dispose(); try { k?.Close(); } catch (Exception e) when (e is COMException || e is InvalidOperationException) { } k = null; } base.Dispose(d); }

    /* ---- tıklama geçirme ---- */
    /// <summary>Sayfanın dolu yerleri (pencere içi piksel); null ise bütün pencere</summary>
    protected void DoluYerler(Rectangle[] l) { dolu = l; Bak(); }
    readonly List<IntPtr> arka = new List<IntPtr>();
    /// <summary>WebView2, saydam kullanımda sayfanın arkasına kendi görünmez penceresini koyar; o da tıklamayı geçirmeli, yoksa boş yer masaüstüne ulaşmaz</summary>
    void Arkadaki() {
      if (k == null || arka.Count > 0 && arka.All(IsWindow) && arka.All(h => (GetWindowLongPtr(h, -20).ToInt64() & 0x20) != 0)) return; arka.Clear(); uint tarayici; try { tarayici = Sayfa.BrowserProcessId; } catch (Exception e) when (e is COMException || e is InvalidOperationException) { return; }
      EnumWindows((h, l) => { GetWindowThreadProcessId(h, out uint p); if (p != tarayici) return true; var s = new StringBuilder(40); GetClassName(h, s, 40); long ek = GetWindowLongPtr(h, -20).ToInt64(); if (s.ToString() == "Chrome_WidgetWin_1" && (ek & 0x80000) != 0) { SetWindowLongPtr(h, -20, (IntPtr)(ek | 0x20)); arka.Add(h); } return true; }, IntPtr.Zero);
    }
    void Bak() {
      if (IsDisposed || !IsHandleCreated || Capture) return; bool ic = true; if (dolu != null && !hepsi) { Point p = Cursor.Position; ic = Bounds.Contains(p) && (Yapiskan && !gecirgen && izliyor || dolu.Any(r => r.Contains(p.X - Left, p.Y - Top))); } Arkadaki(); if (ic != gecirgen) return;
      gecirgen = !ic; long s = GetWindowLongPtr(Handle, -20).ToInt64(); SetWindowLongPtr(Handle, -20, (IntPtr)(gecirgen ? s | 0x20 : s & ~0x20L)); if (gecirgen) Cikti();
    }
    void Cikti() { izliyor = false; try { k?.SendMouseInput(CoreWebView2MouseEventKind.Leave, CoreWebView2MouseEventVirtualKeys.None, 0, Point.Empty); } catch (Exception e) when (e is COMException || e is ArgumentException || e is InvalidOperationException) { } }
    /// <summary>Menü ya da Windows sürüklemesi fareyi devralmadan önce sayfaya tuşun bırakıldığını söyler</summary>
    protected void FareBirak() { Capture = false; try { k?.SendMouseInput(CoreWebView2MouseEventKind.LeftButtonUp, CoreWebView2MouseEventVirtualKeys.None, 0, new Point(-1, -1)); } catch (Exception e) when (e is COMException || e is ArgumentException || e is InvalidOperationException) { } Cikti(); }
    /// <summary>Farenin sol tuşu ekranın herhangi bir yerinde basıldı</summary>
    protected virtual void SolBasildi() { }
    protected virtual void BaslikSagTik() { }

    protected override void WndProc(ref Message m) {
      int t = m.Msg;
      if (t == 0xFF) { int n = 0; int b = IntPtr.Size == 8 ? 24 : 16; GetRawInputData(m.LParam, 0x10000003, null, ref n, b); if (n > 0) { var d = new byte[n]; if (GetRawInputData(m.LParam, 0x10000003, d, ref n, b) > 0 && BitConverter.ToInt32(d, 0) == 0 && (BitConverter.ToUInt16(d, b + 4) & 1) != 0) SolBasildi(); } Bak(); bak.Stop(); bak.Start(); }
      else if (k != null) {
        if (t == 0x84) { Point p = PointToClient(Nokta(m.LParam)); m.Result = (IntPtr)(k.GetNonClientRegionAtPoint(p) == CoreWebView2NonClientRegionKind.Caption ? 2 : 1); return; } // başlıktan tutup taşıma
        if (t == 7) { base.WndProc(ref m); odakta = false; Odakla(); return; }
        if (t == 0x20 && ((long)m.LParam & 0xFFFF) == 1) { SetCursor(k.Cursor); m.Result = (IntPtr)1; return; }
        if (t == 0xA4) return; // Windows'un pencere menüsü çıkmasın
        if (t == 0xA5) { BaslikSagTik(); return; }
        if (t == 0xA0) { if (!izliyor) Izle_(0x12); try { k.SendMouseInput(CoreWebView2MouseEventKind.Move, CoreWebView2MouseEventVirtualKeys.None, 0, PointToClient(Nokta(m.LParam))); } catch (Exception e) when (e is COMException || e is ArgumentException) { } } // sayfa, taşıma yerinin üstünde de farenin geldiğini bilsin
        if (t == 0x2A2) { if (!Bounds.Contains(Cursor.Position)) Cikti(); else izliyor = false; }
        if (t == 0x2A3) { if (!Bounds.Contains(Cursor.Position)) Cikti(); else izliyor = false; return; }
        if (t >= 0x200 && t <= 0x20E) {
          Point p = Nokta(m.LParam); bool teker = t == 0x20A || t == 0x20E; if (teker) p = PointToClient(p); int w = (int)((long)m.WParam & 0xFFFFFFFF); uint veri = teker ? unchecked((uint)(short)(w >> 16)) : t >= 0x20B ? (uint)(w >> 16) & 0xFFFF : 0; bool bas = t == 0x201 || t == 0x203 || t == 0x204 || t == 0x206 || t == 0x207 || t == 0x209 || t == 0x20B || t == 0x20D;
          if (!izliyor) Izle_(2); if (bas) { Capture = true; Odakla(); }
          try { k.SendMouseInput((CoreWebView2MouseEventKind)t, (CoreWebView2MouseEventVirtualKeys)(w & 0xFFFF), veri, p); } catch (Exception e) when (e is COMException || e is ArgumentException) { }
          if (!bas && !teker && t != 0x200 && (w & 0x73) == 0) Capture = false; return;
        }
      }
      base.WndProc(ref m);
    }
    void Izle_(int bayrak) { izliyor = true; var i = new Izle { boy = Marshal.SizeOf(typeof(Izle)), bayrak = bayrak, pencere = Handle }; TrackMouseEvent(ref i); }
    static Point Nokta(IntPtr l) => new Point((short)((long)l & 0xFFFF), (short)(((long)l >> 16) & 0xFFFF));

    [ComImport, Guid("C37EA93A-E7AA-450D-B16F-9746CB0407F3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDCompositionDevice {
      [PreserveSig] int Commit(); [PreserveSig] int WaitForCommitCompletion(); [PreserveSig] int GetFrameStatistics(IntPtr s); [PreserveSig] int CreateTargetForHwnd(IntPtr h, [MarshalAs(UnmanagedType.Bool)] bool ustte, out IDCompositionTarget t); [PreserveSig] int CreateVisual([MarshalAs(UnmanagedType.IUnknown)] out object v);
    }
    [ComImport, Guid("EACDD04C-117E-4E17-88F4-D1B12B0E3D89"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDCompositionTarget { [PreserveSig] int SetRoot([MarshalAs(UnmanagedType.IUnknown)] object v); }
    [StructLayout(LayoutKind.Sequential)] struct HamAygit { public ushort sayfa, tur; public uint bayrak; public IntPtr pencere; }
    [StructLayout(LayoutKind.Sequential)] struct Izle { public int boy, bayrak; public IntPtr pencere; public int sure; }
    delegate bool Say(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(Say f, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("dcomp.dll")] static extern int DCompositionCreateDevice2(IntPtr cizici, ref Guid g, out IDCompositionDevice d);
    [DllImport("user32.dll")] static extern bool RegisterRawInputDevices([In] HamAygit[] a, int n, int boy);
    [DllImport("user32.dll")] static extern int GetRawInputData(IntPtr h, uint ne, [Out] byte[] d, ref int n, int baslik);
    [DllImport("user32.dll")] static extern bool TrackMouseEvent(ref Izle i);
    [DllImport("user32.dll")] static extern IntPtr SetCursor(IntPtr c);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint renk, byte alfa, uint b);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  }
}
