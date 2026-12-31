package com.tilotalk.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

/** Uygulamanın tek ekranı: içinde aynı TiloTalk sayfası çalışır, TiloPro köprüsü eklenir. */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(TiloProPlugin.class);
        super.onCreate(savedInstanceState);
        // Geri tuşu önce sayfaya gider (dersi, pencereyi o kapatır); gidecek yer kalmayınca uygulama arka plana geçer.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge() == null ? null : getBridge().getWebView();
                if (w != null && w.canGoBack()) w.goBack();
                else moveTaskToBack(true);
            }
        });
    }
}
