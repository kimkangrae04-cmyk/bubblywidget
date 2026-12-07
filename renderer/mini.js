// 미니 위젯: 옆으로 누운 작은 유리관 수족관 + 빠른 입력칸
(async () => {
  const W = 300, H = 84;
  const cv = document.getElementById('tube');
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  cv.width = W * dpr;
  cv.height = H * dpr;

  const input = document.getElementById('newTodo');
  const count = document.getElementById('count');

  // 유리관 치수 (양 끝은 금속 마개가 덮는다)
  const X0 = 50, X1 = 250, Y0 = 18, Y1 = 66;
  const waterTop = 23;
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  let todos = [];
  let pollution = 0, pollutionTarget = 0;
  let tint = 0, tintTarget = 0;

  // 큰 수족관과 같은 규칙(health.js): 마감이 지난 할 일 비율만큼 바닥부터 썩고,
  // 아직 안 지난 할 일도 마감이 다가올수록 물이 조금씩 탁해진다
  function refresh(bump) {
    const hs = window.bubblyHealth.layers(todos);
    const failed = hs.filter((h) => h.failed).length;
    pollutionTarget = hs.length ? failed / hs.length : 0;
    const pending = hs.filter((h) => !h.failed);
    tintTarget = pending.length ? Math.max(...pending.map((h) => h.dirt)) : 0;
    if (count.textContent !== String(todos.length) && bump) {
      count.classList.remove('bump');
      void count.offsetWidth;
      count.classList.add('bump');
    }
    count.textContent = todos.length;
  }

  const { todos: initial } = await window.bubbly.getState();
  todos = initial || [];
  refresh(false);
  pollution = pollutionTarget;
  tint = tintTarget;
  window.bubbly.onTodos((t) => { todos = t; refresh(true); });
  setInterval(() => refresh(false), 5 * 1000);

  const focusInput = () => input.focus();
  window.bubbly.onFocusInput(focusInput);
  focusInput();

  const bubbles = [];
  const addBubble = (x, y, r, vy) => bubbles.push({ x, y, r, vy, p: rand(0, TAU) });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; input.blur(); return; }
    if (e.key !== 'Enter' || e.isComposing) return;
    const text = input.value.trim();
    if (!text) return;
    window.bubbly.addTodo(text);
    input.value = '';
    for (let i = 0; i < 14; i++) addBubble(rand(X0 + 20, X1 - 20), Y1 - rand(2, 10), rand(1.2, 3.2), rand(-1.4, -0.6));
  });
  document.getElementById('expand').addEventListener('click', () => window.bubbly.expand());

  // 큰 수족관에서 물고기가 죽는 50%~66% 구간의 가운데
  const DIE_AT = 0.58;
  const pollutionY = () => Y1 - pollution * (Y1 - waterTop);
  const fish = { x: 120, y: 44, dir: 1, face: 1, phase: 0, dead: false, flip: 0, deadY: 0 };
  let stoneTimer = 0;

  function killFish(instant) {
    fish.dead = true;
    // 입력칸 아래쪽 바닥에 눕혀야 가려지지 않는다
    fish.deadY = rand(Y1 - 8, Y1 - 6);
    if (instant) { fish.flip = 1; fish.y = fish.deadY; }
  }
  if (pollution >= DIE_AT) killFish(true);

  function update(dt) {
    pollution += (pollutionTarget - pollution) * 0.01 * dt;
    tint += (tintTarget - tint) * 0.01 * dt;
    stoneTimer -= dt;
    if (stoneTimer <= 0) {
      stoneTimer = rand(6, 16);
      addBubble(rand(X0 + 10, X1 - 10), Y1 - 2, rand(1, 2.4), -0.5);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.p += 0.15 * dt;
      b.x += Math.sin(b.p) * 0.2 * dt;
      b.y += b.vy * dt;
      if (b.y < waterTop + 2) bubbles.splice(i, 1);
    }
    if (!fish.dead && pollution >= DIE_AT) killFish(false);
    else if (fish.dead && pollution < DIE_AT - 0.03) fish.dead = false;

    if (fish.dead) {
      // 배를 위로 하고 오염된 물 속에 가라앉아 있다
      fish.flip += (1 - fish.flip) * 0.04 * dt;
      fish.y += (fish.deadY - fish.y) * 0.02 * dt;
      return;
    }
    fish.flip += (0 - fish.flip) * 0.06 * dt;
    fish.face += (fish.dir - fish.face) * 0.1 * dt;
    // 물이 탁해질수록 힘이 빠져 느려진다
    fish.x += fish.dir * 0.45 * (1 - 0.6 * tint) * dt * Math.abs(fish.face);
    if ((fish.x > X1 - 14 && fish.dir > 0) || (fish.x < X0 + 14 && fish.dir < 0)) fish.dir *= -1;
    fish.phase += 0.25 * dt;
    // 물이 오염되면 위쪽 맑은 물로 피한다
    const ty = Math.min(46, pollutionY() - 6);
    fish.y += (Math.max(waterTop + 5, ty) - fish.y) * 0.03 * dt;
  }

  function drawFish(t) {
    ctx.save();
    ctx.translate(fish.x, fish.y + Math.sin(t * (fish.dead ? 0.5 : 1.3)) * 0.8);
    // flip 0→1: 몸이 뒤집혀 배가 위로
    ctx.scale(fish.face * 0.8, 0.8 * (1 - 2 * fish.flip));
    const sick = Math.max(fish.flip, tint * 0.6);
    if (sick > 0.01) ctx.filter = `saturate(${1 - sick * 0.6}) sepia(${sick * 0.45}) brightness(${1 - sick * 0.15})`;
    const wag = fish.dead ? 0 : Math.sin(fish.phase) * 0.35;
    ctx.save();
    ctx.translate(-9, 0);
    ctx.rotate(wag);
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.quadraticCurveTo(-4, -4, -8, -6);
    ctx.quadraticCurveTo(-6, 0, -8, 6);
    ctx.quadraticCurveTo(-4, 4, 1, 0);
    ctx.fillStyle = 'rgba(200,230,240,0.5)';
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(11, 0.3);
    ctx.bezierCurveTo(9.5, -5, -2, -5.2, -10, -1.1);
    ctx.lineTo(-10, 1.1);
    ctx.bezierCurveTo(-2, 5, 9.5, 5, 11, 0.3);
    const g = ctx.createLinearGradient(0, -5, 0, 5);
    g.addColorStop(0, '#3d5a6c');
    g.addColorStop(0.5, '#b9d4de');
    g.addColorStop(1, '#e9f1f3');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff2b3a';
    ctx.fillRect(-11, 0.4, 11, 5);
    ctx.shadowColor = '#3ff2ff';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#3ff2ff';
    ctx.fillRect(-9, -1.9, 19, 1.7);
    ctx.restore();
    // 눈 (죽으면 X)
    if (fish.flip > 0.5) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(5.8, -2);
      ctx.lineTo(8.2, 0.4);
      ctx.moveTo(8.2, -2);
      ctx.lineTo(5.8, 0.4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(7, -0.8, 1.2, 0, TAU);
      ctx.fillStyle = '#0b0b0b';
      ctx.fill();
    }
    ctx.restore();
  }

  function cap(x, w, leftRound) {
    const r = (Y1 - Y0 + 8) / 2;
    ctx.beginPath();
    ctx.roundRect(x, Y0 - 4, w, Y1 - Y0 + 8, leftRound ? [r, 5, 5, r] : [5, r, r, 5]);
    const g = ctx.createLinearGradient(0, Y0 - 4, 0, Y1 + 4);
    g.addColorStop(0, '#5a646e');
    g.addColorStop(0.18, '#3a434c');
    g.addColorStop(0.55, '#1a1f24');
    g.addColorStop(1, '#07090b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // 마개 안쪽 홈
    ctx.beginPath();
    ctx.roundRect(x + (leftRound ? 6 : 4), Y0 + 3, w - 10, Y1 - Y0 - 6, leftRound ? [r - 6, 3, 3, r - 6] : [3, r - 6, r - 6, 3]);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 그림자
    ctx.save();
    ctx.translate(150, Y1 + 9);
    ctx.scale(1, 0.06);
    const sh = ctx.createRadialGradient(0, 0, 10, 0, 0, 140);
    sh.addColorStop(0, 'rgba(0,0,0,0.45)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(0, 0, 140, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 유리관 안
    ctx.save();
    ctx.beginPath();
    ctx.rect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.clip();
    ctx.fillStyle = 'rgba(170,215,230,0.12)';
    ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);

    const wg = ctx.createLinearGradient(0, waterTop, 0, Y1);
    wg.addColorStop(0, 'rgba(96,196,214,0.96)');
    wg.addColorStop(0.5, 'rgba(30,128,160,0.97)');
    wg.addColorStop(1, 'rgba(10,58,84,0.98)');
    ctx.fillStyle = wg;
    ctx.fillRect(X0, waterTop, X1 - X0, Y1 - waterTop);

    // 바닥 모래
    const sand = ctx.createLinearGradient(0, Y1 - 6, 0, Y1);
    sand.addColorStop(0, 'rgba(190,170,140,0)');
    sand.addColorStop(1, 'rgba(150,130,100,0.9)');
    ctx.fillStyle = sand;
    ctx.fillRect(X0, Y1 - 6, X1 - X0, 6);

    // 빛줄기
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x0 = X0 + 20 + i * 42 + Math.sin(t * 0.3 + i) * 6;
      const a = 0.04 + 0.03 * Math.sin(t * 0.7 + i * 1.7);
      const rg = ctx.createLinearGradient(0, waterTop, 0, Y1);
      rg.addColorStop(0, `rgba(210,250,255,${a * 1.6})`);
      rg.addColorStop(1, 'rgba(210,250,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(x0 - 5, waterTop);
      ctx.lineTo(x0 + 5, waterTop);
      ctx.lineTo(x0 + 14, Y1);
      ctx.lineTo(x0 - 8, Y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (fish.flip < 0.5) drawFish(t);

    // 마감이 다가오는 할 일 때문에 조금씩 탁해진 물
    if (tint > 0.01) {
      const r = Math.round(70 + 30 * tint), g = Math.round(118 - 25 * tint), b = Math.round(48 - 25 * tint);
      ctx.fillStyle = `rgba(${r},${g},${b},${(0.7 * Math.pow(tint, 0.85)).toFixed(3)})`;
      ctx.fillRect(X0, waterTop, X1 - X0, Y1 - waterTop);
    }

    // 오염된 물
    if (pollution > 0.003) {
      const py = pollutionY();
      const pg = ctx.createLinearGradient(0, py - 2, 0, Y1);
      pg.addColorStop(0, 'rgba(120,160,50,0.4)');
      pg.addColorStop(0.2, 'rgba(85,130,35,0.72)');
      pg.addColorStop(1, 'rgba(40,62,18,0.9)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(X0, Y1);
      for (let x = X0; x <= X1; x += 4) ctx.lineTo(x, py + Math.sin(x * 0.06 + t * 1.1) * 1.2);
      ctx.lineTo(X1, Y1);
      ctx.closePath();
      ctx.fill();
    }
    // 죽은 물고기는 탁한 물 위에 그려 잘 보이게 한다
    if (fish.flip >= 0.5) drawFish(t);

    for (const b of bubbles) {
      ctx.strokeStyle = 'rgba(230,252,255,0.6)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.4, Math.max(0.4, b.r * 0.25), 0, TAU);
      ctx.fill();
    }

    // 수면
    ctx.strokeStyle = 'rgba(225,252,255,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = X0; x <= X1; x += 4) {
      const y = waterTop + Math.sin(x * 0.07 + t * 1.4) * 0.8;
      x === X0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 누운 원통의 위아래 곡면 음영
    const edge = ctx.createLinearGradient(0, Y0, 0, Y1);
    edge.addColorStop(0, 'rgba(0,25,45,0.55)');
    edge.addColorStop(0.2, 'rgba(0,25,45,0)');
    edge.addColorStop(0.8, 'rgba(0,25,45,0)');
    edge.addColorStop(1, 'rgba(0,25,45,0.6)');
    ctx.fillStyle = edge;
    ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.restore();

    // 유리 반사
    const hl = (y, h, a) => {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(X0, y, X1 - X0, h);
    };
    hl(Y0 + 1, 8, 0.4);
    hl(Y0 + 11, 2, 0.3);
    hl(Y1 - 9, 5, 0.14);
    ctx.strokeStyle = 'rgba(200,240,250,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X0, Y0);
    ctx.lineTo(X1, Y0);
    ctx.moveTo(X0, Y1);
    ctx.lineTo(X1, Y1);
    ctx.stroke();

    cap(8, 48, true);
    cap(244, 48, false);
  }

  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (ts - last < 32) return;
    const dt = Math.min(ts - last, 100) / 16.67;
    last = ts;
    update(dt);
    draw(ts / 1000);
  }
  requestAnimationFrame(frame);
})();
