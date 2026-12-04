// 할 일 목록: 추가 / 완료(거품으로 터짐) / 삭제 / 더블클릭 수정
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

  const OVERDUE_MS = 60 * 60 * 1000;

  // 오염 비율 = 1시간 넘게 남은 할 일 수 / 전체 할 일 수
  function refreshPollution() {
    const now = Date.now();
    let overdue = 0;
    for (const li of list.children) {
      const todo = todos.find((t) => t.id === li.dataset.id);
      if (!todo) continue;
      const elapsed = now - todo.created;
      const late = elapsed >= OVERDUE_MS;
      li.classList.toggle('overdue', late);
      if (late) {
        overdue++;
        // 1시간 → 0, 24시간 이상 → 1 (로그 스케일로 이끼가 점점 짙어진다)
        const hours = elapsed / OVERDUE_MS;
        li.style.setProperty('--age', Math.min(1, Math.log(hours) / Math.log(24)).toFixed(3));
        li.querySelector('.age').textContent = hours < 24 ? `${Math.floor(hours)}시간 지남` : `${Math.floor(hours / 24)}일 지남`;
      }
    }
    window.tankSetPollution(todos.length ? overdue / todos.length : 0);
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
    check.title = '완료';
    check.addEventListener('click', () => complete(todo.id, li));

    const text = document.createElement('span');
    text.className = 'text';
    text.textContent = todo.text;
    text.title = '더블클릭해서 수정';
    text.addEventListener('dblclick', () => startEdit(todo, text));

    const age = document.createElement('span');
    age.className = 'age';

    const del = document.createElement('button');
    del.className = 'del';
    del.title = '삭제';
    del.textContent = '×';
    del.addEventListener('click', () => {
      todos = todos.filter((t) => t.id !== todo.id);
      li.remove();
      save();
      refreshMeta();
    });

    pill.append(check, text, age, del);
    li.append(pill);
    return li;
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
  refreshMeta();
  setInterval(refreshPollution, 30 * 1000);
})();
