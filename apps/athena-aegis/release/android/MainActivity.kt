package com.kshot.athenaaegissystems

import android.os.Bundle

class MainActivity : TauriActivity() {
    // The receiver is the context Rust stashes for the Hexagon
    // LlamaService bridge (android_hexagon.rs).
    private external fun registerBundle(apk: String, libraries: String, cache: String)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        registerBundle(applicationInfo.sourceDir, applicationInfo.nativeLibraryDir, noBackupFilesDir.absolutePath)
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
