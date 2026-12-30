package com.yunus.nextflix

import android.annotation.SuppressLint
import android.app.UiModeManager
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Message
import android.view.KeyEvent
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var fullscreenContainer: FrameLayout

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    // TVs report a 540dp smallest width, so screen size alone would mistake them for phones
    private val isTv: Boolean by lazy {
        val uiMode = getSystemService(UI_MODE_SERVICE) as? UiModeManager
        uiMode?.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION ||
            packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
    }

    companion object {
        private const val APP_URL = "https://next-flix-omega.vercel.app"
        private const val APP_HOST = "next-flix-omega.vercel.app"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        // Keep light icons on dark status/navigation bars and reserve inset space
        // so Android's notification/status bar never overlaps the NextFlix header.
        val insetsController = WindowCompat.getInsetsController(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = false
        insetsController.isAppearanceLightNavigationBars = false

        @Suppress("DEPRECATION")
        window.statusBarColor = Color.parseColor("#0A0A0F")
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.parseColor("#0A0A0F")

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        fullscreenContainer = findViewById(R.id.fullscreenContainer)

        // Apply system status bar, display cutout, and navigation bar padding ONLY in this Android app.
        // The keyboard counts too: from Android 15 the window no longer shrinks for it by itself,
        // so without this it covers the field being typed in (such as the password on the login page).
        ViewCompat.setOnApplyWindowInsetsListener(swipeRefresh) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        // Persist sign-in session cookies across app launches
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.setBackgroundColor(Color.parseColor("#0A0A0F"))
        if (isTv) {
            swipeRefresh.isEnabled = false
            hideSystemBars()
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = false
            val appVersion = try {
                packageManager.getPackageInfo(packageName, 0).versionName ?: "1.3.1"
            } catch (_: Exception) {
                "1.3.1"
            }
            // The website switches to its TV layout and remote handling when it sees NextFlixTV
            val tvMarker = if (isTv) " NextFlixTV" else ""
            userAgentString = "$userAgentString NextFlixAndroid/$appVersion$tvMarker"
        }
        webView.addJavascriptInterface(NextFlixBridge(), "NextFlixNative")
        webView.setDownloadListener { url, _, _, _, _ ->
            if (!url.isNullOrBlank()) {
                val uri = Uri.parse(url)
                if (uri.host?.lowercase() == APP_HOST || isAllowedExternal(uri, uri.scheme?.lowercase() ?: "", uri.host?.lowercase() ?: "")) {
                    openExternal(uri)
                }
            }
        }

        // Disable pull-to-refresh while scrolling down inside the page
        webView.setOnScrollChangeListener { _, _, scrollY, _, _ ->
            swipeRefresh.isEnabled = !isTv && scrollY == 0 && customView == null
        }

        swipeRefresh.setColorSchemeColors(Color.parseColor("#F43F5E"))
        swipeRefresh.setProgressBackgroundColorSchemeColor(Color.parseColor("#161620"))
        swipeRefresh.setOnRefreshListener {
            webView.reload()
        }

        webView.webViewClient = object : WebViewClient() {
            // Runs on a background thread, so it must not touch the WebView
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                return if (AdBlocker.shouldBlock(uri, request.isForMainFrame)) {
                    AdBlocker.emptyResponse()
                } else {
                    null
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""

                // Only intercept top-level navigation; subframes (VidFast/CineSrc) stay inside WebView
                if (request.isForMainFrame) {
                    if (host == APP_HOST) {
                        // Delegate APK downloads to the system browser / package installer
                        if (uri.path?.endsWith(".apk", ignoreCase = true) == true) {
                            openExternal(uri)
                            return true
                        }
                        return false
                    }
                    // Allow Share intents (WhatsApp, Email, YouTube trailers) externally
                    if (isAllowedExternal(uri, scheme, host)) {
                        openExternal(uri)
                    }
                    // Block third-party ad redirects cleanly
                    return true
                }
                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                cookieManager.flush()
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    swipeRefresh.isRefreshing = false
                    loadOfflineScreen()
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            // Handle target="_blank" / window.open from embed players safely
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val hitTest = view?.hitTestResult
                val extraUrl = hitTest?.extra
                if (!extraUrl.isNullOrBlank()) {
                    val uri = Uri.parse(extraUrl)
                    val scheme = uri.scheme?.lowercase() ?: ""
                    val host = uri.host?.lowercase() ?: ""
                    if (host == APP_HOST) {
                        webView.loadUrl(extraUrl)
                    } else if (isAllowedExternal(uri, scheme, host)) {
                        openExternal(uri)
                    }
                }
                // Returning false drops ad pop-up windows silently
                return false
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                swipeRefresh.visibility = View.GONE
                fullscreenContainer.visibility = View.VISIBLE
                fullscreenContainer.addView(view)
                // Without this the remote's keys keep going to the hidden page
                view?.requestFocus()
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                hideSystemBars()
            }

            override fun onHideCustomView() {
                exitFullscreenVideo()
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!isTv) {
                    goBackOrExit()
                    return
                }
                // On a remote, Back first closes menus and leaves the player controls.
                // The page answers true when it has handled the press itself.
                webView.evaluateJavascript(
                    "Boolean(window.__nextflixTvBack && window.__nextflixTvBack())"
                ) { handled ->
                    if (handled != "true") goBackOrExit()
                }
            }

            private fun goBackOrExit() {
                if (customView != null) {
                    exitFullscreenVideo()
                } else if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(APP_URL)
        }
    }

    // The WebView ignores the remote's media buttons, so pass them to the page's player
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val action = if (isTv) mediaActionFor(event.keyCode) else null
        if (action == null) return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_DOWN) {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('nextflix:media-key',{detail:'$action'}))",
                null
            )
        }
        return true
    }

    private fun mediaActionFor(keyCode: Int): String? = when (keyCode) {
        KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> "toggle"
        KeyEvent.KEYCODE_MEDIA_PLAY -> "play"
        KeyEvent.KEYCODE_MEDIA_PAUSE -> "pause"
        KeyEvent.KEYCODE_MEDIA_REWIND -> "rewind"
        KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "forward"
        else -> null
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    private fun isAllowedExternal(uri: Uri, scheme: String, host: String): Boolean {
        if (scheme == "mailto" || scheme == "whatsapp") return true
        return host == "wa.me" ||
            host.endsWith("whatsapp.com") ||
            host.endsWith("youtube.com") ||
            host == "youtu.be"
    }

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
            // No handler app installed
        }
    }

    private fun exitFullscreenVideo() {
        val current = customView ?: return
        fullscreenContainer.removeView(current)
        fullscreenContainer.visibility = View.GONE
        swipeRefresh.visibility = View.VISIBLE
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        requestedOrientation = getDefaultAppOrientation()
        showSystemBars()
        webView.requestFocus()
    }

    private fun getDefaultAppOrientation(): Int {
        if (isTv) return ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        val isPhone = resources.configuration.smallestScreenWidthDp < 600
        return if (isPhone) {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    private fun hideSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun showSystemBars() {
        if (isTv) return
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.show(WindowInsetsCompat.Type.systemBars())
    }

    private inner class NextFlixBridge {
        @JavascriptInterface
        fun setLandscape(enabled: Boolean) {
            runOnUiThread {
                val currentHost = webView.url?.let { Uri.parse(it).host?.lowercase() }
                if (currentHost != APP_HOST || customView != null) return@runOnUiThread

                if (enabled) {
                    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    hideSystemBars()
                } else {
                    requestedOrientation = getDefaultAppOrientation()
                    showSystemBars()
                }
            }
        }
    }

    private fun loadOfflineScreen() {
        val html = """
            <!DOCTYPE html>
            <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <style>
                body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
                       background:#0a0a0f; color:#f5f5f7; font-family:sans-serif; text-align:center; padding:24px; }
                .card { max-width:340px; background:#161620; border:1px solid rgba(255,255,255,0.08);
                        border-radius:24px; padding:28px; }
                h2 { margin:0 0 8px; font-size:20px; }
                p { margin:0 0 20px; color:#9ca3af; font-size:14px; line-height:1.5; }
                button { background:#f43f5e; color:#fff; border:none; border-radius:14px;
                         padding:12px 24px; font-weight:700; font-size:14px; }
              </style>
            </head>
            <body>
              <div class="card">
                <h2>Unable to reach NextFlix</h2>
                <p>Check your internet connection and tap Retry.</p>
                <button onclick="location.href='$APP_URL'">Retry</button>
              </div>
            </body>
            </html>
        """.trimIndent()
        webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
    }
}
