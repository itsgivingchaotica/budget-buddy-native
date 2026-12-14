import { ExpoConfig, ConfigContext } from "@expo/config";
import { config } from "dotenv";

// IOS1 (iPhone production build): eas.json's production profile sets
// APP_VARIANT=production. That build gets the production bundle ID (Handoff #11's
// values table); every other build, including the Xcode development build on the
// phone, keeps the development one.
export const PRODUCTION_BUNDLE_ID = "dev.siobhan-ebert.budgetbuddy";
export const DEVELOPMENT_BUNDLE_ID = "app.budgetbuddy.mvp.dev";

export const EAS_PROJECT_ID = "2546df88-7a1e-473b-a716-dcf9617dbe9b";

export const isProductionVariant = (variant = process.env.APP_VARIANT) => variant === "production";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  // C9: the name under the icon and in iOS prompts ("Budget Buddy wants to
  // use kinde.com to sign in"). The Xcode project stays bbclient.
  name: "Budget Buddy",
  // IOS1: must match the Expo project's slug, or EAS refuses to build. Not used on
  // the phone or by Xcode, so the development build is unaffected.
  slug: "budget-buddy",
  version: "1.0.0",
  orientation: "portrait",
  // C9: the mascot on Pine (no transparency; iOS rounds the corners).
  icon: "./assets/images/app-icon-1024.png",
  scheme: "budget-buddy-scheme",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: isProductionVariant() ? PRODUCTION_BUNDLE_ID : DEVELOPMENT_BUNDLE_ID,
    config: {
      // IOS1: the app only uses standard HTTPS (exempt), so App Store Connect
      // doesn't hold each build as "Missing Compliance".
      // Sets ITSAppUsesNonExemptEncryption = NO in Info.plist.
      usesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/images/adaptive-icon.png",
      backgroundColor: "#ffffff",
    },
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-font",
    // C9 (SCREENS_WELCOME.md §6): the mascot centred on Birch, about 200 pt
    // wide. Light only (no dark variant), like the rest of the app.
    [
      "expo-splash-screen",
      {
        backgroundColor: "#F6F1E7",
        image: "./assets/images/splash-mascot.png",
        imageWidth: 200,
        resizeMode: "contain",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  // IOS1: links EAS Build/Submit to the existing Expo project (not a secret).
  extra: {
    ...config.extra,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
