#!/bin/bash
# Builds the iPhone app for real phones, on a Mac. Run from herd-search-vite after "npx cap sync ios", with
# GoogleService-Info.plist in place. Usage: archive.sh <build number>
#
# The build Macs have no signing certificate, so the app is only marked with what it is allowed to do (notifications,
# Sign in with Apple). Apple's real signature is added later, when the app is exported for TestFlight.
set -euo pipefail

BUILD_NUMBER="$1"
ARCHIVE=build-ios/App.xcarchive
APP="$ARCHIVE/Products/Applications/App.app"
GOOGLE_ID=$(plutil -extract REVERSED_CLIENT_ID raw -o - ios/App/App/GoogleService-Info.plist)

xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" -derivedDataPath build-ios/derived \
  GOOGLE_REVERSED_CLIENT_ID="$GOOGLE_ID" CURRENT_PROJECT_VERSION="$BUILD_NUMBER" \
  CODE_SIGNING_ALLOWED=NO archive > archive.log 2>&1 || {
    tail -40 archive.log
    # Shown on the run's page, so the reason can be read without opening the full log
    grep -E "error:" archive.log | sort -u | head -9 | sed 's/^/::error::/'
    exit 1
  }

if [ -d "$APP/Frameworks" ]; then
  find "$APP/Frameworks" -maxdepth 1 -mindepth 1 -exec codesign --force --sign - {} \;
fi
codesign --force --sign - --entitlements ios/App/App/App.entitlements "$APP"
bash ios/scripts/check-app.sh "$APP"
