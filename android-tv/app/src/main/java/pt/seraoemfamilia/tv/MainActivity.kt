package pt.seraoemfamilia.tv

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var lastBackPressMs = 0L

    companion object {
        private const val GAME_URL = "https://joaocarlinhosfm.github.io/Partygame_PT/index.html"
    }

    override fun attachBaseContext(newBase: Context) {
        val config = Configuration(newBase.resources.configuration)
        config.fontScale = 1.0f
        super.attachBaseContext(newBase.createConfigurationContext(config))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Impede a TV de entrar em modo de pausa a meio do jogo
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.decorView.setBackgroundColor(Color.parseColor("#0d1326"))

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0d1326"))
            isFocusable = true
            isFocusableInTouchMode = true
            overScrollMode = View.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                userAgentString = "$userAgentString SeraoTV-APK"
            }

            setInitialScale(0)
            addJavascriptInterface(TtsBridge(), "AndroidTTS")
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String?) {
                    super.onPageFinished(view, url)
                    // Garante viewport lógico de 1280px mesmo se a página vier de cache
                    view.evaluateJavascript(
                        """
                        (function() {
                          var vp = document.querySelector('meta[name="viewport"]');
                          if (!vp) {
                            vp = document.createElement('meta');
                            vp.name = 'viewport';
                            document.head.appendChild(vp);
                          }
                          vp.setAttribute('content', 'width=1280, user-scalable=no');
                        })();
                        """.trimIndent(),
                        null
                    )
                }

                override fun onReceivedError(
                    view: WebView,
                    request: WebResourceRequest,
                    error: WebResourceError
                ) {
                    if (request.isForMainFrame) {
                        val retryHtml = """
                            <!DOCTYPE html>
                            <html lang="pt-PT">
                            <head>
                              <meta charset="utf-8">
                              <style>
                                body { margin:0; height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#0d1326; color:#f8fafc; font-family:sans-serif; text-align:center; gap:16px; }
                                h1 { margin:0; font-size:32px; }
                                p { margin:0; color:#cbd5e1; font-size:18px; }
                                button { margin-top:8px; padding:14px 28px; font-size:18px; font-weight:700; border:0; border-radius:12px; background:#ff4d6d; color:#fff; cursor:pointer; }
                                button:focus { outline:4px solid #facc15; outline-offset:4px; }
                              </style>
                            </head>
                            <body>
                              <h1>Sem ligação à internet</h1>
                              <p>Verifica a rede da TV e tenta novamente.</p>
                              <button autofocus onclick="location.href='$GAME_URL'">Tentar novamente</button>
                            </body>
                            </html>
                        """.trimIndent()
                        view.loadDataWithBaseURL(null, retryHtml, "text/html", "UTF-8", null)
                    }
                }
            }
        }

        setContentView(webView)
        ativarEcraInteiro()
        iniciarTTS()
        webView.requestFocus()
        webView.loadUrl(GAME_URL)
    }

    private fun iniciarTTS() {
        tts = TextToSpeech(this) { status ->
            if (status != TextToSpeech.SUCCESS) {
                ttsReady = false
                return@TextToSpeech
            }
            val ptPt = Locale("pt", "PT")
            val res = tts?.setLanguage(ptPt)
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.setLanguage(Locale("pt"))
            }
            tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {
                    emitirEventoTts(utteranceId, "start")
                }

                override fun onDone(utteranceId: String?) {
                    emitirEventoTts(utteranceId, "end")
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    emitirEventoTts(utteranceId, "error")
                }

                override fun onError(utteranceId: String?, errorCode: Int) {
                    emitirEventoTts(utteranceId, "error")
                }
            })
            ttsReady = true
            runOnUiThread {
                webView.evaluateJavascript("window.__onAndroidTtsReady && window.__onAndroidTtsReady();", null)
            }
        }
    }

    private fun emitirEventoTts(utteranceId: String?, tipo: String) {
        val seq = utteranceId?.toIntOrNull() ?: return
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__onAndroidTtsEvent && window.__onAndroidTtsEvent($seq, '$tipo');",
                null
            )
        }
    }

    inner class TtsBridge {
        @JavascriptInterface
        fun isAvailable(): Boolean = ttsReady && tts != null

        @JavascriptInterface
        fun getVoices(): String {
            val engine = tts ?: return "[]"
            if (!ttsReady) return "[]"
            val arr = JSONArray()
            try {
                val vozes = engine.voices ?: emptySet()
                for (v in vozes) {
                    val lang = v.locale?.toLanguageTag() ?: ""
                    if (lang.lowercase(Locale.ROOT).startsWith("pt")) {
                        arr.put(
                            JSONObject().apply {
                                put("name", v.name)
                                put("voiceURI", v.name)
                                put("lang", lang)
                            }
                        )
                    }
                }
            } catch (_: Exception) {
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun speak(texto: String, rate: Float, pitch: Float, voiceName: String, seq: Int) {
            val engine = tts ?: return
            if (!ttsReady) {
                emitirEventoTts(seq.toString(), "error")
                return
            }
            runOnUiThread {
                try {
                    engine.setSpeechRate(rate.coerceIn(0.6f, 1.5f))
                    engine.setPitch(pitch.coerceIn(0.6f, 1.5f))
                    if (voiceName.isNotBlank()) {
                        val escolhida = engine.voices?.firstOrNull { it.name == voiceName }
                        if (escolhida != null) engine.voice = escolhida
                    }
                    engine.speak(texto, TextToSpeech.QUEUE_FLUSH, null, seq.toString())
                } catch (_: Exception) {
                    emitirEventoTts(seq.toString(), "error")
                }
            }
        }

        @JavascriptInterface
        fun stop() {
            runOnUiThread {
                try {
                    tts?.stop()
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun ativarEcraInteiro() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                )
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) ativarEcraInteiro()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            val now = System.currentTimeMillis()
            if (now - lastBackPressMs < 1800L) {
                finish()
                return true
            }
            lastBackPressMs = now
            // Encaminha Escape para o jogo (fecha modais / pausa a partida)
            webView.evaluateJavascript(
                "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));",
                null
            )
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onPause() {
        try { tts?.stop() } catch (_: Exception) {}
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {}
        tts = null
        webView.destroy()
        super.onDestroy()
    }
}
