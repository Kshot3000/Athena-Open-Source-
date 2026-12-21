/* In-process llama-server runner (PHONE-HEXAGON-INTEGRATION-1,
 * carried from the proven standalone test app 0.1.2/0.2.1).
 *
 * Why: 0.1.1 exec'd llama-server out of nativeLibraryDir. On Kyle's
 * Fold7 that child loaded (exit 0) but --list-devices printed
 * "Available devices: (none)". Upstream b13171 htp-drv.cpp dlopens the
 * bare vendor name "libcdsprpc.so" and ggml_backend_hexagon_reg()
 * returns NULL when that fails; the manifest <uses-native-library>
 * grant applies to the app (zygote/classloader) process, not to an
 * exec'd child, and exec'd APK binaries are also the known SELinux
 * FastRPC-denied shape. Upstream's own Android docs only cover adb
 * shell. So the backend is loaded into a zygote app process
 * (LlamaService, android:process=":llama") instead, and the DSP skels
 * are copied to filesDir (the DSP cannot read nativeLibraryDir),
 * pointed at with GGML_HEXAGON_LIBHTP_DIR (htp_lib_dir() checks it
 * first in b13171).
 */
#include <jni.h>
#include <dlfcn.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

typedef int (*llama_server_fn)(int, char **);

static void diag_path(const char *label, const char *path) {
    struct stat st;
    if (stat(path, &st) == 0)
        printf("[diag] %s %s exists mode=%o size=%lld\n", label, path,
               (unsigned)(st.st_mode & 0777), (long long)st.st_size);
    else
        printf("[diag] %s %s stat failed\n", label, path);
}

JNIEXPORT jint JNICALL
Java_com_kshot_athenaaegissystems_LlamaService_nativeRun(
        JNIEnv *env, jobject thiz, jobjectArray args,
        jstring jLibDir, jstring jSkelDir, jstring jLogPath, jboolean verbose) {
    (void)thiz;
    const char *libDir = (*env)->GetStringUTFChars(env, jLibDir, NULL);
    const char *skelDir = (*env)->GetStringUTFChars(env, jSkelDir, NULL);
    const char *logPath = (*env)->GetStringUTFChars(env, jLogPath, NULL);

    int fd = open(logPath, O_WRONLY | O_CREAT | O_APPEND, 0600);
    if (fd >= 0) { dup2(fd, 1); dup2(fd, 2); close(fd); }
    setvbuf(stdout, NULL, _IOLBF, 0);
    setvbuf(stderr, NULL, _IOLBF, 0);

    char dspPath[1024];
    snprintf(dspPath, sizeof(dspPath),
             "%s;/vendor/lib/rfsa/adsp;/vendor/dsp/cdsp;/system/lib/rfsa/adsp", skelDir);
    /* Verbose Hexagon logging for the probe and, until a device
       proves serving, the server too (PHONE-HEXAGON-RUNTIME-FIX-1:
       the backend/op-split lines are the evidence). */
    if (verbose) setenv("GGML_HEXAGON_VERBOSE", "1", 1);
    setenv("GGML_HEXAGON_DEVICES", "HTP0", 1);
    setenv("GGML_HEXAGON_LIBHTP_DIR", skelDir, 1);
    setenv("GGML_HEXAGON_POWER_MODE", "burst", 1);
    setenv("ADSP_LIBRARY_PATH", dspPath, 1);
    setenv("CDSP_LIBRARY_PATH", dspPath, 1);

    printf("[diag] in-process zygote app process pid=%d uid=%d\n", getpid(), getuid());
    printf("[diag] nativeLibraryDir=%s\n[diag] skelDir(GGML_HEXAGON_LIBHTP_DIR)=%s\n", libDir, skelDir);
    printf("[diag] ADSP_LIBRARY_PATH=%s\n", dspPath);
    const char *nodes[] = {"/dev/cdsprpc-smd", "/dev/adsprpc-smd", "/dev/fastrpc-cdsp",
                           "/vendor/lib64/libcdsprpc.so", NULL};
    for (int i = 0; nodes[i]; i++) diag_path("node", nodes[i]);
    char skel[1024];
    const char *vers[] = {"v73", "v75", "v79", "v81", "v85", NULL};
    for (int i = 0; vers[i]; i++) {
        snprintf(skel, sizeof(skel), "%s/libggml-htp-%s.so", skelDir, vers[i]);
        diag_path("skel", skel);
    }
    void *rpc = dlopen("libcdsprpc.so", RTLD_NOW | RTLD_GLOBAL);
    printf("[diag] dlopen(libcdsprpc.so) in app process: %s%s\n",
           rpc ? "OK" : "FAILED: ", rpc ? "" : dlerror());
    fflush(stdout);

    char impl[1024];
    snprintf(impl, sizeof(impl), "%s/libllama-server-impl.so", libDir);
    void *h = dlopen(impl, RTLD_NOW | RTLD_GLOBAL);
    if (!h) {
        printf("[diag] dlopen(%s) FAILED: %s\n", impl, dlerror());
        fflush(stdout);
        return 90;
    }
    printf("[diag] dlopen(libllama-server-impl.so) OK\n");
    /* int llama_server(int argc, char ** argv), verified exported by
       the pinned b13171 libllama-server-impl.so (nm -D). */
    llama_server_fn fn = (llama_server_fn)dlsym(h, "_Z12llama_serveriPPc");
    if (!fn) {
        printf("[diag] dlsym(_Z12llama_serveriPPc) FAILED: %s\n", dlerror());
        fflush(stdout);
        return 91;
    }

    jsize n = (*env)->GetArrayLength(env, args);
    char **argv = calloc(n + 1, sizeof(char *));
    for (jsize i = 0; i < n; i++) {
        jstring s = (jstring)(*env)->GetObjectArrayElement(env, args, i);
        const char *c = (*env)->GetStringUTFChars(env, s, NULL);
        argv[i] = strdup(c);
        (*env)->ReleaseStringUTFChars(env, s, c);
    }
    /* Never log a credential: the session key travels in a private
       --api-key-file, and any --api-key value is redacted here too. */
    printf("[diag] calling llama_server:");
    for (jsize i = 0; i < n; i++) {
        if (i > 0 && strcmp(argv[i - 1], "--api-key") == 0) printf(" <redacted>");
        else printf(" %s", argv[i]);
    }
    printf("\n");
    fflush(stdout); fflush(stderr);
    int rc = fn((int)n, argv);
    printf("[diag] llama_server returned %d\n", rc);
    fflush(stdout); fflush(stderr);
    return rc;
}
