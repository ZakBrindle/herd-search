#!/bin/bash
# Stops if a built App.app has lost something that would only be noticed on a phone. Usage: check-app.sh <App.app>
set -euo pipefail

APP="$1"
fail() { echo "::error::$1"; exit 1; }

ALLOWED=$(codesign -d --entitlements - --xml "$APP" 2>/dev/null)
grep -q 'aps-environment' <<< "$ALLOWED" || fail "The app is not allowed to receive notifications"
grep -q 'com.apple.developer.applesignin' <<< "$ALLOWED" || fail "The app is not allowed to use Sign in with Apple"
[ -f "$APP/GoogleService-Info.plist" ] || fail "The Firebase settings are missing"
[ -f "$APP/PrivacyInfo.xcprivacy" ] || fail "The privacy details are missing"
[ -f "$APP/public/index.html" ] || fail "The app's pages are missing"
LINKS=$(plutil -extract CFBundleURLTypes json -o - "$APP/Info.plist")
grep -q 'com.googleusercontent.apps' <<< "$LINKS" || fail "Google sign-in has no address to return to"
echo "::notice::Checked version $(plutil -extract CFBundleShortVersionString raw -o - "$APP/Info.plist") ($(plutil -extract CFBundleVersion raw -o - "$APP/Info.plist"))"
