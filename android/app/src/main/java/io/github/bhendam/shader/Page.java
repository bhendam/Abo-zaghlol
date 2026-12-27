package io.github.bhendam.shader;

import android.annotation.SuppressLint;
import android.content.Context;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;

/**
 * صفحة البرنامج جوه التطبيق. الملفات من الـAPK نفسه، على عنوان الموقع، ومافيش حاجة منه بتيجي من النت.
 * نفس العنوان عشان جوجل عارفاه في الربط. والتخزين بتاع التطبيق لوحده، مش بتاع كروم.
 * HOME مايتغيّرش أبدًا: الدفتر متخزّن تحته، وتغييره يفتح دفتر فاضي.
 */
final class Page {
  static final String HOST = "bhendam.github.io", HOME = "https://" + HOST + "/Abo-zaghlol/";
  private static final Map<String, String> TYPE = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "png", "image/png", "svg", "image/svg+xml");

  interface Owner { void outside(Uri to); void died(); }

  @SuppressLint("SetJavaScriptEnabled")
  static WebView make(Context c, Owner owner, Native bridge) {
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    WebView w = new WebView(c);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100); // الشاشات مقاساتها محسوبة، زي ما هي في كروم
    w.addJavascriptInterface(bridge, "ShaderNative");
    w.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return answer(c, r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (ours(r.getUrl())) return false;
        owner.outside(r.getUrl());
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { owner.died(); return true; }
    });
    return w;
  }

  static boolean ours(Uri u) { return u.toString().startsWith(HOME); }

  // null = يروح للنت: جوجل بس. أي عنوان تاني مقفول
  private static WebResourceResponse answer(Context c, Uri u) {
    if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;
    if (ours(u)) {
      String f = u.getPath().substring("/Abo-zaghlol/".length());
      if (f.isEmpty()) f = "index.html";
      try {
        String type = TYPE.get(f.substring(f.lastIndexOf('.') + 1));
        return new WebResourceResponse(type == null ? "application/octet-stream" : type, "utf-8", 200, "OK", Map.of("Cache-Control", "no-store"), c.getAssets().open("www/" + f));
      } catch (IOException e) { return none(404, "Not Found"); }
    }
    String h = u.getHost();
    return "https".equals(u.getScheme()) && ("oauth2.googleapis.com".equals(h) || "www.googleapis.com".equals(h)) ? null : none(403, "Forbidden");
  }
  private static WebResourceResponse none(int code, String why) { return new WebResourceResponse("text/plain", "utf-8", code, why, Map.of(), new ByteArrayInputStream(new byte[0])); }
}
