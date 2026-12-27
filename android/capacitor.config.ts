import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
    appId: "de.wpvs.localai_test",
    appName: "Local AI Test",
    webDir: ".capacitor/www",
    android: {
        path: "app"
    },
    plugins: {
        SplashScreen: {
            launchShowDuration: 2000,
            launchAutoHide: true,
            launchFadeOutDuration: 300,
            backgroundColor: "#321078",
            showSpinner: false
        }
    }
};

export default config;
