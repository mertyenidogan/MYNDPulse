# Windows denemesinin elleri: satır satır komut okur, her yanıtı tek satır JSON verir
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type -ReferencedAssemblies System.Drawing, Accessibility @'
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class U {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Sa, A; }
  [StructLayout(LayoutKind.Sequential)] public struct P { public int X, Y; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DM { [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string ad; public short v, d, boy, ek; public int alan, x, y, yon, sabit; public short a, b, c, e, f; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string form; public short lp; public int bpp, en, yuk, bay, hz, i1, i2, i3, i4, i5, i6, i7, i8; }
  delegate bool Say(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Say f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, int d, IntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, IntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int e, int b, bool r);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int ChangeDisplaySettingsW(ref DM d, int f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplaySettingsW(string a, int i, ref DM d);
  public static IntPtr Bul(string baslik) { IntPtr s = IntPtr.Zero; EnumWindows((h, l) => { var b = new StringBuilder(200); GetWindowText(h, b, 200); if (IsWindowVisible(h) && b.ToString() == baslik) { s = h; return false; } return true; }, IntPtr.Zero); return s; }
  public static int Ekran(int en, int yuk) { var d = new DM(); d.boy = (short)Marshal.SizeOf(typeof(DM)); EnumDisplaySettingsW(null, -1, ref d); d.en = en; d.yuk = yuk; d.alan = 0x180000; return ChangeDisplaySettingsW(ref d, 0); }
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint b, out R r, uint c);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfoW(uint a, uint b, string y, uint c);
  public static bool Duvar(string y) { return SystemParametersInfoW(20, 0, y, 3); }
  public static int[] Alan() { R r; SystemParametersInfo(0x30, 0, out r, 0); return new[] { r.L, r.T, r.Sa - r.L, r.A - r.T, GetSystemMetrics(0), GetSystemMetrics(1) }; }
  public static string Sira() { var l = new List<string>(); EnumWindows((h, x) => { if (IsWindowVisible(h)) { var b = new StringBuilder(200); GetWindowText(h, b, 200); var c = new StringBuilder(200); GetClassName(h, c, 200); R r; GetWindowRect(h, out r); l.Add(b + "|" + c + "|" + r.L + "," + r.T + "," + (r.Sa - r.L) + "x" + (r.A - r.T)); } return true; }, IntPtr.Zero); return string.Join(" > ", l); }
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
  public static int Kucult(string sinif) { int n = 0; EnumWindows((h, x) => { var c = new StringBuilder(200); GetClassName(h, c, 200); if (IsWindowVisible(h) && c.ToString() == sinif) { ShowWindow(h, 6); n++; } return true; }, IntPtr.Zero); return n; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string s, string a);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr u, IntPtr s, string c, string a);
  /// Masaüstü simge listesi görünüyor mu: 1, 0; bulunamazsa -1
  public static int Simge() { IntPtr v = FindWindowEx(FindWindow("Progman", null), IntPtr.Zero, "SHELLDLL_DefView", null); if (v == IntPtr.Zero) EnumWindows((h, l) => { v = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null); return v == IntPtr.Zero; }, IntPtr.Zero); IntPtr s = FindWindowEx(v, IntPtr.Zero, "SysListView32", null); return v == IntPtr.Zero || s == IntPtr.Zero ? -1 : (GetWindowLong(s, -16) & 0x10000000) != 0 ? 1 : 0; }
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  public static IntPtr[] Menuler() { var l = new List<IntPtr>(); EnumWindows((h, x) => { var c = new StringBuilder(200); GetClassName(h, c, 200); string s = c.ToString(); if (IsWindowVisible(h) && (s == "#32768" || s.StartsWith("WindowsForms10.Window.808"))) l.Add(h); return true; }, IntPtr.Zero); return l.ToArray(); }
  [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr h, uint n, ref Guid g, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  [DllImport("oleacc.dll")] static extern int AccessibleChildren(Accessibility.IAccessible a, int ilk, int n, [Out, MarshalAs(UnmanagedType.LPArray, ArraySubType = UnmanagedType.Struct, SizeParamIndex = 2)] object[] c, out int alinan);
  public class Mad { public string ad; public int x, y; }
  public static Mad[] MenuMaddeleri() {
    var l = new List<Mad>(); foreach (IntPtr h in Menuler()) { Guid g = new Guid("618736E0-3C3D-11CF-810C-00AA00389B71"); object o; if (AccessibleObjectFromWindow(h, 0xFFFFFFFC, ref g, out o) != 0) continue; Gez((Accessibility.IAccessible)o, l, 0); } return l.ToArray();
  }
  static void Gez(Accessibility.IAccessible a, List<Mad> l, int derin) {
    int n = a.accChildCount, k; if (n < 1 || derin > 3) return; var c = new object[n]; if (AccessibleChildren(a, 0, n, c, out k) < 0) return;
    for (int i = 0; i < k; i++) try { var alt = c[i] as Accessibility.IAccessible; object kim = alt == null ? c[i] : 0; var s = alt ?? a; string ad = s.get_accName(kim); int x, y, en, boy; s.accLocation(out x, out y, out en, out boy, kim); if (!string.IsNullOrEmpty(ad) && en > 0) l.Add(new Mad { ad = ad, x = x + en / 2, y = y + boy / 2 }); if (alt != null) Gez(alt, l, derin + 1); } catch (Exception) { }
  }
  public static IntPtr Sinif(string on) { IntPtr s = IntPtr.Zero; EnumWindows((h, l) => { var c = new StringBuilder(200); GetClassName(h, c, 200); if (IsWindowVisible(h) && c.ToString().StartsWith(on)) { s = h; return false; } return true; }, IntPtr.Zero); return s; }
  // OneDrive'ın kullandığı Windows düzeneği (Cloud Files): klasörü eşitleme kökü yapar, içindekileri bulut dosyasına çevirir
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Kayit { public uint boy; [MarshalAs(UnmanagedType.LPWStr)] public string ad, surum; public IntPtr kok; public uint kokBoy; public IntPtr dosya; public uint dosyaBoy; public Guid kim; }
  [StructLayout(LayoutKind.Sequential)] struct Kural { public uint boy; public ushort indir, indir2, doldur, doldur2; public uint es, bag, yonet; }
  [DllImport("cldapi.dll", CharSet = CharSet.Unicode)] static extern int CfRegisterSyncRoot(string y, ref Kayit k, ref Kural r, uint b);
  [DllImport("cldapi.dll", CharSet = CharSet.Unicode)] static extern int CfUnregisterSyncRoot(string y);
  [DllImport("cldapi.dll")] static extern int CfConvertToPlaceholder(IntPtr h, byte[] kim, uint n, uint b, IntPtr usn, IntPtr o);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateFileW(string y, uint e, uint p, IntPtr g, uint n, uint b, IntPtr s);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  static void Bak(int k, string ne) { if (k < 0) throw new Exception(ne + ": 0x" + k.ToString("x8")); }
  public static void BulutKok(string kok) { var k = new Kayit { ad = "RafDeneme", surum = "1", kim = new Guid("5f0b7c1e-6a0e-4b52-9a55-0f6b1c2d3e4f") }; k.boy = (uint)Marshal.SizeOf(typeof(Kayit)); var r = new Kural { indir = 2, doldur = 3 }; r.boy = (uint)Marshal.SizeOf(typeof(Kural)); Bak(CfRegisterSyncRoot(kok, ref k, ref r, 0), "kök"); }
  public static void Bulut(string y) { IntPtr h = CreateFileW(y, 0xC0000000, 7, IntPtr.Zero, 3, 0x02000000, IntPtr.Zero); if (h == (IntPtr)(-1)) throw new Exception("açılmadı " + Marshal.GetLastWin32Error()); try { Bak(CfConvertToPlaceholder(h, new byte[] { 1, 2, 3 }, 3, 1, IntPtr.Zero, IntPtr.Zero), y); } finally { CloseHandle(h); } }
  public static void BulutBirak(string kok) { Bak(CfUnregisterSyncRoot(kok), "bırakma"); }
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint n);
  [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr u, Say f, IntPtr l);
  static string Tanim(IntPtr h) { var b = new StringBuilder(200); GetWindowText(h, b, 200); var c = new StringBuilder(200); GetClassName(h, c, 200); R r; GetWindowRect(h, out r); uint p; GetWindowThreadProcessId(h, out p); string s = "?"; try { s = System.Diagnostics.Process.GetProcessById((int)p).ProcessName; } catch { } return h.ToInt64().ToString("x") + " " + s + " [" + b + "|" + c + "] stil " + GetWindowLong(h, -16).ToString("x8") + " ek " + GetWindowLong(h, -20).ToString("x8") + " sahip " + GetWindow(h, 4).ToInt64().ToString("x") + " ust " + GetParent(h).ToInt64().ToString("x") + " " + r.L + "," + r.T + "," + (r.Sa - r.L) + "x" + (r.A - r.T) + (IsWindowVisible(h) ? "" : " gizli"); }
  /// Adında süreç adı geçen bütün pencereler ve çocukları
  public static string[] Dokum(string surec) { var l = new List<string>(); EnumWindows((h, x) => { string t = Tanim(h); if (t.IndexOf(surec) >= 0 || t.IndexOf("msedgewebview2") >= 0) { l.Add(t); EnumChildWindows(h, (c, z) => { l.Add("    " + Tanim(c)); return true; }, IntPtr.Zero); } return true; }, IntPtr.Zero); return l.ToArray(); }
  public static string Ust(int x, int y) { var h = GetAncestor(WindowFromPoint(new P { X = x, Y = y }), 2); var b = new StringBuilder(200); GetWindowText(h, b, 200); var c = new StringBuilder(200); GetClassName(h, c, 200); return b + "|" + c; }
}
'@
[void][U]::SetProcessDpiAwarenessContext([IntPtr]-4)
function Yer($h) { $r = New-Object U+R; [void][U]::GetWindowRect($h, [ref]$r); @{ x = $r.L; y = $r.T; en = $r.Sa - $r.L; boy = $r.A - $r.T } }
$tutulan = @{}
# Adı verilen öğenin ekrandaki yeri (Windows'un erişilebilirlik ağacından): menü maddesi, Gezgin'deki dosya
function Oge($ad, $tur, $pencere) {
  $A = [Windows.Automation.AutomationElement]; $kok = $A::RootElement; if ($pencere) { $h = [U]::Bul($pencere); if ($h -eq [IntPtr]::Zero) { return $null }; $kok = $A::FromHandle($h) }
  $k = New-Object Windows.Automation.PropertyCondition $A::NameProperty, $ad
  if ($tur) { $k = New-Object Windows.Automation.AndCondition $k, (New-Object Windows.Automation.PropertyCondition $A::ControlTypeProperty, ([Windows.Automation.ControlType]::$tur)) }
  $o = $kok.FindFirst([Windows.Automation.TreeScope]::Descendants, $k); if ($null -eq $o) { return $null }; $r = $o.Current.BoundingRectangle; @{ x = [int]$r.X; y = [int]$r.Y; en = [int]$r.Width; boy = [int]$r.Height }
}
# Açık menülerdeki madde: adı verilen, yoksa bütün adlar
function MenuOge($ad) {
  $l = @([U]::MenuMaddeleri()); if (-not $ad) { return ,@($l | ForEach-Object { $_.ad }) }
  $o = $l | Where-Object { $_.ad.StartsWith($ad) } | Select-Object -First 1; if ($o) { @{ x = $o.x; y = $o.y; ad = $o.ad } } else { $null } # boş dönerse JSON'da {} olur, bulunmuş sanılır
}
while ($null -ne ($s = [Console]::In.ReadLine())) {
  $k = $s | ConvertFrom-Json; $y = $null
  try {
    switch ($k.is) {
      'yer' { $h = [U]::Bul($k.ad); if ($h -ne [IntPtr]::Zero) { $y = Yer $h; $y.on = ([U]::GetForegroundWindow() -eq $h) } }
      'ekran' { $a = [U]::Alan(); $y = @{ x = $a[0]; y = $a[1]; en = $a[2]; boy = $a[3]; tamEn = $a[4]; tamBoy = $a[5] } }
      'ekranYap' { $y = [U]::Ekran($k.en, $k.boy) }
      'bulut' { if ($k.kok) { [U]::BulutKok($k.kok) }; $y = @(@(Get-Item -LiteralPath $k.yol) + @(Get-ChildItem -LiteralPath $k.yol -Recurse -ErrorAction SilentlyContinue) | ForEach-Object { $_.FullName } | Select-Object -Unique | ForEach-Object { [U]::Bulut($_); $_.Substring($k.yol.Length) + '=' + [IO.File]::GetAttributes($_) }) }
      'bulutBirak' { [U]::BulutBirak($k.kok) }
      'sira' { $y = [U]::Sira() }
      'dokum' { $y = [U]::Dokum($k.ad) }
      'ust' { $y = [U]::Ust($k.x, $k.y) }
      'git' { [void][U]::SetCursorPos($k.x, $k.y); [U]::mouse_event(1, 1, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 40; [U]::mouse_event(1, -1, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 200 }
      'sagTikla' { [void][U]::SetCursorPos($k.x, $k.y); Start-Sleep -Milliseconds 200; [U]::mouse_event(8, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [U]::mouse_event(16, 0, 0, 0, [IntPtr]::Zero) }
      'duvar' { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $r = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($r); $g.Clear([Drawing.ColorTranslator]::FromHtml($k.renk)); if ($k.sag) { $g.FillRectangle((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml($k.sag))), [int]($b.Width / 2), 0, $b.Width, $b.Height) }; $r.Save($k.dosya); $g.Dispose(); $r.Dispose(); $y = [U]::Duvar($k.dosya) }
      'renk' { $r = New-Object Drawing.Bitmap ([int]$k.en), ([int]$k.boy); $g = [Drawing.Graphics]::FromImage($r); $g.CopyFromScreen([int]$k.x, [int]$k.y, 0, 0, $r.Size); $c = $r.GetPixel(0, 0); $mn = 255; $mx = 0; for ($i = 0; $i -lt $r.Width; $i++) { for ($j = 0; $j -lt $r.Height; $j++) { $p = $r.GetPixel($i, $j); $v = [int](($p.R + $p.G + $p.B) / 3); if ($v -lt $mn) { $mn = $v }; if ($v -gt $mx) { $mx = $v } } }; $y = @{ r = $c.R; g = $c.G; b = $c.B; koyu = $mn; acik = $mx }; $g.Dispose(); $r.Dispose() }
      'tikla' { [void][U]::SetCursorPos($k.x, $k.y); Start-Sleep -Milliseconds 120; [U]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [U]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero) }
      'ciftTikla' { [void][U]::SetCursorPos($k.x, $k.y); Start-Sleep -Milliseconds 100; foreach ($i in 1, 2) { [U]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 40; [U]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 90 } }
      'surukle' { [void][U]::SetCursorPos($k.x, $k.y); Start-Sleep -Milliseconds 300; [U]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 250; for ($i = 1; $i -le 20; $i++) { [void][U]::SetCursorPos([int]($k.x + $k.dx * $i / 20), [int]($k.y + $k.dy * $i / 20)); Start-Sleep -Milliseconds 25 }; Start-Sleep -Milliseconds 200; [U]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero) }
      'tus' { foreach ($t in $k.k) { [U]::keybd_event([byte]$t, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 40 }; [array]::Reverse($k.k); foreach ($t in $k.k) { [U]::keybd_event([byte]$t, 0, 2, [IntPtr]::Zero) } }
      'masaustu' { (New-Object -ComObject Shell.Application).ToggleDesktop() }
      'tasi' { $h = [U]::Bul($k.ad); if ($h -ne [IntPtr]::Zero) { $y = [U]::MoveWindow($h, $k.x, $k.y, $k.en, $k.boy, $true) } }
      'oge' { $y = Oge $k.ad $k.tur $k.pencere }
      'menuOge' { $y = MenuOge $k.ad }
      'menu' { $h = [U]::Sinif('WindowsForms10.Window.808'); if ($h -ne [IntPtr]::Zero) { $y = Yer $h } }
      'simge' { $y = [U]::Simge() }
      'kutu' { $y = @((New-Object -ComObject Shell.Application).Namespace(10).Items() | ForEach-Object { $_.Name }) }
      'tut' { $tutulan[$k.yol] = [IO.File]::Open($k.yol, 'Open', 'ReadWrite', 'Read') }
      'birak' { $tutulan[$k.yol].Dispose(); $tutulan.Remove($k.yol) }
      'kucuk' { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $r = New-Object Drawing.Bitmap 1920, 1080; $g = [Drawing.Graphics]::FromImage($r); $g.CopyFromScreen($b.Location, [Drawing.Point]::Empty, $r.Size); $q = New-Object Drawing.Bitmap $r, 960, 540; $m = New-Object IO.MemoryStream; $q.Save($m, [Drawing.Imaging.ImageFormat]::Jpeg); $y = [Convert]::ToBase64String($m.ToArray()); $g.Dispose(); $r.Dispose(); $q.Dispose() }
      'kesit' { $r = New-Object Drawing.Bitmap ([int]$k.en), ([int]$k.boy); $g = [Drawing.Graphics]::FromImage($r); $g.CopyFromScreen([int]$k.x, [int]$k.y, 0, 0, $r.Size); $m = New-Object IO.MemoryStream; $r.Save($m, [Drawing.Imaging.ImageFormat]::Jpeg); $y = [Convert]::ToBase64String($m.ToArray()); $g.Dispose(); $r.Dispose() }
      'kucult' { $y = [U]::Kucult($k.sinif) }
      'cek' { $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $r = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($r); $g.CopyFromScreen($b.Location, [Drawing.Point]::Empty, $b.Size); $r.Save($k.dosya); $g.Dispose(); $r.Dispose() }
    }
    [Console]::Out.WriteLine((@{ n = $k.n; ok = $y } | ConvertTo-Json -Compress -Depth 5))
  } catch { [Console]::Out.WriteLine((@{ n = $k.n; hata = "$_" } | ConvertTo-Json -Compress)) }
}
