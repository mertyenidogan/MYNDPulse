using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace Mynd.Eskiz {
  using Veri = Dictionary<string, object>;

  /// <summary>
  /// "MYND Eskiz.exe --mcp claude|chatgpt": Claude'un ve ChatGPT'nin bilgisayar programı bunu arka planda, penceresiz başlatır ve MCP diliyle (satır satır JSON-RPC, stdin/stdout) konuşur.
  /// Araçların listesi buradan verilir; araç çağrıları adlı boruyla açık olan MYND Eskiz'e geçer ve orada, sayfada yanıtlanır (src/mcp.ts). Pencere ancak bir araç çağrılınca açılır.
  /// </summary>
  static class Mcp {
    /// <summary>Boru bu Windows kullanıcısına özeldir</summary>
    public static readonly string Boru = "MyndEskiz.Ai." + WindowsIdentity.GetCurrent().User.Value; public const string Kilit = @"Local\MyndEskiz";
    static readonly string[] Surumler = { "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05" }; static readonly Encoding U = new UTF8Encoding(false);
    static Stream cik; static string kim, sunucu, araclar; static int acildi;
    static JavaScriptSerializer Json => new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 200 };

    public static void Calis(string k) {
      kim = k; cik = Console.OpenStandardOutput(); Veri a = Json.Deserialize<Veri>(File.ReadAllText(Path.Combine(Application.StartupPath, "araclar.json"))); araclar = Json.Serialize(new Veri { ["tools"] = a["tools"] }); sunucu = (string)a["instructions"];
      using (var o = new StreamReader(Console.OpenStandardInput(), U)) for (string s; (s = o.ReadLine()) != null;) if (s.Trim().Length > 0) Satir(s);
    }
    static void Satir(string s) {
      object h; try { h = Json.DeserializeObject(s); } catch (Exception e) when (e is ArgumentException || e is InvalidOperationException) { Hata(null, -32700, "Parse error"); return; }
      foreach (Veri m in (h as object[] ?? new[] { h }).OfType<Veri>()) {
        if (!(Al(m, "method") is string i)) continue; bool istek = m.TryGetValue("id", out object id); var p = Al(m, "params") as Veri ?? new Veri();
        if (i == "initialize") { string v = Al(p, "protocolVersion") as string; Yanit(id, Json.Serialize(new Veri { ["protocolVersion"] = Surumler.Contains(v) ? v : Surumler[0], ["capabilities"] = new Veri { ["tools"] = new Veri() }, ["serverInfo"] = new Veri { ["name"] = "mynd-eskiz", ["title"] = "MYND Eskiz", ["version"] = Application.ProductVersion }, ["instructions"] = sunucu })); Task.Run(() => { try { Boruya(new Veri { ["kim"] = kim }, 200); } catch (Exception e) when (e is IOException || e is TimeoutException || e is UnauthorizedAccessException) { } }); }
        else if (i == "ping") Yanit(id, "{}"); else if (i == "tools/list") Yanit(id, araclar);
        else if (i == "tools/call") Task.Run(() => Yanit(id, Sor(new Veri { ["kim"] = kim, ["name"] = Al(p, "name"), ["arguments"] = Al(p, "arguments") })));
        else if (istek) Hata(id, -32601, "Method not found");
      }
    }
    static object Al(Veri v, string k) => v.TryGetValue(k, out object o) ? o : null;
    static void Yanit(object id, string sonuc) => Yaz("{\"jsonrpc\":\"2.0\",\"id\":" + Json.Serialize(id) + ",\"result\":" + sonuc + "}");
    static void Hata(object id, int k, string m) => Yaz("{\"jsonrpc\":\"2.0\",\"id\":" + Json.Serialize(id) + ",\"error\":" + Json.Serialize(new Veri { ["code"] = k, ["message"] = m }) + "}");
    static void Yaz(string s) { byte[] b = U.GetBytes(s + "\n"); lock (cik) try { cik.Write(b, 0, b.Length); cik.Flush(); } catch (IOException) { Environment.Exit(0); } }
    public static string Olmadi(string m) => Json.Serialize(new Veri { ["content"] = new[] { new Veri { ["type"] = "text", ["text"] = m } }, ["isError"] = true });

    /// <summary>İstek sayfaya ulaştıktan sonra yanıtı kaybolduysa</summary>
    public const string Belki = "Öneri ekliyorduysan eklenmiş olabilir: yeniden eklemeden önce projeleri_listele ile bak.";
    static bool Acik() { if (!Mutex.TryOpenExisting(Kilit, out Mutex m)) return false; m.Dispose(); return true; }
    /// <summary>Program kapalıysa açar ve yanıtı bekler; istek bir kez gittiyse yinelenmez</summary>
    static string Sor(Veri istek) {
      DateTime son = DateTime.UtcNow.AddSeconds(45); try {
        while (true) try { return Boruya(istek, 500); } catch (TimeoutException) {
          if (DateTime.UtcNow > son) { acildi = 0; return Olmadi(Acik() ? "MYND Eskiz açık ama yanıt vermiyor. Kullanıcı programı kapatıp yeniden açsın, sonra bir daha dene." : "MYND Eskiz açılamadı. Kullanıcı masaüstündeki MYND Eskiz simgesinden açsın, sonra bir daha dene."); }
          if (!Acik() && Interlocked.Exchange(ref acildi, 1) == 0) Baslat(); else if (Acik()) acildi = 0; Thread.Sleep(300); }
      } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { return Olmadi("MYND Eskiz ile bağlantı koptu. " + Belki); }
    }
    /// <summary>Claude ve ChatGPT mağaza paketi olabilir; oradan doğrudan başlatılan program çizimleri paketin kendi klasöründe arar ve boş görünür. Windows'un kabuğu açınca masaüstünden açılmış gibi olur.</summary>
    static void Baslat() { try { Process.Start(new ProcessStartInfo("explorer.exe", "\"" + Application.ExecutablePath + "\"") { UseShellExecute = false })?.Dispose(); } catch (System.ComponentModel.Win32Exception) { } }
    static string Boruya(Veri istek, int bekle) {
      using (var b = new NamedPipeClientStream(".", Boru, PipeDirection.InOut, PipeOptions.None, TokenImpersonationLevel.Identification)) {
        b.Connect(bekle); if (!WindowsIdentity.GetCurrent().User.Equals(b.GetAccessControl().GetOwner(typeof(SecurityIdentifier)))) throw new UnauthorizedAccessException(); // aynı adı başka bir Windows kullanıcısı almış olmasın
        byte[] d = U.GetBytes(Json.Serialize(istek) + "\n"); b.Write(d, 0, d.Length); b.Flush(); using (var o = new StreamReader(b, U)) { string y = o.ReadToEnd(); if (!y.EndsWith("\n")) throw new IOException(); return y.TrimEnd(); } // satır sonu gelmediyse yanıt yarım kalmıştır
      }
    }

    /* ---- açık olan programın tarafı ---- */
    static PipeSecurity Izin() { var g = new PipeSecurity(); g.SetOwner(WindowsIdentity.GetCurrent().User); g.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.NetworkSid, null), PipeAccessRights.FullControl, AccessControlType.Deny)); g.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, AccessControlType.Allow)); return g; }
    public static void Dinle(Pencere p) {
      while (!p.IsDisposed) try { var b = new NamedPipeServerStream(Boru, PipeDirection.InOut, NamedPipeServerStream.MaxAllowedServerInstances, PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 0, 0, Izin()); try { b.WaitForConnection(); } catch { b.Dispose(); throw; } _ = Task.Run(() => Karsila(b, p)); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Thread.Sleep(1000); }
    }
    static async Task Karsila(NamedPipeServerStream b, Pencere p) {
      try { using (b) { var o = new StreamReader(b, U); string s = await o.ReadLineAsync(); if (string.IsNullOrEmpty(s)) return; byte[] d = U.GetBytes(await p.AiSor(s) + "\n"); await b.WriteAsync(d, 0, d.Length); b.WaitForPipeDrain(); } } catch (Exception e) when (e is IOException || e is ObjectDisposedException || e is InvalidOperationException) { }
    }
  }
}
