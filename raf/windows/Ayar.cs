using System;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using Veri = System.Collections.Generic.Dictionary<string, object>;

namespace Mynd.Raf {
  /// <summary>Bu bilgisayara özel küçük ayarlar: %LOCALAPPDATA%\MYND Raf\ayar.json (yer, sunucu ve arşiv klasörü, seçimler)</summary>
  static class Ayar {
    static readonly string Dosya = Path.Combine(Program.Yer, "ayar.json"); static readonly object Kilit = new object(); static Veri v;
    public static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 32 };
    static Veri Hepsi() {
      if (v == null) try { v = Json.Deserialize<Veri>(File.ReadAllText(Dosya)); } catch (Exception e) when (e is IOException || e is ArgumentException || e is InvalidOperationException || e is UnauthorizedAccessException) { }
      return v ?? (v = new Veri());
    }
    public static string Oku(string k, string yoksa = null) { lock (Kilit) return Hepsi().TryGetValue(k, out var x) && x is string s ? s : yoksa; }
    public static void Yaz(string k, string d) {
      lock (Kilit) {
        var h = Hepsi(); if (h.TryGetValue(k, out var e) && e as string == d) return; if (d == null) h.Remove(k); else h[k] = d;
        try { string g = Dosya + ".yeni"; File.WriteAllText(g, Json.Serialize(h)); if (File.Exists(Dosya)) File.Replace(g, Dosya, null); else File.Move(g, Dosya); } catch (Exception x) when (x is IOException || x is UnauthorizedAccessException) { Program.Gunluk(x); }
      }
    }
  }
}
