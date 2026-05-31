module.exports = function (api) {
  api.cache(true);

  const isProduction =
    process.env.BABEL_ENV === "production" || process.env.NODE_ENV === "production";

  const plugins = [];

  // En producción, elimina console.* (salvo error/warn) → menos ruido y bundle.
  if (isProduction) {
    plugins.push(["transform-remove-console", { exclude: ["error", "warn"] }]);
  }

  // Reanimated 4: el plugin se movió a react-native-worklets. DEBE ir el último.
  plugins.push("react-native-worklets/plugin");

  return {
    presets: ["babel-preset-expo"],
    plugins,
  };
};
