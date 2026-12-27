package io.github.bhendam.shader;

import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** سطور الودجت: {who, what, num, go} وcollect لو فيه زرار تحصيل. */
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
        v.setTextViewText(R.id.what, o.optString("what"));
        v.setViewVisibility(R.id.what, o.optString("what").isEmpty() ? View.GONE : View.VISIBLE);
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
