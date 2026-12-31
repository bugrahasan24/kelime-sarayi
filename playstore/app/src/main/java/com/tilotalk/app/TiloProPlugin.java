package com.tilotalk.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.core.content.FileProvider;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.ProductDetails.PricingPhase;
import com.android.billingclient.api.ProductDetails.SubscriptionOfferDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Arrays;
import java.util.List;

/**
 * Sayfanın konuştuğu köprü: Google Play aboneliği, titreşim ve paylaşma. iPhone'daki TiloProPlugin.swift ile aynı cevabı verir:
 * durum, al, geriYukle → { on, id, cur, pl: { ay: { n, tr }, … } }
 *
 * Play Console'da tek abonelik vardır (tilotalk.pro) ve dört temel planı: ay, uc, alti, yil.
 * Tek abonelik olduğu için kimse iki planı birden alamaz ve ücretsiz hafta kişi başına bir kez kullanılır.
 */
@CapacitorPlugin(name = "TiloPro")
public class TiloProPlugin extends Plugin {

    static final String URUN = "tilotalk.pro";
    static final List<String> PLANLAR = Arrays.asList("ay", "uc", "alti", "yil");

    private interface Is { void yap(BillingResult r); }

    private BillingClient play;
    private ProductDetails urun;
    private PluginCall bekleyen; // satın alma penceresi açıkken sayfanın cevabını bekleyen çağrı
    private String bekleyenPlan = "";

    @Override
    public void load() {
        play = BillingClient.newBuilder(getContext())
            .setListener(this::satinAlindi)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    @Override
    protected void handleOnDestroy() {
        play.endConnection();
    }

    /** Play'de iptal edip ya da yenileyip geri dönen kişi için: durum yeniden sorulur, sayfa kendiliğinden güncellenir. */
    @Override
    protected void handleOnResume() {
        if (play.isReady() && bekleyen == null) cevap(c -> notifyListeners("degisti", c), null);
    }

    private void bagla(Is sonra) {
        if (play.isReady()) {
            sonra.yap(BillingResult.newBuilder().setResponseCode(BillingResponseCode.OK).build());
            return;
        }
        play.startConnection(new BillingClientStateListener() {
            private boolean bitti; // kopup yeniden bağlanınca ikinci kez çalışmasın

            @Override
            public void onBillingSetupFinished(@NonNull BillingResult r) {
                if (bitti) return;
                bitti = true;
                sonra.yap(r);
            }

            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    private static boolean tamam(BillingResult r) { return r.getResponseCode() == BillingResponseCode.OK; }

    /** Sürekli yenilenen fiyat son aşamadır; ücretsiz hafta varsa ondan önce gelir. */
    private static PricingPhase sonFiyat(SubscriptionOfferDetails t) {
        List<PricingPhase> p = t.getPricingPhases().getPricingPhaseList();
        return p.get(p.size() - 1);
    }

    /** Uygulama "ilk 7 gün ücretsiz" der; yalnızca tam olarak bu teklif ücretsiz deneme sayılır. */
    private static boolean haftalik(SubscriptionOfferDetails t) {
        List<PricingPhase> p = t.getPricingPhases().getPricingPhaseList();
        String s = p.get(0).getBillingPeriod();
        return p.size() == 2 && p.get(0).getPriceAmountMicros() == 0 && p.get(0).getBillingCycleCount() == 1 && ("P1W".equals(s) || "P7D".equals(s));
    }

    /** Bu kişiye açık en iyi teklif. Play, hakkı olmayana deneme teklifini hiç göndermez. */
    private SubscriptionOfferDetails teklif(String plan) {
        if (urun == null || urun.getSubscriptionOfferDetails() == null) return null;
        SubscriptionOfferDetails duz = null;
        for (SubscriptionOfferDetails t : urun.getSubscriptionOfferDetails()) {
            if (!plan.equals(t.getBasePlanId())) continue;
            if (haftalik(t)) return t;
            if (t.getOfferId() == null) duz = t;
        }
        return duz;
    }

    private interface Hazir { void ver(JSObject c); }

    private void cevap(Hazir ver, PluginCall c) {
        bagla(r -> {
            if (!tamam(r)) { if (c != null) c.reject("magaza " + r.getResponseCode()); return; }
            QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder().setProductList(
                Arrays.asList(QueryProductDetailsParams.Product.newBuilder().setProductId(URUN).setProductType(ProductType.SUBS).build())
            ).build();
            play.queryProductDetailsAsync(p, (r2, l) -> {
                if (tamam(r2) && !l.getProductDetailsList().isEmpty()) urun = l.getProductDetailsList().get(0);
                alinanlar(ver, c);
            });
        });
    }

    private void alinanlar(Hazir ver, PluginCall c) {
        QueryPurchasesParams p = QueryPurchasesParams.newBuilder().setProductType(ProductType.SUBS).build();
        play.queryPurchasesAsync(p, (r, l) -> {
            // Cevap alınamadıysa "abonelik yok" denmez: sayfa son bildiğini korur.
            if (!tamam(r)) { if (c != null) c.reject("magaza " + r.getResponseCode()); return; }
            boolean acik = false;
            for (Purchase a : l) if (a.getProducts().contains(URUN) && a.getPurchaseState() == Purchase.PurchaseState.PURCHASED) { acik = true; onayla(a); }
            ver.ver(paket(acik));
        });
    }

    private JSObject paket(boolean acik) {
        JSObject planlar = new JSObject();
        String para = "TRY";
        for (String ad : PLANLAR) {
            SubscriptionOfferDetails t = teklif(ad);
            if (t == null) continue;
            PricingPhase f = sonFiyat(t);
            para = f.getPriceCurrencyCode();
            JSObject x = new JSObject();
            x.put("n", f.getPriceAmountMicros() / 1e6);
            x.put("tr", haftalik(t) ? 1 : 0);
            planlar.put(ad, x);
        }
        JSObject o = new JSObject();
        o.put("on", acik ? 1 : 0);
        o.put("id", acik ? kayit().getString("plan", "") : "");
        o.put("cur", para);
        o.put("pl", planlar);
        return o;
    }

    private SharedPreferences kayit() { return getContext().getSharedPreferences("tilopro", Context.MODE_PRIVATE); }

    /** Üç gün içinde onaylanmayan satın almayı Google geri öder; her açılışta yeniden denenir. */
    private void onayla(Purchase a) {
        if (a.isAcknowledged()) return;
        play.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(a.getPurchaseToken()).build(), r -> {});
    }

    @PluginMethod
    public void durum(PluginCall c) { cevap(c::resolve, c); }

    @PluginMethod
    public void geriYukle(PluginCall c) { cevap(c::resolve, c); }

    @PluginMethod
    public void al(PluginCall c) {
        String plan = c.getString("id", "");
        if (bekleyen != null) { c.reject("suruyor"); return; }
        // Deneme hakkı ve fiyat değişmiş olabilir: pencere açılmadan önce yeniden sorulur.
        cevap(x -> {
            SubscriptionOfferDetails t = teklif(plan);
            Activity a = getActivity();
            if (x.getInteger("on", 0) == 1) { x.put("r", "ok"); c.resolve(x); return; }
            if (t == null || a == null) { c.reject("urun yok"); return; }
            BillingFlowParams p = BillingFlowParams.newBuilder().setProductDetailsParamsList(
                Arrays.asList(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(urun).setOfferToken(t.getOfferToken()).build())
            ).build();
            a.runOnUiThread(() -> {
                bekleyen = c;
                bekleyenPlan = plan;
                BillingResult r = play.launchBillingFlow(a, p);
                if (!tamam(r)) bitir(r);
            });
        }, c);
    }

    private void bitir(BillingResult r) {
        PluginCall c = bekleyen;
        bekleyen = null;
        if (c == null) return;
        if (r.getResponseCode() == BillingResponseCode.USER_CANCELED) { JSObject o = new JSObject(); o.put("r", "iptal"); c.resolve(o); }
        else c.reject("magaza " + r.getResponseCode());
    }

    /** Pencere kapanınca, bekleyen ödeme onaylanınca ya da başka yerden alınınca Google burayı çağırır. */
    private void satinAlindi(BillingResult r, List<Purchase> l) {
        int k = r.getResponseCode();
        if (k != BillingResponseCode.OK && k != BillingResponseCode.ITEM_ALREADY_OWNED) { bitir(r); return; }
        PluginCall c = bekleyen;
        bekleyen = null;
        boolean askida = false;
        if (l != null) for (Purchase a : l) {
            if (a.getPurchaseState() == Purchase.PurchaseState.PENDING) askida = true;
            else if (a.getPurchaseState() == Purchase.PurchaseState.PURCHASED && c != null) kayit().edit().putString("plan", bekleyenPlan).apply();
        }
        if (askida) { if (c != null) { JSObject o = new JSObject(); o.put("r", "bekliyor"); c.resolve(o); } return; }
        alinanlar(o -> { if (c == null) notifyListeners("degisti", o); else { o.put("r", "ok"); c.resolve(o); } }, c);
    }

    @PluginMethod
    public void yonet(PluginCall c) {
        getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/account/subscriptions?sku=" + URUN + "&package=" + getContext().getPackageName())));
        c.resolve();
    }

    /** Ana ekran widget'ı şimdilik yalnızca iPhone'da var. */
    @PluginMethod
    public void widget(PluginCall c) { c.resolve(); }

    @PluginMethod
    public void titre(PluginCall c) {
        Vibrator v = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        int ms = Math.max(1, Math.min(200, c.getInt("ms", 12)));
        if (v != null && v.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(ms);
        }
        c.resolve();
    }

    /** Sayfanın arkasındaki zemin: koyu ekranda koyu, açık ekranda krem. */
    @PluginMethod
    public void tema(PluginCall c) {
        int renk = Color.parseColor(c.getInt("g", 0) > 0 ? "#16131A" : "#FAF6F1");
        getActivity().runOnUiThread(() -> { getBridge().getWebView().setBackgroundColor(renk); getActivity().getWindow().getDecorView().setBackgroundColor(renk); c.resolve(); });
    }

    /** Telefonun paylaşma penceresi. Android'in sayfa görüntüleyicisinde navigator.share yoktur; sayfa bunu onun yerine koyar. */
    @PluginMethod
    public void paylas(PluginCall c) {
        Intent i = new Intent(Intent.ACTION_SEND);
        String yazi = c.getString("text", ""), veri = c.getString("b64", "");
        if (!yazi.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, yazi);
        try {
            if (veri.isEmpty()) i.setType("text/plain");
            else {
                File d = new File(getContext().getCacheDir(), "paylas");
                if (!d.isDirectory() && !d.mkdirs()) throw new java.io.IOException("klasör");
                File f = new File(d, "image/png".equals(c.getString("tip")) ? "tilotalk.png" : "tilotalk.jpg");
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(veri, Base64.DEFAULT)); }
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                i.setType(f.getName().endsWith("png") ? "image/png" : "image/jpeg");
                i.putExtra(Intent.EXTRA_STREAM, u);
                i.setClipData(ClipData.newRawUri("", u));
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            getActivity().startActivity(Intent.createChooser(i, null));
            c.resolve();
        } catch (Exception e) { c.reject(String.valueOf(e.getMessage())); }
    }
}
