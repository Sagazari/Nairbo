package com.nairbo.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class NairboMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "nairbo_incoming_calls";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        getSharedPreferences("nairbo_fcm", MODE_PRIVATE).edit().putString("token", token).apply();
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        super.onMessageReceived(message);
        Map<String, String> data = message.getData();
        if (!"call".equals(data.get("type"))) return;

        String key = data.get("key");
        if (key == null || !key.matches("[a-f0-9]{16}(-[a-f0-9]{12})?")) return;
        String title = data.get("title");
        String from = data.get("fromName");
        showCallNotification(key, title == null ? "Chamada" : title, from == null ? "Alguém" : from);
    }

    private void showCallNotification(String key, String title, String from) {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Chamadas recebidas", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Avisos de chamadas recebidas na Nairbo");
            manager.createNotificationChannel(channel);
        }

        Intent open = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("nairbo_call_key", key)
                .putExtra("nairbo_call_title", title);
        PendingIntent tap = PendingIntent.getActivity(this, key.hashCode(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CHANNEL)
                : new Notification.Builder(this);
        Notification note = builder
                .setSmallIcon(getApplicationInfo().icon)
                .setContentTitle("Chamada de " + from)
                .setContentText(title + " · toque para atender")
                .setCategory(Notification.CATEGORY_CALL)
                .setAutoCancel(true)
                .setContentIntent(tap)
                .setPriority(Notification.PRIORITY_HIGH)
                .build();
        manager.notify((int) (System.currentTimeMillis() & 0x7fffffff), note);
    }
}
