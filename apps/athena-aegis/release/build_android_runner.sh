#!/bin/bash
# PHONE-SPEED-1: cross-compile one pinned ARM64 llama-server runner.
#
# The APK carries TWO runners and the app picks at runtime from
# /proc/cpuinfo (src-tauri/src/android_bundle.rs):
#   generic  ARMv8.0 baseline - runs on every arm64-v8a phone
#   fast     armv8.6-a+dotprod+fp16+i8mm+nosve - only spawned when
#            the CPU reports asimddp + asimdhp + i8mm, so there is
#            no SIGILL risk on older phones. No SVE: the Fold7's
#            SM8750 has dotprod/fp16/i8mm but no SVE.
# The 2026-12-12 audit found the single shipped runner was the
# generic build (zero sdot/smmla, repack dead), which is why the
# 0.8B crawled. A fast build therefore GATES here: CMake must report
# HAVE_DOTPROD and HAVE_MATMUL_INT8, and the stripped binary must
# actually contain sdot and smmla instructions, or the build fails
# instead of silently shipping another generic runner.
#
# Usage: build_android_runner.sh LLAMA_SRC NDK_HOME OUT [ARCH]
#   ARCH empty/omitted = generic; otherwise e.g.
#   armv8.6-a+dotprod+fp16+i8mm+nosve
set -euo pipefail
SRC=$1; NDK=$2; OUT=$3; ARCH=${4:-}
BUILD=$(mktemp -d "$(dirname "$OUT")/runner-build-XXXXXX")
trap 'rm -rf "$BUILD"' EXIT
ARGS=()
if [ -n "$ARCH" ]; then ARGS+=("-DGGML_CPU_ARM_ARCH=$ARCH"); fi
cmake -G Ninja -S "$SRC" -B "$BUILD" \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" \
  -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DANDROID_STL=c++_static \
  -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_LLAMAFILE=OFF \
  -DGGML_CPU_KLEIDIAI=OFF -DLLAMA_OPENSSL=OFF -DLLAMA_BUILD_TESTS=OFF \
  -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF -DLLAMA_SUBPROCESS=OFF \
  "${ARGS[@]}"
if [ -n "$ARCH" ]; then
  for feat in HAVE_DOTPROD HAVE_MATMUL_INT8 HAVE_FP16_VECTOR_ARITHMETIC; do
    grep -q "^$feat:[A-Z]*=1$" "$BUILD/CMakeCache.txt" || {
      echo "GATE FAILED: $feat not enabled for $ARCH" >&2; exit 1; }
    echo "GATE OK: $feat=1"
  done
fi
cmake --build "$BUILD" --target llama-server --parallel 3
cp "$BUILD/bin/llama-server" "$OUT"
BIN="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin"
"$BIN/llvm-strip" "$OUT"
DIS=$("$BIN/llvm-objdump" -d "$OUT")
for insn in sdot smmla; do
  count=$(printf '%s\n' "$DIS" | grep -cw "$insn" || true)
  echo "INSTRUCTIONS $insn=$count arch=${ARCH:-generic}"
  if [ -n "$ARCH" ] && [ "$count" -eq 0 ]; then
    echo "GATE FAILED: fast runner contains no $insn" >&2; exit 1
  fi
done
echo "RUNNER_DONE $OUT arch=${ARCH:-generic}"
