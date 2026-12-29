const { withAndroidManifest } = require("@expo/config-plugins");

/**
 * Explicitly keeps CAMERA in the final Android manifest.
 * This is idempotent and runs during prebuild before the native APK is compiled.
 */
module.exports = function withAndroidCameraPermission(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    const hasCamera = permissions.some(
      (permission) => permission.$?.["android:name"] === "android.permission.CAMERA",
    );

    if (!hasCamera) {
      permissions.push({
        $: { "android:name": "android.permission.CAMERA" },
      });
    }

    manifest["uses-permission"] = permissions;
    return config;
  });
};
