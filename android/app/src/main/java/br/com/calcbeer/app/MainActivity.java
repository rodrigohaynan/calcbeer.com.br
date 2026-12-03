package br.com.calcbeer.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

/**
 * Calc Beer para Android.
 * Abre o site oficial (sempre atualizado) e, sem internet, usa a cópia do site
 * que vai dentro do APK.
 */
public class MainActivity extends Activity {

    private static final String SITE_HOST = "calcbeer.com.br";
    private static final String SITE_URL = "https://" + SITE_HOST + "/";
    private static final String ASSETS_HOST = "appassets.androidplatform.net";
    private static final String OFFLINE_URL = "https://" + ASSETS_HOST + "/assets/www/index.html";

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private boolean usingOfflineCopy = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // O site usa isso para não mostrar o aviso de "baixar o app" dentro do app.
        s.setUserAgentString(s.getUserAgentString() + " CalcBeerApp/" + BuildConfigInfo.versionName(this));

        webView.addJavascriptInterface(new Bridge(), "CalcBeerAndroid");
        webView.setWebViewClient(new Client());

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(SITE_URL);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private void loadOfflineCopy() {
        if (usingOfflineCopy) return;
        usingOfflineCopy = true;
        webView.loadUrl(OFFLINE_URL);
    }

    private boolean isOwnHost(Uri uri) {
        String host = uri.getHost();
        return host != null && (host.equals(SITE_HOST) || host.equals("www." + SITE_HOST) || host.equals(ASSETS_HOST));
    }

    private void openExternally(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // Nenhum app para abrir o link.
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return assetLoader.shouldInterceptRequest(request.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri.getScheme();
            if (("https".equals(scheme) || "http".equals(scheme)) && isOwnHost(uri)) {
                return false;
            }
            // Instagram, WhatsApp e outros sites abrem fora do app.
            openExternally(uri);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && SITE_HOST.equals(request.getUrl().getHost())) {
                loadOfflineCopy();
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame() && SITE_HOST.equals(request.getUrl().getHost())
                    && response.getStatusCode() >= 500) {
                loadOfflineCopy();
            }
        }
    }

    /** Funções que o site pode chamar dentro do app. */
    private class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            Intent chooser = Intent.createChooser(send, getString(R.string.share_title));
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(chooser);
        }
    }

    /** Lê o versionName sem depender do BuildConfig (desligado por padrão no AGP 8). */
    private static final class BuildConfigInfo {
        static String versionName(Activity a) {
            try {
                return a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "2";
            }
        }
    }
}
