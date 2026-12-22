package com.nairbo.app;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class NairboCallActionReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String key = intent.getStringExtra("nairbo_call_key");
        String action = intent.getStringExtra("nairbo_call_action");
        if (key == null || action == null) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null && "decline".equals(action)) manager.cancel(key.hashCode());
        Intent open = new Intent(context, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra("nairbo_call_key", key)
                .putExtra("nairbo_call_title", intent.getStringExtra("nairbo_call_title"))
                .putExtra("nairbo_call_action", action);
        context.startActivity(open);
    }
}