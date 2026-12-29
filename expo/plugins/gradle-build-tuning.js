const { withGradleProperties } = require("@expo/config-plugins");

/**
 * Keep Android native compilation focused on modern ARM phones and limit
 * parallel Gradle work to reduce peak memory use on EAS builders.
 */
module.exports = function withGradleBuildTuning(config) {
  return withGradleProperties(config, (config) => {
    const properties = config.modResults;
    const set = (key, value) => {
      const existing = properties.find((entry) => entry.type === "property" && entry.key === key);
      if (existing) existing.value = value;
      else properties.push({ type: "property", key, value });
    };

    set("reactNativeArchitectures", "arm64-v8a");
    set("org.gradle.parallel", "false");
    set("org.gradle.workers.max", "2");
    return config;
  });
};
