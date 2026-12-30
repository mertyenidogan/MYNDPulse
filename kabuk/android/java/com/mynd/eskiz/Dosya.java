package com.mynd.eskiz;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Paylaşılan dosyaları öbür uygulamaya verir; yalnız önbellekteki paylas klasörünü görür. */
public class Dosya extends ContentProvider {
  static File klasor(Context c) { return new File(c.getCacheDir(), "paylas"); }
  static Uri adres(File f) { return new Uri.Builder().scheme("content").authority("com.mynd.eskiz.dosya").appendPath(f.getName()).build(); }
  private File bul(Uri u) throws FileNotFoundException { File k = klasor(getContext()), f = new File(k, u.getLastPathSegment()); try { if (f.getCanonicalFile().getParentFile().equals(k.getCanonicalFile()) && f.isFile()) return f; } catch (IOException e) { /* aşağıda */ } throw new FileNotFoundException(); }
  @Override public boolean onCreate() { return true; }
  @Override public ParcelFileDescriptor openFile(Uri u, String m) throws FileNotFoundException { return ParcelFileDescriptor.open(bul(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public String getType(Uri u) { return Ana.tur(u.getLastPathSegment()); }
  @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
    try { File f = bul(u); String[] k = p != null ? p : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }; Object[] v = new Object[k.length]; for (int i = 0; i < k.length; i++) v[i] = OpenableColumns.DISPLAY_NAME.equals(k[i]) ? f.getName() : OpenableColumns.SIZE.equals(k[i]) ? (Object) f.length() : null; MatrixCursor c = new MatrixCursor(k, 1); c.addRow(v); return c; } catch (FileNotFoundException e) { return null; }
  }
  @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
