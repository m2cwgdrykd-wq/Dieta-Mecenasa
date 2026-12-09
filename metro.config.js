// Konfiguracja Metro – obsługa plików .wasm (wymagana przez expo-sqlite w wersji web).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');

// Nagłówki COOP/COEP – wymagane przez SharedArrayBuffer w expo-sqlite (web, tryb deweloperski).
config.server = config.server || {};
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

module.exports = config;
