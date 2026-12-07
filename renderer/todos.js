// 할 일 목록: 추가 / 거품 클릭 → 마감 설정·삭제 / × 삭제 / 더블클릭 수정
(async () => {
  const list = document.getElementById('list');
  const input = document.getElementById('newTodo');
  const empty = document.getElementById('empty');
  const count = document.getElementById('count');
  const pin = document.getElementById('pin');

  const { todos: saved, alwaysOnTop } = await window.bubbly.getState();
  let todos = Array.isArray(saved) ? saved : [];

  const save = () => window.bubbly.saveTodos(todos);

  // 이전 버전에서 저장된 항목엔 추가 시각이 없으니 지금부터 센다
  if (todos.some((t) => !t.created)) {
    todos.forEach((t) => { t.created ??= Date.now(); });
    save();
  }

  // 마감을 따로 정하지 않으면 추가하고 1시간 뒤가 마감 (health.js)
  const { HOUR, dueOf } = window.bubblyHealth;

  const pad = (n) => String(n).padStart(2, '0');
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  function fmtWhen(ts) {
    const d = new Date(ts);
    const days = Math.round((dayStart(d) - dayStart(new Date())) / 86400000);
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    if (days === 0) return `오늘 ${hm}`;
    if (days === 1) return `내일 ${hm}`;
    return `${d.getMonth() + 1}/${d.getDate()}(${WEEK[d.getDay()]}) ${hm}`;
  }

  function fmtSpan(ms) {
    const m = Math.floor(ms / 60000);
    if (m < 60) return `${Math.max(1, m)}분`;
    const h = Math.floor(m / 60);
    return h < 24 ? `${h}시간` : `${Math.floor(h / 24)}일`;
  }

  // 물 상태: 할 일마다 마감이 다가올수록 그 층의 물이 탁해지고, 마감이 지나면 그 층이 썩고 물고기가 죽는다
  function refreshPollution() {
    const now = Date.now();
    for (const li of list.children) {
      const todo = todos.find((t) => t.id === li.dataset.id);
      if (!todo) continue;
      li.classList.toggle('pinned', !!todo.pinned);
      if (todo.pinned) {
        // 핀 고정: 마감 없음
        li.classList.remove('overdue', 'scheduled');
        continue;
      }
      const due = dueOf(todo);
      const late = now >= due;
      const badge = li.querySelector('.age');
      li.classList.toggle('overdue', late);
      li.classList.toggle('scheduled', !late && todo.due != null);
      if (late) {
        // 마감 직후 → 0, 하루 지나면 1 (로그 스케일로 이끼가 점점 짙어진다)
        const hours = (now - due) / HOUR;
        li.style.setProperty('--age', Math.min(1, Math.log1p(hours) / Math.log(25)).toFixed(3));
        badge.textContent = `${fmtSpan(now - due)} 지남`;
      } else if (todo.due != null) {
        badge.textContent = `~${fmtWhen(due)}`;
      }
    }
    window.tankSetTodos(window.bubblyHealth.layers(todos, now), todos.filter((t) => t.pinned).map((t) => t.id));
    if (popTodo) fillPop();
  }

  function refreshMeta() {
    count.textContent = todos.length;
    empty.classList.toggle('hidden', todos.length > 0);
    refreshPollution();
  }

  function makeItem(todo, animate) {
    const li = document.createElement('li');
    li.className = 'todo';
    li.dataset.id = todo.id;
    if (!animate) li.style.animation = 'none';

    const pill = document.createElement('div');
    pill.className = 'pill';
    // 항목마다 흔들림 주기를 달리해 물에 떠 있는 느낌을 준다
    pill.style.setProperty('--d', `${3.2 + Math.random() * 2.4}s`);
    pill.style.setProperty('--delay', `${-Math.random() * 4}s`);

    const check = document.createElement('button');
    check.className = 'check';
    check.title = '마감 정하기 / 완료';
    check.addEventListener('click', () => {
      if (popTodo === todo) closePop();
      else openPop(todo, li);
    });

    const text = document.createElement('span');
    text.className = 'text';
    text.textContent = todo.text;
    text.title = '더블클릭해서 수정';
    text.addEventListener('dblclick', () => startEdit(todo, text));

    const age = document.createElement('span');
    age.className = 'age';

    const tpin = document.createElement('button');
    tpin.className = 'tpin';
    tpin.title = todo.pinned ? '핀 해제' : '핀 고정 (마감 없음)';
    tpin.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 3l6 6-3 1-4 4 1 4-2 2-4-4-5 5-1-1 5-5-4-4 2-2 4 1 4-4z"/></svg>';
    tpin.addEventListener('click', () => togglePinned(todo));

    const del = document.createElement('button');
    del.className = 'del';
    del.title = '삭제';
    del.textContent = '×';
    del.addEventListener('click', () => {
      if (popTodo === todo) closePop();
      todos = todos.filter((t) => t.id !== todo.id);
      li.remove();
      save();
      refreshMeta();
    });

    pill.append(check, text, age, tpin, del);
    li.append(pill);
    return li;
  }

  // 핀 고정한 할 일은 목록 맨 위에 모은다 (나머지는 추가한 순서)
  function orderList() {
    const order = [...todos.filter((t) => t.pinned), ...todos.filter((t) => !t.pinned)];
    for (const t of order) {
      const li = list.querySelector(`li[data-id="${t.id}"]`);
      if (li && !li.classList.contains('popping')) list.append(li);
    }
  }

  // 핀 고정: 마감 없음 → 물빛·물고기 죽음에 영향 없음
  // 핀을 풀면 그때부터 다시 기본 마감(1시간)이 흐른다
  function togglePinned(todo) {
    if (todo.pinned) {
      delete todo.pinned;
      todo.created = Date.now();
    } else {
      todo.pinned = true;
    }
    delete todo.due;
    save();
    orderList();
    refreshMeta();
    const btn = list.querySelector(`li[data-id="${todo.id}"] .tpin`);
    if (btn) btn.title = todo.pinned ? '핀 해제' : '핀 고정 (마감 없음)';
  }

  function startEdit(todo, el) {
    el.contentEditable = 'true';
    el.focus();
    document.getSelection().selectAllChildren(el);
    const finish = (commit) => {
      el.contentEditable = 'false';
      const value = el.textContent.trim();
      if (commit && value) {
        todo.text = value;
        save();
      }
      el.textContent = todo.text;
    };
    el.onkeydown = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
      if (e.key === 'Escape') { el.textContent = todo.text; el.blur(); }
    };
    el.onblur = () => finish(true);
  }

  function complete(id, li) {
    if (li.classList.contains('popping')) return;
    const r = li.getBoundingClientRect();
    window.tankBurst(r.left + r.width / 2, r.top + r.height / 2);
    // 시작할 때 불러온 항목은 등장 애니메이션을 inline으로 꺼 두었으니 풀어 줘야 터지는 애니메이션이 돈다
    li.style.animation = '';
    li.classList.add('popping');
    todos = todos.filter((t) => t.id !== id);
    save();
    refreshMeta();
    li.addEventListener('animationend', () => {
      // 높이를 줄여 아래 항목들이 자연스럽게 올라오게 한다
      li.style.transition = 'height .3s, margin .3s';
      li.style.height = `${li.offsetHeight}px`;
      requestAnimationFrame(() => {
        li.style.height = '0px';
        li.style.marginBottom = '0px';
      });
      setTimeout(() => li.remove(), 320);
    }, { once: true });
  }

  // ── 마감 설정 창 ─────────────────────────────────
  const pop = document.getElementById('duePop');
  const dpTitle = document.getElementById('dpTitle');
  const dpDate = document.getElementById('dpDate');
  const dpTime = document.getElementById('dpTime');
  const dpNow = document.getElementById('dpNow');
  const dpPin = document.getElementById('dpPin');
  let popTodo = null;
  let popLi = null;

  function fillPop() {
    pop.classList.toggle('pinned', !!popTodo.pinned);
    dpPin.textContent = popTodo.pinned ? '핀 해제 (마감 다시 정하기)' : '핀 고정 (마감 없음)';
    dpTitle.textContent = popTodo.text;
    if (popTodo.pinned) {
      dpNow.textContent = '핀 고정한 할 일은 마감이 없고, 물빛과 물고기에 영향을 주지 않아요.';
      dpNow.classList.remove('late');
      return;
    }
    const due = dueOf(popTodo);
    const d = new Date(due);
    dpTitle.textContent = popTodo.text;
    if (document.activeElement !== dpDate) dpDate.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    if (document.activeElement !== dpTime) dpTime.value = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const left = due - Date.now();
    dpNow.textContent = `마감 ${fmtWhen(due)} · ${left > 0 ? `${fmtSpan(left)} 남음` : `${fmtSpan(-left)} 지남`}`
      + (popTodo.due == null ? ' (기본: 추가 후 1시간)' : '');
    dpNow.classList.toggle('late', left <= 0);
    const now = new Date();
    pop.querySelector('[data-q="today18"]').disabled = now.getHours() >= 18;
  }

  function openPop(todo, li) {
    popTodo = todo;
    popLi = li;
    fillPop();
    pop.hidden = false;
    const r = li.getBoundingClientRect();
    pop.style.top = `${Math.min(Math.max(r.bottom + 6, 112), 576 - pop.offsetHeight - 40)}px`;
  }

  function closePop() {
    pop.hidden = true;
    popTodo = null;
    popLi = null;
  }

  function setDue(ts) {
    if (popTodo.pinned) return;
    popTodo.due = ts;
    save();
    refreshPollution();
  }

  pop.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
    const now = new Date();
    const at = (days, h) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, h, 0).getTime();
    const q = b.dataset.q;
    if (q === '1h') setDue(Date.now() + HOUR);
    else if (q === '3h') setDue(Date.now() + 3 * HOUR);
    else if (q === 'today18') setDue(at(0, 18));
    else if (q === 'tom9') setDue(at(1, 9));
    else if (q === 'week') setDue(at(7, now.getHours()) + now.getMinutes() * 60000);
  }));

  const applyInputs = () => {
    if (!dpDate.value || !dpTime.value) return;
    const [y, mo, d] = dpDate.value.split('-').map(Number);
    const [h, mi] = dpTime.value.split(':').map(Number);
    setDue(new Date(y, mo - 1, d, h, mi).getTime());
  };
  dpDate.addEventListener('change', applyInputs);
  dpTime.addEventListener('change', applyInputs);

  document.getElementById('dpReset').addEventListener('click', () => {
    delete popTodo.due;
    save();
    refreshPollution();
  });
  // 창 아래 '삭제': 이 할 일을 지운다 (거품이 되어 사라지고, 물고기는 위로 헤엄쳐 떠난다)
  document.getElementById('dpDelete').addEventListener('click', () => {
    const li = popLi;
    const id = popTodo.id;
    closePop();
    complete(id, li);
  });
  document.getElementById('dpClose').addEventListener('click', closePop);
  dpPin.addEventListener('click', () => {
    togglePinned(popTodo);
    fillPop();
  });

  document.addEventListener('mousedown', (e) => {
    if (popTodo && !pop.contains(e.target) && !e.target.closest('.check')) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && popTodo) closePop(); });

  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const text = input.value.trim();
    if (!text) return;
    const todo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, created: Date.now() };
    todos.push(todo);
    list.append(makeItem(todo, true));
    list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    input.value = '';
    save();
    refreshMeta();
  });

  const setPin = (on) => pin.classList.toggle('on', on);
  setPin(alwaysOnTop);
  pin.addEventListener('click', () => window.bubbly.togglePin());
  window.bubbly.onPinChanged(setPin);
  document.getElementById('hide').addEventListener('click', () => window.bubbly.hide());

  // 미니 위젯에서 추가된 할 일
  window.bubbly.onTodoAdded((todo) => {
    if (todos.some((t) => t.id === todo.id)) return;
    todos.push(todo);
    list.append(makeItem(todo, true));
    refreshMeta();
  });

  todos.forEach((t) => list.append(makeItem(t, false)));
  orderList();
  refreshMeta();
  // 물빛이 조금씩 변하도록 자주 다시 계산한다 (가벼운 계산)
  setInterval(refreshPollution, 5 * 1000);
})();
