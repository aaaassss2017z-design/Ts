package com.tsnet.booster

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingTargetPackage: String? = null

    private val vpnPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK) {
                startVpnService(pendingTargetPackage)
            } else {
                dispatchVpnStateToWeb(false, null)
            }
        }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            // Notification permission is optional; VPN still runs even if denied
        }

    private val vpnStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == TsNetVpnService.ACTION_VPN_STATE) {
                val running = intent.getBooleanExtra(TsNetVpnService.EXTRA_IS_RUNNING, false)
                val pkg = intent.getStringExtra(TsNetVpnService.EXTRA_ALLOWED_PACKAGE)
                dispatchVpnStateToWeb(running, pkg)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        requestNotificationPermissionIfNeeded()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#090C12"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.allowFileAccess = true
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    val scheme = uri.scheme?.lowercase() ?: return false

                    if (scheme == "file" || scheme == "about") {
                        return false
                    }

                    if (scheme == "intent") {
                        return try {
                            val parsed = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                            if (parsed.resolveActivity(packageManager) != null) {
                                startActivity(parsed)
                            } else {
                                val fallbackUrl = parsed.getStringExtra("browser_fallback_url")
                                if (!fallbackUrl.isNullOrBlank()) {
                                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)))
                                }
                            }
                            true
                        } catch (_: Exception) {
                            true
                        }
                    }

                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        false
                    }
                }
            }
            addJavascriptInterface(TsNetJsBridge(), "AndroidNetBridge")
            loadUrl("file:///android_asset/index.html")
        }

        setContentView(webView)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        ContextCompat.registerReceiver(
            this,
            vpnStateReceiver,
            IntentFilter(TsNetVpnService.ACTION_VPN_STATE),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onResume() {
        super.onResume()
        dispatchVpnStateToWeb(TsNetVpnService.isRunning, TsNetVpnService.activeAllowedPackage)
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(vpnStateReceiver)
        } catch (_: Exception) {
        }
        webView.destroy()
        super.onDestroy()
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun startVpnService(allowedPackage: String?) {
        val intent = Intent(this, TsNetVpnService::class.java).apply {
            action = TsNetVpnService.ACTION_START
            putExtra(TsNetVpnService.EXTRA_ALLOWED_PACKAGE, allowedPackage)
        }
        ContextCompat.startForegroundService(this, intent)
    }

    private fun dispatchVpnStateToWeb(running: Boolean, pkg: String?) {
        runOnUiThread {
            val escapedPkg = JSONObject.quote(pkg ?: "")
            webView.evaluateJavascript(
                "window.onNativeVpnStateChange && window.onNativeVpnStateChange($running, $escapedPkg);",
                null
            )
        }
    }

    inner class TsNetJsBridge {

        @JavascriptInterface
        fun isNativeAndroid(): Boolean = true

        @JavascriptInterface
        fun isVpnActive(): Boolean = TsNetVpnService.isRunning

        @JavascriptInterface
        fun getActiveVpnPackage(): String = TsNetVpnService.activeAllowedPackage ?: ""

        @JavascriptInterface
        fun getInstalledApps(): String {
            val pm = packageManager
            val installed = pm.getInstalledApplications(PackageManager.GET_META_DATA)
            val entries = mutableListOf<Triple<String, String, Boolean>>()

            val knownGames = setOf(
                "com.dts.freefireth",
                "com.dts.freefiremax",
                "com.tencent.ig",
                "com.pubg.imobile",
                "com.activision.callofduty.shooter",
                "com.mobile.legends",
                "com.roblox.client",
                "com.supercell.brawlstars",
                "com.supercell.clashroyale",
                "jp.konami.pesam",
                "com.ea.gp.fifamobile"
            )

            for (app in installed) {
                if (app.packageName == packageName) continue
                if (pm.getLaunchIntentForPackage(app.packageName) == null) continue

                val label = pm.getApplicationLabel(app)?.toString()?.trim()
                if (label.isNullOrEmpty()) continue

                val isGameCategory = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    app.category == ApplicationInfo.CATEGORY_GAME
                } else {
                    false
                }
                val isGame = isGameCategory || knownGames.contains(app.packageName)
                entries.add(Triple(label, app.packageName, isGame))
            }

            entries.sortWith(
                compareByDescending<Triple<String, String, Boolean>> { it.third }
                    .thenBy { it.first.lowercase() }
            )

            val jsonArray = JSONArray()
            for ((name, pkg, isGame) in entries) {
                val obj = JSONObject()
                obj.put("name", name)
                obj.put("pkg", pkg)
                obj.put("isGame", isGame)
                jsonArray.put(obj)
            }
            return jsonArray.toString()
        }

        @JavascriptInterface
        fun startGameOnlyVpn(targetPackage: String) {
            runOnUiThread {
                pendingTargetPackage = targetPackage
                val prepareIntent = VpnService.prepare(this@MainActivity)
                if (prepareIntent != null) {
                    vpnPermissionLauncher.launch(prepareIntent)
                } else {
                    startVpnService(targetPackage)
                }
            }
        }

        @JavascriptInterface
        fun stopGameOnlyVpn() {
            runOnUiThread {
                val intent = Intent(this@MainActivity, TsNetVpnService::class.java).apply {
                    action = TsNetVpnService.ACTION_STOP
                }
                startService(intent)
            }
        }

        @JavascriptInterface
        fun launchGame(targetPackage: String): Boolean {
            return try {
                val launchIntent = packageManager.getLaunchIntentForPackage(targetPackage)
                    ?: return false
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(launchIntent)
                true
            } catch (_: Exception) {
                false
            }
        }
    }
}
