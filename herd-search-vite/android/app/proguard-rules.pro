# Extra rules for R8, which shrinks and renames the code in release builds.
#
# Capacitor, Firebase, Google sign-in and Play Billing ship their own rules, so nothing here keeps them.
# Avoid rules that keep a whole library: Google Play warns when too little of the app is renamed.

# The Firebase sign-in plugin has optional Facebook login code. The app only offers Google, so Facebook's library is not included.
-dontwarn com.facebook.CallbackManager
-dontwarn com.facebook.CallbackManager$Factory
-dontwarn com.facebook.FacebookCallback
-dontwarn com.facebook.login.LoginManager
