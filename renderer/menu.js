// 뚜껑 왼쪽 ≡ 고급 작업 메뉴: 업데이트, 설정 토글
(async () => {
  const btn = document.getElementById('menuBtn');
  const menu = document.getElementById('menu');
  const dot = document.getElementById('updateDot');
  const updBtn = document.getElementById('updBtn');
  const updStatus = document.getElementById('updStatus');
  const bar = document.getElementById('updBar');
  const optAutoUpdate = document.getElementById('optAutoUpdate');
  const optTop = document.getElementById('optTop');
  const optAutoStart = document.getElementById('optAutoStart');

  const s = await window.bubbly.getSettings();
  const current = `현재 v${s.version}`;
  updStatus.textContent = s.updateNote || current;
  optAutoUpdate.checked = s.autoUpdate;
  optTop.checked = s.alwaysOnTop;
  optAutoStart.checked = s.autoStart;

  const setOpen = (open) => {
    menu.hidden = !open;
    btn.classList.toggle('open', open);
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(menu.hidden);
  });
  document.addEventListener('mousedown', (e) => {
    if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  optAutoUpdate.addEventListener('change', () => window.bubbly.setSetting('autoUpdate', optAutoUpdate.checked));
  optTop.addEventListener('change', () => window.bubbly.setSetting('alwaysOnTop', optTop.checked));
  optAutoStart.addEventListener('change', () => window.bubbly.setSetting('autoStart', optAutoStart.checked));
  window.bubbly.onPinChanged((on) => { optTop.checked = on; });
  document.getElementById('openData').addEventListener('click', () => window.bubbly.openData());
  document.getElementById('quitApp').addEventListener('click', () => window.bubbly.quit());

  window.bubbly.onUpdateAvailable((latest) => {
    dot.classList.add('on');
    updBtn.classList.add('new');
    updStatus.textContent = `v${latest} 새 버전이 있어요`;
  });

  window.bubbly.onUpdateProgress((p) => {
    bar.classList.add('on');
    bar.firstElementChild.style.width = `${Math.round(p.percent * 100)}%`;
    updStatus.textContent = p.percent < 1
      ? `v${p.latest} 내려받는 중… ${Math.round(p.percent * 100)}%`
      : '설치하고 다시 시작해요…';
  });

  // 버튼 한 번: 새 버전 확인 → 있으면 바로 내려받아 설치 후 재시작
  updBtn.addEventListener('click', async () => {
    updBtn.disabled = true;
    updStatus.textContent = '새 버전 확인 중…';
    const r = await window.bubbly.runUpdate();
    if (r.status === 'installing') return;
    updBtn.disabled = false;
    bar.classList.remove('on');
    if (r.status === 'latest') {
      dot.classList.remove('on');
      updBtn.classList.remove('new');
      updStatus.textContent = `최신 버전이에요 (v${r.current})`;
    } else {
      updStatus.textContent = r.message;
    }
  });
})();
