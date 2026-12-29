const fs = require("node:fs");
const path = require("node:path");
const { withAndroidManifest, withDangerousMod } = require("@expo/config-plugins");

const CAMERA_PERMISSION = "android.permission.CAMERA";

/**
 * Ensure CAMERA is present in Expo's config, its manifest mod, and the
 * generated AndroidManifest.xml used by Gradle.
 */
module.exports = function withAndroidCameraPermission(config) {
  const android = config.android || {};
  const configuredPermissions = Array.isArray(android.permissions)
    ? android.permissions
    : [];

  config.android = {
    ...android,
    permissions: Array.from(new Set([...configuredPermissions, CAMERA_PERMISSION])),
  };

  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    if (!permissions.some((item) => item.$?.["android:name"] === CAMERA_PERMISSION)) {
      permissions.push({ $: { "android:name": CAMERA_PERMISSION } });
    }
    manifest["uses-permission"] = permissions;
    return modConfig;
  });

  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const manifestPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "AndroidManifest.xml",
      );
      let xml = await fs.promises.readFile(manifestPath, "utf8");

      if (!xml.includes('android:name="' + CAMERA_PERMISSION + '"')) {
        const applicationTag = /\s*<application\b/;
        if (!applicationTag.test(xml)) {
          throw new Error("Não foi possível localizar a tag <application> no AndroidManifest.xml");
        }
        xml = xml.replace(
          applicationTag,
          '\n    <uses-permission android:name="' + CAMERA_PERMISSION + '" />\n    <application',
        );
        await fs.promises.writeFile(manifestPath, xml);
      }
      return modConfig;
    },
  ]);
};
