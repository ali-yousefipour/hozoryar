# Android release / Myket

This project builds **ir.hozoryar.app** independently of Khatyar. For a signed
candidate use the GitHub Actions workflow `build-android-myket.yml`.

A candidate run needs the dedicated Hozoryar secrets:
`HOZORYAR_API_BASE_URL`, `HOZORYAR_MYKET_KEYSTORE_BASE64`,
`HOZORYAR_MYKET_STORE_PASSWORD`, `HOZORYAR_MYKET_KEY_ALIAS`,
`HOZORYAR_MYKET_KEY_PASSWORD`. Never reuse Khatyar's application ID or
commit passwords/keystores.

GitHub Actions first compiles a separate QA (debug) APK with no secrets.
The signed release APK is built only if QA passed and all release secrets are
configured. Verify signed output via APK signature SHA-256, package identity,
version, ARM architectures and artifact checksum before device acceptance.

For release validation, configure **the real HTTPS root of the Hozoryar PHP
server**, not the example placeholder in app.json. Do not distribute the QA
APK in Myket. Device-based GPS, location permissions, offline retry and
database migration checks remain mandatory before public publication.
