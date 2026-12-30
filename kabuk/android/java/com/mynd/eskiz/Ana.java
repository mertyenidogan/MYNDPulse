package com.mynd.eskiz;

import android.app.Activity;
import android.content.*;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** MYND Eskiz'in Android kabuğu. Programın kendisi assets/www içindeki sayfadır; burası ona dosya, paylaşım ve Google girişi verir (bkz. src/kabuk.ts). */
public class Ana extends Activity {
  static final String HOST = "mynd-eskiz.example", YER = "https://" + HOST + "/";
  private static final int SEC = 7;
  private FrameLayout kok; private WebView w; private ValueCallback<Uri[]> secici; private long geri; private int gelenNo; private boolean deneme;
  private final ExecutorService is = Executors.newCachedThreadPool(); private final List<Intent> gelen = new ArrayList<Intent>(); private volatile ServerSocket dinleyen;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); deneme = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0; File[] kalan = getCacheDir().listFiles(); if (kalan != null) for (File f : kalan) if (f.getName().startsWith("ara-") || f.getName().startsWith("gelen-")) f.delete(); if (getFilesDir().getUsableSpace() < 500L << 20) soz("Cihazda yer çok azaldı. Çizimlerin için yer aç ve yedek al."); if (b == null) gelenAl(getIntent());
    kok = new FrameLayout(this); kok.setBackgroundColor(0xFFEEF1F6); setContentView(kok); ekran(); sayfa();
  }

  /** Tuval bütün ekranı kaplar; sistem çubukları kenardan kaydırınca gelir. Ekran en yüksek hızında çalışır. */
  private void ekran() {
    Window p = getWindow(); WindowManager.LayoutParams l = p.getAttributes(); Display d = getWindowManager().getDefaultDisplay(); Display.Mode s = d.getMode(), iyi = s;
    for (Display.Mode m : d.getSupportedModes()) if (m.getPhysicalWidth() == s.getPhysicalWidth() && m.getPhysicalHeight() == s.getPhysicalHeight() && m.getRefreshRate() > iyi.getRefreshRate()) iyi = m;
    l.preferredDisplayModeId = iyi.getModeId(); if (Build.VERSION.SDK_INT >= 28) l.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; p.setAttributes(l);
    if (Build.VERSION.SDK_INT < 30) return; p.setDecorFitsSystemWindows(false); gizle();
    kok.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() { @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) { Insets k = i.getInsets(WindowInsets.Type.displayCutout()), t = i.getInsets(WindowInsets.Type.ime()); v.setPadding(k.left, k.top, k.right, Math.max(k.bottom, t.bottom)); return WindowInsets.CONSUMED; } });
  }
  private void gizle() { if (Build.VERSION.SDK_INT < 30) return; WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return; c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) gizle(); }

  private void sayfa() {
    // Kalem örnekleri kare başına biriktirilmeden hemen verilir: çizgi kalemin arkasında kalmaz
    w = new WebView(this) { @Override public boolean onTouchEvent(MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_DOWN) requestUnbufferedDispatch(e); return super.onTouchEvent(e); } };
    WebSettings a = w.getSettings(); a.setJavaScriptEnabled(true); a.setDomStorageEnabled(true); a.setAllowFileAccess(false); a.setAllowContentAccess(false); a.setSupportZoom(false); a.setTextZoom(100); a.setMediaPlaybackRequiresUserGesture(false);
    WebView.setWebContentsDebuggingEnabled(deneme); w.setOverScrollMode(View.OVER_SCROLL_NEVER); w.setBackgroundColor(0xFFEEF1F6); w.addJavascriptInterface(new Kapi(), "MyndKabuk");
    w.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { Uri u = r.getUrl(); return HOST.equals(u.getHost()) ? dosyadan(u.getPath()) : null; }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (HOST.equals(r.getUrl().getHost())) return false; if (r.isForMainFrame()) disarda(r.getUrl()); return true; }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { kok.removeAllViews(); v.destroy(); sayfa(); return true; }
    });
    w.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> f, FileChooserParams p) {
        if (secici != null) secici.onReceiveValue(null); secici = f; Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try { startActivityForResult(i, SEC); } catch (ActivityNotFoundException e) { secici = null; f.onReceiveValue(null); soz("Dosya seçici açılamadı."); } return true;
      }
    });
    kok.addView(w, new FrameLayout.LayoutParams(-1, -1)); w.loadUrl(YER);
  }

  private WebResourceResponse dosyadan(String yol) {
    String y = yol == null || yol.equals("/") ? "index.html" : yol.substring(1); Map<String, String> b = new HashMap<String, String>(); b.put("Cache-Control", "no-cache");
    try { String t = tur(y); return new WebResourceResponse(t, t.startsWith("text/") || t.endsWith("json") ? "utf-8" : null, 200, "OK", b, getAssets().open("www/" + y)); } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Yok", b, new ByteArrayInputStream(new byte[0])); }
  }
  static String tur(String ad) {
    String u = ad.substring(ad.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT); if (u.equals("html")) return "text/html"; if (u.equals("js") || u.equals("mjs")) return "text/javascript"; if (u.equals("css")) return "text/css"; if (u.equals("json")) return "application/json"; if (u.equals("webmanifest")) return "application/manifest+json"; if (u.equals("svg")) return "image/svg+xml"; if (u.equals("woff2")) return "font/woff2";
    String t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(u); return t != null ? t : "application/octet-stream";
  }
  private void disarda(Uri u) { String s = u.getScheme(); if (!"https".equals(s) && !"http".equals(s) && !"mailto".equals(s)) return; try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (ActivityNotFoundException e) { soz("Bağlantıyı açacak uygulama yok."); } }
  private void soz(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

  @Override protected void onActivityResult(int k, int s, Intent d) {
    if (k != SEC) { super.onActivityResult(k, s, d); return; } if (secici == null) return; List<Uri> l = new ArrayList<Uri>();
    if (s == RESULT_OK && d != null) { ClipData c = d.getClipData(); if (c != null) for (int i = 0; i < c.getItemCount(); i++) l.add(c.getItemAt(i).getUri()); else if (d.getData() != null) l.add(d.getData()); } secici.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0])); secici = null;
  }
  @Override public void onBackPressed() {
    w.evaluateJavascript("!!(window.__geri&&window.__geri())", new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if ("true".equals(v)) return; long t = SystemClock.uptimeMillis(); if (t - geri < 2000) { moveTaskToBack(true); return; } geri = t; Toast.makeText(Ana.this, "Çıkmak için bir daha bas", Toast.LENGTH_SHORT).show(); } });
  }
  @Override protected void onDestroy() { dinlemeyiBirak(); if (w != null) w.destroy(); is.shutdownNow(); super.onDestroy(); }

  /* ---- başka uygulamadan gelen dosya ---- */
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (gelenAl(i)) yanit("{\"olay\":\"gelen\"}"); }
  private boolean gelenAl(Intent i) { String a = i == null ? null : i.getAction(); if (!Intent.ACTION_SEND.equals(a) && !Intent.ACTION_SEND_MULTIPLE.equals(a) && !(Intent.ACTION_VIEW.equals(a) && i.getData() != null && "content".equals(i.getData().getScheme()))) return false; synchronized (gelen) { gelen.add(i); } return true; }
  @SuppressWarnings("deprecation") private Object gelenVer() throws Exception {
    List<Intent> l; synchronized (gelen) { l = new ArrayList<Intent>(gelen); gelen.clear(); } if (l.isEmpty()) return JSONObject.NULL; StringBuilder m = new StringBuilder(); JSONArray d = new JSONArray();
    for (Intent i : l) {
      CharSequence metin = i.getCharSequenceExtra(Intent.EXTRA_TEXT); if (metin != null) m.append(metin).append('\n'); List<Uri> u = new ArrayList<Uri>(); if (i.getData() != null) u.add(i.getData());
      if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) { ArrayList<Uri> c = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (c != null) u.addAll(c); } else { Uri c = i.getParcelableExtra(Intent.EXTRA_STREAM); if (c != null) u.add(c); }
      for (Uri x : u) { int no = ++gelenNo; File f = new File(getCacheDir(), "gelen-" + no); aktar(getContentResolver().openInputStream(x), new FileOutputStream(f)); String t = getContentResolver().getType(x); d.put(new JSONObject().put("ad", adi(x)).put("tur", t == null ? "" : t).put("no", no).put("boy", f.length())); }
    }
    return new JSONObject().put("metin", m.toString().trim()).put("dosyalar", d);
  }
  private String adi(Uri u) { Cursor c = null; try { c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null); if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0); } catch (RuntimeException e) { /* adsız */ } finally { if (c != null) c.close(); } return u.getLastPathSegment() == null ? "dosya" : u.getLastPathSegment(); }
  static byte[] oku(InputStream g) throws IOException { try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; for (int n; (n = g.read(b)) > 0;) o.write(b, 0, n); return o.toByteArray(); } finally { g.close(); } }

  /* ---- sayfanın istekleri ---- */
  private void yanit(final String j) { runOnUiThread(new Runnable() { @Override public void run() { if (w != null) w.evaluateJavascript("window.__kabuk&&window.__kabuk(" + j + ")", null); } }); }
  private class Kapi {
    @JavascriptInterface public void cagir(final String s) {
      is.execute(new Runnable() { @Override public void run() {
        JSONObject c = new JSONObject(); try { JSONObject v = new JSONObject(s); c.put("n", v.getInt("n")); try { Object o = yap(v); c.put("ok", o == null ? JSONObject.NULL : o); } catch (Vazgecti e) { c.put("hata", "").put("vazgecti", true); } catch (OutOfMemoryError e) { c.put("hata", "Bellek yetmedi."); } catch (Exception e) { c.put("hata", e.getMessage() == null ? e.toString() : e.getMessage()); } } catch (JSONException e) { return; } yanit(c.toString());
      } });
    }
  }
  private File ara(JSONObject v) throws JSONException { return new File(getCacheDir(), "ara-" + v.getLong("no")); }
  private static void aktar(InputStream g, OutputStream c) throws IOException { try { byte[] b = new byte[65536]; for (int n; (n = g.read(b)) > 0;) c.write(b, 0, n); } finally { try { g.close(); } finally { c.close(); } } }
  private static class Vazgecti extends Exception { }
  private Object yap(final JSONObject v) throws Exception {
    String i = v.getString("is"); SharedPreferences g = getSharedPreferences("gizli", MODE_PRIVATE);
    if (i.equals("klasor")) return Build.VERSION.SDK_INT < 29 ? String.valueOf(getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS)) : "İndirilenler › MYND Eskiz";
    if (i.equals("parca")) { OutputStream o = new FileOutputStream(ara(v), v.getLong("yer") > 0); try { o.write(Base64.decode(v.getString("b64"), Base64.DEFAULT)); } finally { o.close(); } return null; }
    if (i.equals("kaydet")) { File a = ara(v); String y = kaydet(v.getString("ad"), a); a.delete(); return y; }
    if (i.equals("gelenParca")) { RandomAccessFile f = new RandomAccessFile(new File(getCacheDir(), "gelen-" + v.getInt("no")), "r"); try { f.seek(v.getLong("yer")); byte[] b = new byte[(int) Math.min(v.getInt("boy"), f.length() - v.getLong("yer"))]; f.readFully(b); return Base64.encodeToString(b, Base64.NO_WRAP); } finally { f.close(); } }
    if (i.equals("paylas")) { paylas(v); return null; }
    if (i.equals("gelen")) return gelenVer();
    if (i.equals("oku")) return g.getString(v.getString("ad"), null);
    if (i.equals("sakla")) { SharedPreferences.Editor e = g.edit(); if (v.isNull("deger")) e.remove(v.getString("ad")); else e.putString(v.getString("ad"), v.getString("deger")); if (!e.commit()) throw new IOException("Kaydedilemedi."); return null; }
    if (i.equals("pano")) return pano();
    if (i.equals("giris")) return giris(v.getString("url"));
    if (i.equals("gonder")) return gonder(v.getString("url"), v.getString("govde"));
    throw new IllegalArgumentException("Bilinmeyen iş: " + i);
  }
  private String pano() throws Exception { return arayuzde(new Callable<String>() { @Override public String call() { ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip(); CharSequence t = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(Ana.this); return t == null ? "" : t.toString(); } }); }
  private <T> T arayuzde(Callable<T> c) throws Exception { FutureTask<T> f = new FutureTask<T>(c); runOnUiThread(f); return f.get(); }

  private String kaydet(String ad, File ara) throws IOException {
    ad = ad.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_");
    if (Build.VERSION.SDK_INT < 29) { File k = getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS), f = new File(k, ad); int n = ad.lastIndexOf('.') < 0 ? ad.length() : ad.lastIndexOf('.'); for (int i = 2; f.exists(); i++) f = new File(k, ad.substring(0, n) + " (" + i + ")" + ad.substring(n)); aktar(new FileInputStream(ara), new FileOutputStream(f)); return f.getPath(); }
    ContentResolver r = getContentResolver(); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, ad); String t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ad.substring(ad.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)); v.put(MediaStore.MediaColumns.MIME_TYPE, t != null ? t : "application/octet-stream"); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MYND Eskiz"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
    Uri u = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u == null) throw new IOException("Dosya oluşturulamadı.");
    try { aktar(new FileInputStream(ara), r.openOutputStream(u)); v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); r.update(u, v, null, null); } catch (IOException e) { r.delete(u, null, null); throw e; } return "İndirilenler › MYND Eskiz › " + adi(u);
  }
  private void paylas(JSONObject v) throws Exception {
    File k = Dosya.klasor(this); k.mkdirs(); File[] eski = k.listFiles(); if (eski != null) for (File f : eski) if (System.currentTimeMillis() - f.lastModified() > 3600000) f.delete();
    JSONArray l = v.getJSONArray("dosyalar"); ArrayList<Uri> u = new ArrayList<Uri>(); String t = "text/plain"; for (int i = 0; i < l.length(); i++) { JSONObject d = l.getJSONObject(i); File f = new File(k, d.getString("ad").replaceAll("[\\\\/]", "_")); aktar(new FileInputStream(ara(d)), new FileOutputStream(f)); ara(d).delete(); u.add(Dosya.adres(f)); t = i == 0 ? tur(f.getName()) : "*/*"; }
    final Intent i = new Intent(u.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(t).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); if (v.optString("baslik").length() > 0) i.putExtra(Intent.EXTRA_SUBJECT, v.getString("baslik")); if (v.optString("metin").length() > 0) i.putExtra(Intent.EXTRA_TEXT, v.getString("metin"));
    if (u.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, u); else if (u.size() == 1) i.putExtra(Intent.EXTRA_STREAM, u.get(0)); if (u.size() > 0) { ClipData c = ClipData.newUri(getContentResolver(), "MYND Eskiz", u.get(0)); for (int n = 1; n < u.size(); n++) c.addItem(new ClipData.Item(u.get(n))); i.setClipData(c); }
    arayuzde(new Callable<Void>() { @Override public Void call() { startActivity(Intent.createChooser(i, null)); return null; } });
  }

  /* ---- Google girişi: kişinin kendi tarayıcısında açılır, 127.0.0.1'e döner ---- */
  private void dinlemeyiBirak() { ServerSocket s = dinleyen; dinleyen = null; if (s != null) try { s.close(); } catch (IOException e) { /* kapalı */ } }
  private JSONObject giris(String url) throws Exception {
    dinlemeyiBirak(); final ServerSocket s = new ServerSocket(0, 8, InetAddress.getByName("127.0.0.1")); dinleyen = s; s.setSoTimeout(600000); final int port = s.getLocalPort(); final LinkedBlockingQueue<String> gelenler = new LinkedBlockingQueue<String>();
    final Uri u = Uri.parse(url.replace("__PORT__", String.valueOf(port))); if (!"accounts.google.com".equals(u.getHost()) && !(deneme && "127.0.0.1".equals(u.getHost()))) { s.close(); throw new SecurityException("İzin verilmeyen adres."); }
    startForegroundService(new Intent(this, Nobet.class));
    try {
      arayuzde(new Callable<Void>() { @Override public Void call() { Bundle b = new Bundle(); b.putBinder("android.support.customtabs.extra.SESSION", null); startActivity(new Intent(Intent.ACTION_VIEW, u).putExtras(b)); return null; } });
      is.execute(new Runnable() { @Override public void run() { while (!s.isClosed()) try { final Socket c = s.accept(); is.execute(new Runnable() { @Override public void run() { String q = karsila(c); if (q != null) gelenler.add(q); } }); } catch (IOException e) { gelenler.add(""); return; } } });
      String q = gelenler.take(); if (q.isEmpty()) { if (dinleyen != s) throw new Vazgecti(); throw new IOException("Giriş süresi doldu. Yeniden dene."); }
      startActivity(new Intent(this, Ana.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)); return new JSONObject().put("sorgu", q).put("port", port);
    } finally { s.close(); if (dinleyen == s || dinleyen == null) { dinleyen = null; stopService(new Intent(this, Nobet.class)); } }
  }
  /** Tarayıcının açtığı bağlantıyı yanıtlar; Google'ın dönüşüyse sorgusunu verir */
  private static String karsila(Socket c) {
    try { c.setSoTimeout(20000); String l = new BufferedReader(new InputStreamReader(c.getInputStream(), "ISO-8859-1")).readLine(); if (l == null) return null; String[] p = l.split(" "); String y = p.length > 1 ? p[1] : ""; boolean o = y.startsWith("/?") && y.contains("state=");
      String h = o ? "<!DOCTYPE html><html lang=tr><meta charset=utf-8><meta name=viewport content='width=device-width'><title>MYND Eskiz</title><body style='font:18px system-ui;margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:18px;color:#1d2433;background:#eef1f6'><b>Giriş tamamlandı</b><a style='padding:14px 22px;border-radius:14px;background:#2563eb;color:#fff;text-decoration:none' href='intent://donus#Intent;scheme=mynd-eskiz;package=com.mynd.eskiz;end'>MYND Eskiz’e dön</a></body></html>" : "";
      byte[] b = h.getBytes("UTF-8"); OutputStream w = c.getOutputStream(); w.write(((o ? "HTTP/1.1 200 OK" : "HTTP/1.1 404 Not Found") + "\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes("ISO-8859-1")); w.write(b); w.flush(); return o ? y.substring(2) : null;
    } catch (IOException e) { return null; } finally { try { c.close(); } catch (IOException e) { /* kapalı */ } }
  }
  private JSONObject gonder(String url, String govde) throws Exception {
    URL u = new URL(url); if (!"https".equals(u.getProtocol()) || !"oauth2.googleapis.com".equals(u.getHost())) throw new SecurityException("İzin verilmeyen adres."); HttpURLConnection h = (HttpURLConnection) u.openConnection();
    try { h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setDoOutput(true); h.setRequestProperty("Content-Type", "application/x-www-form-urlencoded"); OutputStream o = h.getOutputStream(); o.write(govde.getBytes("UTF-8")); o.close(); int d = h.getResponseCode(); InputStream g = d < 400 ? h.getInputStream() : h.getErrorStream(); return new JSONObject().put("durum", d).put("metin", g == null ? "" : new String(oku(g), "UTF-8")); }
    catch (IOException e) { throw new IOException("Google’a ulaşılamadı.", e); } finally { h.disconnect(); }
  }
}
