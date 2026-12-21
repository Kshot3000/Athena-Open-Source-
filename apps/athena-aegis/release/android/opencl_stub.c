/* Null OpenCL backend for Athena's Hexagon phone runtime.
 *
 * The official llama.cpp b13171 Snapdragon build hard-links
 * libggml-opencl.so (DT_NEEDED in llama-server, libggml.so, libllama.so
 * and friends, all BIND_NOW), and that library in turn hard-links the
 * vendor libOpenCL.so. On Kyle's Fold7 (2026-12-11) the exec'd
 * llama-server died in the Android linker before main() because
 * libOpenCL.so is not visible in its default namespace, so Hexagon was
 * never even enumerated. Deleting libggml-opencl.so cannot work: the
 * DT_NEEDED chain requires the file, and libggml.so requires exactly
 * one symbol from it, ggml_backend_opencl_reg (verified with readelf
 * on the shipped APK).
 *
 * This stub keeps the SONAME and that one symbol, and returns NULL.
 * Upstream b13171 ggml-backend-reg.cpp register_backend() explicitly
 * ignores a null registration ("if (!reg) return;"), so the OpenCL
 * backend simply does not exist and Hexagon HTP + CPU enumerate
 * normally. Athena never offers an OpenCL mode.
 */
void *ggml_backend_opencl_reg(void) {
    return (void *)0;
}
