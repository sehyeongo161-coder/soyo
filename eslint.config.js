const {defineConfig}=require("eslint/config");
const expo=require("eslint-config-expo/flat");
module.exports=defineConfig([
 expo,
 {ignores:["web-dist/**","work/**","leafletAssets.json","bundle-leaflet.cjs"]},
 {files:["*.cjs","*.test.js","api/**/*.mjs"],languageOptions:{globals:{require:"readonly",module:"readonly",process:"readonly",__dirname:"readonly",global:"writable"}}}
]);
