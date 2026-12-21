const fs=require('fs')
const src=file=>fs.readFileSync('node_modules/leaflet/'+file,'utf8')
const css=src('dist/leaflet.css').replace(/url\(images\/[^)]*\)/g,'none')
fs.writeFileSync('leafletAssets.json',JSON.stringify({css,js:src('dist/leaflet.js').split('//# sourceMappingURL')[0],license:src('LICENSE')}))
fs.writeFileSync('assets/LICENSE-leaflet.txt',src('LICENSE'))

const lib=f=>fs.readFileSync('node_modules/'+f,'utf8')
const a=JSON.parse(fs.readFileSync('leafletAssets.json','utf8'))
a.js+=';\n'+lib('maplibre-gl/dist/maplibre-gl.js').split('//# sourceMappingURL')[0]+';\n'+lib('@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js')
a.css=lib('maplibre-gl/dist/maplibre-gl.css')+'\n'+a.css
a.license+='\n'+lib('maplibre-gl/LICENSE.txt')+'\n'+lib('@maplibre/maplibre-gl-leaflet/LICENSE')
fs.writeFileSync('leafletAssets.json',JSON.stringify(a))
