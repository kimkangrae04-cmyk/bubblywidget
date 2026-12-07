// 할 일 하나의 "물 상태" (큰 수족관과 미니 위젯이 같이 쓴다)
// - 추가한 때부터 마감까지 시간이 흐를수록 그 할 일의 물이 조금씩 탁해진다 (dirt 0 → 0.7)
// - 마감이 지나면 실패: 물이 완전히 썩고(dirt 1) 그 할 일의 물고기가 죽는다
(() => {
  const HOUR = 60 * 60 * 1000;
  // 마감을 따로 정하지 않으면 추가하고 1시간 뒤가 마감
  const dueOf = (t) => t.due ?? t.created + HOUR;
  const BEFORE_DUE_MAX = 0.7;

  function health(t, now = Date.now()) {
    const due = dueOf(t);
    const failed = now >= due;
    const span = due - t.created;
    const p = failed || span <= 0 ? 1 : Math.min(1, Math.max(0, (now - t.created) / span));
    // 처음엔 천천히, 마감이 다가올수록 빠르게 탁해진다
    const dirt = failed ? 1 : BEFORE_DUE_MAX * Math.pow(p, 1.5);
    return { id: t.id, due, p, dirt, failed };
  }

  // 아래층부터: 실패한 할 일(오래 지난 것부터) → 마감이 가까운(더 탁한) 할 일 → 여유 있는 할 일
  // 핀 고정한 할 일은 마감이 없어서 물 층에 들어가지 않는다(물빛·물고기 죽음에 영향 없음)
  function layers(todos, now = Date.now()) {
    return todos
      .filter((t) => !t.pinned)
      .map((t) => health(t, now))
      .sort((a, b) => (a.failed !== b.failed ? (a.failed ? -1 : 1) : a.failed ? a.due - b.due : b.dirt - a.dirt));
  }

  window.bubblyHealth = { HOUR, dueOf, health, layers };
})();
