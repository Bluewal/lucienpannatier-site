(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var typed = document.getElementById('typed');
  var idblock = document.getElementById('idblock');
  if (typed && idblock){
    var cmd = 'whoami';
    var show = function(){ idblock.classList.add('show'); };
    if (reduce){ typed.textContent = cmd; show(); }
    else {
      var i = 0;
      (function step(){
        if (i <= cmd.length){ typed.textContent = cmd.slice(0,i); i++; setTimeout(step, 85); }
        else { setTimeout(show, 260); }
      })();
    }
  }

  // "now" pill: a label picked at random from the current Valais time slot.
  // Purely clock and calendar based; a new label is drawn only when the slot changes.
  var NOW = {
    A: ['brewing coffee', 'steeping tea', 'sudo make coffee', 'least privilege, maximum caffeine', 'zero trust, full mug', 'phishing-resistant, caffeine-dependent'],
    B: ['securing things', 'hardening the blue wall', 'report-only before enforce', 'verifying logs before blocking', 'applying least privilege', "reading logs so you don't have to", 'making inherited things defensible', 'writing docs future me will thank me for'],
    C: ['refueling', 'tea break', 'sleep 3600', 'cooking something real'],
    D: ["it's Patch Tuesday", 'reading release notes', 'patching all the things'],
    E: ['breaking the homelab', 'fixing what I broke', 'snapshot first, then chaos', 'self-hosting one more thing', 'docker compose up -d', 'chasing Valais by night', 'training on Mt. Silver'],
    F: ['shooting photos', 'chasing light', 'cooking something slow', 'training on Mt. Silver', 'steeping a second pot', 'touching grass (verified)'],
    G: ['idle', 'dreaming in YAML', 'cron jobs only', "logs rotate, I don't"]
  };
  var slotOf = function(wd, day, m){ // wd: 0=Sun..6=Sat, day: day of month, m: minutes since midnight
    if (m < 360 || m >= 1350) return 'G';  // 22:30-06:00
    if (m < 540) return 'A';               // 06:00-09:00
    if (m >= 1050) return 'E';             // 17:30-22:30
    if (wd === 0 || wd === 6) return 'F';  // weekend 09:00-17:30
    if (m >= 720 && m < 810) return 'C';   // weekday 12:00-13:30
    return (wd === 2 && day >= 8 && day <= 14) ? 'D' : 'B'; // second Tuesday of the month: Patch Tuesday
  };

  var clock = document.getElementById('clock');
  var now = document.getElementById('now');
  var line = document.getElementById('day');  // the day going by, under the title bar
  if (clock){
    var fmt = null, slot = null;
    try { fmt = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',weekday:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}); } catch(e){}
    var WD = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
    var tick = function(){
      var d = new Date(), p = {};
      if (fmt) fmt.formatToParts(d).forEach(function(x){ p[x.type] = x.value; });
      else p = { weekday: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()], day: d.getDate(), hour: ('0'+d.getHours()).slice(-2), minute: ('0'+d.getMinutes()).slice(-2) };
      var m = (+p.hour) * 60 + (+p.minute);
      clock.textContent = p.hour + ':' + p.minute;
      if (line) line.style.setProperty('--now', (m / 1440).toFixed(4));
      if (!now) return;
      var s = slotOf(WD[p.weekday], +p.day, m);
      if (s !== slot){ slot = s; now.textContent = NOW[s][Math.floor(Math.random() * NOW[s].length)]; }
    };
    if (reduce) tick(); else setTimeout(tick, 250);  // the line runs up to now once the page is drawn
    setInterval(tick, 5000);
  }

  // Swiss Cyber Watch section, fed by swisscyberwat.ch/data/latest.json: the last 7 days, as the dashboard
  // shows them by default (summary.week; the 30-day summary if an older file has none). The map is drawn as
  // on the dashboard: a radar sweep when it first comes into view, the grid warmed around the places hit
  // (by the age of their latest incident), a sonar ping on those of the last 24 hours.
  // Text only (textContent), http(s) links only; if anything fails, the live part stays hidden and the
  // section keeps its static text and links.
  var live = document.getElementById('watchLive');
  if (live && window.fetch){
    var NS = 'http://www.w3.org/2000/svg', DAY = 86400000;
    var REDUCED = reduce;
    var LABEL = { incident: 'incident', law: 'law', advisory: 'advisory', policy: 'policy' };
    var CLS = { incident: 'crit', law: 'info', advisory: 'warn', policy: 'info' };
    var ago = function(iso){
      var t = Date.parse(iso); if (isNaN(t)) return '';
      var h = Math.max(0, (Date.now() - t) / 3600000);
      if (h < 1) return 'just now';
      if (h < 24) return Math.round(h) + ' h ago';
      var d = Math.round(h / 24); return d === 1 ? 'yesterday' : d + ' days ago';
    };
    var day = function(iso){ var t = Date.parse(iso); return isNaN(t) ? '' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
    var num = function(v){ return (typeof v === 'number' && isFinite(v)) ? String(v) : '–'; };
    var svgEl = function(tag, attrs){ var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; };
    var el = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    var slug = function(name){ return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };

    // Seven bars for a tile, scaled to the week's highest day.
    var spark = function(box, values, title){
      if (!box || !values.length) return;
      var max = Math.max.apply(null, values.concat([1])), w = 70, h = 18, bw = w / values.length;
      var s = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none' });
      values.forEach(function(v, i){
        var bh = v ? Math.max(2, (v / max) * h) : 1;
        var r = svgEl('rect', { x: (i * bw + 1).toFixed(1), y: (h - bh).toFixed(1), width: (bw - 2).toFixed(1), height: bh.toFixed(1), 'class': v ? 'on' : 'off' });
        r.style.animationDelay = (i * 60) + 'ms';
        s.appendChild(r);
      });
      var t = svgEl('title', {}); t.textContent = title; s.appendChild(t);
      box.appendChild(s);
    };

    // Names placed where they fit: right of the point, else left, above, below; recent places first.
    var placeLabels = function(entries, W, H, font){
      var f = font / 11, CHAR = 6.7 * f, placed = [];
      var points = entries.map(function(e){ return { x0: e.cx - e.size - 2, y0: e.cy - e.size - 2, x1: e.cx + e.size + 2, y1: e.cy + e.size + 2 }; });
      var free = function(b){
        if (b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H) return false;
        return !points.concat(placed).some(function(o){ return b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0; });
      };
      entries.slice().sort(function(a, b){ return (b.newest - a.newest) || (b.n - a.n); }).forEach(function(e){
        var w = e.name.length * CHAR, d = e.size + 4, cx = e.cx, cy = e.cy;
        var spots = [
          { x: cx + d, y: cy + 4 * f, anchor: 'start', box: { x0: cx + d, y0: cy - 8 * f, x1: cx + d + w, y1: cy + 6 * f } },
          { x: cx - d, y: cy + 4 * f, anchor: 'end', box: { x0: cx - d - w, y0: cy - 8 * f, x1: cx - d, y1: cy + 6 * f } },
          { x: cx, y: cy - d - 1, anchor: 'middle', box: { x0: cx - w / 2, y0: cy - d - 12 * f, x1: cx + w / 2, y1: cy - d + 1 } },
          { x: cx, y: cy + d + 10 * f, anchor: 'middle', box: { x0: cx - w / 2, y0: cy + d - 2, x1: cx + w / 2, y1: cy + d + 11 * f } }
        ];
        for (var i = 0; i < spots.length; i++){
          if (!free(spots[i].box)) continue;
          placed.push(spots[i].box);
          var t = svgEl('text', { x: spots[i].x.toFixed(1), y: spots[i].y.toFixed(1), 'text-anchor': spots[i].anchor });
          t.textContent = e.name; e.g.appendChild(t);
          break;
        }
      });
    };

    var drawMap = function(m, places, recent){
      var box = document.getElementById('watchMap');
      var W = +m.w || 640, H = +m.h || 400, SX = W / 2, SY = H / 2, TURN = 1400, now = Date.now();
      var sweep = !REDUCED && 'IntersectionObserver' in window;
      var root = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
      var grid = m.dots.map(function(p){
        var x = +p[0], y = +p[1], c = svgEl('circle', { cx: x, cy: y, r: 2.6, 'class': 'px' });
        var turn = ((Math.atan2(x - SX, SY - y) / (2 * Math.PI)) + 1) % 1;
        c.style.animationDelay = Math.round(sweep ? turn * TURN : x * 1.2) + 'ms';
        root.appendChild(c);
        return { c: c, x: x, y: y };
      });
      if (sweep){
        var R = Math.hypot(W, H) / 2 + 10;
        var wedge = function(deg){ var a = deg * Math.PI / 180; return 'M' + SX + ',' + SY + ' L' + SX + ',' + (SY - R) + ' A' + R + ',' + R + ' 0 0 0 ' + (SX - R * Math.sin(a)).toFixed(1) + ',' + (SY - R * Math.cos(a)).toFixed(1) + ' Z'; };
        var rings = svgEl('g', { 'class': 'sweep sweep-rings' });
        [0.3, 0.6, 0.9].forEach(function(k){ rings.appendChild(svgEl('circle', { cx: SX, cy: SY, r: (R * k).toFixed(1) })); });
        var g = svgEl('g', { 'class': 'sweep' });
        g.appendChild(svgEl('path', { d: wedge(50), 'class': 'sweep-trail' }));
        g.appendChild(svgEl('path', { d: wedge(12), 'class': 'sweep-trail' }));
        g.appendChild(svgEl('line', { x1: SX, y1: SY, x2: SX, y2: SY - R, 'class': 'sweep-needle' }));
        g.style.setProperty('--turn', TURN + 'ms');
        rings.style.setProperty('--turn', TURN + 'ms');
        root.appendChild(rings); root.appendChild(g);
        box.classList.add('sweep-wait');
      }
      var hits = [], labels = [], pings = 0;
      places.forEach(function(pl){
        if (typeof pl.name !== 'string') return;
        var x = +pl.x, y = +pl.y, n = +pl.incidents || 0;
        if (!n || !isFinite(x) || !isFinite(y)) return;
        // From the start of its latest incident (first article), not its latest article: a late repeat by
        // another outlet is not a new attack (as on swisscyberwat.ch). Older data has no 'started'.
        var size = 3 + Math.min(6, Math.sqrt(n) * 2), t = Date.parse(pl.started || pl.newest || '');
        var fresh = !isNaN(t) && now - t < DAY;
        // Fades with the age of its latest incident, over the week: full in the last 24 hours, 35 % at seven days.
        var age = isNaN(t) ? 0 : Math.max(0, (now - t) / DAY - 1) / 6;
        var fade = recent ? 1 - 0.65 * Math.min(1, age) : 1;
        var a = svgEl('a', { href: 'https://swisscyberwat.ch/#place-' + slug(pl.name), target: '_blank', rel: 'noopener', 'class': 'city-a' });
        a.setAttribute('aria-label', pl.name + ': ' + n + (n === 1 ? ' incident' : ' incidents') + ', open on Swiss Cyber Watch');
        a.style.setProperty('--fade', Math.round(fade * 100) + '%');
        if (sweep){
          var blip = svgEl('circle', { cx: x, cy: y, r: size + 2, 'class': 'blip' });
          blip.style.animationDelay = Math.round((((Math.atan2(x - SX, SY - y) / (2 * Math.PI)) + 1) % 1) * TURN) + 'ms';
          a.appendChild(blip);
        }
        if (fresh){
          var ping = svgEl('circle', { cx: x, cy: y, r: size + 2, 'class': 'ping' });
          ping.style.animationDelay = ((pings++ % 5) * 0.7) + 's';
          a.appendChild(ping);
        }
        a.appendChild(svgEl('circle', { cx: x, cy: y, r: size + 2, 'class': 'ring' }));
        a.appendChild(svgEl('circle', { cx: x, cy: y, r: size, 'class': 'city' }));
        var tip = svgEl('title', {}); tip.textContent = pl.name + ': ' + n + (n === 1 ? ' incident' : ' incidents') + (isNaN(t) ? '' : ' · latest ' + ago(pl.newest)); a.appendChild(tip);
        root.appendChild(a);
        hits.push({ x: x, y: y, reach: 16 + size * 4, heat: Math.pow((fade - 0.35) / 0.65, 1.5) * 0.85 + 0.15 });
        labels.push({ g: a, name: pl.name, cx: x, cy: y, size: size, n: n, newest: isNaN(t) ? 0 : t });
      });
      // Names about 10.5 px on screen whatever the map's width (11 map units on a wide screen, more on a phone).
      var font = Math.min(26, Math.max(11, Math.round(10.5 / Math.max(0.1, (box.clientWidth || W) / W))));
      root.style.setProperty('--label', font + 'px');
      placeLabels(labels, W, H, font);
      // The grid lights up around each place hit, like an LED panel: strongest at the place, fading with the
      // distance and with the age of its latest incident.
      grid.forEach(function(d){
        var lit = 0;
        hits.forEach(function(p){ var dist = Math.hypot(d.x - p.x, d.y - p.y); if (dist < p.reach) lit = Math.max(lit, Math.pow(1 - dist / p.reach, 1.6) * p.heat); });
        if (lit > 0.03){ d.c.classList.add('lit'); d.c.style.setProperty('--lit', lit.toFixed(2)); }
      });
      box.appendChild(root);
      if (sweep){
        var io = new IntersectionObserver(function(entries){
          if (!entries.some(function(e){ return e.isIntersecting; })) return;
          io.disconnect();
          box.classList.remove('sweep-wait');
          box.classList.add('sweeping');
          setTimeout(function(){ box.classList.add('settling'); }, TURN * 0.85);
          setTimeout(function(){
            box.classList.remove('sweeping', 'settling');
            [].forEach.call(box.querySelectorAll('.sweep, .blip'), function(n){ n.parentNode.removeChild(n); });
            // At rest: the dots without light become one shape, so the pings do not make the browser redraw 1,300 of them.
            box.classList.add('still');
            var path = '', plain = box.querySelectorAll('.px:not(.lit)');
            [].forEach.call(plain, function(n){ path += 'M' + (n.getAttribute('cx') - 2.6) + ' ' + n.getAttribute('cy') + 'a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0'; n.parentNode.removeChild(n); });
            root.insertBefore(svgEl('path', { d: path, 'class': 'px' }), root.firstChild);
          }, TURN + 1000);
        }, { threshold: 0.35 });
        io.observe(box);
      }
    };

    fetch(/\.pages\.dev$/.test(location.hostname) ? '/test/latest.json' : 'https://swisscyberwat.ch/data/latest.json', { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(data){
        var sum = data && data.summary, items = (data && Array.isArray(data.items)) ? data.items : [];
        if (!sum || !sum.map || !Array.isArray(sum.map.dots)) throw new Error('no summary');
        var week = sum.week && sum.week.counts ? sum.week : null;
        var span = week ? '7 days' : '30 days';
        live.hidden = false;  // shown first: the map's labels are sized to its width on screen

        drawMap(sum.map, week ? (week.places || []) : (sum.map.places || []), !!week);
        if (!week){
          document.getElementById('wHeatEnd').textContent = '30 days';
          document.getElementById('watchMap').setAttribute('aria-label', 'Map of Switzerland: where organisations were hit by reported cyber incidents over the last 30 days');
        }

        // figures
        var counts = week ? week.counts : (sum.counts || {});
        document.getElementById('wIncidents').textContent = num(counts.incidents);
        document.getElementById('wRansom').textContent = num(week ? week.ransomware : sum.ransomware_30d);
        document.getElementById('wIncSub').textContent = 'new in ' + span;
        document.getElementById('wRansomSub').textContent = 'claims in ' + span;
        if (week && Array.isArray(week.daily)){
          spark(document.getElementById('wIncSpark'), week.daily.map(function(d){ return +d.incidents || 0; }), 'incidents first reported, per day');
          spark(document.getElementById('wRwSpark'), week.daily.map(function(d){ return +d.ransomware || 0; }), 'ransomware claims, per day');
        }

        // honest coverage: collection younger than the window
        var start = Date.parse(sum.collection_start || '');
        if (!isNaN(start) && start > Date.now() - (week ? 7 : (+sum.window_days || 30)) * DAY){
          var note = document.getElementById('watchNote');
          note.textContent = '* collecting since ' + new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ': earlier days are incomplete';
          note.hidden = false;
        }

        // latest incidents (the week's incident stories), or the latest stories from an older file
        var list = document.getElementById('watchList');
        var rows = week && Array.isArray(week.incidents) && week.incidents.length ? week.incidents : null;
        if (rows){
          // By the day first reported ('since' when the press wrote about it again later), not by the latest article.
          var start = function(it){ return Date.parse(it.since || it.newest) || 0; };
          rows.filter(Boolean).sort(function(a, b){ return start(b) - start(a); }).slice(0, 3).forEach(function(it){
            if (!it || typeof it.title !== 'string' || !/^https?:\/\//i.test(it.link || '')) return;
            // As on the dashboard: who and where first, then the headline. Lit: first reported in the last 24 hours.
            var fresh = Date.now() - start(it) < DAY;
            var li = el('li', fresh ? 'inc fresh' : 'inc');
            if (fresh) document.querySelector('.wstat.crit').classList.add('lit');
            li.appendChild(el('span', 'dot'));
            var body = el('span', 'watch-body');
            if (it.org || it.place){
              var who = el('span', 'watch-who');
              if (typeof it.org === 'string' && it.org) who.appendChild(el('span', 'org', it.org));
              who.appendChild(document.createTextNode(String(it.place || '')));
              body.appendChild(who);
            }
            var head = el('span', 'watch-title');
            var a = el('a', null, it.title); a.href = it.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
            head.appendChild(a);
            var meta = el('span', 'watch-meta');
            var bits = [fresh ? ago(new Date(start(it)).toISOString()) : day(it.since || it.newest), (+it.sources > 1) ? it.sources + ' sources' : String(it.source_name || '')].filter(Boolean);
            meta.textContent = bits.join(' · ');
            body.appendChild(head); body.appendChild(meta); li.appendChild(body); list.appendChild(li);
          });
        } else {
          list.setAttribute('aria-label', 'Latest stories');
          items.slice(0, 3).forEach(function(it){
            if (!it || typeof it.title !== 'string' || !/^https?:\/\//i.test(it.link || '')) return;
            var li = el('li');
            li.appendChild(el('span', 'tag ' + (CLS[it.category] || 'info'), (LABEL[it.category] || 'news').toUpperCase()));
            var body = el('span', 'watch-body');
            var a = el('a', null, it.title); a.href = it.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
            body.appendChild(a);
            body.appendChild(el('span', 'watch-meta', [String(it.source_name || ''), String(it.lang || '').toUpperCase(), ago(it.published)].filter(Boolean).join(' · ')));
            li.appendChild(body); list.appendChild(li);
          });
        }
        live.hidden = false;
      })
      .catch(function(){});
  }

  // The hero's ridge. Each dot keeps some light (heat) that the pointer, a tap or the opening wave gives it and that fades:
  // the light leaves a trail, the dots swell and step aside. Nothing is drawn while nothing moves.
  var ridge = document.getElementById('ridge');
  if (ridge) (function(){
    var W = 640, H = 260, cv = ridge.querySelector('canvas'), cx = cv.getContext('2d'), hero = ridge.parentNode;
    var crest = JSON.parse(ridge.dataset.crest), names = [].slice.call(ridge.querySelectorAll('.peak')), dots = [], shades = {};
    crest.forEach(function(top, c){
      for (var y = 4; y < H; y += 8){
        var deep = y - top, x = 4 + c * 8;
        if (deep < 0) continue;
        // Evening light on the high parts near the crest, blue rock below.
        var high = Math.min(1, Math.max(0, (178 - top) / 110)), warm = high * Math.max(0, 1 - deep / (20 + 66 * high));
        var a = (warm > .1 ? Math.min(1, .42 + .75 * warm) : Math.max(.16, .66 - deep / 230));
        var m = Math.min(1, warm * 1.7), col = [58 + 197 * m, 90 + 64 * m, 156 - 66 * m].map(function(v){ return Math.round(v / 12) * 12; });
        dots.push({ x: x, y: y, col: col, full: a, a: a, key: '', e: 0, dx: 0, dy: 0, t: x * 1.7 + deep * 1.5 });
      }
    });
    var SUMMIT = 4 + 8 * crest.indexOf(Math.min.apply(null, crest));
    var s = 1, ox = 0, oy = 0, born = 0, running = false, last = 0, P = null, rings = [];
    var size = function(){
      var w = ridge.clientWidth, h = ridge.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
      if (!w) return;
      cv.width = w * r; cv.height = h * r; oy = 0; var full = hero.clientWidth, beside = w < full * .9;
      // Beside the text: the summit at four fifths of the window, clear of the name. Under it (phone): the whole ridge.
      s = beside ? h / H : Math.max(w / W, h / H);
      ox = beside ? Math.max(w - W * s, Math.min(0, .8 * full - (full - w) - SUMMIT * s)) : w - W * s; oy = h - H * s;
      cx.setTransform(r * s, 0, 0, r * s, r * ox, r * oy);
      // Beside the text the left side fades under it.
      dots.forEach(function(d){ var f = beside ? Math.min(1, .05 + Math.pow(Math.max(0, ((full - w + ox + d.x * s) / full - .47) / .22), 2)) : 1; d.a = d.full * f; d.key = d.col.join() + ',' + Math.max(.03, Math.round(d.a * 14) / 14).toFixed(2); });
      names.forEach(function(n){ n.style.left = Math.min(ox + n.dataset.x * s + 14, w - n.offsetWidth - 8) + 'px'; n.style.top = Math.max(6, oy + Math.min.apply(null, crest) * s - 2) + 'px'; });
      wake();
    };
    var draw = function(now){
      var dt = Math.min(50, now - last), keep = Math.exp(-dt / 420), age = now - born, busy = age < 2400, i, d, k;
      last = now;
      cx.clearRect(-ox / s, -oy / s, ridge.clientWidth / s + 1, ridge.clientHeight / s + 1);
      var calm = {}, hot = [];
      rings = rings.filter(function(r){ return now - r.t < 1500; });
      for (i = 0; i < dots.length; i++){
        d = dots[i];
        if (!reduce && age < d.t) continue;
        if (!reduce && !d.up){ d.up = true; d.e = .9; }
        d.e *= keep; var tx = 0, ty = 0;
        if (P){
          var ax = d.x - P.x, ay = d.y - P.y, q = Math.sqrt(ax * ax + ay * ay);
          if (q < 84){ var f = 1 - q / 84; f *= f * (3 - 2 * f); if (f > d.e) d.e += (f - d.e) * .35; if (q > 1){ tx = ax / q * f * 5; ty = ay / q * f * 5; } }
        }
        for (k = 0; k < rings.length; k++){
          var g = (now - rings[k].t) * .42, bx = d.x - rings[k].x, by = d.y - rings[k].y, o = Math.abs(Math.sqrt(bx * bx + by * by) - g);
          if (o < 26) d.e = Math.max(d.e, (1 - o / 26) * (1 - (now - rings[k].t) / 1500));
        }
        d.dx += (tx - d.dx) * .2; d.dy += (ty - d.dy) * .2;
        if (d.e > .03 || Math.abs(d.dx) + Math.abs(d.dy) > .15) hot.push(d); else { d.e = d.dx = d.dy = 0; (calm[d.key] || (calm[d.key] = [])).push(d); }
      }
      for (k in calm){
        cx.fillStyle = 'rgba(' + k + ')'; cx.beginPath();
        for (i = 0; i < calm[k].length; i++){ d = calm[k][i]; cx.moveTo(d.x + 2.2, d.y); cx.arc(d.x, d.y, 2.2, 0, 6.284); }
        cx.fill();
      }
      for (i = 0; i < hot.length; i++){
        // Towards white gold on the summits, towards ice blue on the rock.
        d = hot[i]; var e = Math.min(1, d.e), w = d.col[0] > 130, c = d.col, to = w ? [255, 236, 208] : [150, 205, 255];
        cx.fillStyle = 'rgba(' + Math.round(c[0] + (to[0] - c[0]) * e) + ',' + Math.round(c[1] + (to[1] - c[1]) * e) + ',' + Math.round(c[2] + (to[2] - c[2]) * e) + ',' + (d.a + (d.a / d.full - d.a) * e * .9).toFixed(2) + ')';
        cx.beginPath(); cx.arc(d.x + d.dx, d.y + d.dy, 2.2 + 1.5 * e, 0, 6.284); cx.fill();
      }
      if (hot.length || busy || rings.length) requestAnimationFrame(draw); else running = false;
    };
    var wake = function(){ if (running) return; running = true; last = performance.now(); requestAnimationFrame(draw); };
    var at = function(ev){ var r = ridge.getBoundingClientRect(); return { x: (ev.clientX - r.left - ox) / s, y: (ev.clientY - r.top - oy) / s }; };
    var name = function(q){ names.forEach(function(n){ n.classList.toggle('on', !!q && Math.abs(q.x - n.dataset.x) < 110 && q.y > -10); }); };
    born = reduce ? -9999 : performance.now() + 300;
    size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(ridge);
    if (reduce) return;
    hero.addEventListener('pointermove', function(ev){ if (ev.pointerType === 'touch') return; P = at(ev); if (P.x < -84){ P = null; name(null); return; } name(P); wake(); }, { passive: true });
    hero.addEventListener('pointerleave', function(){ P = null; name(null); });
    var tapped;
    hero.addEventListener('click', function(ev){
      var q = at(ev); if (q.x < 0 || q.y < 0) return;
      rings.push({ x: q.x, y: q.y, t: performance.now() }); wake(); name(q);
      clearTimeout(tapped); tapped = setTimeout(function(){ if (!P) name(null); }, 2200);
    });
  })();

  // What I do: a panel of dots draws the sign of the field being read, and passes from one to the next. On a small
  // screen each field has its own small panel, lit when it comes into view.
  var led = document.getElementById('led'), does = document.getElementById('does');
  if (led && does) (function(){
    var N = 26, G = JSON.parse(led.dataset.glyphs), rows = [].slice.call(does.querySelectorAll('.do')), panels = [];
    var panel = function(cv, first){
      var p = { cv: cv, cx: cv.getContext('2d'), v: [], to: first, from: 0, run: false, px: 0, P: null };
      for (var i = 0; i < N * N; i++) p.v.push(0);
      p.draw = function(now){
        var c = p.cx, side = cv.clientWidth, r = Math.min(2, window.devicePixelRatio || 1), moving = false, i;
        if (!side){ p.run = false; return; }
        if (p.px !== side * r){ p.px = cv.width = cv.height = side * r; }
        var u = side / N; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, side, side);
        c.fillStyle = 'rgb(38,54,94)'; c.beginPath();
        var hot = [];
        for (i = 0; i < N * N; i++){
          var x = i % N, y = (i / N) | 0, goal = p.to < 0 ? 0 : +G[p.to][i] / 9;
          // The change crosses the panel from the top left, with a flash as it passes.
          var t = now - p.t0 - (x + y) * 11, v = p.v[i];
          if (reduce) v = goal;
          else if (t < 0) moving = true;
          else if (Math.abs(goal - v) > .01){ v += (goal - v) * .16; moving = true; } else v = goal;
          p.v[i] = v;
          var flash = !reduce && t > 0 && t < 260 && p.to >= 0 ? (1 - t / 260) * .5 : 0;
          if (flash) moving = true;
          var X = (x + .5) * u, Y = (y + .5) * u, e = Math.min(1, v + flash);
          if (e < .03){ c.moveTo(X + u * .2, Y); c.arc(X, Y, u * .2, 0, 6.284); } else hot.push([X, Y, e, flash, y / N]);
        }
        c.fill();
        hot.forEach(function(d){
          var e = d[2], g = 214 - 74 * d[4], b = 150 - 64 * d[4];
          c.fillStyle = 'rgb(' + Math.round(38 + 217 * e) + ',' + Math.round(54 + (g - 54) * e) + ',' + Math.round(94 + (b - 94) * e + 60 * d[3]) + ')';
          c.beginPath(); c.arc(d[0], d[1], u * (.2 + .2 * e), 0, 6.284); c.fill();
        });
        if (moving) requestAnimationFrame(p.draw); else p.run = false;
      };
      p.show = function(k){ if (p.to === k && p.t0) return; p.to = k; p.t0 = performance.now(); if (!p.run){ p.run = true; requestAnimationFrame(p.draw); } };
      p.again = function(){ p.px = 0; if (!p.run){ p.run = true; requestAnimationFrame(p.draw); } };
      return p;
    };
    var big = panel(led, -1), small = rows.map(function(r){ return panel(r.querySelector('.led-s'), -1); });
    var now = -1, held = -1, seen = false;
    var pick = function(k){
      if (k === now) return; now = k;
      rows.forEach(function(r, i){ r.classList.toggle('on', i === k); });
      does.classList.add('lit');
      big.show(k);
    };
    var read = function(){
      if (!seen || held >= 0) return;
      // The line being read: high in the window when the list arrives, so the first field keeps its light until it has
      // been read, then lower as the list goes by, so the last one gets its turn. On a phone the rows are tall: it stays put.
      var all = does.getBoundingClientRect(), best = 0, line = innerHeight * .42;
      if (led.clientWidth) { var high = Math.min(180, innerHeight * .2); line = high + (innerHeight * .42 - high) * Math.max(0, Math.min(1, (high - all.top) / all.height)); }
      rows.forEach(function(r, i){ if (r.getBoundingClientRect().top <= line) best = i; });
      pick(best);
    };
    var wait = false, soon = function(){ if (wait) return; wait = true; requestAnimationFrame(function(){ wait = false; read(); }); };
    rows.forEach(function(r, i){
      r.addEventListener('pointerenter', function(e){ if (e.pointerType === 'touch') return; held = i; pick(i); });
      r.addEventListener('pointerleave', function(){ held = -1; });
    });
    if ('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ seen = es[es.length - 1].isIntersecting; if (seen){ addEventListener('scroll', soon, { passive: true }); soon(); } else removeEventListener('scroll', soon); }).observe(does);
      var come = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ var i = rows.indexOf(e.target.parentNode); small[i].show(i); come.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
      small.forEach(function(s){ come.observe(s.cv); });
    } else { pick(0); small.forEach(function(s, i){ s.show(i); }); }
    addEventListener('resize', function(){ big.again(); small.forEach(function(s){ s.again(); }); });
    [big].concat(small).forEach(function(p){ p.t0 = p.t0 || 0; p.again(); });
  })();

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if (en.isIntersecting){ en.target.classList.add('show'); en.target.querySelectorAll('.card, .album').forEach(function(k,ix){ k.style.transitionDelay = Math.min(ix*55,500) + 'ms'; }); io.unobserve(en.target); } });
    }, { threshold: .12 });
    reveals.forEach(function(el){ io.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('show'); });
  }

  // What moves by itself rests while it is off the screen.
  if ('IntersectionObserver' in window){
    var rest = new IntersectionObserver(function(es){ es.forEach(function(e){ e.target.classList.toggle('away', !e.isIntersecting); }); });
    document.querySelectorAll('.console, .window').forEach(function(n){ rest.observe(n); });
  }

  var nav = document.getElementById('nav');
  var toggle = document.getElementById('navToggle');
  if (nav && toggle){
    toggle.addEventListener('click', function(){ toggle.setAttribute('aria-expanded', nav.classList.toggle('open') ? 'true' : 'false'); });
    nav.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', function(){ nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); }); });
  }

  // scroll-linked: nav scrollspy + career timeline
  var links = {};
  document.querySelectorAll('#navList a[href^="/#"]').forEach(function(a){ links[a.getAttribute('href').slice(2)] = a; });
  var sections = [].filter.call(document.querySelectorAll('main section[id]'), function(sec){ return links[sec.id]; });
  var entries = [].slice.call(document.querySelectorAll('.timeline .entry'));
  var current = null;
  var tip = document.querySelector('.timeline .tip'), tline = document.getElementById('timeline');
  var DOT_Y = 12.5; // dot centre, matches --dot-y in global.css
  // every frame: all layout reads first, then all writes (no forced reflow)
  var frame = function(){
    var id = null, rects = null, top0 = 0;
    if (sections.length){
      var line = innerHeight * 0.4;
      sections.forEach(function(sec){ if (sec.getBoundingClientRect().top <= line) id = sec.id; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) id = sections[sections.length - 1].id;
    }
    if (entries.length){ rects = entries.map(function(en){ return en.getBoundingClientRect(); }); top0 = tline.getBoundingClientRect().top; }

    if (sections.length && id !== current){
      if (current) links[current].removeAttribute('aria-current');
      if (id) links[id].setAttribute('aria-current', 'location');
      current = id;
    }
    if (rects){
      var reach = innerHeight * 0.6, last = entries.length - 1;
      if (tip){
        var from = rects[0].top + DOT_Y, to = rects[last].top + DOT_Y, at = Math.min(to, Math.max(from, reach));
        tip.style.transform = 'translateY(' + (at - top0).toFixed(1) + 'px)';
        tip.classList.toggle('on', reach > from + 4 && reach < to - 4);
      }
      rects.forEach(function(r, i){
        var start = r.top + (i === 0 ? DOT_Y : 0), end = i === last ? r.top + DOT_Y : r.bottom;
        var f = reduce ? 1 : Math.min(1, Math.max(0, (reach - start) / (end - start)));
        entries[i].style.setProperty('--f', f);
        entries[i].classList.toggle('lit', reduce || reach >= r.top + DOT_Y);
      });
    }
  };
  var ticking = false;
  var onScroll = function(){
    if (ticking) return; ticking = true;
    requestAnimationFrame(function(){ ticking = false; frame(); });
  };
  if (sections.length || entries.length){
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
  }

  // name the clicked cover so it morphs into the album's first photo (page transition)
  document.querySelectorAll('a.album').forEach(function(a){
    a.addEventListener('click', function(){
      document.querySelectorAll('.album .art').forEach(function(el){ el.style.viewTransitionName = ''; });
      a.querySelector('.art').style.viewTransitionName = 'album-cover';
    });
  });

  // lightbox (album pages only)
  var lb = document.getElementById('lb');
  if (lb){
    var img = document.getElementById('lb-img');
    var items = [].slice.call(document.querySelectorAll('.masonry .ph'));
    var idx = 0;
    var preloaded = {};
    var preload = function(i){ i=(i+items.length)%items.length; if (preloaded[i]) return; preloaded[i]=true; new Image().src = items[i].dataset.full; };
    var swapTimer;
    img.addEventListener('load', function(){ img.classList.remove('swap'); });
    img.addEventListener('error', function(){ img.classList.remove('swap'); });
    var setSrc = function(src){
      clearTimeout(swapTimer);
      if (reduce || !lb.classList.contains('open')){ img.classList.remove('swap'); img.src = src; return; }
      img.classList.add('swap'); // short fade out, swap, fade back in once loaded
      swapTimer = setTimeout(function(){ img.src = src; if (img.complete) img.classList.remove('swap'); }, 150);
    };
    var showAt = function(i){ idx=(i+items.length)%items.length; setSrc(items[idx].dataset.full); preload(idx+1); preload(idx-1); };
    var openAt = function(i){ showAt(i); lb.classList.add('open'); lb.setAttribute('aria-hidden','false'); };
    var close = function(){ clearTimeout(swapTimer); lb.classList.remove('open'); lb.setAttribute('aria-hidden','true'); img.classList.remove('swap'); img.removeAttribute('src'); };
    var go = function(d){ showAt(idx+d); };
    items.forEach(function(a,i){ a.addEventListener('click', function(e){ e.preventDefault(); openAt(i); }); });
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', function(e){ e.stopPropagation(); go(-1); });
    lb.querySelector('.lb-next').addEventListener('click', function(e){ e.stopPropagation(); go(1); });
    lb.addEventListener('click', function(e){ if (e.target === lb) close(); });
    // swipe left/right on touch screens
    var sx = null, sy = 0;
    lb.addEventListener('touchstart', function(e){ if (e.touches.length !== 1){ sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function(e){
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    document.addEventListener('keydown', function(e){
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    });
  }
})();
