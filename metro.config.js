const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// expo-sqlite runs as WebAssembly in the browser build.
config.resolver.assetExts.push('wasm');
module.exports = config;
