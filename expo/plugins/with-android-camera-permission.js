const { withAndroidManifest } = require("@expo/config-plugins");

/**
 * Ensure CAMERA is present both in the resolved Expo config and final
 * AndroidManifest.xml. This plugin is intentionally last in app.json.
 */
module.exports = function withAndroidCameraPermission(config) {
  const android = config.android || {};
  const configuredPermissions = Array.isArray(android.permissions)
    ? android.permissions
    : [];

  config.android = {
    ...android,
    permissions: Array.from(
      new Set([...configuredPermissions, "android.permission.CAMERA"]),
    ),
  };

  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    const hasCamera = permissions.some(
      (permission) =>
        permission.$?.["android:name"] === "android.permission.CAMERA",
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
