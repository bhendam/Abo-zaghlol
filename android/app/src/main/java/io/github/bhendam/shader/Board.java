package io.github.bhendam.shader;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * الودجتين: طلبات العلف، ومديونية المبايع. الكلام والأرقام بتوصل جاهزة من البرنامج بعد كل حفظ (app/shell/phone.js)،
 * وهنا عرض بس: مافيش حساب، ومافيش كتابة في الدفتر. الضغطة بتفتح البرنامج على المكان (MainActivity.GO).
 */
public abstract class Board extends AppWidgetProvider {
  public static final class Orders extends Board { public Orders() { super("orders", R.string.orders, R.string.orders_none); } }
  public static final class Buyers extends Board { public Buyers() { super("buyers", R.string.buyers, R.string.buyers_none); } }

  private final String key;
  private final int title, none;
  Board(String key, int title, int none) { this.key = key; this.title = title; this.none = none; }

  private static android.content.SharedPreferences saved(Context c) { return c.getSharedPreferences("widgets", Context.MODE_PRIVATE); }
  static synchronized void keep(Context c, String json) {
    if (json.equals(saved(c).getString("json", ""))) return;
    saved(c).edit().putString("json", json).commit();
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (Board b : new Board[] { new Orders(), new Buyers() }) b.onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, b.getClass())));
  }
  static boolean pin(Context c, String key) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(c, "buyers".equals(key) ? Buyers.class : Orders.class), null, null);
  }
  private static JSONObject read(Context c) {
    try { return new JSONObject(saved(c).getString("json", "{}")); } catch (JSONException e) { return new JSONObject(); }
  }
  static JSONArray list(Context c, String key) {
    JSONObject o = read(c).optJSONObject(key);
    JSONArray l = o == null ? null : o.optJSONArray("list");
    return l == null ? new JSONArray() : l;
  }
  private static Intent go(Context c, String where) { return new Intent(c, MainActivity.class).setAction(MainActivity.GO).putExtra("go", where).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); }

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    if (ids.length == 0) return;
    JSONObject all = read(c), o = all.optJSONObject(key);
    boolean empty = list(c, key).length() == 0;
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.board);
    v.setTextViewText(R.id.title, c.getString(title));
    v.setTextViewText(R.id.at, all.optString("at"));
    v.setTextViewText(R.id.total, o == null ? "" : o.optString("total"));
    v.setTextViewText(R.id.none, c.getString(o == null ? R.string.open_first : none));
    v.setViewVisibility(R.id.none, empty ? View.VISIBLE : View.GONE);
    v.setViewVisibility(R.id.list, empty ? View.GONE : View.VISIBLE);
    // العنوان مختلف لكل ودجت: أندرويد بيشارك القايمة بين اللي عنوانهم واحد
    v.setRemoteAdapter(R.id.list, new Intent(c, Rows.class).setData(Uri.parse("shader-rows:" + key)));
    // اللي في السطر بيتضاف على الأصل، فلازم الأصل يقبل الإضافة. وعنوانه التطبيق نفسه بالاسم
    Intent row = new Intent(c, MainActivity.class).setAction(MainActivity.GO).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, title, row, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
    v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, none, go(c, key), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    m.updateAppWidget(ids, v);
    m.notifyAppWidgetViewDataChanged(ids, R.id.list);
  }
}
