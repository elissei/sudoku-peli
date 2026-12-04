package fi.elissei.sudoku;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    @Override public void onCreate(Bundle state) {
        final boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        setTheme(night ? android.R.style.Theme_Material_NoActionBar : android.R.style.Theme_Material_Light_NoActionBar);
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor(night ? "#171819" : "#f4f5fa"));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            } else if (getWindow().getDecorView().getSystemUiVisibility() != 0 && Build.VERSION.SDK_INT >= 26) {
                v.setPadding(0,0,0,0);
            }
            return insets;
        });
        getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30 && Build.VERSION.SDK_INT < 35) getWindow().setDecorFitsSystemWindows(false);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return !local(r.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!local(u) || !"GET".equals(request.getMethod())) return missing();
                final String path = u.getPath();
                final String file, mime;
                if (path == null) return missing();
                switch(path) {
                    case "/sudoku/index.html": file="index.html";mime="text/html";break;
                    case "/sudoku/style.css": file="style.css";mime="text/css";break;
                    case "/sudoku/app.js": file="app.js";mime="text/javascript";break;
                    case "/sudoku/game.js": file="game.js";mime="text/javascript";break;
                    case "/sudoku/stats.js": file="stats.js";mime="text/javascript";break;
                    default: return missing();
                }
                try {
                    InputStream stream = getAssets().open("sudoku/" + file);
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",
                        Collections.singletonMap("Content-Security-Policy",
                          "default-src 'self'; object-src 'none'; connect-src 'none'; frame-src 'none'; base-uri 'none'"),stream);
                } catch (IOException e) { return missing(); }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        root.post(() -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.view.WindowInsetsController controller = root.getWindowInsetsController();
                if (controller != null) {
                    int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                             | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    controller.setSystemBarsAppearance(night ? 0 : mask, mask);
                }
            }
        });
        web.loadUrl("https://" + HOST + "/sudoku/index.html");
    }
    private static boolean local(Uri u) {return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) &&
        (u.getPort() == -1 || u.getPort() == 443) && u.getUserInfo() == null;}
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),
            new ByteArrayInputStream("Not found".getBytes(StandardCharsets.UTF_8)));
    }
    @Override public void onDestroy() {if(web!=null){if(web.getParent() instanceof FrameLayout)((FrameLayout)web.getParent()).removeView(web);web.destroy();}super.onDestroy();}
}
