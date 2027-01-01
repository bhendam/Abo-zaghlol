package io.github.bhendam.shader;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;

/** بيسلّم الملف لواتساب وغيره، قراية بس. مافيش غير الملفات اللي في مجلد المشاركة المؤقت. */
public final class Files extends ContentProvider {
  private static final long DAY = 24L * 3600 * 1000;
  private static File dir(Context c) { return new File(c.getCacheDir(), "share"); }

  static Uri put(Context c, String name, byte[] data) throws IOException {
    File d = dir(c);
    d.mkdirs();
    File[] old = d.listFiles();
    // واتساب ممكن يقرا الملف بعد ما نرجع، فالقديم بس بيتمسح
    if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > DAY) f.delete();
    String safe = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-");
    try (FileOutputStream o = new FileOutputStream(new File(d, safe))) { o.write(data); }
    return new Uri.Builder().scheme("content").authority("io.github.bhendam.shader.files").appendPath(safe).build();
  }

  private File file(Uri u) throws FileNotFoundException {
    File f = new File(dir(getContext()), new File(String.valueOf(u.getLastPathSegment())).getName());
    if (!f.isFile()) throw new FileNotFoundException();
    return f;
  }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { String n = String.valueOf(u.getLastPathSegment()); return n.endsWith(".pdf") ? "application/pdf" : n.endsWith(".txt") ? "text/plain" : n.endsWith(".xlsx") ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/octet-stream"; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] want, String s, String[] a, String o) {
    try {
      File f = file(u);
      String[] cols = want != null ? want : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
      Object[] row = new Object[cols.length];
      for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? f.getName() : OpenableColumns.SIZE.equals(cols[i]) ? (Object) f.length() : null;
      MatrixCursor c = new MatrixCursor(cols, 1);
      c.addRow(row);
      return c;
    } catch (FileNotFoundException e) { return null; }
  }
  @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
}
