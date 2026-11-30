set -e
{ cat head.html; echo '<script>'; cat engine.js ui.js loader.js; echo '</script>'; echo '</body>'; echo '</html>'; } > index.html
grep -c '</script>' index.html
node -e "
const fs=require('fs');const src=fs.readFileSync('engine.js','utf8')+fs.readFileSync('ui.js','utf8')+fs.readFileSync('loader.js','utf8');new Function(src);console.log('syntax ok', fs.statSync('index.html').size)"
