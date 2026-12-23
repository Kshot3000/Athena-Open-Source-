package com.kshot.athenaaegissystems

import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.annotation.Keep
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
    // The receiver is the context Rust stashes for the Hexagon
    // LlamaService bridge (android_hexagon.rs).
    private external fun registerBundle(apk: String, libraries: String, cache: String)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        registerBundle(applicationInfo.sourceDir, applicationInfo.nativeLibraryDir, noBackupFilesDir.absolutePath)
        keepPageInView()
    }

    // PHONE-FIT-1: the page sits between the system bars, beside the camera
    // and above the keyboard. Android draws apps behind all of these, and how
    // much of it a page hears about differs between WebView versions.
    private fun keepPageInView() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        val page = findViewById<View>(android.R.id.content)
        page.setBackgroundColor(Color.parseColor("#070e1c"))
        ViewCompat.setOnApplyWindowInsetsListener(page) { view, insets ->
            val room = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            view.setPadding(room.left, room.top, room.right, room.bottom)
            WindowInsetsCompat.CONSUMED
        }
    }

    // PHONE-BACK-1: back puts away what is open (ui/phone-back.mjs). With
    // nothing open Athena goes to the background, her brain still loaded.
    override fun onWebViewCreate(webView: WebView) {
        super.onWebViewCreate(webView)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("globalThis.athenaBack?.() === true") { done ->
                    if (done != "true") moveTaskToBack(true)
                }
            }
        })
    }

    // PHONE-SMALL-1: Rust holds the screen on while a download runs
    // (android_bundle.rs). Called by name, so R8 must keep it.
    @Keep
    fun keepAwake(on: Boolean) {
        runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    // PHONE-HEXAGON-RUNTIME-FIX-1: auto-load can finish preparing
    // the model minutes after launch, backgrounded or locked, and
    // Android 12+ refuses service starts from there. Rust waits for
    // this flag before starting :llama instead of firing a start
    // that is refused and (in d70327f) cached as "no Hexagon".
    override fun onResume() {
        super.onResume()
        resumed = true
    }

    override fun onPause() {
        resumed = false
        super.onPause()
    }

    companion object {
        @Volatile
        var resumed: Boolean = false
    }
}
