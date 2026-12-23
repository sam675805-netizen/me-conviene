package mx.meconviene.pruebawalmart;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Prueba mínima: abre walmart.com.mx dentro de un WebView de Android y dice en pantalla qué pasó.
 * No guarda nada, no pide nada más que internet y no usa ninguna cuenta.
 */
public class MainActivity extends Activity {

    private static final String URL = "https://www.walmart.com.mx/search?q=leche";
    private static final Pattern ID_PRODUCTO = Pattern.compile("/ip/[^/]+/([A-Z0-9]{10,16})");

    private TextView estado;
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);

        estado = new TextView(this);
        estado.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        estado.setPadding(18, 14, 18, 10);
        estado.setBackgroundColor(Color.parseColor("#10261C"));
        estado.setTextColor(Color.WHITE);
        estado.setText("Abriendo Walmart en el WebView…");
        raiz.addView(estado, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        Button abrirFuera = new Button(this);
        abrirFuera.setText("Abrir en el navegador del sistema");
        abrirFuera.setAllCaps(false);
        abrirFuera.setOnClickListener(new android.view.View.OnClickListener() {
            @Override
            public void onClick(android.view.View v) {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(URL));
                startActivity(i);
            }
        });
        raiz.addView(abrirFuera, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        web = new WebView(this);
        WebSettings cfg = web.getSettings();
        cfg.setJavaScriptEnabled(true);
        cfg.setDomStorageEnabled(true);
        cfg.setUserAgentString(WebSettings.getDefaultUserAgent(this));
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                revisar("carga terminada");
                new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        revisar("revisión a los 8 s");
                    }
                }, 8000);
            }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        raiz.addView(web, lp);

        setContentView(raiz);
        web.loadUrl(URL);
    }

    private void revisar(final String cuando) {
        final String js = "(function(){try{return JSON.stringify({t:document.title,u:location.href," +
                "n:document.querySelectorAll('[data-item-id]').length});}catch(e){return JSON.stringify({t:'',u:location.href,n:0});}})()";
        web.evaluateJavascript(js, new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String valor) {
                pintar(valor, cuando);
            }
        });
    }

    private void pintar(String crudo, String cuando) {
        String titulo = "", url = "", articulos = "0";
        try {
            String limpio = crudo;
            if (limpio.startsWith("\"")) {
                limpio = limpio.substring(1, limpio.length() - 1).replace("\\\"", "\"").replace("\\\\", "\\");
            }
            org.json.JSONObject o = new org.json.JSONObject(limpio);
            titulo = o.optString("t", "");
            url = o.optString("u", "");
            articulos = String.valueOf(o.optInt("n", 0));
        } catch (Exception e) {
            url = "(no se pudo leer la página)";
        }

        Matcher m = ID_PRODUCTO.matcher(url);
        String id = m.find() ? m.group(1) : "no";
        boolean reto = titulo.toLowerCase().contains("verifica tu identidad") || url.contains("/blocked");
        int n = 0;
        try { n = Integer.parseInt(articulos); } catch (Exception ignored) { }

        String veredicto;
        if (reto) {
            veredicto = "SALIÓ EL RETO DE VERIFICACIÓN";
        } else if (n > 0) {
            veredicto = "CARGÓ LA BÚSQUEDA: " + n + " artículos";
        } else if (!url.isEmpty() && !url.equals("about:blank")) {
            veredicto = "CARGÓ PERO SIN ARTÍCULOS";
        } else {
            veredicto = "NO CARGÓ";
        }

        String texto = veredicto + "\n"
                + "Título: " + (titulo.isEmpty() ? "(vacío)" : titulo) + "\n"
                + "URL: " + (url.isEmpty() ? "(vacía)" : url) + "\n"
                + "Id de producto en la URL: " + id + "\n"
                + "El WebView no lleva sesión: Walmart te ve como desconocido.\n"
                + "(" + cuando + ")";
        estado.setText(texto);
        estado.setTextIsSelectable(true);
        estado.setGravity(Gravity.START);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
