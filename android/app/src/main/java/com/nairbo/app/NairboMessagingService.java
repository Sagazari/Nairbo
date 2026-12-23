package com.nairbo.app;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Person;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

public class NairboMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "nairbo_incoming_calls";
    @Override public void onNewToken(String token) {
        super.onNewToken(token);
        getSharedPreferences("nairbo_fcm", MODE_PRIVATE).edit().putString("token", token).apply();
    }
    @Override public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        Map<String, String> data = message.getData();
        if (!"call".equals(data.get("type"))) return;
        String key = data.get("key");
        if (key == null || !key.matches("[a-f0-9]{16}(-[a-f0-9]{12})?")) return;
        String title = data.get("title");
        String from = data.get("fromName");
        showCallNotification(key, title == null ? "Chamada de voz" : title,
                from == null || from.trim().isEmpty() ? "Alguém" : from);
    }
    private void showCallNotification(String key, String title, String from) {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Chamadas recebidas", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Chamadas recebidas da Nairbo");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setShowBadge(true);
            manager.createNotificationChannel(channel);
        }
        int notificationId = key.hashCode();
        PendingIntent answer = actionPendingIntent(key, title, "answer", notificationId * 3 + 1);
        PendingIntent decline = actionPendingIntent(key, title, "decline", notificationId * 3 + 2);
        Intent open = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("nairbo_call_key", key).putExtra("nairbo_call_title", title);
        PendingIntent fullScreen = PendingIntent.getActivity(this, notificationId, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        builder.setSmallIcon(R.drawable.ic_stat_nairbo)
                .setContentTitle("Chamada de " + from).setContentText(title)
                .setCategory(Notification.CATEGORY_CALL).setVisibility(Notification.VISIBILITY_PUBLIC)
                .setColor(0xFFE34400).setColorized(true)
                .setPriority(Notification.PRIORITY_MAX).setOngoing(true).setAutoCancel(false)
                .setFullScreenIntent(fullScreen, true).setContentIntent(fullScreen);
        if (Build.VERSION.SDK_INT >= 31) {
            Person caller = new Person.Builder().setName(from).setIcon(Icon.createWithResource(this, R.mipmap.ic_launcher)).build();
            // CallStyle já cria exatamente os botões Atender e Recusar. Não adicionar ações extras.
            builder.setStyle(Notification.CallStyle.forIncomingCall(caller, decline, answer));
        } else {
            builder.addAction(new Notification.Action.Builder(null, "Recusar", decline).build())
                    .addAction(new Notification.Action.Builder(null, "Atender", answer).build());
        }
        manager.notify(notificationId, builder.build());
    }
    private PendingIntent actionPendingIntent(String key, String title, String action, int requestCode) {
        Intent intent = new Intent(this, NairboCallActionReceiver.class).setAction("com.nairbo.app.CALL_ACTION")
                .putExtra("nairbo_call_key", key).putExtra("nairbo_call_title", title).putExtra("nairbo_call_action", action);
        return PendingIntent.getBroadcast(this, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}