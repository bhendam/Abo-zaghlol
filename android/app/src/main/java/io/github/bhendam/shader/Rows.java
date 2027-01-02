package io.github.bhendam.shader;

import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** سطور الودجت: {who, what, num, go} وcollect لو فيه زرار تحصيل، وlate لو متأخر. */
public final class Rows extends RemoteViewsService {
  @Override public RemoteViewsFactory onGetViewFactory(Intent i) {
    String key = i.getData() == null ? "" : i.getData().getSchemeSpecificPart();
    return new RemoteViewsFactory() {
      private JSONArray list = new JSONArray();
      @Override public void onCreate() { }
      @Override public void onDestroy() { }
      @Override public void onDataSetChanged() { list = Board.list(Rows.this, key); }
      @Override public int getCount() { return list.length(); }
      @Override public RemoteViews getViewAt(int n) {
        JSONObject o = list.optJSONObject(n);
        if (o == null) o = new JSONObject();
        RemoteViews v = new RemoteViews(getPackageName(), R.layout.row);
        v.setTextViewText(R.id.who, o.optString("who"));
        // لون التأخير من ملف الألوان، عشان يتغيّر مع الفاتح والغامق من غير تحديث: فسطرين، وواحد بس ظاهر
        boolean late = o.optBoolean("late"), plain = !late && !o.optString("what").isEmpty();
        v.setTextViewText(late ? R.id.late : R.id.what, o.optString("what"));
        v.setViewVisibility(R.id.what, plain ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.late, late ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.strip, late ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.strip_late, late ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.unit, "orders".equals(key) ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.num, o.optString("num"));
        v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("go", o.optString("go")));
        v.setViewVisibility(R.id.collect, o.has("collect") ? View.VISIBLE : View.GONE);
        if (o.has("collect")) v.setOnClickFillInIntent(R.id.collect, new Intent().putExtra("go", o.optString("collect")));
        return v;
      }
      @Override public RemoteViews getLoadingView() { return null; }
      @Override public int getViewTypeCount() { return 1; }
      @Override public long getItemId(int n) { return n; }
      @Override public boolean hasStableIds() { return false; }
    };
  }
}
