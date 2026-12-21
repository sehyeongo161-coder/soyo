const base = require("./app.json");

module.exports = () => {
  const baseUrl = process.env.EXPO_PUBLIC_BASE_URL || "";
  if (!baseUrl) return base.expo;
  return {
    ...base.expo,
    experiments: {
      ...(base.expo.experiments || {}),
      baseUrl,
    },
  };
};
