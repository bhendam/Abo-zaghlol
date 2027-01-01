package io.github.bhendam.shader;

import android.content.Context;
import android.webkit.JavascriptInterface;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONException;
import org.json.JSONObject;

/** اللي البرنامج بيقدر يطلبه من أندرويد (app/shell/files.js و shell.js). كل نداء بييجي على خيط تاني، فالتنفيذ بيتنقل للشاشة. */
final class Native {
  interface Phone {
    void share(String id, String name, String type, byte[] data);
    void save(String id, String name, String type, byte[] data);
    void open(String url);
    void contact(String id);
    void quietDone();
    void tell(String id, String what);
    String take();
  }
  private final Context app;
  private final Phone phone;
  private final java.util.concurrent.Executor main;
  Native(Context c, Phone phone) { app = c.getApplicationContext(); this.phone = phone; main = new android.os.Handler(android.os.Looper.getMainLooper())::post; }

  private static byte[] bytes(String b64) { return android.util.Base64.decode(b64, android.util.Base64.DEFAULT); }
  @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
  @JavascriptInterface public void share(String id, String name, String type, String b64) { byte[] b = bytes(b64); main.execute(() -> phone.share(id, name, type, b)); }
  @JavascriptInterface public void save(String id, String name, String type, String b64) { byte[] b = bytes(b64); main.execute(() -> phone.save(id, name, type, b)); }
  @JavascriptInterface public void open(String url) { main.execute(() -> phone.open(url)); }
  /** رقم من جهات الاتصال. الرد: {name, phone}، أو فاضي لو رجع من غير اختيار، أو no لو مافيش شاشة أسامي. */
  @JavascriptInterface public void contact(String id) { main.execute(() -> phone.contact(id)); }
  @JavascriptInterface public void quietDone() { main.execute(phone::quietDone); }
  /** المكان المطلوب من الودجت، مرة واحدة. */
  @JavascriptInterface public String take() { return phone.take(); }
  @JavascriptInterface public void widgets(String json) { Board.keep(app, json); }

  /** يعرض على المستخدم إضافة ودجت للشاشة الرئيسية. الرد: ok اتعرضت، no الشاشة الرئيسية مابتدعمش. */
  @JavascriptInterface public void pin(String id, String key) { main.execute(() -> phone.tell(id, Board.pin(app, key) ? "ok" : "no")); }

  /** رقم آخر إصدار منشور على جيت هاب، أو فاضي لو مافيش نت. قراية بس، ومابيتبعتش معاها أي حاجة من الدفتر. */
  @JavascriptInterface public void newest(String id) {
    new Thread(() -> {
      String tag = "";
      HttpURLConnection c = null;
      try {
        c = (HttpURLConnection) new URL("https://api.github.com/repos/bhendam/Abo-zaghlol/releases/latest").openConnection();
        c.setConnectTimeout(15_000); c.setReadTimeout(15_000);
        c.setRequestProperty("User-Agent", "shader-app");
        if (c.getResponseCode() == 200) try (InputStream in = c.getInputStream()) {
          ByteArrayOutputStream o = new ByteArrayOutputStream();
          byte[] b = new byte[8192];
          for (int n; (n = in.read(b)) > 0 && o.size() < 1 << 20; ) o.write(b, 0, n);
          tag = new JSONObject(o.toString("UTF-8")).optString("tag_name");
        }
      } catch (IOException | JSONException e) { /* المرة الجاية */ } finally { if (c != null) c.disconnect(); }
      String t = tag;
      main.execute(() -> phone.tell(id, t));
    }).start();
  }
}
