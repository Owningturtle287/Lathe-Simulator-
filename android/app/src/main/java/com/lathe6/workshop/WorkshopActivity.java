package com.lathe6.workshop;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.IOException;
import java.io.OutputStream;
import java.util.Objects;

public final class WorkshopActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PREFIX = "/assets/";
    private static final int SAVE_STL = 60;
    private byte[] pending;
    private WebView view;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff1b201f);
        frame.setOnApplyWindowInsetsListener((child, insets) -> {
            child.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(frame);
        view = new WebView(this);
        frame.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setMediaPlaybackRequiresUserGesture(true);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler(PREFIX, new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        view.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView webView, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView webView, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return !Objects.equals(uri.getHost(), HOST) || !Objects.equals(uri.getScheme(), "https")
                        || uri.getPath() == null || !uri.getPath().startsWith(PREFIX);
            }
        });
        view.addJavascriptInterface(new FileBridge(), "LatheFiles");
        view.loadUrl("https://" + HOST + PREFIX + "index.html");
    }

    private final class FileBridge {
        @JavascriptInterface
        public void saveStl(String name, String encoded) {
            if (name == null || !name.matches("[A-Za-z0-9._-]{1,52}\\.stl") || encoded == null || encoded.length() > 28_000_000) return;
            final byte[] data;
            try {
                data = Base64.decode(encoded, Base64.NO_WRAP);
            } catch (IllegalArgumentException error) {
                return;
            }
            runOnUiThread(() -> {
                pending = data;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/octet-stream");
                intent.putExtra(Intent.EXTRA_TITLE, name);
                startActivityForResult(intent, SAVE_STL);
            });
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != SAVE_STL) return;
        byte[] file = pending;
        pending = null;
        if (file == null || result != RESULT_OK || data == null || data.getData() == null) return;
        try (OutputStream output = getContentResolver().openOutputStream(data.getData(), "w")) {
            if (output == null) throw new IOException("No destination stream");
            output.write(file);
        } catch (IOException error) {
            Toast.makeText(this, "Could not save the STL file.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        view.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (view != null) view.onResume();
    }
}
