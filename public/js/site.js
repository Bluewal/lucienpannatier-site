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

  // The hour can be played with: the line of the day is a slider, and the ridge's light follows it (relight, set below).
  var relight = function(){}, lamp = [255, 196, 120], above = [172, 213, 246], onLamp = function(){}, dawn = function(){ return 0; }, hour = null;  // minutes since midnight while someone holds it, else null: now

  var clock = document.getElementById('clock');
  var now = document.getElementById('now');
  var line = document.getElementById('day');  // the day going by, under the title bar
  if (clock){
    var fmt = null, slot = null, real = 0;
    try { fmt = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',weekday:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}); } catch(e){}
    var WD = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
    var tick = function(){
      var d = new Date(), p = {};
      if (fmt) fmt.formatToParts(d).forEach(function(x){ p[x.type] = x.value; });
      else p = { weekday: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()], day: d.getDate(), hour: ('0'+d.getHours()).slice(-2), minute: ('0'+d.getMinutes()).slice(-2) };
      var m = (+p.hour) * 60 + (+p.minute);
      real = m; if (hour !== null) return;
      clock.textContent = p.hour + ':' + p.minute;
      if (line) line.style.setProperty('--now', (m / 1440).toFixed(4));
      if (!now) return;
      var s = slotOf(WD[p.weekday], +p.day, m);
      if (s !== slot){ slot = s; now.textContent = NOW[s][Math.floor(Math.random() * NOW[s].length)]; }
    };
    setInterval(tick, 5000);

    if (line) (function(){
      var grip = document.createElement('input'), glide = 0;
      grip.type = 'range'; grip.min = 0; grip.max = 1439; grip.className = 'grip';
      grip.setAttribute('aria-label', 'Hour of the day, to see its light on the mountain');
      grip.title = 'Slide to see the light of another hour';
      var at = function(m){ return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + Math.floor(m % 60)).slice(-2); };
      var put = function(m){
        hour = m; clock.textContent = at(m); grip.setAttribute('aria-valuetext', at(m));
        line.style.setProperty('--now', (m / 1440).toFixed(4));
        relight(Date.now() + (m - real) * 60000);
      };
      var home = function(){ hour = null; line.classList.remove('held'); grip.value = real; grip.setAttribute('aria-valuetext', at(real)); tick(); relight(Date.now()); };
      // The hour one has chosen stays, down the whole page; a button brings the day back to now.
      var now = document.createElement('button');
      now.type = 'button'; now.className = 'to-now'; now.textContent = 'back to now';
      now.addEventListener('click', function(e){
        e.stopPropagation(); now.classList.remove('on'); grip.focus({ preventScroll: true });
        var from = hour, t0 = performance.now();
        if (reduce || from === null) return home();
        cancelAnimationFrame(glide);
        glide = requestAnimationFrame(function step(t){
          var k = Math.min(1, Math.max(0, (t - t0) / 1100)), e = k * k * (3 - 2 * k);
          if (k === 1) return home();
          put(from + (real - from) * e); grip.value = hour; glide = requestAnimationFrame(step);
        });
      });
      grip.addEventListener('input', function(){ hint.classList.remove('on'); now.classList.add('on'); cancelAnimationFrame(glide); line.classList.add('held'); put(+grip.value); });
      setInterval(function(){ if (hour === null) grip.value = real; }, 5000);
      tick(); grip.value = real; grip.setAttribute('aria-valuetext', at(real));
      line.after(grip);
      // How one finds out: the page opens on the day going by, from just before dawn (nothing changes in the
      // night) to now, with its light; then a word, until used.
      var hint = document.createElement('span');
      hint.className = 'hint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = 'slide the day';
      line.parentNode.insertBefore(hint, line.parentNode.querySelector('.clock')); hint.after(now);
      if (reduce){ hint.classList.add('on'); return; }
      line.classList.add('held'); hour = 0;
      var t0 = performance.now() + 450, first = -1;
      glide = requestAnimationFrame(function run(t){
        if (first < 0) first = dawn(real);
        // One movement: it gathers speed, then settles.
        var k = Math.min(1, Math.max(0, (t - t0) / 2500)), e = k - Math.sin(2 * Math.PI * k) * .11;
        if (k === 1){ home(); hint.classList.add('on'); return; }
        put(first + (real - first) * e); grip.value = hour; glide = requestAnimationFrame(run);
      });
    })();
  }

  // Swiss Cyber Watch section, fed by swisscyberwat.ch/data/latest.json: the last 7 days, as the dashboard
  // shows them by default (summary.week; the 30-day summary if an older file has none). The map is drawn as on the
  // dashboard: each place shines in the colour of its latest incident's age; what is less than 24 hours old pulses.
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

    // The colour of an incident is its age, as on the dashboard (its --ember colours): almost white, then it cools.
    var EMBER = [[0, 255, 233, 220, 1], [1, 255, 180, 138, .95], [2, 255, 134, 83, .88], [3, 240, 86, 58, .8], [5, 208, 72, 74, .68], [7, 176, 75, 94, .58], [14, 138, 86, 120, .45]];
    var emberAt = function(age){
      for (var i = 1; i < EMBER.length - 1 && age > EMBER[i][0]; i++);
      var a = EMBER[i - 1], b = EMBER[i], k = Math.min(1, Math.max(0, (age - a[0]) / (b[0] - a[0])));
      return a.map(function(v, j){ return v + (b[j] - v) * k; });
    };
    var drawMap = function(m, places){
      var box = document.getElementById('watchMap'), W = +m.w || 640, H = +m.h || 400, now = Date.now(), hits = [], labels = [];
      var KINDLE = 1000, SPREAD = 1400, RING = 1100, PULSE = 3600;
      var cv = el('canvas'), cx = cv.getContext('2d'), root = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H });
      cv.setAttribute('aria-hidden', 'true');
      var grid = m.dots.map(function(p){ return { x: +p[0], y: +p[1] }; });
      places.forEach(function(pl){
        if (typeof pl.name !== 'string') return;
        var x = +pl.x, y = +pl.y, n = +pl.incidents || 0;
        if (!n || !isFinite(x) || !isFinite(y)) return;
        // From the start of its latest incident (first article), not its latest article: a late repeat by
        // another outlet is not a new attack (as on swisscyberwat.ch). Older data has no 'started'.
        var size = 3 + Math.min(6, Math.sqrt(n) * 2), t = Date.parse(pl.started || pl.newest || '');
        var a = svgEl('a', { href: 'https://swisscyberwat.ch/#place-' + slug(pl.name), target: '_blank', rel: 'noopener', 'class': 'city-a' });
        a.setAttribute('aria-label', pl.name + ': ' + n + (n === 1 ? ' incident' : ' incidents') + ', open on Swiss Cyber Watch');
        a.appendChild(svgEl('circle', { cx: x, cy: y, r: size + 5, 'class': 'city' }));
        var tip = svgEl('title', {});
        tip.textContent = pl.name + ': ' + n + (n === 1 ? ' incident' : ' incidents') + (isNaN(t) ? '' : ' \u00b7 latest ' + ago(pl.newest));
        a.appendChild(tip);
        root.appendChild(a);
        hits.push({ x: x, y: y, size: size, reach: 26 + size * 5, age: isNaN(t) ? 7 : Math.max(0, (now - t) / DAY), rings: [] });
        labels.push({ g: a, name: pl.name, cx: x, cy: y, size: size, n: n, newest: isNaN(t) ? 0 : t });
      });
      // Names about 10.5 px on screen whatever the map's width (11 map units on a wide screen, more on a phone).
      var font = Math.min(26, Math.max(11, Math.round(10.5 / Math.max(0.1, (box.clientWidth || W) / W))));
      root.style.setProperty('--label', font + 'px');
      placeLabels(labels, W, H, font);
      box.appendChild(cv); box.appendChild(root);
      // The places light up one after the other, the oldest first, each with a wave through the dots. Then the map is still:
      // only an incident of the last 24 hours goes on, a short ring every few seconds.
      hits.sort(function(a, b){ return b.age - a.age; }).forEach(function(p, i){ p.at = i / Math.max(1, hits.length - 1) * SPREAD; });
      var born = REDUCED ? -1e9 : 0, seen = false, asked = false, beat = 0, fresh = hits.filter(function(p){ return p.age < 1; });
      var ask = function(){ if (!asked){ asked = true; requestAnimationFrame(draw); } };
      var disc = function(p, r, ink){ cx.fillStyle = ink; cx.beginPath(); cx.arc(p.x, p.y, r, 0, 6.284); cx.fill(); };
      var css = function(c, a){ return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; };
      var draw = function(t){
        asked = false;
        var r = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), busy = false;
        if (!w) return;
        if (cv.width !== w){ cv.width = w; cv.height = Math.round(w * H / W); }
        cx.setTransform(w / W, 0, 0, w / W, 0, 0); cx.clearRect(0, 0, W, H);
        var waves = [];
        hits.forEach(function(p){
          var k = born ? Math.min(1, Math.max(0, (t - born - p.at) / KINDLE)) : 0, e = emberAt(p.age * k * k);
          p.col = e.slice(1, 4); p.on = Math.min(1, k * 5); p.heat = e[4] * p.on;
          if (born > 0 && k > 0 && !p.lit){ p.lit = true; if (k < 1) p.rings.push({ t: t, reach: 118, power: .9 }); }
          p.rings = p.rings.filter(function(g){ return t - g.t < RING; });
          p.rings.forEach(function(g){ var q = (t - g.t) / RING; waves.push({ x: p.x, y: p.y, at: 12 + g.reach * (1 - (1 - q) * (1 - q)), power: g.power * (1 - q), col: emberAt(q * 2.4).slice(1, 4) }); });
          if (born && k < 1) busy = true;
        });
        // Dots without light in one stroke, from the top's blue to the foot's; the others in their colour, lifted by a wave.
        var plain = cx.createLinearGradient(0, 0, 0, H), lit = [];
        plain.addColorStop(0, '#42588A'); plain.addColorStop(1, '#202E52');
        cx.fillStyle = plain; cx.beginPath();
        grid.forEach(function(d){
          var sum = 0, a = 0, c = [0, 0, 0], up = 0;
          hits.forEach(function(p){
            var reach = p.reach * (.75 + .6 * p.heat), o = Math.hypot(d.x - p.x, d.y - p.y);
            if (o >= reach) return;
            var v = Math.pow(1 - o / reach, 1.4) * p.heat; sum += v; a += (1 - a) * v;
            for (var j = 0; j < 3; j++) c[j] += (p.col[j] - c[j]) * v / sum;
          });
          waves.forEach(function(q){
            var v = (1 - Math.abs(Math.hypot(d.x - q.x, d.y - q.y) - q.at) / 15) * q.power;
            if (v > 0) up = Math.max(up, v);
            if (v > a){ a = v; c = q.col; }
          });
          cx.moveTo(d.x + 3.4, d.y); cx.arc(d.x, d.y, 3.4, 0, 6.284);
          if (a > .02) lit.push([d.x, d.y, 3.4 * (1 + .35 * up), css(c, a.toFixed(3))]);
        });
        cx.fill();
        lit.forEach(function(d){ cx.fillStyle = d[3]; cx.beginPath(); cx.arc(d[0], d[1], d[2], 0, 6.284); cx.fill(); });
        hits.forEach(function(p){
          if (!p.on) return;
          var ink = css(p.col, 1), size = p.size * (.55 + .45 * p.on);
          cx.globalAlpha = p.on; disc(p, size + 2.6, ink); disc(p, size + 1.4, '#0E1422'); disc(p, size - .4, ink); cx.globalAlpha = 1;
        });
        if (busy || waves.length) ask();
      };
      var pulse = function(){
        clearTimeout(beat);
        if (REDUCED || !seen || !fresh.length) return;
        beat = setTimeout(function(){ if (!document.hidden){ fresh.forEach(function(p){ p.rings.push({ t: performance.now(), reach: 52, power: .75 }); }); ask(); } pulse(); }, PULSE);
      };
      if ('IntersectionObserver' in window) new IntersectionObserver(function(es){
        seen = es[es.length - 1].isIntersecting;
        if (seen && !born){ born = performance.now(); ask(); }
        pulse();
      }, { threshold: .35 }).observe(box);
      else born = -1e9;
      if (window.ResizeObserver) new ResizeObserver(ask).observe(box);
      ask();
    };

    fetch('https://swisscyberwat.ch/data/latest.json', { cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(data){
        var sum = data && data.summary, items = (data && Array.isArray(data.items)) ? data.items : [];
        if (!sum || !sum.map || !Array.isArray(sum.map.dots)) throw new Error('no summary');
        var week = sum.week && sum.week.counts ? sum.week : null;
        var span = week ? '7 days' : '30 days';
        live.hidden = false;  // shown first: the map's labels are sized to its width on screen

        drawMap(sum.map, week ? (week.places || []) : (sum.map.places || []));
        if (!week){
          document.getElementById('wHeatEnd').textContent = '30 days ago';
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
        dots.push({ x: x, y: y, deep: deep, high: Math.min(1, Math.max(0, (178 - top) / 110)), key: '', e: 0, dx: 0, dy: 0, t: x * 1.1 + deep });
      }
    });
    // At night: stars over the ridge, and windows lit at its foot. The same dots, always at the same places.
    var seed = 4478, dice = function(){ seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    crest.forEach(function(top, c){
      for (var y = 4; y < H; y += 8){
        var x = 4 + c * 8, luck = dice();
        if (y < top - 14 && luck < .035) dots.push({ x: x + luck * 90 - 1, y: y, star: .35 + luck * 16, r: 1 + luck * 18, e: 0, dx: 0, dy: 0, t: 900 + luck * 6000 });
      }
    });
    dots.forEach(function(d){
      var luck = dice(), off = Math.abs(d.x - 500) / 150;
      if (d.star || d.y < 197 || luck > .34 * (1 - off * off) * (d.y - 180) / 76) return;
      d.lamp = .02 + dice() * .96;  // who goes to bed first
      d.warm = [[255, 190, 110], [255, 214, 150], [255, 166, 104], [255, 232, 196], [160, 200, 255]][Math.floor(Math.pow(dice(), 1.4) * 5)];  // bulbs, a candle, a screen
    });
    // The light of the hour: how high the sun stands over Zermatt right now, in degrees, the season included.
    var sunAt = function(ms){
      var rad = Math.PI / 180, n = ms / 86400000 - 10957.5, g = (357.53 + .9856 * n) * rad;  // days since 1 January 2000, noon
      var l = (280.46 + .98565 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, tilt = 23.44 * rad;
      var decl = Math.asin(Math.sin(tilt) * Math.sin(l)), ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
      var turn = (280.46 + 360.98565 * n + 7.66) * rad - ra, lat = 45.98 * rad;
      return Math.asin(Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(turn)) / rad;
    };
    // The minute of today when the light first changes; midnight when it is still night, or too early to see much of a day.
    dawn = function(m){
      for (var k = 0; k < m - 90; k += 5) if (sunAt(Date.now() + (k - m) * 60000) > -8) return k;
      return 0;
    };
    // Height of the sun; the colour it gives; how far down it reaches; how strong; how much of it shines on an HDR screen.
    // Chosen in OKLCH: from the middle of the night, lilac, silver, ice, azure, the blue hour, violet, rose, coral, orange, gold, honey. AIR: the rock in the shade and the air below.
    var SKY = [[-67, 199, 176, 242, 1.25, .7, .45], [-52, 187, 204, 244, 1.35, .74, .5], [-38, 157, 222, 248, 1.3, .74, .5], [-26, 125, 203, 253, 1.15, .7, .45], [-16, 128, 172, 251, 1, .66, .42], [-10, 152, 154, 241, .9, .66, .42], [-7, 170, 145, 224, .8, .68, .45], [-4, 216, 111, 195, .6, .85, .65], [-1, 251, 126, 163, .6, 1, .9], [2, 255, 140, 115, .85, 1, 1], [5, 255, 171, 94, 1.15, 1, .95], [9, 255, 198, 112, 1.5, 1, .85], [15, 255, 212, 139, 1.9, 1, .75], [24, 255, 223, 161, 2.3, .97, .65]];
    var AIR = [[-67, 72, 57, 128], [-45, 40, 75, 119], [-28, 1, 86, 125], [-14, 51, 79, 145], [-5, 88, 74, 147], [0, 89, 86, 156], [5, 72, 93, 153], [24, 64, 122, 185]];
    // The lamps: the amber of the windows, a little deeper as the night goes on.
    var LAMPS = [[-67, 255, 172, 104], [-40, 255, 184, 110], [-12, 255, 200, 126]];
    var LAMP, sky, light = function(ms){
      var h = Math.round(Math.max(-67, Math.min(25, sunAt(ms || Date.now()))) * 2) / 2, i = 1;
      if (sky && sky[0] === h) return false;
      var on = function(list, h){
        for (i = 1; i < list.length - 1 && h > list[i][0]; i++);
        var a = list[i - 1], b = list[i], k = Math.min(1, (h - a[0]) / (b[0] - a[0]));
        return a.map(function(v, j){ return v + (b[j] - v) * k; });
      };
      sky = on(SKY, h); LAMP = on(LAMPS, Math.max(-67, Math.min(-12, h))).slice(1); var air = on(AIR, h);
      // People go to bed: all the windows at nightfall, one in five in the middle of the night.
      var awake = Math.max(.2, Math.min(1, 1 + (h + 22) / 52));
      var night = Math.min(1, Math.max(0, (1 - h) / 7));
      dots.forEach(function(d){
        d.lit = d.lamp ? Math.max(0, Math.min(1, (awake - d.lamp) * 9 + .5)) : 0; d.glow = d.lit * night;
        if (d.star){ d.sun = d.star * Math.max(0, night * 2 - 1) * Math.min(1.35, 1 - (h + 10) / 90); d.full = Math.min(1, d.sun); d.col = [214, 226, 255]; return; }
        var warm = d.high * Math.max(0, 1 - d.deep / ((20 + 66 * d.high) * sky[4])) * sky[5], m = Math.min(1, warm * 1.7);
        d.sun = m; d.full = warm > .1 ? Math.min(1, .42 + .75 * warm) : Math.max(.16, .66 - d.deep / 230);
        d.col = air.slice(1).map(function(v, j){ return Math.round((v + (sky[j + 1] - v) * m) / 12) * 12; });
        if (d.glow){ d.full += (1 - d.full) * d.glow; d.col = d.col.map(function(v, j){ return Math.round((v + (d.warm[j] - v) * d.glow) / 6) * 6; }); }
      });
      hero.style.setProperty('--sun', sky.slice(1, 4).map(Math.round).join());
      hero.style.setProperty('--air', air.slice(1).map(Math.round).join());
      hero.style.setProperty('--night', (night * (.3 + .7 * awake)).toFixed(2)); dark = night;
      // What is current on the page, and where one is in the menu, take the same light: the sun's, then the lamps' once it is
      // dark. Never paler than mid-morning: it has to stand out from white text. What is in view follows at once, the rest when
      // the hour rests.
      var dusk = Math.min(1, Math.max(0, (-5.5 - h) / 3));
      var high = Math.min(16, h);
      lamp = on(SKY, high - Math.max(0, high) * .2).slice(1, 4).map(function(v, j){ return Math.round(v + (LAMP[j] - v) * dusk); });
      // Two lights, as on the mountain: from above the colour the summit has now, from below a slightly deeper one by day, the
      // lamps' at night.
      above = on(SKY, high).slice(1, 4).map(Math.round);
      var give = function(id){ var e = document.getElementById(id); if (e){ e.style.setProperty('--lamp', lamp.join()); e.style.setProperty('--above', above.join()); } };
      ['nav', 'idblock'].forEach(give);
      clearTimeout(late); late = setTimeout(function(){
        onLamp(); ['skills', 'career', 'credentials'].forEach(give);
        if (sun) shine();
      }, hour === null ? 0 : 160);
      return true;
    };
    light();
    var SUMMIT = 4 + 8 * crest.indexOf(Math.min.apply(null, crest));
    var wide = 1, tall = 1, dark = 0, late = 0, ask = 0, s = 1, ox = 0, oy = 0, born = 0, running = false, last = 0, P = null, rings = [];
    var size = function(){
      var w = ridge.clientWidth, h = ridge.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
      if (!w) return;
      cv.width = w * r; cv.height = h * r; oy = 0; var full = hero.clientWidth, beside = w < full * .9;
      // Beside the text: the summit at four fifths of the window, clear of the name. Under it (phone): the whole ridge.
      s = beside ? h / H : Math.max(w / W, h / H);
      ox = beside ? Math.max(w - W * s, Math.min(0, .8 * full - (full - w) - SUMMIT * s)) : w - W * s; oy = h - H * s;
      cx.setTransform(r * s, 0, 0, r * s, r * ox, r * oy);
      // Beside the text the left side fades under it.
      dots.forEach(function(d){ d.f = beside ? Math.min(1, .05 + Math.pow(Math.max(0, ((full - w + ox + d.x * s) / full - .47) / .22), 2)) : 1; });
      names.forEach(function(n){ n.style.left = Math.min(ox + n.dataset.x * s + 14, w - n.offsetWidth - 8) + 'px'; n.style.top = Math.max(6, oy + Math.min.apply(null, crest) * s - 2) + 'px'; });
      wide = w; tall = h; tint(); if (lamps) shapes(); shine();
    };
    // The colours of the hour, on dots that stay where they are: all that is done while the day is slid.
    var tint = function(){
      dots.forEach(function(d){ d.a = d.full * d.f; d.key = d.col.join() + ',' + Math.max(.03, Math.round(d.a * 14) / 14).toFixed(2); });
      if (sun){
        sun.style.objectPosition = wave.style.objectPosition = (sky[0] < -10 ? (sky[0] + 67) / 57 * 35 : 35 + (sky[0] + 10) / 35 * 65).toFixed(1) + '% 0';
        if (up){ sun.style.opacity = Math.min(1, sky[6] / cutAt).toFixed(2); lamps.style.opacity = dark.toFixed(2); }
      }
      wake();
    };
    // On a screen that shows brighter than white (HDR), the lit dots shine for real, once the ridge is drawn, and a tap sends
    // that light across the mountain. The page's own colours stop at white, a picture does not: a small one, the colours of
    // SKY from left to right at 1000 nits, is laid over the dots, cut to their shape and faint enough (FORCE) not to dazzle.
    // Any other screen downloads nothing and changes nothing.
    var HDR = window.matchMedia('(dynamic-range: high)'), FORCE = .5, sun = null, wave = null, lamps = null, soon = 0, cutAt = 1, up = false;
    var cutOut = function(alpha){
      var c = document.createElement('canvas'), m = c.getContext('2d'), r = cv.width / wide;
      c.width = cv.width; c.height = cv.height; m.setTransform(r * s, 0, 0, r * s, r * ox, r * oy);
      dots.forEach(function(d){ var a = d.full ? alpha(d) : 0; if (a < .02) return; m.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')'; m.beginPath(); m.arc(d.x, d.y, d.r || 2.2, 0, 6.284); m.fill(); });
      return 'url(' + c.toDataURL() + ')';
    };
    // The shape that no hour changes: all the dots, for a tap.
    var cutTo = function(img, mask){ img.style.webkitMaskImage = img.style.maskImage = mask; };
    var shapes = function(){
      cutTo(wave, cutOut(function(d){ return d.star ? 0 : FORCE * .85 * d.f; }) + ',radial-gradient(closest-side,transparent 72%,#000 86%,transparent)');  // in this order: Safari leaves what a smaller mask on top does not cover
    };
    var shine = function(){
      if (!HDR.matches || !cv.width) return;
      var wait = reduce ? 0 : born + 3050 - performance.now();  // not while the day runs past
      if (wait > 0){ clearTimeout(soon); soon = setTimeout(shine, wait + 20); return; }
      if (!sun){
        var layer = function(cls){ var i = new Image(); i.alt = ''; i.className = 'hdr ' + cls; i.src = '/hdr-sky.avif'; cv.after(i); return i; };
        sun = layer('sun'); lamps = layer('sun'); wave = layer('wave');
        lamps.style.objectPosition = '68% 0';  // the warm of a lamp, whatever the hour
        setTimeout(function(){ up = true; tint(); }, 60);
        setTimeout(function(){ sun.classList.add('set'); lamps.classList.add('set'); }, 1300);
        shapes();
      }
      cutAt = sky[6];
      cutTo(lamps, cutOut(function(d){ return d.warm && d.warm[0] === 255 ? FORCE * d.lit * d.f : 0; }));
      cutTo(sun, cutOut(function(d){ return d.glow ? 0 : FORCE * sky[6] * d.sun * d.sun * d.f; }));
      tint();
    };
    var draw = function(now){
      var dt = Math.min(50, now - last), keep = Math.exp(-dt / 420), age = now - born, busy = age < 1700, i, d, k;
      last = now;
      cx.clearRect(-ox / s, -oy / s, wide / s + 1, tall / s + 1);
      var calm = {}, hot = [];
      rings = rings.filter(function(r){ return now - r.t < 1500; });
      if (wave){
        var w0 = rings[rings.length - 1], old = w0 ? now - w0.t : 0;
        wave.style.opacity = w0 ? 1 - old / 1500 : 0;
        if (w0){ var R = (old * .42 + 30) * s; wave.style.webkitMaskSize = wave.style.maskSize = '100% 100%,' + 2 * R + 'px ' + 2 * R + 'px'; wave.style.webkitMaskPosition = wave.style.maskPosition = '0 0,' + (ox + w0.x * s - R) + 'px ' + (oy + w0.y * s - R) + 'px'; }
      }
      for (i = 0; i < dots.length; i++){
        d = dots[i];
        if (!d.full || (!reduce && age < d.t)) continue;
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
        if (sun && (d.sun >= .3 || d.glow)) tx = ty = 0;  // it swells but stays under its light
        d.dx += (tx - d.dx) * .2; d.dy += (ty - d.dy) * .2;
        if (d.e > .03 || Math.abs(d.dx) + Math.abs(d.dy) > .15) hot.push(d); else { d.e = d.dx = d.dy = 0; (calm[d.key] || (calm[d.key] = [])).push(d); }
      }
      for (k in calm){
        cx.fillStyle = 'rgba(' + k + ')'; cx.beginPath();
        for (i = 0; i < calm[k].length; i++){ d = calm[k][i]; cx.moveTo(d.x + (d.r || 2.2), d.y); cx.arc(d.x, d.y, d.r || 2.2, 0, 6.284); }
        cx.fill();
      }
      for (i = 0; i < hot.length; i++){
        // Towards white gold on the summits, towards ice blue on the rock.
        d = hot[i]; var e = Math.min(1, d.e), w = d.sun > .4 || d.glow, c = d.col, to = w ? [255, 236, 208] : [150, 205, 255];
        cx.fillStyle = 'rgba(' + Math.round(c[0] + (to[0] - c[0]) * e) + ',' + Math.round(c[1] + (to[1] - c[1]) * e) + ',' + Math.round(c[2] + (to[2] - c[2]) * e) + ',' + (d.a + (d.a / d.full - d.a) * e * .9).toFixed(2) + ')';
        cx.beginPath(); cx.arc(d.x + d.dx, d.y + d.dy, (d.r || 2.2) + 1.5 * e, 0, 6.284); cx.fill();
      }
      if (hot.length || busy || rings.length) requestAnimationFrame(draw); else running = false;
    };
    var wake = function(){ if (running) return; running = true; last = performance.now(); requestAnimationFrame(draw); };
    var at = function(ev){ var r = ridge.getBoundingClientRect(); return { x: (ev.clientX - r.left - ox) / s, y: (ev.clientY - r.top - oy) / s }; };
    var name = function(q){ names.forEach(function(n){ n.classList.toggle('on', !!q && Math.abs(q.x - n.dataset.x) < 110 && q.y > -10); }); };
    born = reduce ? -9999 : performance.now() + 100;
    size();
    relight = function(ms){ cancelAnimationFrame(ask); ask = requestAnimationFrame(function(){ if (light(ms)) tint(); }); };
    setInterval(function(){ if (hour === null) relight(); }, 60000);
    if (window.ResizeObserver) new ResizeObserver(size).observe(ridge);
    if (reduce) return;
    hero.addEventListener('pointermove', function(ev){ if (ev.pointerType === 'touch') return; P = at(ev); if (P.x < -84){ P = null; name(null); return; } name(P); wake(); }, { passive: true });
    hero.addEventListener('pointerleave', function(){ P = null; name(null); });
    var tapped;
    hero.addEventListener('click', function(ev){
      if (ev.target.className === 'grip') return;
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
        var ease = 1 - Math.exp(-Math.min(50, now - (p.last || now)) / 150); p.last = now;
        var u = side / N; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, side, side);
        c.fillStyle = 'rgb(38,54,94)'; c.beginPath();
        var hot = {}, q;  // the lit dots, by row and by brightness: one colour, one stroke of the brush
        for (i = 0; i < N * N; i++){
          var x = i % N, y = (i / N) | 0, goal = p.to < 0 ? 0 : +G[p.to][i] / 9;
          // One sign melts into the next, from the top left: the dots they share stay lit.
          var t = now - p.t0 - (x + y) * 9, v = p.v[i];
          if (reduce) v = goal;
          else if (t < 0) moving = true;
          else if (Math.abs(goal - v) > .01){ v += (goal - v) * ease; moving = true; } else v = goal;
          p.v[i] = v;
          var X = (x + .5) * u, Y = (y + .5) * u, e = Math.min(1, v);
          if (e < .03){ c.moveTo(X + u * .2, Y); c.arc(X, Y, u * .2, 0, 6.284); } else { q = y * 16 + Math.round(e * 15); (hot[q] || (hot[q] = [])).push(X, Y); }
        }
        c.fill();
        for (q in hot){
          // Lit as the mountain is: the summit's colour at the top, melting into the light from below.
          var lit = (q % 16) / 15, down = (q >> 4) / (N - 1), xy = hot[q], rad = u * (.2 + .2 * lit);
          down = Math.max(0, Math.min(1, (down - .12) / .76));
          c.fillStyle = 'rgb(' + [38, 54, 94].map(function(v, j){ var to = above[j] + (lamp[j] - above[j]) * down; return Math.round(v + (to + (255 - to) * .18 - v) * lit); }).join() + ')';
          c.beginPath();
          for (i = 0; i < xy.length; i += 2){ c.moveTo(xy[i] + rad, xy[i + 1]); c.arc(xy[i], xy[i + 1], rad, 0, 6.284); }
          c.fill();
        }
        if (moving) requestAnimationFrame(p.draw); else p.run = false;
      };
      p.show = function(k){ if (p.to === k && p.t0) return; p.to = k; p.t0 = performance.now(); if (!p.run){ p.run = true; p.last = 0; requestAnimationFrame(p.draw); } };
      p.again = function(){ p.px = 0; if (!p.run){ p.run = true; p.last = 0; requestAnimationFrame(p.draw); } };
      return p;
    };
    var big = panel(led, -1), small = rows.map(function(r){ return panel(r.querySelector('.led-s'), -1); });
    onLamp = function(){ big.again(); small.forEach(function(p){ p.again(); }); };
    var now = -1, seen = false, aim = 0, pos = -1, beat = 0, tools = document.querySelector('.tools');  // the tools have their sign too, the last
    var pick = function(k){
      if (k === now) return; now = k;
      rows.forEach(function(r, i){ r.classList.toggle('on', i === k); });
      big.show(k);
    };
    var light = function(){
      var k = Math.floor(pos + .0005);
      if (k !== now && rows[now]) rows[now].style.setProperty('--seen', k > now ? 1 : 0);
      pick(k);
      if (rows[k]) rows[k].style.setProperty('--seen', (pos - k).toFixed(4));
    };
    // A notch of the wheel is almost a whole field: the line runs its length and the sign has time to change, instead of a jump.
    var go = function(t){
      var dt = Math.min(50, Math.max(0, t - beat)), gap = aim - pos;
      if (Math.abs(gap) > 1.8) pos = aim - 1.8 * Math.sign(gap);
      pos += (aim - pos) * (1 - Math.exp(-dt / 280)); beat = t;
      if (Math.abs(aim - pos) < .003){ pos = aim; beat = 0; } else requestAnimationFrame(go);
      light();
    };
    var read = function(){
      if (!seen) return;
      // The line being read: high in the window when the list arrives, so the first field keeps its light until it has
      // been read, then lower as the list goes by, so the last one gets its turn. On a phone the rows are tall: it stays put.
      var all = does.getBoundingClientRect(), best = 0, line = innerHeight * .42;
      if (led.clientWidth) { var high = Math.min(180, innerHeight * .2); line = high + (innerHeight * .42 - high) * Math.max(0, Math.min(1, (high - all.top) / all.height)); }
      rows.concat(tools || []).forEach(function(r, i){ if (r.getBoundingClientRect().top <= line) best = i; });
      // Where one is, in fields: 1.4 is two fifths into the second. What is lit follows a little behind (go).
      var at = rows[best] && rows[best].getBoundingClientRect();
      aim = best + (at ? Math.max(0, Math.min(.999, (line - at.top) / at.height)) : 0);
      if (pos < 0 || reduce){ pos = aim; light(); } else if (!beat){ beat = performance.now(); requestAnimationFrame(go); }
    };
    var wait = false, soon = function(){ if (wait) return; wait = true; requestAnimationFrame(function(){ wait = false; read(); }); };
    if ('IntersectionObserver' in window){
      new IntersectionObserver(function(es){ seen = es[es.length - 1].isIntersecting; if (seen){ addEventListener('scroll', soon, { passive: true }); soon(); } else removeEventListener('scroll', soon); }).observe(does.parentNode);
      var come = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ var i = rows.indexOf(e.target.parentNode); small[i].show(i); come.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
      small.forEach(function(s){ come.observe(s.cv); });
    } else { pick(0); small.forEach(function(s, i){ s.show(i); }); }
    addEventListener('resize', function(){ big.again(); small.forEach(function(s){ s.again(); }); });
    [big].concat(small).forEach(function(p){ p.t0 = p.t0 || 0; p.again(); });
  })();

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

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
    var box = entries.length && tline.getBoundingClientRect();
    if (box && box.top < innerHeight && box.bottom > -200){ rects = entries.map(function(en){ return en.getBoundingClientRect(); }); top0 = box.top; }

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
        f = f.toFixed(3); if (entries[i].f !== f){ entries[i].f = f; entries[i].style.setProperty('--f', f); }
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
