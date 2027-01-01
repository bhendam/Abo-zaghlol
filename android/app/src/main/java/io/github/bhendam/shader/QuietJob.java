package io.github.bhendam.shader;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

/**
 * النسخ على Drive والتطبيق مقفول: أندرويد بيصحّيه لما يلاقي نت، والبرنامج نفسه بيرفع ويتأكد بنفس الكود (HOST.quiet).
 * المعاد في إيد أندرويد: ممكن يتأخر، وبعض الموبايلات بتمنعه لو البطارية متقيّدة. وبعد «فرض الإيقاف» بيقف لحد ما التطبيق يتفتح.
 */
public final class QuietJob extends JobService implements Page.Owner, Native.Phone {
  private static final int EVERY = 1, SOON = 2;
  private static final long MIN = 60_000L;
  private static QuietJob now;

  private final Handler later = new Handler(Looper.getMainLooper());
  private JobParameters job;
  private WebView web;

  private static JobInfo.Builder info(Context c, int id) { return new JobInfo.Builder(id, new ComponentName(c, QuietJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true); }
  static void plan(Context c) {
    JobScheduler s = c.getSystemService(JobScheduler.class);
    if (s.getPendingJob(EVERY) == null) s.schedule(info(c, EVERY).setPeriodic(6 * 60 * MIN).build());
  }
  // المستخدم خرج من التطبيق: اللي ماتنسخش يترفع أول ما يبقى فيه نت
  static void soon(Context c) { c.getSystemService(JobScheduler.class).schedule(info(c, SOON).setMinimumLatency(MIN).build()); }

  @Override public boolean onStartJob(JobParameters p) {
    if (now != null) return false;
    now = this; job = p;
    later.postDelayed(this::end, 8 * MIN);
    if (MainActivity.live != null) MainActivity.live.js("window.HOST?.quiet?HOST.quiet():ShaderNative.quietDone()");
    else {
      web = Page.make(this, this, new Native(this, this));
      web.loadUrl(Page.HOME + "?quiet");
    }
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { close(); return true; }
  private void end() {
    android.util.Log.i("shader", "quiet end");
    JobParameters p = job; close(); if (p != null) jobFinished(p, false);
  }
  private void close() {
    later.removeCallbacksAndMessages(null);
    if (web != null) web.destroy();
    web = null; job = null;
    if (now == this) now = null;
  }
  static void done() { if (now != null) now.end(); }
  // التطبيق اتفتح والنسخ شغّال في الضل: الدفتر للشاشة
  static void giveWay() { if (now != null && now.web != null) now.end(); }

  @Override public void quietDone() { end(); }
  @Override public void died() { end(); }
  @Override public void outside(Uri to) { }
  @Override public void open(String url) { }
  @Override public String take() { return ""; }
  @Override public void tell(String id, String what) { }
  @Override public void contact(String id) { tell(id, "no"); }
  @Override public void share(String id, String name, String type, byte[] data) { }
  @Override public void save(String id, String name, String type, byte[] data) { }
}
