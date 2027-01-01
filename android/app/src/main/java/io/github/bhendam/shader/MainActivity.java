package io.github.bhendam.shader;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;

/** شاشة واحدة فيها البرنامج كله. الشغل كله في docs/، وهنا بس اللي المتصفح كان بيعمله. */
public final class MainActivity extends Activity implements Page.Owner, Native.Phone {
  private static final int PICK = 1, SHARE = 2, CREATE = 3, CONTACT = 4;
  private static final String CHOSEN = "io.github.bhendam.shader.CHOSEN";
  static final String GO = "io.github.bhendam.shader.GO"; // من ودجت: extra باسم go فيه المكان، زي coll|رقم المبيع
  static MainActivity live;

  private final Handler later = new Handler(Looper.getMainLooper());
  private FrameLayout root;
  WebView web;
  private ValueCallback<Uri[]> picking;
  private String sharing, saving, asking;
  private byte[] savingData;
  private boolean chosen;
  private final BroadcastReceiver onChosen = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { chosen = true; } };

  @android.annotation.SuppressLint("UnspecifiedRegisterReceiverFlag") // قبل أندرويد 13 مافيش العلامة، والخبر نفسه مافيهوش بيانات
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    QuietJob.giveWay(); // الدفتر بيتكتب من مكان واحد
    live = this;
    root = new FrameLayout(this);
    root.setBackgroundColor(getColor(R.color.teal));
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      root.setOnApplyWindowInsetsListener((v, in) -> {
        Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        v.setPadding(i.left, i.top, i.right, i.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    setContentView(root);
    IntentFilter f = new IntentFilter(CHOSEN);
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(onChosen, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(onChosen, f);
    // بعد ما أندرويد يقفل التطبيق ويرجّعه، الرد القديم من جوجل مايتبعتش تاني
    start(b == null ? getIntent() : null);
    QuietJob.plan(this);
  }
  private void start(Intent i) {
    web = Page.make(this, this, new Native(this, this));
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = done;
        try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE), PICK); } catch (ActivityNotFoundException e) { picking = null; done.onReceiveValue(null); }
        return true;
      }
      @Override public boolean onConsoleMessage(ConsoleMessage m) { android.util.Log.println(m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ? android.util.Log.ERROR : android.util.Log.INFO, "shader", m.message()); return true; }
    });
    root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
    String reply = reply(i);
    web.loadUrl(Page.HOME + (reply != null ? "?" + reply : ""));
    if (go(i) != null) wanted = go(i);
  }
  // رد جوجل اللي صفحة الموقع سلّمته. مابيتاخدش غير اللي بدأ من هنا، والتأكد من السر نفسه في drive.js
  private static String reply(Intent i) {
    Uri u = i == null ? null : i.getData();
    if (u == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 || !"shader".equals(u.getScheme()) || !"oauth".equals(u.getHost())) return null;
    String state = u.getQueryParameter("state");
    if (state == null || !state.startsWith("apk.")) return null;
    Uri.Builder q = new Uri.Builder().appendQueryParameter("state", state);
    for (String k : new String[] { "code", "error" }) if (u.getQueryParameter(k) != null) q.appendQueryParameter(k, u.getQueryParameter(k));
    return q.build().getEncodedQuery();
  }
  // الفتح من «آخر التطبيقات» بيعيد نفس الطلب القديم، فمابيتحسبش
  private static String go(Intent i) { return i != null && GO.equals(i.getAction()) && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0 ? i.getStringExtra("go") : null; }
  // المكان المطلوب من الودجت بيستنى هنا لحد ما البرنامج يجهز وياخده: ممكن أندرويد يكون لسه بيفتحه من الأول
  private volatile String wanted = "";
  @Override public String take() { String w = wanted; wanted = ""; return w; }
  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    String reply = reply(i);
    if (reply != null) web.loadUrl(Page.HOME + "?" + reply);
    else if (go(i) != null) { wanted = go(i); js("window.HOST?.wake?.()"); }
  }

  void js(String code) { if (web != null) web.evaluateJavascript(code, null); }
  @Override public void tell(String id, String what) { js("window.fromApp?.(" + org.json.JSONObject.quote(id) + "," + org.json.JSONObject.quote(what) + ")"); }

  // البرنامج يقفل اللي مفتوح عنده الأول، ولو مافيش التطبيق بيروح ورا من غير ما يتقفل
  @SuppressWarnings("deprecation") @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.HOST?.back?.())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
  }
  @Override protected void onStop() { super.onStop(); QuietJob.soon(this); }
  @Override protected void onDestroy() {
    if (live == this) live = null;
    unregisterReceiver(onChosen);
    root.removeAllViews();
    if (web != null) web.destroy();
    web = null;
    super.onDestroy();
  }

  @Override public void outside(Uri to) {
    if (!"https".equals(to.getScheme()) && !"tel".equals(to.getScheme())) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, to)); } catch (ActivityNotFoundException e) { say(R.string.no_app); }
  }
  // أندرويد قفل المتصفح الداخلي عشان الذاكرة: يتفتح من جديد، والدفتر على القرص
  @Override public void died() { root.removeAllViews(); web.destroy(); start(null); }
  @Override public void open(String url) { outside(Uri.parse(url)); }
  @Override public void quietDone() { QuietJob.done(); }

  // شاشة الأسامي بتاعة أندرويد: بتدّي الرقم المختار بس، فمافيش إذن قراية جهات الاتصال
  @Override public void contact(String id) {
    if (asking != null) tell(asking, "");
    asking = id;
    try { startActivityForResult(new Intent(Intent.ACTION_PICK).setType(Phone.CONTENT_TYPE), CONTACT); } catch (ActivityNotFoundException e) { asking = null; tell(id, "no"); }
  }
  private String chosen(Uri u) {
    try (Cursor c = getContentResolver().query(u, new String[] { Phone.NUMBER, Phone.DISPLAY_NAME }, null, null, null)) {
      if (c == null || !c.moveToFirst()) return "no";
      return new org.json.JSONObject().put("phone", String.valueOf(c.getString(0))).put("name", c.isNull(1) ? "" : c.getString(1)).toString();
    } catch (org.json.JSONException | RuntimeException e) { android.util.Log.w("shader", "contact", e); return "no"; }
  }
  @Override public void share(String id, String name, String type, byte[] data) {
    try {
      Uri u = Files.put(this, name, data);
      Intent send = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      send.setClipData(ClipData.newRawUri(name, u));
      PendingIntent back = PendingIntent.getBroadcast(this, 0, new Intent(CHOSEN).setPackage(getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
      if (sharing != null) tell(sharing, "off");
      sharing = id; chosen = false;
      startActivityForResult(Intent.createChooser(send, null, back.getIntentSender()), SHARE);
    } catch (IOException | ActivityNotFoundException e) { sharing = null; tell(id, "no"); }
  }
  @Override public void save(String id, String name, String type, byte[] data) {
    if (Build.VERSION.SDK_INT < 29) { // قبل أندرويد 10: المستخدم يختار المكان
      saving = id; savingData = data;
      try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), CREATE); } catch (ActivityNotFoundException e) { saved(id, false); }
      return;
    }
    ContentValues v = new ContentValues();
    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
    v.put(MediaStore.Downloads.MIME_TYPE, type);
    v.put(MediaStore.Downloads.IS_PENDING, 1);
    Uri u = null;
    try {
      u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
      write(u, data);
      v.clear(); v.put(MediaStore.Downloads.IS_PENDING, 0);
      getContentResolver().update(u, v, null, null);
      saved(id, true);
    } catch (IOException | RuntimeException e) { if (u != null) getContentResolver().delete(u, null, null); saved(id, false); }
  }
  private void write(Uri u, byte[] data) throws IOException {
    if (u == null) throw new IOException();
    try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) throw new IOException(); o.write(data); }
  }
  private void saved(String id, boolean ok) { say(ok ? R.string.saved : R.string.not_saved); tell(id, ok ? "ok" : "no"); }
  private void say(int text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

  @Override protected void onActivityResult(int what, int result, Intent i) {
    super.onActivityResult(what, result, i);
    if (what == PICK && picking != null) {
      Uri u = result == RESULT_OK && i != null ? i.getData() : null;
      picking.onReceiveValue(u == null ? null : new Uri[] { u });
      picking = null;
    }
    if (what == CONTACT && asking != null) {
      String id = asking; asking = null;
      android.util.Log.i("shader", "contact result " + result + (i == null ? " no intent" : i.getData() == null ? " no data" : " data")); // من غير اسم ولا رقم
      tell(id, result == RESULT_OK && i != null && i.getData() != null ? chosen(i.getData()) : "");
    }
    if (what == SHARE && sharing != null) {
      String id = sharing; sharing = null;
      later.postDelayed(() -> tell(id, chosen ? "ok" : "off"), 400); // خبر الاختيار بييجي بعد الرجوع بلحظة
    }
    if (what == CREATE && saving != null) {
      String id = saving; byte[] data = savingData; saving = null; savingData = null;
      boolean ok = false;
      if (result == RESULT_OK && i != null) try { write(i.getData(), data); ok = true; } catch (IOException e) { /* بيتقال تحت */ }
      saved(id, ok);
    }
  }
}
