package com.mynd.eskiz;

import android.app.*;
import android.content.*;
import android.os.*;

/** Kişi tarayıcıda Google'a girerken program uyutulmasın: Google'ın dönüşünü bekleyen kapı açık kalır. */
public class Nobet extends Service {
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public int onStartCommand(Intent i, int f, int id) {
    NotificationManager m = getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel("giris", "Google girişi", NotificationManager.IMPORTANCE_LOW));
    PendingIntent p = PendingIntent.getActivity(this, 0, new Intent(this, Ana.class), PendingIntent.FLAG_IMMUTABLE);
    startForeground(1, new Notification.Builder(this, "giris").setSmallIcon(android.R.drawable.ic_menu_edit).setContentTitle("Google girişi bekleniyor").setContentText("Tarayıcıda girişi tamamla.").setContentIntent(p).build());
    return START_NOT_STICKY;
  }
}
