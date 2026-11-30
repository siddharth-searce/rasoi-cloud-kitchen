/* =====================================================================
   UI (React + htm). Reads the store, sends intents. No shop logic here.
   ===================================================================== */
function startApp(){
  var h = React.createElement; var html = htm.bind(h);
  var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  function useStore(st){ return React.useSyncExternalStore(st.subscribe, st.get); }
  function useNow(ms){ var s = useState(Date.now()); useEffect(function(){ var t = setInterval(function(){ s[1](Date.now()); }, ms || 1000); return function(){ clearInterval(t); }; }, []); return s[0]; }
  function useCountUp(value){
    var st = useState(value); var ref = useRef(value);
    useEffect(function(){
      var from = ref.current, to = value; if (from === to) return;
      var t0 = Date.now(); var id = setInterval(function(){
        var p = Math.min(1, (Date.now() - t0)/800); var v = Math.round(from + (to - from)*(1 - Math.pow(1 - p, 3)));
        ref.current = v; st[1](v); if (p >= 1) clearInterval(id);
      }, 40);
      return function(){ clearInterval(id); };
    }, [value]);
    return st[0];
  }
  var TABS = [{id:'customer', label:'Customer', icon:'🛍️'}, {id:'kitchen', label:'Kitchen', icon:'📊'}, {id:'agents', label:'Agent Room', icon:'💬'}];
  function hashTab(){ try { var t = (location.hash || '').replace('#',''); for (var i=0;i<TABS.length;i++) if (TABS[i].id === t) return t; } catch(e){} return ''; }

  /* ---------------- Customer ---------------- */
  function Tracker(p){
    var o = p.order, now = p.now; var idx = STAGES.indexOf(o.status); var late = isLate(o, now);
    var left = o.placedAt + o.etaMs - now;
    return html`<div>
      <div className="track">
        <div className="fill" style=${{width:(idx*20) + '%'}}></div>
        ${STAGES.map(function(sg, i){ return html`<div key=${sg} className=${'tstep ' + (i < idx || o.status === 'delivered' ? 'done' : i === idx ? 'now' : '')}><i>${i < idx || o.status === 'delivered' ? '✓' : i+1}</i>${STAGE_LABEL[sg]}</div>`; })}
      </div>
      <div className="eta num">
        ${o.status === 'delivered'
          ? html`Delivered in ${simDur(o.deliveredAt - o.placedAt)} ${o.late ? html`<span className="pill red">Late</span>` : html`<span className="pill green">On time</span>`}`
          : late ? html`<span className="pill red">Running late</span> We promised ${simDur(o.etaMs)}. Sorry!`
          : left > 0 ? html`Arriving in about <b>${simDur(left)}</b>` : html`Any moment now…`}
      </div>
    </div>`;
  }
  function OrderCard(p){
    var o = p.order, now = p.now; var txt = useState(''); var canComplain = !o.complaint && (o.status === 'delivered' || isLate(o, now));
    function send(type){ sendIntent({kind:'complain', orderId:o.id, ctype:type, text:txt[0]}); txt[1](''); }
    return html`<div className="order">
      <div className="order-h"><b>Order #${o.no}</b><span className="num">${rupee(o.total)}</span></div>
      <div className="eta">${o.items.map(function(l){ return l.qty + '× ' + l.name; }).join(', ')}</div>
      <${Tracker} order=${o} now=${now} />
      ${canComplain ? html`<div>
        <div className="eta" style=${{marginTop:'10px'}}>Something wrong? Tell us in one tap:</div>
        <div className="chips">${COMPLAINT_TYPES.map(function(t){ return html`<button key=${t} className="chip" onClick=${function(){ send(t); }}>${t}</button>`; })}</div>
        <div style=${{display:'flex', gap:'6px'}}>
          <input id=${'cmp-' + o.id} className="txt" placeholder="Or tell us in your own words" maxLength="140" value=${txt[0]} onChange=${function(e){ txt[1](e.target.value); }} />
          <button className="btn" disabled=${!txt[0].trim()} onClick=${function(){ send('Other'); }}>Send</button>
        </div>
      </div>` : null}
      ${o.status === 'delivered' ? html`<div className="rate">
        <span className="eta">${o.userRated ? 'Thanks for rating!' : 'Rate this order:'}</span>
        <span className="stars">${[1,2,3,4,5].map(function(n){ return html`<button key=${n} aria-label=${n + ' star' + (n > 1 ? 's' : '')} className=${(o.userRated || 0) >= n ? 'on' : ''} onClick=${function(){ sendIntent({kind:'rate', orderId:o.id, stars:n}); }}>★</button>`; })}</span>
        <button className="btn sm" onClick=${function(){ p.onReorder(o); }}>Order again</button>
      </div>` : null}
      ${o.complaint ? html`<div className="eta" style=${{marginTop:'8px'}}>
        You told us: "${o.complaint.type}"${o.complaint.text ? ' ("' + o.complaint.text + '")' : ''} ${o.complaint.status === 'open' ? html`<span className="pill saf">The team is discussing it…</span>` : html`<span className="pill green">Resolved</span>`}
      </div>` : null}
      ${(o.refund > 0 || o.comps.length || o.shopNote) ? html`<div className="gift">
        <b>🎁 From Rasoi to you</b>
        ${o.refund > 0 ? html`<div>${rupee(o.refund)} refunded to you.</div>` : null}
        ${o.comps.map(function(c, i){ return html`<div key=${i}>${c}</div>`; })}
        ${o.shopNote ? html`<div style=${{fontStyle:'italic', marginTop:'2px'}}>"${o.shopNote}" (Manager Arjun)</div>` : null}
      </div>` : null}
    </div>`;
  }
  function CustomerTab(p){
    var s = p.s; var now = useNow(1000); var mode = useStore(meta).mode;
    var cartS = useState({}); var cart = cartS[0], setCart = cartS[1];
    var nameS = useState(function(){ try { return localStorage.getItem('rasoi_name') || ''; } catch(e){ return ''; } });
    var pendS = useState(null); var pending = pendS[0];
    var msgS = useState('');
    function setQty(id, q){ var c = {}; for (var k in cart) c[k] = cart[k]; if (q <= 0) delete c[id]; else c[id] = Math.min(q, 5, s.items[id].stock); setCart(c); }
    var lines = Object.keys(cart).filter(function(id){ return cart[id] > 0; }).map(function(id){ return {id:id, qty:cart[id], ok:isAvailable(s,id,now), price:effPrice(s,id,now), name:MENU_BY[id].name}; });
    var total = lines.reduce(function(t,l){ return t + (l.ok ? l.price*l.qty : 0); }, 0);
    var count = lines.reduce(function(t,l){ return t + l.qty; }, 0);
    var mine = s.orders.filter(function(o){ return o.custId === CUST_ID; }).slice().reverse();
    function place(){
      var good = lines.filter(function(l){ return l.ok; }); if (!good.length) return;
      var ref = 'i' + uid(); var nm = nameS[0].trim() || 'Guest';
      try { localStorage.setItem('rasoi_name', nm); } catch(e){}
      msgS[1](''); pendS[1]({ref:ref, at:Date.now()}); setCart({});
      sendIntent({kind:'order', ref:ref, custId:CUST_ID, name:nm, cart:good.map(function(l){ return {id:l.id, qty:l.qty}; })}).then(function(ok){ if (!ok){ pendS[1](null); msgS[1]('Could not reach the kitchen. Please try again.'); } });
    }
    useEffect(function(){
      if (!pending) return;
      if (s.orders.some(function(o){ return o.ref === pending.ref; })){ pendS[1](null); return; }
      var n = s.notices.filter(function(x){ return x.ref === pending.ref; })[0];
      if (n){ pendS[1](null); msgS[1](n.msg); return; }
      if (now - pending.at > 14000){ pendS[1](null); msgS[1]('The kitchen did not answer. Please try again.'); }
    }, [s, now, pending]);
    function reorder(o){ var c = {}; o.items.forEach(function(l){ if (isAvailable(s, l.id, now)) c[l.id] = Math.min(l.qty, s.items[l.id].stock, 5); }); setCart(c); try { document.getElementById('cart').scrollIntoView({behavior:'smooth', block:'center'}); } catch(e){} }
    var offers = s.offers.filter(function(o){ return o.until > now; });
    return html`<div>
      ${offers.map(function(o){ return html`<div key=${o.id} className="banner offer">🎉 <b>${o.pct}% off ${o.itemId === 'all' ? 'everything' : MENU_BY[o.itemId].name}</b> <span>Ends in ${simDur(o.until - now)}</span></div>`; })}
      ${s.slowUntil > now ? html`<div className="banner busy">🔥 The kitchen is catching up. Orders may take a little longer right now.</div>` : null}
      <div className="cust">
        <div className="menu">
          ${MENU.map(function(m){
            var it = s.items[m.id]; var paused = it.pausedUntil > now; var out = it.stock <= 0; var price = effPrice(s, m.id, now);
            var off = offerFor(s, m.id, now); var adj = adjFor(s, m.id, now); var q = cart[m.id] || 0;
            return html`<div key=${m.id} className=${'dish ' + (out || paused ? 'off' : '')}>
              ${out ? html`<span className="tag out">Sold out</span>` : paused ? html`<span className="tag out">Paused</span>` : off ? html`<span className="tag">${off.pct}% off</span>` : adj && adj.pct > 0 ? html`<span className="tag up">Rush price</span>` : adj ? html`<span className="tag">Price drop</span>` : null}
              <div className="em">${m.emoji}</div>
              <h3>${m.name}</h3>
              <div className="meta"><span>⏱ ${m.prep}s prep</span><span style=${{color: !out && it.stock <= 2 ? 'var(--red)' : '', fontWeight: !out && it.stock <= 2 ? 600 : 400}}>${out ? 'Back soon' : paused ? 'Chef paused it' : it.stock <= 2 ? 'Only ' + it.stock + ' left' : it.stock + ' left'}</span></div>
              <div className="row">
                <span className="price num">${price !== m.price ? html`<s>₹${m.price}</s>` : null}₹${price}</span>
                <span className="step">
                  ${q > 0 ? html`<button aria-label=${'Remove one ' + m.name} onClick=${function(){ setQty(m.id, q-1); }}>−</button><b className="num">${q}</b><button aria-label=${'Add one ' + m.name} disabled=${out || paused || q >= it.stock} onClick=${function(){ setQty(m.id, q+1); }}>+</button>`
                    : html`<button className="add" disabled=${out || paused} onClick=${function(){ setQty(m.id, 1); }}>Add</button>`}
                </span>
              </div>
            </div>`;
          })}
        </div>
        <div className="side">
          <div className="card" id="cart">
            <h2>🧺 Your cart</h2>
            ${lines.length ? lines.map(function(l){ return html`<div key=${l.id} className="cart-line"><span>${l.qty}× ${l.name}${l.ok ? '' : ' (not available now)'}</span><span className="num">${l.ok ? rupee(l.price*l.qty) : '—'}</span></div>`; }) : html`<div className="empty">Pick something tasty from the menu.</div>`}
            <div className="total"><span>Total</span><span className="num">${rupee(total)}</span></div>
            <label className="field" htmlFor="cust-name">Your name
              <input id="cust-name" placeholder="e.g. Priya" maxLength="24" value=${nameS[0]} onChange=${function(e){ nameS[1](e.target.value); }} />
            </label>
            <button className="btn primary" style=${{width:'100%'}} disabled=${!total || !!pending} onClick=${place}>${pending ? 'Sending to the kitchen…' : 'Place order · ' + rupee(total)}</button>
            ${msgS[0] ? html`<div className="banner busy" style=${{marginTop:'10px', marginBottom:0}}>${msgS[0]}</div>` : null}
            ${mode === 'solo' ? null : html`<div className="note">Your order shows up live on the Kitchen dashboard.</div>`}
          </div>
          <div className="card">
            <h2>📦 Your orders</h2>
            ${mine.length ? mine.slice(0,6).map(function(o){ return html`<${OrderCard} key=${o.id} order=${o} now=${now} onReorder=${reorder} />`; }) : html`<div className="empty">No orders yet. Place one and track it here, step by step.</div>`}
          </div>
        </div>
      </div>
      ${count > 0 ? html`<button className="cartbar" onClick=${function(){ try { document.getElementById('cart').scrollIntoView({behavior:'smooth', block:'start'}); } catch(e){} }}><span>${count} item${count > 1 ? 's' : ''} in cart</span><span className="num">${rupee(total)} · Checkout ↓</span></button>` : null}
    </div>`;
  }

  /* ---------------- Kitchen dashboard ---------------- */
  function KitchenTab(p){
    var s = p.s; var now = useNow(1000); var confirmS = useState(false);
    var net = s.kpi.revenue - s.kpi.refunds; var rev = useCountUp(net); var refundsShown = useCountUp(s.kpi.refunds);
    var avg = s.kpi.delivered ? s.kpi.deliverMsSum / s.kpi.delivered : 0; var rating = ratingOf(s);
    var rush = s.rushUntil > now; var active = activeOrders(s);
    var recent = s.orders.filter(function(o){ return o.status === 'delivered'; }).slice(-5).reverse();
    var queue = active.slice().reverse().concat(recent);
    var pauses = MENU.filter(function(m){ return s.items[m.id].pausedUntil > now; });
    var offers = s.offers.filter(function(o){ return o.until > now; }); var adjs = s.priceAdj.filter(function(a){ return a.until > now; });
    var complaints = s.complaints.slice().reverse();
    function reset(){ if (!confirmS[0]){ confirmS[1](true); setTimeout(function(){ confirmS[1](false); }, 3500); return; } confirmS[1](false); sendIntent({kind:'reset'}); }
    function pillFor(o){ var late = isLate(o, now); var cls = o.status === 'delivered' ? (o.late ? 'red' : 'green') : late ? 'red' : o.status === 'cooking' ? 'saf' : o.status === 'out' ? 'blue' : ''; return html`<span className=${'pill ' + cls}>${STAGE_LABEL[o.status]}${late && o.status !== 'delivered' ? ' · late' : o.late ? ' · late' : ''}</span>`; }
    return html`<div>
      <div className="controls">
        <button className=${'btn ' + (rush ? 'hot' : 'primary')} disabled=${rush} onClick=${function(){ sendIntent({kind:'rush'}); }}>${rush ? '🔥 Rush hour · ' + Math.ceil((s.rushUntil - now)/1000) + 's left' : '🔥 Start rush hour'}</button>
        <button className=${'switch ' + (s.simOn ? 'on' : '')} role="switch" aria-checked=${s.simOn} onClick=${function(){ sendIntent({kind:'sim', on:!s.simOn}); }}><i></i>Simulated customers</button>
        <button className="btn" onClick=${function(){ sendIntent({kind:'restock'}); }}>📦 Restock all</button>
        <button className="btn danger" onClick=${reset}>${confirmS[0] ? 'Tap again to reset' : '↺ Reset demo'}</button>
      </div>
      <div className="kpis">
        <div className="kpi hero"><label>Revenue today</label><b className="num">${rupee(rev)}</b><span>after refunds</span></div>
        <div className="kpi"><label>Orders</label><b className="num">${s.kpi.orders}</b><span>${active.length} in the kitchen now</span></div>
        <div className="kpi"><label>Avg delivery</label><b className="num">${avg ? simDur(avg) : '—'}</b><span>door to door</span></div>
        <div className="kpi"><label>Refunds given</label><b className="num">${rupee(refundsShown)}</b><span>${s.kpi.freebies} freebie${s.kpi.freebies === 1 ? '' : 's'} sent</span></div>
        <div className="kpi"><label>Customer rating</label><b className="num">${rating.toFixed(1)}<span style=${{fontSize:'16px'}}> / 5</span></b><span>${'★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating))}</span></div>
      </div>
      <div className="kgrid">
        <div className="col">
          <div className="card">
            <h2>🧾 Live order queue <small>${active.length > 6 ? 'Queue is long!' : active.length + ' active'}</small></h2>
            ${queue.length ? queue.map(function(o){
              var left = o.placedAt + o.etaMs - now;
              return html`<div key=${o.id} className="qrow">
                <span className="no num">#${o.no}</span>
                <span><b>${o.name}</b> ${o.sim ? null : html`<span className="pill saf">Live customer</span>`} <span className="num" style=${{color:'var(--ink-2)'}}>· ${rupee(o.total)}${o.refund ? ' (−' + rupee(o.refund) + ')' : ''}</span></span>
                <span style=${{display:'flex', gap:'6px', alignItems:'center'}}>${o.status !== 'delivered' && left > 0 ? html`<span className="eta num">${simDur(left)}</span>` : null}${pillFor(o)}</span>
                <span className="it">${o.items.map(function(l){ return l.qty + '× ' + l.name; }).join(', ')}</span>
              </div>`;
            }) : html`<div className="empty">No orders yet. Turn on simulated customers or start a rush hour.</div>`}
          </div>
          <div className="card">
            <h2>😤 Complaints <small>${complaints.filter(function(c){ return c.status === 'open'; }).length} open</small></h2>
            ${complaints.length ? complaints.slice(0,8).map(function(c){ return html`<div key=${c.id} className="cmp">
              <b>#${c.orderNo} ${c.name}</b> · ${c.type} ${c.status === 'open' ? html`<span className="pill saf">Agents are discussing</span>` : html`<span className="pill green">Resolved</span>`}
              ${c.text ? html`<p>"${c.text}"</p>` : null}
              ${c.resolution ? html`<p>→ ${c.resolution}</p>` : null}
            </div>`; }) : html`<div className="empty">No complaints. Touch wood.</div>`}
          </div>
        </div>
        <div className="col">
          <div className="card">
            <h2>📦 Stock</h2>
            ${MENU.map(function(m){ var it = s.items[m.id]; var low = it.stock <= 2; var pct = Math.min(100, it.stock / Math.max(m.stock, it.stock, 1) * 100);
              return html`<div key=${m.id} className=${'srow ' + (low ? 'low' : '')}>
                <span>${m.emoji} ${m.name}</span>
                <div className=${'bar ' + (low ? 'low' : it.stock <= 4 ? 'mid' : '')}><i style=${{width: Math.max(pct, it.stock > 0 ? 4 : 0) + '%'}}></i></div>
                <span className="n num">${it.stock <= 0 ? 'Out' : it.stock}</span>
              </div>`; })}
          </div>
          <div className="card">
            <h2>🏷️ Offers and kitchen rules</h2>
            ${offers.map(function(o){ return html`<div key=${o.id} className="line"><span><b>${o.pct}% off</b> ${o.itemId === 'all' ? 'everything' : MENU_BY[o.itemId].name}</span><span className="pill saf num">ends in ${simDur(o.until - now)}</span></div>`; })}
            ${adjs.map(function(a){ return html`<div key=${a.id} className="line"><span><b>${a.pct > 0 ? 'Price +' : 'Price −'}${Math.abs(a.pct)}%</b> ${MENU_BY[a.itemId].name}</span><span className="pill blue num">ends in ${simDur(a.until - now)}</span></div>`; })}
            ${pauses.map(function(m){ return html`<div key=${m.id} className="line"><span><b>Paused</b> ${m.name}</span><span className="pill red num">back in ${simDur(s.items[m.id].pausedUntil - now)}</span></div>`; })}
            ${s.slowUntil > now ? html`<div className="line"><span><b>Intake slowed</b> fewer new orders</span><span className="pill red num">${simDur(s.slowUntil - now)} left</span></div>` : null}
            ${!offers.length && !adjs.length && !pauses.length && !(s.slowUntil > now) ? html`<div className="empty">Nothing active. The agents will change that soon.</div>` : null}
          </div>
        </div>
      </div>
      <div className="note">Demo clock: 1 real second is 3 kitchen seconds, so a 90s Thali cooks in about 30 real seconds.</div>
    </div>`;
  }

  /* ---------------- Agent Room ---------------- */
  var TOPICS = [{id:'', label:'All topics'}, {id:'complaint', label:'Complaints'}, {id:'stock', label:'Stock'}, {id:'load', label:'Queue and rush'}, {id:'strategy', label:'Strategy'}, {id:'ask', label:'Questions asked'}, {id:'chat', label:'Side chatter'}];
  function topicOf(t){ return t === 'complaint' ? 'complaint' : (t === 'low_stock' || t === 'sold_out') ? 'stock' : (t === 'queue_long' || t === 'rush') ? 'load' : t === 'ask' ? 'ask' : t === 'strategy' ? 'strategy' : ''; }
  function mark(text, q){
    text = String(text == null ? '' : text); if (!q) return text;
    var out = [], low = text.toLowerCase(), i = 0, k = 0, at;
    while ((at = low.indexOf(q, i)) >= 0 && k < 20){ if (at > i) out.push(text.slice(i, at)); out.push(h('mark', {key:k++}, text.slice(at, at + q.length))); i = at + q.length; }
    if (i < text.length) out.push(text.slice(i)); return out;
  }
  function feedText(f){ return (f.text || '') + ' ' + (AGENTS[f.agent] ? AGENTS[f.agent].name : '') + (f.decision ? ' ' + f.decision.reason + ' ' + f.effect + ' ' + f.decision.action + ' manager arjun decision' : ''); }
  function AgentRoom(p){
    var s = p.s; var m = useStore(meta); var ref = useRef(null); var stick = useRef(true);
    var qS = useState(''), whoS = useState(''), topicS = useState(''), askS = useState(''), copyS = useState('');
    var q = qS[0].trim().toLowerCase(), who = whoS[0], topic = topicS[0]; var filtering = !!(q || who || topic);
    var last = s.feed[s.feed.length - 1]; var speaking = s.debating && last && last.kind === 'msg' && last.debateId === s.debating.id ? last.agent : '';
    var etypeBy = {}; s.feed.forEach(function(f){ if (f.kind === 'event') etypeBy[f.debateId] = f.etype || ''; });
    function hit(f){
      if (who === 'decisions'){ if (f.kind !== 'decision') return false; }
      else if (who){ if (!((f.kind === 'msg' || f.kind === 'chat') && f.agent === who)) return false; }
      if (topic){ var t = f.kind === 'chat' ? 'chat' : topicOf(etypeBy[f.debateId]); if (t !== topic) return false; }
      if (q && feedText(f).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }
    var shown = s.feed, hits = 0;
    if (filtering){
      var keep = {}; s.feed.forEach(function(f){ if (f.kind !== 'event' && hit(f)){ hits++; if (f.debateId) keep[f.debateId] = 1; } });
      shown = s.feed.filter(function(f){ return f.kind === 'event' ? (keep[f.debateId] || (!who && hit(f))) : hit(f); });
    }
    useEffect(function(){ var el = ref.current; if (el && stick.current && !filtering) el.scrollTop = el.scrollHeight; }, [s.feed.length, !!s.debating, filtering]);
    function onScroll(){ var el = ref.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140; }
    function clear(){ qS[1](''); whoS[1](''); topicS[1](''); }
    function jump(id){ clear(); stick.current = false; setTimeout(function(){ try { var el = document.getElementById('fe-' + id); if (el){ el.scrollIntoView({block:'center'}); el.classList.add('flash'); setTimeout(function(){ el.classList.remove('flash'); }, 1600); } } catch(e){} }, 60); }
    function copy(){
      var lines = shown.map(function(f){ var t = '[' + clock(f.at) + '] ';
        if (f.kind === 'event') return '\n' + t + '--- ' + f.text + ' ---';
        if (f.kind === 'decision') return t + 'DECISION by Manager Arjun: ' + f.decision.action + ' | ' + f.decision.reason + ' | ' + f.effect;
        return t + (AGENTS[f.agent] ? AGENTS[f.agent].name : f.agent) + ': ' + f.text; }).join('\n');
      try { navigator.clipboard.writeText(lines).then(function(){ copyS[1]('Copied'); }, function(){ copyS[1]('Copy blocked here'); }); } catch(e){ copyS[1]('Copy blocked here'); }
      setTimeout(function(){ copyS[1](''); }, 2000);
    }
    function ask(e){ if (e && e.preventDefault) e.preventDefault(); var t = askS[0].trim(); if (!t) return; var nm = 'A judge'; try { nm = localStorage.getItem('rasoi_name') || nm; } catch(_){} sendIntent({kind:'ask', text:t, name:nm}); askS[1](''); stick.current = true; }
    var aiText = !m.aiOn ? 'Claude is switched off. The agents are using their scripted lines.'
      : m.ai === 'checking' ? 'Checking whether Claude is available here…'
      : m.ai === 'none' ? 'Claude is not available in this view, so the agents are using scripted backup lines.'
      : m.mode === 'client' ? 'Debates run on the device hosting the kitchen and appear here live.'
      : 'Claude writes each debate live. If it is slow or says no, scripted lines take over within 8 seconds.';
    var decisions = s.feed.filter(function(f){ return f.kind === 'decision'; }).slice(-8).reverse();
    var totalWins = Math.max(1, s.wins.kavya + s.wins.rohan + s.wins.meera);
    var chips = [{id:'', label:'Everything'}, {id:'decisions', label:'⚖️ Decisions'}, {id:'kavya', label:'👩‍🍳 Kavya'}, {id:'rohan', label:'📣 Rohan'}, {id:'meera', label:'🎧 Meera'}];
    return html`<div className="room">
      <div className="roster-col">
        <div className="roster">
          ${['kavya','rohan','meera','arjun'].map(function(id){ var a = AGENTS[id]; var w = s.wins[id];
            return html`<div key=${id} className=${'agent ' + (speaking === id || (id === 'arjun' && s.debating && !speaking) ? 'live' : '')} style=${{'--c':a.color}}>
              <div className="ava">${a.emoji}</div>
              <div><b>${a.name}</b><em>${a.role}</em></div>
              <p>${a.goal}</p>
              ${id === 'arjun' ? html`<div className="wins"><span>${s.feed.filter(function(f){ return f.kind === 'decision'; }).length} rulings in this feed</span></div>`
                : html`<div className="wins"><span className="num">${w} win${w === 1 ? '' : 's'}</span><div className="wbar"><i style=${{width:(w/totalWins*100) + '%'}}></i></div></div>`}
            </div>`; })}
        </div>
        <div className="card dlog">
          <h2>⚖️ Decision log <small>tap to jump</small></h2>
          ${decisions.length ? decisions.map(function(f){ return html`<button key=${f.id} className="dl" onClick=${function(){ jump(f.id); }}>
            <span className="dl-h"><span className="pill green">${f.decision.action}</span><time className="num">${clock(f.at)}</time></span>
            <span>${f.effect}</span>
          </button>`; }) : html`<div className="empty">No decisions yet.</div>`}
        </div>
      </div>
      <div className="war">
        <div className="war-h">
          <h2>Agent Room</h2>
          <span className="live"><i></i>${s.debating ? 'DEBATE IN PROGRESS' : 'LISTENING FOR EVENTS'}</span>
          <span className="sp">
            <button className="btn" role="switch" aria-checked=${m.aiOn} onClick=${function(){ setMeta({aiOn:!m.aiOn}); }}>${m.aiOn ? '🧠 Claude: on' : '📜 Claude: off'}</button>
            <button className="btn gold" disabled=${!!s.debating || s.debateQueue.length > 0} onClick=${function(){ sendIntent({kind:'huddle'}); }}>Call a huddle now</button>
          </span>
        </div>
        <div className="aistat">${aiText}${s.debateQueue.length ? ' · ' + s.debateQueue.length + ' more topic' + (s.debateQueue.length > 1 ? 's' : '') + ' waiting' : ''}</div>
        <div className="tools">
          <input id="feed-search" className="search" type="search" placeholder="Search the conversation, e.g. refund, Thali, Hetal" value=${qS[0]} onChange=${function(e){ qS[1](e.target.value); }} />
          <select id="feed-topic" className="search sel" aria-label="Topic" value=${topic} onChange=${function(e){ topicS[1](e.target.value); }}>${TOPICS.map(function(t){ return html`<option key=${t.id} value=${t.id}>${t.label}</option>`; })}</select>
          <button className="btn" onClick=${copy}>${copyS[0] || 'Copy transcript'}</button>
          <div className="fchips">
            ${chips.map(function(c){ return html`<button key=${c.id} className=${'fchip ' + (who === c.id ? 'on' : '')} aria-pressed=${who === c.id} onClick=${function(){ whoS[1](c.id); }}>${c.label}</button>`; })}
            ${filtering ? html`<span className="fcount">${hits} match${hits === 1 ? '' : 'es'} · <button className="link" onClick=${clear}>clear filters</button></span>` : html`<span className="fcount">${s.feed.length} entries</span>`}
          </div>
        </div>
        <div className="feed" ref=${ref} onScroll=${onScroll}>
          ${filtering && !shown.length ? html`<div className="typing">Nothing matches. Try a dish, a customer name, or an action like "refund".</div>` : null}
          ${shown.map(function(f){
            if (f.kind === 'event') return html`<div key=${f.id} id=${'fe-' + f.id} className="evt">${f.icon} ${mark(f.text, q)}<time>${clock(f.at)}</time></div>`;
            if (f.kind === 'decision'){ var d = f.decision; return html`<div key=${f.id} id=${'fe-' + f.id} className="dec">
              <div className="dec-h"><span className="gavel">⚖️</span><b>Manager Arjun</b><span className="stamp">DECISION</span><span className="pill green">${d.action}</span><time>${clock(f.at)}</time></div>
              <div className="why">"${mark(d.reason, q)}"</div>
              <div className="fx">→ ${mark(f.effect, q)}</div>
              <code>${JSON.stringify({action:d.action, target:d.target, value:d.value, reason:d.reason})}</code>
              <div className="src">${f.source === 'ai' ? 'Written live by Claude' : 'Scripted backup debate'}</div>
            </div>`; }
            var a = AGENTS[f.agent] || AGENTS.kavya; var right = f.agent === 'rohan';
            return html`<div key=${f.id} id=${'fe-' + f.id} className=${'msg ' + (right ? 'r ' : '') + (f.kind === 'chat' ? 'chatter ' : '') + (f.re ? 're' : '')} style=${{'--c':a.color}}>
              <div className="mava">${a.emoji}</div>
              <div className="bub"><div className="who"><b>${a.name}</b><span>${f.kind === 'chat' ? 'side chatter' : f.re ? 'after the ruling' : a.role}</span><time>${clock(f.at)}</time></div><p>${mark(f.text, q)}</p></div>
            </div>`;
          })}
          ${s.debating && !filtering ? html`<div className="typing"><i></i><i></i><i></i>${last && last.kind === 'msg' && last.debateId === s.debating.id ? 'The argument continues…' : 'The agents are arguing…'}</div>` : null}
        </div>
        <form className="askbar" onSubmit=${ask}>
          <input id="ask-team" className="search" maxLength="140" placeholder="Ask the team anything, e.g. Should we launch a Diwali combo?" value=${askS[0]} onChange=${function(e){ askS[1](e.target.value); }} />
          <button type="submit" className="btn gold" disabled=${!askS[0].trim()}>Ask the team</button>
        </form>
      </div>
    </div>`;
  }

  /* ---------------- App shell ---------------- */
  function App(){
    var s = useStore(store); var m = useStore(meta);
    var tabS = useState(hashTab() || 'customer'); var tab = tabS[0];
    var toastS = useState([]); var seen = useRef(null); var readS = useState(function(){ return store.get().seq; }); var mineRef = useRef(null);
    function toast(t){ toastS[1](function(list){ return list.concat([t]).slice(-3); }); setTimeout(function(){ toastS[1](function(list){ return list.filter(function(x){ return x.id !== t.id; }); }); }, 5200); }
    useEffect(function(){ if ((tab === 'agents' && readS[0] !== s.seq) || s.seq < readS[0]) readS[1](s.seq); }, [tab, s.seq]);
    useEffect(function(){
      var cur = {}; s.orders.forEach(function(o){ if (o.custId === CUST_ID) cur[o.id] = {st:o.status, g:o.refund + o.comps.length, no:o.no}; });
      var prev = mineRef.current; mineRef.current = cur; if (!prev) return;
      Object.keys(cur).forEach(function(id){ var a = cur[id], b = prev[id]; if (!b) return;
        if (a.st !== b.st) toast({id:id + a.st, title:'🛵 YOUR ORDER #' + a.no, text:a.st === 'delivered' ? 'Delivered. Enjoy your food!' : 'Now: ' + STAGE_LABEL[a.st], plain:true});
        if (a.g !== b.g) toast({id:id + 'g' + a.g, title:'🎁 FROM RASOI', text:'The team sent you something for order #' + a.no + '. See the Customer tab.', plain:true}); });
    }, [s.orders]);
    useEffect(function(){ function on(){ var t = hashTab(); if (t) tabS[1](t); } window.addEventListener('hashchange', on); return function(){ window.removeEventListener('hashchange', on); }; }, []);
    function go(t){ tabS[1](t); try { location.hash = t; } catch(e){} }
    useEffect(function(){
      var decs = s.feed.filter(function(f){ return f.kind === 'decision'; }); var lastD = decs[decs.length - 1];
      if (!lastD) return; if (seen.current === null){ seen.current = lastD.id; return; }
      if (seen.current === lastD.id) return; seen.current = lastD.id;
      if (Date.now() - lastD.at > 15000) return;
      toast({id:lastD.id, title:'⚖️ MANAGER DECISION', text:lastD.effect});
    }, [s.feed]);
    var active = activeOrders(s).length; var unread = 0;
    if (tab !== 'agents'){ for (var i = s.feed.length - 1; i >= 0; i--){ if (parseInt(String(s.feed[i].id).slice(1), 10) > readS[0]) unread++; else break; } }
    var modeText = m.mode === 'host' ? 'Shared kitchen · this device runs it' : m.mode === 'client' ? 'Shared kitchen · connected' : m.shared === 'checking' ? 'Connecting…' : 'This device only';
    return html`<div>
      <header className="top"><div className="top-in">
        <div className="brand"><div className="logo">🍲</div><div><h1>Rasoi Cloud Kitchen<span lang="gu">રસોઈ</span></h1><p>Ahmedabad · run by a small team of AI agents</p></div></div>
        <span className=${'mode ' + (m.mode === 'solo' ? 'solo' : '')} title=${m.shared === 'readonly' ? 'You have view-only access, so this device runs its own copy.' : ''}><i></i>${modeText}</span>
        <nav className="tabs" aria-label="Sections">
          ${TABS.map(function(t){ return html`<button key=${t.id} className=${'tab ' + (tab === t.id ? 'on' : '')} aria-current=${tab === t.id ? 'page' : null} onClick=${function(){ go(t.id); }}>
            <span>${t.icon}</span>${t.label}${t.id === 'kitchen' && active ? html`<span className="dot num">${active}</span>` : null}${t.id === 'agents' && unread ? html`<span className=${'dot ' + (s.debating ? 'hot' : '')}>${unread > 99 ? '99+' : unread}</span>` : null}
          </button>`; })}
        </nav>
      </div></header>
      <main className="wrap">
        ${tab === 'customer' ? html`<${CustomerTab} s=${s} />` : tab === 'kitchen' ? html`<${KitchenTab} s=${s} />` : html`<${AgentRoom} s=${s} />`}
      </main>
      <div className="toasts" aria-live="polite">${toastS[0].map(function(t){ return html`<div key=${t.id} className=${'toast ' + (t.plain ? 'plain' : '')}><b>${t.title}</b>${t.text}</div>`; })}</div>
    </div>`;
  }

  /* If the UI ever throws, show a reload button instead of a blank page. The kitchen keeps running underneath. */
  class Safe extends React.Component {
    constructor(p){ super(p); this.state = {err:false}; }
    static getDerivedStateFromError(){ return {err:true}; }
    componentDidCatch(e){ try { console.error('ui', e); } catch(_){} }
    render(){ var self = this; if (this.state.err) return h('div', {className:'boot'}, 'Something hiccuped on screen. ', h('button', {className:'btn primary', onClick:function(){ self.setState({err:false}); }}, 'Show the kitchen again')); return this.props.children; }
  }
  var root = document.getElementById('root');
  ReactDOM.createRoot(root).render(h(Safe, null, h(App)));
}
