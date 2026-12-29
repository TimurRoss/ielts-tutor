#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: $0 INPUT_APK OUTPUT_APK" >&2
  exit 2
fi

sdk_dir=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}
signing_dir=${IELTS_ANDROID_SIGNING_DIR:-$HOME/.local/share/ielts-tutor/android-signing}
apksigner=$(find "$sdk_dir/build-tools" -maxdepth 2 -type f -name apksigner | sort -V | tail -n 1)

if [[ ! -x "$apksigner" || ! -f "$signing_dir/release.p12" || ! -f "$signing_dir/password" ]]; then
  echo 'Android build tools and the IELTS Tutor release signing files are required.' >&2
  exit 1
fi

if [[ -e "$2" || -L "$2" ]]; then
  echo 'Choose an output path that does not exist.' >&2
  exit 1
fi

"$apksigner" sign --ks "$signing_dir/release.p12" --ks-key-alias ielts-tutor \
  --ks-pass "file:$signing_dir/password" --out "$2" "$1"
"$apksigner" verify "$2"
