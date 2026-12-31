using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Principal;
using System.Threading;
using System.Windows.Forms;

namespace Mynd.Raf {
  static class Program {
    public const string Yeniden = "--yeniden", Kilit = @"Local\MyndRaf";
    static readonly string Gel = @"Local\MyndRaf.Gel." + WindowsIdentity.GetCurrent().User.Value; const string Cik = @"Local\MyndRaf.Kapat"; // kurulum, güncellerken kapanmasını bununla ister
    public static readonly string Yer = Environment.GetEnvironmentVariable("MYND_RAF_VERI") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MYND Raf");
    public static readonly bool Deneme = Environment.GetEnvironmentVariable("MYND_RAF_DENEME") == "1";

    [STAThread] static void Main(string[] a) {
      if (a.Contains("--ikonlari-goster")) { Masa.Simgeler(true); return; } // kaldırma programı çağırır
      using (var tek = new Mutex(false, Kilit))
      using (var gel = new EventWaitHandle(false, EventResetMode.AutoReset, Gel))
      using (var cik = new EventWaitHandle(false, EventResetMode.AutoReset, Cik)) {
        bool ilk; try { ilk = tek.WaitOne(a.Contains(Yeniden) ? 8000 : 0); } catch (AbandonedMutexException) { ilk = true; }
        if (!ilk) { gel.Set(); return; } // zaten açık: onu öne getirir
        Directory.CreateDirectory(Yer); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException); Application.ThreadException += (s, e) => Gunluk(e.Exception); AppDomain.CurrentDomain.UnhandledException += (s, e) => { Gunluk(e.ExceptionObject as Exception); Masa.Simgeler(true); }; // çökerse masaüstü boş kalmasın
        using (var p = new Pencere()) {
          var k = ThreadPool.RegisterWaitForSingleObject(gel, (s, o) => { try { p.BeginInvoke((Action)p.OneGetir); } catch (InvalidOperationException) { } }, null, -1, false);
          cik.Reset(); var c = ThreadPool.RegisterWaitForSingleObject(cik, (s, o) => { try { p.BeginInvoke((Action)p.Kapat); } catch (InvalidOperationException) { } }, null, -1, false);
          Application.Run(p); k.Unregister(null); c.Unregister(null); tek.ReleaseMutex();
          if (p.BastanAc) Process.Start(new ProcessStartInfo(Application.ExecutablePath, Yeniden) { UseShellExecute = false })?.Dispose();
        }
      }
    }
    public static void Gunluk(Exception e) { try { string d = Path.Combine(Yer, "hata.txt"); if (File.Exists(d) && new FileInfo(d).Length > 1 << 20) File.Delete(d); File.AppendAllText(d, $"{DateTime.Now:s} {e}\r\n"); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { } }
  }
}
