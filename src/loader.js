/* ---------- boot: load React + htm (with CDN fallbacks), then start ---------- */
(function(){
  var LIBS = [
    {ok:function(){ return !!window.React; }, urls:['https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js','https://unpkg.com/react@18.3.1/umd/react.production.min.js','https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js']},
    {ok:function(){ return !!window.ReactDOM; }, urls:['https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js','https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js','https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js']},
    {ok:function(){ return typeof window.htm === 'function'; }, urls:['https://unpkg.com/htm@3.1.1/dist/htm.umd.js','https://cdn.jsdelivr.net/npm/htm@3.1.1/dist/htm.umd.js','https://cdnjs.cloudflare.com/ajax/libs/htm/3.1.1/htm.umd.js']}
  ];
  function load(lib, i, done){
    if (lib.ok()) return done(true);
    if (i >= lib.urls.length) return done(false);
    var el = document.createElement('script'); el.src = lib.urls[i]; el.crossOrigin = 'anonymous';
    var next = function(){ if (lib.ok()) done(true); else load(lib, i+1, done); };
    el.onload = next; el.onerror = next; document.head.appendChild(el);
  }
  function step(n){
    if (n >= LIBS.length){ try { startEngine(); startApp(); } catch(e){ fail(e); } return; }
    load(LIBS[n], 0, function(ok){ if (ok) step(n+1); else fail(); });
  }
  function fail(e){ try { console.error(e); } catch(_){} var r = document.getElementById('root'); if (r) r.innerHTML = '<div class="boot">Could not load the page libraries. Check the connection and reload.</div>'; }
  step(0);
})();
