# Android releases

Use the Expo configuration to set `version` and `android.versionCode`. Keep the application ID and release signing key the same across published versions. Increase the version code for every new version.

The public GitHub repository is set in `app.json`. `IELTS_GITHUB_REPOSITORY=owner/repo` can override it for another distribution. This value is public and is bundled in the app. Builds without a repository setting show the installed version and disable release checks. Use a Git tag that matches the app version, such as `v0.2.0`, and attach a signed APK to the GitHub release.

Run from the repository root with Node.js, Java and the Android SDK installed. Set `ANDROID_HOME` to the Android SDK directory if needed.

```bash
npm ci
npx expo prebuild --platform android --no-install
(cd android && ./gradlew :app:assembleRelease)
mkdir -p dist
scripts/sign-android-apk.sh android/app/build/outputs/apk/release/app-release.apk dist/ielts-tutor-0.2.0.apk
```

The signing script uses `release.p12` and `password` from `$HOME/.local/share/ielts-tutor/android-signing`, or from `IELTS_ANDROID_SIGNING_DIR` when set. The PKCS#12 key alias is `ielts-tutor`. Keep both files outside the repository and preserve them for future releases. Verify the signed APK on an Android device before uploading it.

## Quizlet starter sets

Export each owned Quizlet set with a tab between the term and definition, and a new line between cards. Put the TXT or TSV files next to a JSON manifest. Each manifest entry supplies a stable `id`, an existing `topicId`, and a `file` name. For example, `{ "id": "quizlet-food-1", "topicId": "food", "file": "food-1.tsv" }`.

Run `node scripts/prepare-quizlet-starter.mjs path/to/manifest.json` to validate all exports and print the starter set array. Bundle the resulting data through `src/quizlet-starter.ts` once all requested sets are available.
