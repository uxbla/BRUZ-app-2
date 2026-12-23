# BRUZ Android Google Sign-In

The Android app uses native Google Sign-In and passes the Google ID token into the existing Firebase Authentication session.

## Google Cloud setup

Create an **Android OAuth client** in the same Google Cloud project as the existing Web OAuth client.

- Package name: `uz.bruz.app`
- SHA-1: copy the fingerprint printed by the **Prepare stable Android signing key and print SHA-1** step in GitHub Actions.
- Web client ID used by BRUZ: `346926368033-qhag704ece2taqrn9s0233kkot208vuq.apps.googleusercontent.com`

The Web client ID is used by the native plugin. The Android OAuth client must still be registered with the matching package name and signing SHA-1.

The workflow caches its debug signing key so normal rebuilds keep the same fingerprint. If the GitHub Actions cache is ever removed or expires, the next build creates a new key; register the new SHA-1 in Google Cloud before testing that APK.

## Build

Push to `main` or run **Build BRUZ Android APK** manually from GitHub Actions. The APK is attached to the generated GitHub Release as `BRUZ.apk`.

Google sign-in must still be tested on a real Android device after the Android OAuth client is registered.
