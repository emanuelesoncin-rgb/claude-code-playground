// Configuración de Metro.
// Envuelve la config por defecto de Expo con la de Sentry (subida de source maps).
// `getSentryExpoConfig` preserva las optimizaciones de Expo (inlineRequires, etc.).
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

module.exports = config;
