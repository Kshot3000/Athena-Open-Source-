package com.kshot.athenaaegissystems

import android.app.ActivityManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.Process
import java.io.File
import java.io.FileOutputStream

/**
 * PHONE-HEXAGON-INTEGRATION-1: llama-server (official llama.cpp
 * b13171 Snapdragon build) in a zygote app process
 * (android:process=":llama"). The exec'd-child shape the CPU runner
 * uses cannot see vendor libcdsprpc.so — the manifest
 * <uses-native-library> grant applies to app processes only (proven
 * on Kyle's Fold7 2026-12-11: exec'd child listed "(none)", this
 * in-process shape listed HTP0 and ran the 4B benchmark in the
 * standalone test app 0.2.1). A separate process still lets Android
 * kill the model without killing the UI, and lets Stop be a real kill.
 *
 * The companion entry points are called from Rust over JNI by name
 * (src-tauri/src/android_hexagon.rs); the R8 keep rules staged by
 * release/build_android.py keep this class and its members intact.
 */
class LlamaService : Service() {
    private external fun nativeRun(
        args: Array<String>, libDir: String, skelDir: String,
        logPath: String, verbose: Boolean
    ): Int

    override fun onBind(intent: Intent?): IBinder? = null

    // stopService() from the main process lands here even when the
    // app is backgrounded (a stop *intent* via startService would be
    // refused there). The model thread is native; a real stop is
    // killing :llama, exactly like the done path.
    override fun onDestroy() {
        Process.killProcess(Process.myPid())
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null || intent.getStringExtra("action") == "stop") {
            Process.killProcess(Process.myPid())
            return START_NOT_STICKY
        }
        val args = intent.getStringArrayExtra("args") ?: return START_NOT_STICKY
        val logPath = intent.getStringExtra("log") ?: return START_NOT_STICKY
        val skelDir = intent.getStringExtra("skels") ?: return START_NOT_STICKY
        val verbose = intent.getBooleanExtra("verbose", false)
        Thread {
            var rc: Int
            try {
                rc = nativeRun(args, applicationInfo.nativeLibraryDir, skelDir, logPath, verbose)
            } catch (e: Throwable) {
                rc = 92
                append(logPath, "[diag] nativeRun threw: $e\n")
            }
            append(logPath, "LLAMA_PROCESS_DONE rc=$rc\n")
            Process.killProcess(Process.myPid())
        }.start()
        return START_NOT_STICKY
    }

    private fun append(path: String, s: String) {
        try {
            FileOutputStream(File(path), true).use { it.write(s.toByteArray(Charsets.UTF_8)) }
        } catch (ignored: Exception) {
        }
    }

    companion object {
        init {
            System.loadLibrary("athena_hexagon_jni")
        }

        /** "sdk\tversionCode\tfingerprint\ttargetSdk" — cache key + diagnostics. */
        @JvmStatic
        fun deviceInfo(context: Context): String {
            val code = try {
                val info = context.packageManager.getPackageInfo(context.packageName, 0)
                if (Build.VERSION.SDK_INT >= 28) info.longVersionCode.toString()
                else @Suppress("DEPRECATION") info.versionCode.toString()
            } catch (e: Exception) {
                "unknown"
            }
            return "${Build.VERSION.SDK_INT}\t$code\t${Build.FINGERPRINT}\t${context.applicationInfo.targetSdkVersion}"
        }

        /** MainActivity resumed state (main process only). Rust
         * defers every service start until this is true: Android
         * 12+ refuses background service starts. */
        @JvmStatic
        fun activityResumed(): Boolean = MainActivity.resumed

        /** Whether :llama still exists, so Rust can let a finished
         * probe actually die before the serving start. */
        @JvmStatic
        fun llamaProcessRunning(context: Context): Boolean {
            return try {
                val manager = context.getSystemService(Context.ACTIVITY_SERVICE)
                    as ActivityManager
                manager.runningAppProcesses?.any {
                    it.processName == context.packageName + ":llama"
                } ?: false
            } catch (e: Exception) {
                false
            }
        }

        /** "" when Android accepted the service; otherwise the
         * exception class + message, never a swallowed false
         * (PHONE-HEXAGON-RUNTIME-FIX-1: the silent false is how
         * Kyle's Fold7 ended up on CPU with no reason). */
        @JvmStatic
        fun startLlama(context: Context, args: Array<String>, logPath: String, verbose: Boolean): String {
            return try {
                val intent = Intent(context, LlamaService::class.java)
                intent.putExtra("action", "run")
                intent.putExtra("args", args)
                intent.putExtra("log", logPath)
                intent.putExtra("skels", prepareSkels(context).absolutePath)
                intent.putExtra("verbose", verbose)
                if (context.startService(intent) != null) ""
                else "startService returned null (service not found)"
            } catch (e: Exception) {
                "${e.javaClass.name}: ${e.message}"
            }
        }

        @JvmStatic
        fun stopLlama(context: Context): Boolean {
            return try {
                context.stopService(Intent(context, LlamaService::class.java))
            } catch (e: Exception) {
                false
            }
        }

        /** The DSP cannot read nativeLibraryDir; copy skels to filesDir, world-readable. */
        private fun prepareSkels(context: Context): File {
            val dir = File(context.filesDir, "htp-skels")
            dir.mkdirs()
            dir.setReadable(true, false)
            dir.setExecutable(true, false)
            val lib = File(context.applicationInfo.nativeLibraryDir)
            for (v in arrayOf("v73", "v75", "v79", "v81", "v85")) {
                val src = File(lib, "libggml-htp-$v.so")
                val dst = File(dir, src.name)
                if (src.isFile && dst.length() != src.length()) {
                    src.inputStream().use { input ->
                        FileOutputStream(dst).use { input.copyTo(it) }
                    }
                }
                if (dst.isFile) {
                    dst.setReadable(true, false)
                    dst.setExecutable(true, false)
                }
            }
            return dir
        }
    }
}
