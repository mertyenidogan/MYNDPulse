using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Pulse {
  /// <summary>
  /// Google girişi kişinin kendi tarayıcısında yapılır (Google, uygulama içi pencerede girişe izin vermez).
  /// Giriş süresince yalnız bu bilgisayardan, rastgele kapı ve gizli adresle ulaşılan küçük bir sunucu giriş sayfasını verir,
  /// Google'ın verdiği kimliği alır ve kapanır. Adresin "localhost" olması gerekir: Pulse'ın Firebase ayarı ona izin verir.
  /// </summary>
  sealed class Giris : IDisposable {
    readonly HttpListener s; readonly string kok, gizli, www; bool kapali;
    public string Adres => kok + gizli + "/giris.html";
    public Giris(string www) {
      this.www = Path.GetFullPath(www); var b = new byte[24]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b); gizli = BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
      for (int i = 0; ; i++) { int kapi = BosKapi(); kok = $"http://localhost:{kapi}/"; s = new HttpListener { IgnoreWriteExceptions = true }; s.Prefixes.Add(kok); try { s.Start(); break; } catch (HttpListenerException) when (i < 5) { s.Close(); } }
    }
    static int BosKapi() { var t = new TcpListener(IPAddress.Loopback, 0); t.Start(); try { return ((IPEndPoint)t.LocalEndpoint).Port; } finally { t.Stop(); } }
    /// <summary>Kimlik gelince döner; vazgeçilirse ya da süre dolarsa null</summary>
    public async Task<Veri> Bekle(TimeSpan sure) {
      var son = Task.Delay(sure);
      while (!kapali) {
        HttpListenerContext c; try { var al = s.GetContextAsync(); if (await Task.WhenAny(al, son) == son) { al.ContinueWith(t => { var _ = t.Exception; }, TaskContinuationOptions.OnlyOnFaulted).GetHashCode(); return null; } c = await al; } catch (Exception e) when (e is HttpListenerException || e is ObjectDisposedException || e is InvalidOperationException) { return null; }
        try { var k = await Yanitla(c); if (k != null) { await Task.Delay(400); return k; } } catch (Exception e) when (e is IOException || e is HttpListenerException || e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException) { try { c.Response.StatusCode = 400; c.Response.Close(); } catch (Exception x) when (x is ObjectDisposedException || x is HttpListenerException || x is InvalidOperationException) { } }
      }
      return null;
    }
    async Task<Veri> Yanitla(HttpListenerContext c) {
      HttpListenerRequest q = c.Request; HttpListenerResponse y = c.Response; string yol = Uri.UnescapeDataString(q.Url.AbsolutePath), on = "/" + gizli + "/";
      y.Headers["Cache-Control"] = "no-store"; y.Headers["Referrer-Policy"] = "no-referrer"; y.Headers["X-Content-Type-Options"] = "nosniff"; y.Headers["X-Frame-Options"] = "DENY";
      if (!q.IsLocal || !yol.StartsWith(on, StringComparison.Ordinal)) { y.StatusCode = 404; y.Close(); return null; }
      yol = yol.Substring(on.Length);
      if (q.HttpMethod == "POST" && yol == "bitti" && (q.Headers["Origin"] ?? "") + "/" == kok && q.ContentLength64 > 0 && q.ContentLength64 < 65536) {
        string m; using (var o = new StreamReader(q.InputStream, Encoding.UTF8)) m = await o.ReadToEndAsync(); var v = Ayar.Json.Deserialize<Veri>(m); bool tamam = v != null && (Al(v, "idToken") ?? Al(v, "accessToken")) != null; y.StatusCode = tamam ? 204 : 400; y.Close(); return tamam ? v : null;
      }
      string d = Path.GetFullPath(Path.Combine(www, yol.Replace('/', Path.DirectorySeparatorChar))); // yalnız widget'ın kendi sayfaları
      if (q.HttpMethod != "GET" || !d.StartsWith(www + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) || !File.Exists(d)) { y.StatusCode = 404; y.Close(); return null; }
      switch (Path.GetExtension(d)) { case ".html": y.ContentType = "text/html; charset=utf-8"; break; case ".js": y.ContentType = "text/javascript; charset=utf-8"; break; case ".css": y.ContentType = "text/css"; break; case ".json": y.ContentType = "application/json"; break; default: y.ContentType = "application/octet-stream"; break; }
      byte[] g = File.ReadAllBytes(d); y.ContentLength64 = g.Length; await y.OutputStream.WriteAsync(g, 0, g.Length); y.Close(); return null;
    }
    public static string Al(Veri v, string k) => v.TryGetValue(k, out object o) && o is string s && s.Length > 0 ? s : null;
    public void Dispose() { if (kapali) return; kapali = true; try { s.Close(); } catch (ObjectDisposedException) { } }
  }
}
