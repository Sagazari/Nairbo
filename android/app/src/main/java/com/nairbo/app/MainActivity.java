package com.nairbo.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.media.AudioDeviceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.graphics.Color;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.firebase.messaging.FirebaseMessaging;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * App da Nairbo. As telas saem de dentro do APK; só os dados (/api) vão pela internet até o servidor.
 */
public class MainActivity extends Activity {
    private static final int PICK_FILES = 1;
    private static final int TAKE_PHOTO = 2;
    private static final int PERMISSION_CAMERA_SHOT = 22;
    private Uri cameraUri;
    private static final String CSP = "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://cdn.simpleicons.org; connect-src 'self' https: wss:; media-src 'self' blob:; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; object-src 'none'";

    private WebView web;
    private Uri server;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingWebPermission;
    private static final int PERMISSION_MEDIA = 20;
    private static final int PERMISSION_NOTIFICATIONS = 21;
    private String pendingCallKey;
    private String pendingCallTitle;
    private String pendingCallAction;
    private boolean fullScreenPermissionPromptShown = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
        FrameLayout root = new FrameLayout(this);
        rootView = root;
        web = new WebView(this);
        root.addView(web);
        // Conteúdo ocupa a tela inteira; o teclado continua podendo redimensionar o WebView.
        root.setFitsSystemWindows(false);
        // Barras do sistema visíveis, na cor do tema (como Discord). O conteúdo fica entre elas,
        // então o WebView não precisa somar safe-area por conta própria.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = i.top; bottom = i.bottom; left = i.left; right = i.right;
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
            }
            v.setPadding(left, top, right, bottom);
            return insets;
        });
        setContentView(root);
        receiveCallIntent(getIntent());
        applySystemBars(0xFF0B0B0B, false);

        if (!BuildConfig.API_URL.startsWith("https://")) {
            web.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='font-family:sans-serif;padding:24px'><h2>Falta o endereço do servidor</h2><p>Defina a variável <b>NAIRBO_API_URL</b> no GitHub (https://...) e gere o APK de novo.</p>", "text/html", "utf-8", null);
            return;
        }
        server = Uri.parse(BuildConfig.API_URL);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return fromApk(request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                syncFcmToken();
                dispatchPendingCall();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isOurs(url)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException ignored) {
                    toast("Nenhum app abre este link.");
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    java.util.ArrayList<String> needed = new java.util.ArrayList<>();
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource) && checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) needed.add(android.Manifest.permission.RECORD_AUDIO);
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource) && checkSelfPermission(android.Manifest.permission.CAMERA) != android.content.pm.PackageManager.PERMISSION_GRANTED) needed.add(android.Manifest.permission.CAMERA);
                    }
                    if (needed.isEmpty()) { request.grant(request.getResources()); return; }
                    if (pendingWebPermission != null) pendingWebPermission.deny();
                    pendingWebPermission = request;
                    requestPermissions(needed.toArray(new String[0]), PERMISSION_MEDIA);
                });
            }

            private View customView;
            private CustomViewCallback customCallback;

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) { callback.onCustomViewHidden(); return; }
                customView = view; customCallback = callback; customViewShown = true; enableImmersiveFullscreen();
                view.setBackgroundColor(Color.BLACK);
                ((FrameLayout) getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(-1, -1));
                web.setVisibility(View.GONE);
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                ((FrameLayout) getWindow().getDecorView()).removeView(customView);
                customView = null; customViewShown = false; web.setVisibility(View.VISIBLE); applySystemBars(barColor, barLight);
                if (customCallback != null) customCallback.onCustomViewHidden();
                customCallback = null;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                boolean multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                boolean onlyImages = params.getAcceptTypes() != null && params.getAcceptTypes().length > 0;
                if (onlyImages) for (String type : params.getAcceptTypes()) onlyImages &= type != null && type.startsWith("image/");
                // Câmera direta (input com capture), seletor de fotos do Android (só imagens) ou seletor de arquivos.
                if (onlyImages && params.isCaptureEnabled()) { takePhoto(); return true; }
                try {
                    Intent pick;
                    if (onlyImages && Build.VERSION.SDK_INT >= 33) {
                        pick = new Intent(MediaStore.ACTION_PICK_IMAGES);
                        if (multiple) pick.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, 4);
                    } else {
                        pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(onlyImages ? "image/*" : "*/*")
                                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
                    }
                    startActivityForResult(pick, PICK_FILES);
                } catch (RuntimeException error) {
                    fileCallback.onReceiveValue(null); fileCallback = null;
                    toast("Não consegui abrir o seletor de arquivos.");
                }
                return true;
            }
        });

        web.setDownloadListener((url, agent, disposition, mime, length) -> {
            if (!isOurs(Uri.parse(url))) return;
            String name = URLUtil.guessFileName(url, disposition, mime);
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                    .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(request);
            toast("Baixando " + name);
        });

        // Ponte com o JavaScript, restrita ao nosso endereço e à página principal (prévias de HTML não alcançam).
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            String origin = server.getScheme() + "://" + server.getEncodedAuthority();
            WebViewCompat.addWebMessageListener(web, "NairboNative", Collections.singleton(origin), (view, message, source, isMainFrame, reply) -> {
                if (!isMainFrame) return;
                try {
                    onMessage(new JSONObject(message.getData()), reply);
                } catch (JSONException ignored) {
                    // mensagem inválida
                }
            });
        }

        if (state == null || web.restoreState(state) == null) web.loadUrl(BuildConfig.API_URL + "/app");
        setupNotificationChannel();
        requestNotificationPermissionIfNeeded();
        } catch (Exception error) {
            showStartupError(error);
        }
    }

    private void showStartupError(Exception error) {
        String detail = error.getClass().getSimpleName() + (error.getMessage() == null ? "" : ": " + error.getMessage());
        TextView message = new TextView(this);
        message.setText("Não foi possível iniciar o app.\\n\\n" + detail + "\\n\\nAtualize o Android System WebView e tente novamente.");
        message.setTextSize(16);
        message.setPadding(40, 60, 40, 40);
        message.setTextColor(Color.WHITE);
        message.setBackgroundColor(Color.rgb(18, 18, 18));
        setContentView(message);
    }

    private void syncFcmToken() {
        try {
        FirebaseMessaging.getInstance().getToken().addOnSuccessListener(token -> {
            if (token == null || token.isEmpty()) return;
            String js = "(function(){let attempts=0;const send=()=>fetch('/api/push/token',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:" + JSONObject.quote(token) + "})}).then(r=>{if(!r.ok && attempts++<24)setTimeout(send,5000)}).catch(()=>{if(attempts++<24)setTimeout(send,5000)});send()})();";
            runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
        });
        } catch (RuntimeException ignored) { /* Firebase indisponível: segue sem push */ }
    }

    private void receiveCallIntent(Intent intent) {
        if (intent == null) return;
        String key = intent.getStringExtra("nairbo_call_key");
        if (key == null || key.isEmpty()) return;
        pendingCallKey = key;
        pendingCallTitle = intent.getStringExtra("nairbo_call_title");
        pendingCallAction = intent.getStringExtra("nairbo_call_action");
    }

    private void dispatchPendingCall() {
        if (web == null || pendingCallKey == null || pendingCallKey.isEmpty()) return;
        String key = JSONObject.quote(pendingCallKey);
        String title = JSONObject.quote(pendingCallTitle == null ? "Chamada" : pendingCallTitle);
        if (pendingCallAction != null) {
            String action = JSONObject.quote(pendingCallAction);
            // O clique pode chegar antes de calls.js terminar de carregar. Aguarda a API da chamada.
            String actionJs = "(function(){var n=0;var t=setInterval(function(){"
                    + "if(window.NairboCalls){clearInterval(t);"
                    + "if(" + action + "==='answer' && window.NairboCalls.answerIncoming){window.NairboCalls.answerIncoming(" + key + "," + title + ");}"
                    + "else if(" + action + "==='decline' && window.NairboCalls.declineIncoming){window.NairboCalls.declineIncoming(" + key + ");}"
                    + "}else if(++n>=40){clearInterval(t);}},150);})();";
            web.evaluateJavascript(actionJs, null);
        } else {
            String js = "(function(){var n=0;var t=setInterval(function(){"
                    + "if(window.NairboCalls){clearInterval(t);window.dispatchEvent(new CustomEvent('nairbo:incoming-call',{detail:{key:"
                    + key + ",title:" + title + "}}));}else if(++n>=40){clearInterval(t);}},150);})();";
            web.evaluateJavascript(js, null);
        }
        pendingCallKey = null;
        pendingCallTitle = null;
        pendingCallAction = null;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        receiveCallIntent(intent);
        dispatchPendingCall();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (Build.VERSION.SDK_INT >= 34 && !fullScreenPermissionPromptShown
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null && !manager.canUseFullScreenIntent()) {
                fullScreenPermissionPromptShown = true;
                new AlertDialog.Builder(this)
                        .setTitle("Ativar chamadas em tela cheia")
                        .setMessage("Permita que a Nairbo abra a tela de chamada quando alguém ligar, mesmo com o celular bloqueado.")
                        .setPositiveButton("Abrir configurações", (dialog, which) -> {
                            try {
                                startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                                        Uri.parse("package:" + getPackageName())));
                            } catch (RuntimeException ignored) {
                                toast("Ative a permissão de tela cheia nas configurações da Nairbo.");
                            }
                        })
                        .setNegativeButton("Agora não", null)
                        .show();
            }
        }
    }

    private void setupNotificationChannel() {
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel("nairbo_general", "Notificações da Nairbo", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Avisos, mensagens e atualizações da Nairbo");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_NOTIFICATIONS);
        }
    }

    private FrameLayout rootView;
    private boolean customViewShown = false;
    private int barColor = 0xFF0B0B0B; private boolean barLight = false;

    /** Pinta status e navegação com a cor do tema do site e escolhe ícones claros ou escuros. */
    private void applySystemBars(int color, boolean lightIcons) {
        barColor = color; barLight = lightIcons;
        try {
            getWindow().setStatusBarColor(color);
            getWindow().setNavigationBarColor(color);
            if (rootView != null) rootView.setBackgroundColor(color);
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) {
                    c.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    c.setSystemBarsAppearance(lightIcons ? m : 0, m);
                }
            } else {
                int f = View.SYSTEM_UI_FLAG_VISIBLE;
                if (lightIcons && Build.VERSION.SDK_INT >= 23) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (lightIcons && Build.VERSION.SDK_INT >= 26) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(f);
            }
        } catch (RuntimeException ignored) { /* janela ainda não pronta */ }
    }

    /** Esconde status e navegação (usado só em vídeo/prévia em tela cheia). */
    private void enableImmersiveFullscreen() {
        try {
            if (getWindow() == null || getWindow().getDecorView() == null) return;
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                getWindow().setDecorFitsSystemWindows(false);
                getWindow().setStatusBarColor(Color.TRANSPARENT);
                getWindow().setNavigationBarColor(Color.TRANSPARENT);
                WindowInsetsController controller = getWindow().getInsetsController();
                if (controller != null) {
                    controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                } else {
                    getWindow().getDecorView().setSystemUiVisibility(
                            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
                }
            } else {
                getWindow().getDecorView().setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                );
            }
        } catch (RuntimeException ignored) {
            // A decoração da janela pode ainda não estar pronta; a próxima retomada tentará novamente.
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && customViewShown && getWindow() != null) getWindow().getDecorView().post(this::enableImmersiveFullscreen);
    }

    private boolean isOurs(Uri url) {
        return "https".equals(url.getScheme()) && server.getEncodedAuthority().equals(url.getEncodedAuthority());
    }

    /** Entrega páginas, estilos, scripts e imagens a partir do APK. O resto segue para a internet. */
    private WebResourceResponse fromApk(WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        if (!"GET".equals(request.getMethod()) || !isOurs(url) || path == null || path.startsWith("/api/") || path.startsWith("/auth/")) return null;
        String file;
        switch (path) {
            case "/":
            case "/entrar": file = "entrar.html"; break;
            case "/app": file = "app.html"; break;
            case "/termos": file = "termos.html"; break;
            case "/privacidade": file = "privacidade.html"; break;
            case "/cookies": file = "cookies.html"; break;
            default: file = path.substring(1);
        }
        if (file.contains("..")) return null;
        String ext = file.substring(file.lastIndexOf('.') + 1);
        String mime;
        switch (ext) {
            case "html": mime = "text/html"; break;
            case "css": mime = "text/css"; break;
            case "js": mime = "text/javascript"; break;
            case "png": mime = "image/png"; break;
            case "svg": mime = "image/svg+xml"; break;
            default: return null;
        }
        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            headers.put("X-Content-Type-Options", "nosniff");
            if ("html".equals(ext)) headers.put("Content-Security-Policy", CSP);
            return new WebResourceResponse(mime, mime.startsWith("image/png") ? null : "utf-8", 200, "OK", headers, getAssets().open(file));
        } catch (IOException e) {
            return null;
        }
    }

    private void onMessage(JSONObject message, JavaScriptReplyProxy reply) throws JSONException {
        switch (message.optString("type")) {
            case "google": signInWithGoogle(message.getString("clientId"), message.getString("nonce"), reply); break;
            case "flushCookies": {
                CookieManager.getInstance().flush();
                try { reply.postMessage(new JSONObject().put("type", "flushCookies").put("ok", true).toString()); }
                catch (JSONException ignored) { /* resposta simples */ }
                break;
            }
            case "callNotification": {
                String key = message.optString("key", "");
                if (!key.isEmpty() && "connected".equals(message.optString("state"))) {
                    NotificationManager manager = getSystemService(NotificationManager.class);
                    if (manager != null) manager.cancel(key.hashCode());
                } else if ("failed".equals(message.optString("state"))) {
                    NotificationManager manager = getSystemService(NotificationManager.class);
                    if (manager != null && !key.isEmpty()) manager.cancel(key.hashCode());
                    toast("Não foi possível conectar à chamada. Tente novamente.");
                }
                break;
            }
            case "call": {
                Intent service = new Intent(this, CallService.class).putExtra("title", message.optString("title", "Chamada"));
                try {
                    if (message.optBoolean("on")) startForegroundService(service); else stopService(service);
                } catch (RuntimeException error) {
                    toast("Não foi possível manter a chamada em segundo plano. Verifique a permissão de microfone.");
                }
                break;
            }
            case "theme": {
                String hex = message.optString("color", "#0b0b0b");
                try { applySystemBars(Color.parseColor(hex), message.optBoolean("light", false)); } catch (IllegalArgumentException ignored) { /* cor inválida */ }
                break;
            }
            case "audio": {
                if (message.optBoolean("end")) {
                    // Deixa o som de saída terminar pelo mesmo caminho de áudio da chamada antes de voltar ao normal.
                    long wait = soundPlaying ? 750 : 0;
                    mainHandler.postDelayed(() -> setSpeaker(null), wait);
                } else {
                    setSpeaker(message.optBoolean("speaker", true));
                }
                break;
            }
            case "sound": playCallSound(message.optString("name")); break;
            case "save": save(message.getString("name"), message.optString("mime", "text/plain"), message.getString("data")); break;
            case "print":
                ((PrintManager) getSystemService(Context.PRINT_SERVICE)).print("Nairbo", web.createPrintDocumentAdapter("Nairbo"), new PrintAttributes.Builder().build());
                break;
            default: break;
        }
    }

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private MediaPlayer soundPlayer;
    private boolean soundPlaying;

    /** Toca o som de entrada ("join") ou saída ("exit") da chamada. Só existe no app; o site não tem esses sons. */
    private void playCallSound(String name) {
        int res = "join".equals(name) ? R.raw.join_call : "exit".equals(name) ? R.raw.exit_call : 0;
        if (res == 0) return;
        try {
            if (soundPlayer != null) { soundPlayer.release(); soundPlayer = null; }
            MediaPlayer player = MediaPlayer.create(this, res, new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
                    ((AudioManager) getSystemService(Context.AUDIO_SERVICE)).generateAudioSessionId());
            if (player == null) return;
            soundPlayer = player;
            soundPlaying = true;
            player.setOnCompletionListener(mp -> { soundPlaying = false; mp.release(); if (soundPlayer == mp) soundPlayer = null; });
            player.setOnErrorListener((mp, what, extra) -> { soundPlaying = false; mp.release(); if (soundPlayer == mp) soundPlayer = null; return true; });
            player.start();
        } catch (RuntimeException ignored) {
            soundPlaying = false; // sem som, a chamada segue normalmente
        }
    }

    /** Viva-voz (true), fone de ouvido do aparelho (false) ou volta ao normal (null) durante uma chamada. */
    private void setSpeaker(Boolean speaker) {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (speaker == null) {
                if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice(); else am.setSpeakerphoneOn(false);
                am.setMode(AudioManager.MODE_NORMAL);
                return;
            }
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            if (Build.VERSION.SDK_INT >= 31) {
                int want = speaker ? AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    if (d.getType() == want) { am.setCommunicationDevice(d); return; }
                }
                am.clearCommunicationDevice();
            } else {
                am.setSpeakerphoneOn(speaker);
            }
        } catch (RuntimeException ignored) {
            // aparelho sem essa rota de áudio
        }
    }

    /** Escolha de conta nativa do Android. O ID token é conferido depois pelo servidor. */
    private void signInWithGoogle(String clientId, String nonce, JavaScriptReplyProxy reply) {
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(this).getCredentialAsync(this, request, new CancellationSignal(), getMainExecutor(),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        Credential credential = response.getCredential();
                        if (credential instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            try {
                                answer(reply, "idToken", GoogleIdTokenCredential.createFrom(((CustomCredential) credential).getData()).getIdToken());
                            } catch (RuntimeException e) {
                                answerError(reply, "error", "O Google devolveu uma conta que o app não conseguiu ler.", e.getClass().getSimpleName(), e.getMessage());
                            }
                        } else {
                            answer(reply, "error", "O Google não devolveu uma conta.");
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        // Mostra o motivo real e o SHA-1 do app: quando o Google recusa o certificado, a escolha de conta fecha sem nenhum aviso.
                        if (e instanceof GetCredentialCancellationException) answerError(reply, "cancelled", "", e.getType(), e.getMessage());
                        else answerError(reply, "error", "Não consegui abrir o login do Google neste aparelho.", e.getType(), e.getMessage());
                    }
                });
    }

    private void answerError(JavaScriptReplyProxy reply, String key, String text, String type, String detail) {
        try {
            JSONObject out = new JSONObject().put("type", "google").put("package", getPackageName()).put("sha1", signingSha1())
                    .put("errorType", type == null ? "" : type).put("detail", detail == null ? "" : detail);
            out.put(key, "cancelled".equals(key) ? (Object) Boolean.TRUE : (Object) text);
            reply.postMessage(out.toString());
        } catch (JSONException ignored) {
            // não acontece com texto
        }
    }

    /** SHA-1 do certificado que assinou este app, o mesmo que o Google Cloud precisa conhecer. */
    private String signingSha1() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
            Signature[] signers = info.signingInfo.getApkContentsSigners();
            byte[] digest = MessageDigest.getInstance("SHA-1").digest(signers[0].toByteArray());
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < digest.length; i++) hex.append(i == 0 ? "" : ":").append(String.format("%02X", digest[i]));
            return hex.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private void answer(JavaScriptReplyProxy reply, String key, Object value) {
        try {
            reply.postMessage(new JSONObject().put("type", "google").put(key, value).toString());
        } catch (JSONException ignored) {
            // não acontece com texto e booleano
        }
    }

    private void save(String name, String mime, String base64) {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, name.replaceAll("[\\\\/:*?\"<>|]", "_"));
        values.put(MediaStore.Downloads.MIME_TYPE, mime);
        try {
            Uri target = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (target == null) throw new IOException();
            try (OutputStream out = getContentResolver().openOutputStream(target)) {
                out.write(Base64.decode(base64, Base64.DEFAULT));
            }
            toast("Salvo em Downloads.");
        } catch (IOException | IllegalArgumentException e) {
            toast("Não consegui salvar o arquivo.");
        }
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_CAMERA_SHOT) {
            if (grantResults.length > 0 && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) launchCamera();
            else { cancelFileChooser(); toast("Permita a câmera para tirar fotos."); }
            return;
        }
        if (requestCode == PERMISSION_MEDIA && pendingWebPermission != null) {
            boolean allGranted = grantResults.length > 0;
            for (int result : grantResults) allGranted &= result == android.content.pm.PackageManager.PERMISSION_GRANTED;
            if (allGranted) pendingWebPermission.grant(pendingWebPermission.getResources());
            else {
                pendingWebPermission.deny();
                boolean blocked = false;
                for (String perm : permissions) blocked |= !shouldShowRequestPermissionRationale(perm);
                if (blocked) {
                    toast("Permita o microfone/câmera em Configurações > Apps > Nairbo > Permissões.");
                    try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (RuntimeException ignored) { /* sem tela de ajustes */ }
                }
            }
            pendingWebPermission = null;
        }
    }

    private void cancelFileChooser() {
        if (fileCallback != null) { fileCallback.onReceiveValue(null); fileCallback = null; }
    }

    /** Tira uma foto com o app de câmera do aparelho e entrega o arquivo ao site. */
    private void takePhoto() {
        if (checkSelfPermission(android.Manifest.permission.CAMERA) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.CAMERA}, PERMISSION_CAMERA_SHOT);
            return;
        }
        launchCamera();
    }

    private void launchCamera() {
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, "foto_" + System.currentTimeMillis() + ".jpg");
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + "Nairbo");
            cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (cameraUri == null) throw new IllegalStateException("sem destino para a foto");
            startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri), TAKE_PHOTO);
        } catch (RuntimeException error) {
            cancelFileChooser();
            toast("Não consegui abrir a câmera.");
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == TAKE_PHOTO) {
            Uri photo = cameraUri; cameraUri = null;
            if (fileCallback == null) return;
            if (result == RESULT_OK && photo != null) fileCallback.onReceiveValue(new Uri[]{photo});
            else {
                if (photo != null) { try { getContentResolver().delete(photo, null, null); } catch (RuntimeException ignored) { /* ok */ } }
                fileCallback.onReceiveValue(null);
            }
            fileCallback = null;
            return;
        }
        if (code != PICK_FILES || fileCallback == null) return;
        Uri[] files = null;
        if (result == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                files = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < files.length; i++) files[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) {
                files = new Uri[]{data.getData()};
            }
        }
        fileCallback.onReceiveValue(files);
        fileCallback = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        // Não pare o serviço de chamada ao destruir a Activity: a chamada pode continuar em segundo plano.
        if (soundPlayer != null) { try { soundPlayer.release(); } catch (RuntimeException ignored) { /* ok */ } soundPlayer = null; }
        super.onDestroy();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
