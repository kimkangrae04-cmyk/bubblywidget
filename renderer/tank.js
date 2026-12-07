// 원통 수족관 렌더링 (canvas 2D)
(() => {
  const W = 340, H = 580;
  const cv = document.getElementById('tank');
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr;
  cv.height = H * dpr;

  // 원통 치수 (CSS px). ry는 위에서 비스듬히 내려다본 타원의 세로 반지름
  const cx = 170, rx = 146, ry = 24;
  const L = cx - rx, R = cx + rx;
  const lidTop = 40, lidBot = 74;
  const waterY = 112;
  const botY = 468;
  const pedBot = 520;
  const gravelY = botY - 30;

  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  // 윗면 반타원 → 옆면 → 앞쪽 아랫면 반타원으로 원통 실루엣을 만든다
  function cylinder(c, x0, r, ryy, y0, y1) {
    c.beginPath();
    c.ellipse(x0, y0, r, ryy, 0, Math.PI, 0);
    c.lineTo(x0 + r, y1);
    c.ellipse(x0, y1, r, ryy, 0, 0, Math.PI);
    c.closePath();
  }

  function metalGradient(c, x0, x1, light) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#07090b');
    g.addColorStop(0.18, '#1c2227');
    g.addColorStop(0.38, light);
    g.addColorStop(0.5, '#3b444d');
    g.addColorStop(0.75, '#181d21');
    g.addColorStop(1, '#060708');
    return g;
  }

  // ── 바닥 자갈은 한 번만 그려 둔다 ───────────────────────────
  const gravel = document.createElement('canvas');
  gravel.width = W * dpr;
  gravel.height = H * dpr;
  (function paintGravel() {
    const g = gravel.getContext('2d');
    g.scale(dpr, dpr);
    cylinder(g, cx, rx - 1.5, ry, gravelY, botY);
    g.save();
    g.clip();
    const base = g.createLinearGradient(0, gravelY - ry, 0, botY + ry);
    base.addColorStop(0, '#4a4136');
    base.addColorStop(1, '#231d17');
    g.fillStyle = base;
    g.fillRect(L, gravelY - ry, rx * 2, botY - gravelY + ry * 2);

    const palette = ['#d8c8ad', '#a89474', '#7d6d5a', '#efe4cf', '#5e5348', '#b8a58a', '#8f8070', '#c4b8a6'];
    const stones = [];
    for (let i = 0; i < 1300; i++) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random());
      let x = cx + Math.cos(a) * rx * d;
      let y = gravelY + Math.sin(a) * ry * d;
      // 일부는 원통 앞면(유리 너머로 보이는 자갈 단면)에 배치
      if (i % 3 === 0) { x = rand(L, R); const k = (x - cx) / rx; y = rand(gravelY, botY) + ry * Math.sqrt(1 - k * k); }
      stones.push({ x, y, r: rand(2.2, 4.8), c: palette[(Math.random() * palette.length) | 0], rot: rand(0, TAU) });
    }
    stones.sort((a, b) => a.y - b.y);
    for (const s of stones) {
      const depth = Math.min(1, Math.max(0, (s.y - (gravelY - ry)) / (ry * 2 + 30)));
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.rot);
      g.beginPath();
      g.ellipse(0, 0, s.r, s.r * 0.72, 0, 0, TAU);
      const sg = g.createRadialGradient(-s.r * 0.35, -s.r * 0.35, 0, 0, 0, s.r * 1.1);
      sg.addColorStop(0, '#ffffff50');
      sg.addColorStop(0.25, s.c);
      sg.addColorStop(1, '#1a140f');
      g.fillStyle = sg;
      g.globalAlpha = 0.65 + depth * 0.35;
      g.fill();
      g.restore();
    }

    // 큰 돌 두 개
    const rock = (x, y, w, h, c0, c1) => {
      g.beginPath();
      g.moveTo(x - w, y);
      g.bezierCurveTo(x - w * 0.9, y - h * 0.9, x - w * 0.2, y - h * 1.15, x + w * 0.35, y - h * 0.9);
      g.bezierCurveTo(x + w * 0.9, y - h * 0.6, x + w, y - h * 0.2, x + w, y);
      g.closePath();
      const rg = g.createRadialGradient(x - w * 0.3, y - h * 0.8, 2, x, y - h * 0.3, w * 1.2);
      rg.addColorStop(0, c0);
      rg.addColorStop(1, c1);
      g.fillStyle = rg;
      g.globalAlpha = 1;
      g.fill();
    };
    rock(cx - 62, gravelY + 6, 30, 34, '#8d8a85', '#2b2a28');
    rock(cx - 30, gravelY + 14, 18, 18, '#9c958c', '#33302c');

    // 에어스톤
    g.fillStyle = '#5c6670';
    g.beginPath();
    g.ellipse(cx + 70, gravelY + 6, 9, 3.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#7f8a94';
    g.fillRect(cx + 61, gravelY + 2, 18, 4);
    g.beginPath();
    g.ellipse(cx + 70, gravelY + 2, 9, 3.2, 0, 0, TAU);
    g.fill();
    g.restore();
  })();

  // ── 수초 ─────────────────────────────────────────
  const plants = [];
  for (let i = 0; i < 11; i++) {
    const a = rand(0, TAU), d = Math.sqrt(rand(0.15, 1));
    plants.push({
      x: cx + Math.cos(a) * (rx - 14) * d,
      y: gravelY + Math.sin(a) * (ry - 4) * d,
      h: rand(110, 270),
      w: rand(3.5, 6.5),
      lean: rand(-0.15, 0.15),
      phase: rand(0, TAU),
      amp: rand(10, 22),
      hue: rand(95, 145),
    });
  }
  plants.sort((a, b) => a.y - b.y);

  function drawPlant(p, t) {
    const n = 14, left = [], right = [];
    const near = (p.y - (gravelY - ry)) / (ry * 2);
    for (let k = 0; k <= n; k++) {
      const q = k / n;
      const sway = Math.sin(t * 0.8 + p.phase + q * 2.4) * p.amp * q * q;
      const x = p.x + sway + p.lean * p.h * q;
      const y = p.y - q * p.h;
      const w = p.w * (1 - q * 0.8) * (0.8 + near * 0.4);
      left.push([x - w, y]);
      right.push([x + w, y]);
    }
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (let k = right.length - 1; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, p.y, 0, p.y - p.h);
    const lit = 22 + near * 14;
    g.addColorStop(0, `hsl(${p.hue}, 55%, ${lit - 10}%)`);
    g.addColorStop(0.6, `hsl(${p.hue}, 50%, ${lit + 8}%)`);
    g.addColorStop(1, `hsla(${p.hue + 10}, 60%, ${lit + 22}%, 0.8)`);
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.7 + near * 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ── 물고기 ───────────────────────────────────────
  const tetra = { top: '#3d5a6c', mid: '#b9d4de', belly: '#e9f1f3', stripe: '#3ff2ff', red: '#ff2b3a', fin: 'rgba(200,230,240,0.45)', size: 1.05 };
  const platy = { top: '#e8611c', mid: '#ff9a3c', belly: '#ffd7a0', stripe: null, red: null, fin: 'rgba(255,140,60,0.75)', size: 1.45 };
  // 할 일 하나에 물고기 한 마리. 할 일이 없으면 두 마리가 한가롭게 헤엄친다.
  const fish = [];
  const kindOf = (id) => {
    let h = 0;
    for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h % 3 === 0 ? platy : tetra;
  };
  function makeFish(id, kind, y) {
    return {
      ...kind, kind, id,
      x: rand(L + 40, R - 40),
      y, ty: y,
      z: Math.random(),
      dir: Math.random() < 0.5 ? -1 : 1,
      face: 1,
      speed: kind === platy ? rand(0.35, 0.55) : rand(0.55, 0.9),
      phase: rand(0, TAU),
      dead: false, flip: 0, dirt: 0, layer: -1, leaving: false, alpha: 1, ambient: false,
    };
  }

  // ── 물 층과 오염 ─────────────────────────────────────
  // 물을 할 일 수만큼 층으로 나눈다. 아래층부터 실패한 할 일 → 마감이 가까운 할 일 순서.
  // 각 층은 그 할 일의 마감이 다가올수록 조금씩 탁해지고, 마감이 지나면 완전히 썩는다.
  let layers = [];              // 아래층부터 [{ id, dirt(부드럽게 따라가는 값), target, failed }]
  const dirtNow = new Map();    // id → 지금 화면의 탁한 정도
  let pollution = 0, pollutionTarget = 0, ready = false;
  const pollutionY = () => botY - pollution * (botY - waterY);
  const layerH = () => (botY - waterY) / Math.max(1, layers.length);

  // 층 i의 헤엄칠 범위 (너무 얇으면 조금 넓힌다)
  function band(i) {
    const h = layerH();
    let top = botY - (i + 1) * h, bottom = botY - i * h;
    top = Math.max(top, waterY + 34);
    bottom = Math.min(bottom, gravelY - 12);
    if (bottom - top < 26) {
      const mid = Math.min(gravelY - 25, Math.max(waterY + 47, (top + bottom) / 2));
      top = mid - 13; bottom = mid + 13;
    }
    return [top, bottom];
  }

  const algae = Array.from({ length: 70 }, () => ({
    x: rand(L + 6, R - 6), u: Math.random(), r: rand(0.6, 1.8), p: rand(0, TAU),
  }));

  // todos.js가 호출: bubblyHealth.layers() 결과 (아래층부터) + 핀 고정한 할 일 id
  // 핀 고정한 할 일의 물고기는 층 없이 맑은 물에서 헤엄치고 죽지 않는다
  window.tankSetTodos = (list, pinnedIds = []) => {
    const first = !ready;
    ready = true;
    layers = list.map((h) => {
      if (!dirtNow.has(h.id) || first) dirtNow.set(h.id, h.dirt);
      return { id: h.id, target: h.dirt, failed: h.failed };
    });
    const ids = new Set(list.map((h) => h.id));
    for (const id of [...dirtNow.keys()]) if (!ids.has(id)) dirtNow.delete(id);
    const pinned = new Set(pinnedIds);
    const total = list.length + pinned.size;

    const failed = list.filter((h) => h.failed).length;
    pollutionTarget = list.length ? failed / list.length : 0;
    if (first) pollution = pollutionTarget;

    // 끝내거나 지운 할 일의 물고기는 위로 헤엄쳐 사라진다
    for (const f of fish) if (!f.leaving && (f.ambient ? total > 0 : !ids.has(f.id) && !pinned.has(f.id))) f.leaving = true;

    for (const id of pinned) {
      if (fish.some((f) => f.id === id && !f.leaving)) continue;
      const f = makeFish(id, kindOf(id), first ? rand(waterY + 50, waterY + 140) : waterY + 8);
      if (!first) f.ty = rand(waterY + 40, waterY + 120);
      fish.push(f);
    }

    // 새 할 일의 물고기: 처음 켤 때는 제자리에, 새로 추가하면 수면에서 첨벙 들어온다
    layers.forEach((l, i) => {
      if (fish.some((f) => f.id === l.id && !f.leaving)) return;
      const [top, bottom] = band(i);
      const f = makeFish(l.id, kindOf(l.id), first ? rand(top, bottom) : waterY + 8);
      if (!first) {
        f.ty = rand(top, bottom);
        for (let k = 0; k < 10; k++) addBubble(f.x + rand(-12, 12), waterY + rand(4, 14), rand(1, 3), rand(-0.4, 0.4), rand(-1, -0.2));
      }
      if (first && l.failed) { f.dead = true; f.flip = 1; f.y = f.deadY = deadSpot(i); }
      fish.push(f);
    });

    if (!total && !fish.some((f) => f.ambient && !f.leaving)) {
      [tetra, platy].forEach((k, n) => {
        const f = makeFish('ambient' + n, k, rand(waterY + 60, gravelY - 50));
        f.ambient = true;
        if (!first) { f.alpha = 0; }
        fish.push(f);
      });
    }
  };

  // 죽은 물고기는 자기 층(썩은 물) 안에 가라앉아 있다
  function deadSpot(i) {
    const [top, bottom] = band(i);
    return rand(Math.max(top, Math.min(gravelY - 14, pollutionY() + 14)), Math.min(bottom, gravelY - 6));
  }

  function updateFish(f, dt) {
    const i = f.ambient ? -1 : layers.findIndex((l) => l.id === f.id);
    const layer = i >= 0 ? layers[i] : null;
    f.dirt = layer ? dirtNow.get(layer.id) ?? 0 : 0;

    if (f.leaving) {
      // 수면으로 올라가며 사라진다
      f.dead = false;
      f.flip += (0 - f.flip) * 0.08 * dt;
      f.y += (waterY + 6 - f.y) * 0.035 * dt;
      f.x += f.dir * f.speed * 1.6 * dt;
      f.alpha -= 0.018 * dt;
      return;
    }
    if (f.alpha < 1) f.alpha = Math.min(1, f.alpha + 0.02 * dt);

    if (layer && !f.dead && layer.failed) {
      f.dead = true;
      f.deadY = deadSpot(i);
    } else if (f.dead && (!layer || !layer.failed)) f.dead = false;

    if (f.dead) {
      // 배를 위로 하고 썩은 물 속에서 천천히 흔들린다
      f.flip += (1 - f.flip) * 0.04 * dt;
      f.face += ((f.face >= 0 ? 1 : -1) - f.face) * 0.1 * dt;
      f.y += (f.deadY + Math.sin(performance.now() / 1800 + f.phase) * 2 - f.y) * 0.01 * dt;
      f.x += Math.sin(performance.now() / 2500 + f.phase) * 0.04 * dt;
      return;
    }
    f.flip += (0 - f.flip) * 0.06 * dt;

    const [top, bottom] = layer ? band(i) : [waterY + 34, Math.max(waterY + 60, Math.min(gravelY - 30, pollutionY() - 18))];
    if (f.ty > bottom || f.ty < top) f.ty = rand(top, bottom);
    // 물이 탁해질수록 힘이 빠져 느려진다
    const weak = 1 - 0.6 * f.dirt;
    const outside = f.y > bottom + 4 || f.y < top - 4;
    f.face += (f.dir - f.face) * 0.1 * dt;
    f.x += f.dir * f.speed * weak * dt * Math.abs(f.face) * (outside ? 1.6 : 1);
    f.y += (f.ty - f.y) * (outside ? 0.03 : 0.008) * dt + Math.sin(performance.now() / 700 + f.phase) * 0.05 * weak;
    const margin = 30 + (1 - f.z) * 14;
    if ((f.x > R - margin && f.dir > 0) || (f.x < L + margin && f.dir < 0) || Math.random() < 0.0015 * dt) f.dir *= -1;
    if (Math.random() < 0.006 * dt) f.ty = rand(top, bottom);
    f.z = Math.min(1, Math.max(0, f.z + rand(-0.01, 0.01)));
  }

  // 층마다 탁한 정도만큼 물빛이 초록·갈색으로 변한다
  function drawTint() {
    if (!layers.length) return;
    const n = layers.length;
    const g = ctx.createLinearGradient(0, botY + ry, 0, waterY - ry);
    const span = botY + ry - (waterY - ry);
    const off = (y) => Math.min(1, Math.max(0, (botY + ry - y) / span));
    let any = false;
    layers.forEach((l, i) => {
      const d = dirtNow.get(l.id) ?? 0;
      if (d > 0.01) any = true;
      // 탁할수록 초록 → 누런 갈색
      const r = Math.round(70 + 30 * d), gr = Math.round(118 - 25 * d), b = Math.round(48 - 25 * d);
      const c = `rgba(${r},${gr},${b},${(0.82 * Math.pow(d, 0.85)).toFixed(3)})`;
      const h = (botY - waterY) / n;
      const y0 = botY - i * h, y1 = botY - (i + 1) * h;
      g.addColorStop(off(i === 0 ? botY + ry : y0 - h * 0.2), c);
      g.addColorStop(off(i === n - 1 ? waterY - ry : y1 + h * 0.2), c);
    });
    if (!any) return;
    ctx.fillStyle = g;
    ctx.fillRect(L, waterY - ry, rx * 2, botY - waterY + ry * 2);
  }

  function drawPollution(t) {
    if (pollution < 0.003) return;
    const py = pollutionY() + Math.sin(t * 0.7) * 1.2;
    cylinder(ctx, cx, rx - 1.5, ry, py, botY);
    const g = ctx.createLinearGradient(0, py - ry, 0, botY + ry);
    g.addColorStop(0, 'rgba(120,160,50,0.35)');
    g.addColorStop(0.12, 'rgba(90,135,35,0.68)');
    g.addColorStop(0.5, 'rgba(65,100,28,0.8)');
    g.addColorStop(1, 'rgba(38,58,18,0.92)');
    ctx.fillStyle = g;
    ctx.fill();

    // 오염층 경계면: 일렁이는 앞쪽 가장자리
    ctx.beginPath();
    ctx.ellipse(cx, py, rx - 1.5, ry, 0, 0, TAU);
    ctx.fillStyle = 'rgba(150,190,70,0.16)';
    ctx.fill();
    ctx.beginPath();
    for (let x = L; x <= R; x += 4) {
      const k = (x - cx) / rx;
      const y = py + ry * Math.sqrt(Math.max(0, 1 - k * k)) + Math.sin(x * 0.05 + t * 1.1) * 1.5;
      x === L ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(175,215,90,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 떠다니는 이끼 부스러기
    const h = botY + ry - py;
    for (const a of algae) {
      const y = py + 6 + a.u * (h - 6) + Math.sin(t * 0.4 + a.p) * 3;
      ctx.fillStyle = 'rgba(160,190,80,0.45)';
      ctx.beginPath();
      ctx.arc(a.x + Math.sin(t * 0.3 + a.p) * 4, y, a.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawFish(f, t) {
    const s = f.size * (0.72 + 0.35 * f.z);
    ctx.save();
    ctx.translate(f.x, f.y);
    // flip 0→1: 몸이 뒤집혀 배가 위로
    ctx.scale(f.face * s, s * (1 - 2 * f.flip));
    ctx.globalAlpha = (0.6 + 0.4 * f.z) * Math.max(0, f.alpha);
    // 죽으면 탁하게, 물이 탁해질수록 기운 없이 빛이 바랜다
    const sick = Math.max(f.flip, f.dirt * 0.6);
    if (sick > 0.01) ctx.filter = `saturate(${1 - sick * 0.6}) sepia(${sick * 0.45}) brightness(${1 - sick * 0.15})`;
    const wag = f.dead ? 0 : Math.sin(t * (6 + f.speed * 6) * (1 - 0.5 * f.dirt) + f.phase) * 0.35;

    // 꼬리
    ctx.save();
    ctx.translate(-9, 0);
    ctx.rotate(wag);
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.quadraticCurveTo(-4, -4, -8, -6);
    ctx.quadraticCurveTo(-6, 0, -8, 6);
    ctx.quadraticCurveTo(-4, 4, 1, 0);
    ctx.fillStyle = f.fin;
    ctx.fill();
    ctx.restore();

    // 등지느러미
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.quadraticCurveTo(-2, -8 - wag * 2, -5, -3.6);
    ctx.fillStyle = f.fin;
    ctx.fill();

    // 몸통
    ctx.beginPath();
    ctx.moveTo(11, 0.3);
    ctx.bezierCurveTo(9.5, -5, -2, -5.2, -10, -1.1);
    ctx.lineTo(-10, 1.1);
    ctx.bezierCurveTo(-2, 5, 9.5, 5, 11, 0.3);
    const g = ctx.createLinearGradient(0, -5, 0, 5);
    g.addColorStop(0, f.top);
    g.addColorStop(0.5, f.mid);
    g.addColorStop(1, f.belly);
    ctx.fillStyle = g;
    ctx.fill();
    if (f.stripe) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = f.red;
      ctx.fillRect(-11, 0.4, 11, 5);
      ctx.shadowColor = f.stripe;
      ctx.shadowBlur = 4;
      ctx.fillStyle = f.stripe;
      ctx.fillRect(-9, -1.9, 19, 1.7);
      ctx.restore();
    }

    // 배지느러미
    ctx.beginPath();
    ctx.moveTo(3, 3.5);
    ctx.quadraticCurveTo(0, 7 + wag * 2, -2, 3.8);
    ctx.fillStyle = f.fin;
    ctx.fill();

    // 눈 (죽으면 X)
    if (f.flip > 0.5) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(5.8, -2);
      ctx.lineTo(8.2, 0.4);
      ctx.moveTo(8.2, -2);
      ctx.lineTo(5.8, 0.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(7, -0.8, 1.25, 0, TAU);
      ctx.fillStyle = '#0b0b0b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(7.4, -1.2, 0.4, 0, TAU);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
    ctx.restore();
  }

  // ── 기포와 부유물 ───────────────────────────────────
  const bubbles = [];
  const motes = Array.from({ length: 45 }, () => ({
    x: rand(L + 10, R - 10), y: rand(waterY + 20, gravelY), r: rand(0.4, 1.1), p: rand(0, TAU), a: rand(0.15, 0.4),
  }));
  let stoneTimer = 0;

  function addBubble(x, y, r, vx = 0, vy = 0) {
    bubbles.push({ x, y, r, vx, vy, p: rand(0, TAU), wob: rand(0.4, 1.2) });
  }

  // 할 일 완료 시 todos.js에서 호출
  window.tankBurst = (x, y) => {
    for (let i = 0; i < 16; i++) addBubble(x + rand(-50, 50), y + rand(-6, 10), rand(1.5, 5.5), rand(-0.5, 0.5), rand(-1.5, -0.3));
  };

  function updateBubbles(dt) {
    stoneTimer -= dt;
    if (stoneTimer <= 0) {
      stoneTimer = rand(2, 7);
      addBubble(cx + 70 + rand(-5, 5), gravelY, rand(1.2, 3.6));
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.vy += (-(0.55 + b.r * 0.18) - b.vy) * 0.05 * dt;
      b.vx *= 0.96;
      b.p += 0.12 * dt;
      b.x += (b.vx + Math.sin(b.p) * 0.25 * b.wob) * dt;
      b.y += b.vy * dt;
      if (b.y < waterY + 2) bubbles.splice(i, 1);
    }
    for (const m of motes) {
      m.p += 0.01 * dt;
      m.x += Math.sin(m.p) * 0.08 * dt;
      m.y += Math.cos(m.p * 0.7) * 0.05 * dt;
    }
  }

  function drawBubble(b) {
    const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 0, b.x, b.y, b.r);
    g.addColorStop(0, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.75, 'rgba(200,245,255,0.12)');
    g.addColorStop(1, 'rgba(230,252,255,0.6)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.4, Math.max(0.5, b.r * 0.25), 0, TAU);
    ctx.fill();
  }

  // ── 매 프레임 그리기 ─────────────────────────────────
  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 그림자
    ctx.save();
    ctx.translate(0, pedBot + ry + 4);
    ctx.scale(1, 0.18);
    const sh2 = ctx.createRadialGradient(cx, 0, 10, cx, 0, rx + 24);
    sh2.addColorStop(0, 'rgba(0,0,0,0.5)');
    sh2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh2;
    ctx.beginPath();
    ctx.arc(cx, 0, rx + 24, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 받침대
    cylinder(ctx, cx, rx + 6, ry + 1, botY, pedBot);
    ctx.fillStyle = metalGradient(ctx, L - 6, R + 6, '#4a545e');
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx + 6, ry + 1, 0, 0, TAU);
    ctx.fillStyle = '#20262b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx + 6, ry + 1, 0, 0, Math.PI);
    ctx.stroke();

    // 유리 안쪽 (물 위 공기층)
    cylinder(ctx, cx, rx, ry, lidBot, botY);
    ctx.fillStyle = 'rgba(170,215,230,0.10)';
    ctx.fill();

    // 물
    ctx.save();
    cylinder(ctx, cx, rx - 1.5, ry, waterY, botY);
    ctx.clip();
    const wg = ctx.createLinearGradient(0, waterY - ry, 0, botY + ry);
    wg.addColorStop(0, 'rgba(96,196,214,0.96)');
    wg.addColorStop(0.35, 'rgba(30,128,160,0.97)');
    wg.addColorStop(1, 'rgba(8,48,72,0.98)');
    ctx.fillStyle = wg;
    ctx.fillRect(L, waterY - ry, rx * 2, botY - waterY + ry * 2);

    ctx.drawImage(gravel, 0, 0, W, H);

    // 자갈 위 일렁이는 빛(커스틱)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const x = cx + Math.sin(t * 0.35 + i * 1.7) * rx * 0.85;
      const y = gravelY + Math.cos(t * 0.27 + i * 2.3) * ry * 0.7;
      const a = 0.05 + 0.05 * Math.sin(t * 1.6 + i);
      const r = 14 + (i % 4) * 6;
      const cg = ctx.createRadialGradient(x, y, 0, x, y, r);
      cg.addColorStop(0, `rgba(190,255,240,${a})`);
      cg.addColorStop(1, 'rgba(190,255,240,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';

    const back = plants.filter((p) => p.y < gravelY);
    const front = plants.filter((p) => p.y >= gravelY);
    back.forEach((p) => drawPlant(p, t));

    // 뚜껑 조명에서 내려오는 빛줄기
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x0 = L + 20 + i * 52 + Math.sin(t * 0.25 + i) * 10;
      const spread = 30 + i * 6;
      const a = 0.045 + 0.03 * Math.sin(t * 0.6 + i * 1.9);
      const rg = ctx.createLinearGradient(0, waterY, 0, gravelY + 20);
      rg.addColorStop(0, `rgba(210,250,255,${a * 1.6})`);
      rg.addColorStop(1, 'rgba(210,250,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(x0 - 8, waterY - ry);
      ctx.lineTo(x0 + 8, waterY - ry);
      ctx.lineTo(x0 + spread - 18, gravelY + 20);
      ctx.lineTo(x0 - spread + 4, gravelY + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    const alive = fish.filter((f) => f.flip < 0.5);
    alive.filter((f) => f.z < 0.5).forEach((f) => drawFish(f, t));
    for (const m of motes) {
      ctx.fillStyle = `rgba(230,250,240,${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, TAU);
      ctx.fill();
    }
    alive.filter((f) => f.z >= 0.5).forEach((f) => drawFish(f, t));
    front.forEach((p) => drawPlant(p, t));
    drawTint();
    drawPollution(t);
    // 죽은 물고기는 탁한 물 위에 그려 잘 보이게 한다 (색은 drawFish에서 탁하게)
    fish.filter((f) => f.flip >= 0.5).forEach((f) => drawFish(f, t));
    bubbles.forEach(drawBubble);

    // 원통 곡면 음영 (가장자리일수록 어둡고 푸르게)
    const edge = ctx.createLinearGradient(L, 0, R, 0);
    edge.addColorStop(0, 'rgba(0,25,45,0.6)');
    edge.addColorStop(0.12, 'rgba(0,25,45,0.18)');
    edge.addColorStop(0.5, 'rgba(0,25,45,0)');
    edge.addColorStop(0.86, 'rgba(0,25,45,0.2)');
    edge.addColorStop(1, 'rgba(0,25,45,0.65)');
    ctx.fillStyle = edge;
    ctx.fillRect(L, waterY - ry, rx * 2, botY - waterY + ry * 2);
    ctx.restore();

    // 수면
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, waterY, rx - 1.5, ry, 0, 0, TAU);
    const sg = ctx.createLinearGradient(0, waterY - ry, 0, waterY + ry);
    sg.addColorStop(0, 'rgba(200,245,255,0.30)');
    sg.addColorStop(1, 'rgba(120,210,230,0.22)');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const yy = waterY - ry + 6 + i * 6.5;
      ctx.beginPath();
      for (let x = L; x <= R; x += 6) {
        const y = yy + Math.sin(x * 0.05 + t * 1.3 + i * 1.1) * 1.4;
        x === L ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(225,252,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, waterY, rx - 1.5, ry, 0, 0, Math.PI);
    ctx.stroke();

    // 유리
    ctx.save();
    cylinder(ctx, cx, rx, ry, lidBot, botY);
    ctx.clip();
    const hl = (x, w, a) => {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, lidBot - ry, w, botY - lidBot + ry * 2);
    };
    hl(L + 6, 30, 0.28);
    hl(L + 40, 5, 0.35);
    hl(R - 34, 16, 0.14);
    hl(R - 12, 6, 0.22);
    ctx.restore();

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(200,240,250,0.35)';
    ctx.beginPath();
    ctx.moveTo(L, lidBot);
    ctx.lineTo(L, botY);
    ctx.moveTo(R, lidBot);
    ctx.lineTo(R, botY);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(160,225,210,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, botY - 3, rx - 3, ry - 2, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // 뚜껑
    ctx.save();
    const glow = ctx.createRadialGradient(cx, lidBot + ry, 4, cx, lidBot + ry, rx);
    glow.addColorStop(0, 'rgba(200,245,255,0.35)');
    glow.addColorStop(1, 'rgba(200,245,255,0)');
    ctx.translate(0, lidBot + ry);
    ctx.scale(1, 0.35);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();

    cylinder(ctx, cx, rx + 4, ry, lidTop, lidBot);
    ctx.fillStyle = metalGradient(ctx, L - 4, R + 4, '#525c66');
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, lidTop, rx + 4, ry, 0, 0, TAU);
    const top = ctx.createRadialGradient(cx - 40, lidTop - 10, 10, cx, lidTop, rx + 4);
    top.addColorStop(0, '#343c44');
    top.addColorStop(1, '#14181c');
    ctx.fillStyle = top;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.ellipse(cx, lidTop, rx - 14, ry - 6, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, lidTop, rx + 4, ry, 0, 0, Math.PI);
    ctx.stroke();
    // 뚜껑 아래 LED 띠
    ctx.strokeStyle = 'rgba(205,245,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = 'rgba(150,230,255,0.9)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.ellipse(cx, lidBot + 1, rx + 1, ry, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    // 바탕화면 위젯이라 30fps로 제한해 CPU 사용량을 줄인다
    if (ts - last < 32) return;
    const dt = Math.min(ts - last, 100) / 16.67;
    last = ts;
    pollution += (pollutionTarget - pollution) * 0.004 * dt;
    for (const l of layers) {
      const d = dirtNow.get(l.id) ?? l.target;
      dirtNow.set(l.id, d + (l.target - d) * 0.01 * dt);
    }
    updateBubbles(dt);
    fish.forEach((f) => updateFish(f, dt));
    for (let i = fish.length - 1; i >= 0; i--) if (fish[i].leaving && fish[i].alpha <= 0) fish.splice(i, 1);
    draw(ts / 1000);
  }
  requestAnimationFrame(frame);
})();
