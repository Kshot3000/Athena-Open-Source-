package com.kshot.athenaaegissystems

import android.os.Bundle
import android.view.WindowManager
import androidx.annotation.Keep

class MainActivity : TauriActivity() {
    // The receiver is the context Rust stashes for the Hexagon
    // LlamaService bridge (android_hexagon.rs).
    private external fun registerBundle(apk: String, libraries: String, cache: String)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        registerBundle(applicationInfo.sourceDir, applicationInfo.nativeLibraryDir, noBackupFilesDir.absolutePath)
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
