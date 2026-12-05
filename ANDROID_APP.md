# SYNQR Android app

This repository builds an Android APK wrapper for the existing SYNQR service.

- Android application ID: `ru.synqr.app`
- Display name: `SYNQR`
- Website loaded by the app: `https://synqr.ru`
- Accounts and data remain on the existing SYNQR/Supabase backend.
- The APK does not create a second website or a separate user database.

## Build

GitHub Actions workflow: **Build SYNQR Android APK**.

The workflow builds an installable debug APK and publishes it as the `SYNQR-Android-APK` artifact. Debug signing is for initial device testing only. A stable release signing key must be configured before distributing updates to users, otherwise Android may reject an update over an earlier APK.
