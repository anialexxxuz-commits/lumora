package app.nuo.social;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.OutputStream;
import java.util.HashSet;
import java.util.Arrays;
import org.json.JSONObject;

/** A user-selected document target, never a general file system bridge. */
final class NuoFiles {
    static final int CREATE_DOCUMENT = 75;
    private static final int MAX_BYTES = 10 * 1024 * 1024;
    private final Activity activity;
    private byte[] pending;

    NuoFiles(Activity activity) { this.activity = activity; }

    void install(WebView web) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(web, "NuoFiles",
            new HashSet<>(Arrays.asList("https://lumora-dnx15.vercel.app", "https://lumora-gray-seven.vercel.app")),
            (view, message, origin, main, reply) -> {
                if (!main || pending != null || activity.isFinishing()) return;
                try {
                    String raw = message.getData();
                    if (raw == null || raw.length() > 14000000) return;
                    JSONObject object = new JSONObject(raw);
                    String name = object.getString("name");
                    if (!name.matches("(?i)[\\p{L}\\p{N} ._()\\-]{1,120}\\.(pdf|txt|csv|docx|xlsx|pptx|zip|mp3|mp4|webm|ogg|jpeg|jpg|png|webp)")) return;
                    byte[] input = Base64.decode(object.getString("data"), Base64.DEFAULT);
                    if (input.length < 1 || input.length > MAX_BYTES) return;
                    Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    create.addCategory(Intent.CATEGORY_OPENABLE);
                    create.setType("application/octet-stream");
                    create.putExtra(Intent.EXTRA_TITLE, name);
                    pending = input;
                    activity.startActivityForResult(create, CREATE_DOCUMENT);
                } catch (Exception e) {
                    pending = null;
                    notifyUser("Не удалось открыть выбор папки");
                }
            });
    }

    void finish(int resultCode, Intent result) {
        byte[] bytes = pending;
        pending = null;
        if (resultCode != Activity.RESULT_OK || result == null) return;
        Uri target = result.getData();
        if (bytes == null || target == null || !"content".equals(target.getScheme())) {
            notifyUser("Выберите файл повторно");
            return;
        }
        new Thread(() -> {
            try (OutputStream out = activity.getContentResolver().openOutputStream(target, "wt")) {
                if (out == null) throw new java.io.IOException();
                out.write(bytes);
                out.flush();
            } catch (Exception e) {
                notifyUser("Не удалось сохранить файл");
                return;
            }
            notifyUser("Файл сохранён");
        }, "nuo-doc").start();
    }

    private void notifyUser(String text) {
        activity.runOnUiThread(() -> {
            if (!activity.isDestroyed()) Toast.makeText(activity, text, Toast.LENGTH_SHORT).show();
        });
    }
}
