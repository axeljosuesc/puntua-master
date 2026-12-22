const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
const localSounds = path.join(__dirname, 'assets/sonidos/sources.local.ts');
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '../../assets/sonidos/sources' && fs.existsSync(localSounds)) {
    return context.resolveRequest(context, localSounds, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};
module.exports = config;
