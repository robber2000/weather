(function() {
  'use strict';

  /** DOM References **/
  const btnStart = document.getElementById('btn-start');
  const btnReset = document.getElementById('btn-reset');
  const btnDetect = document.getElementById('btn-detect');

  const runningTrackEl = document.getElementById('running-track');
  const placementTrackEl = document.getElementById('placement-track');
  const runningTrainEl = document.getElementById('running-train');

  const trainIcon = document.getElementById('train-icon');

  const modalOverlay = document.getElementById('modal-overlay');
  const distanceInput = document.getElementById('distance-input');
  const modalOk = document.getElementById('modal-ok');
  const modalCancel = document.getElementById('modal-cancel');

  const detectOverlay = document.getElementById('detect-overlay');
  const detectBody = document.getElementById('detect-body');
  const detectClose = document.getElementById('detect-close');

  /** State **/
  let placedTrains = []; // { id, xPx, xPct, distance, el }
  let dropPending = null; // { tempEl, xPx }

  let animationState = {
    rafId: null,
    isRunning: false,
    startTs: 0,
    lastTs: 0,
    currentX: 0,
    speedPxPerSec: 240, // speed
    triggerIndex: 0,
    triggers: [] // sorted by xPx: { xPx, el, stepNumber }
  };

  /** Utilities **/
  function createTrainElement(kind) {
    const el = document.createElement('div');
    el.className = 'train' + (kind === 'running' ? ' running-train' : '');

    const cab = document.createElement('div');
    cab.className = 'cab';
    el.appendChild(cab);

    const body = document.createElement('div');
    body.className = 'body';
    el.appendChild(body);

    const windowEl = document.createElement('div');
    windowEl.className = 'window';
    el.appendChild(windowEl);

    const w1 = document.createElement('div');
    w1.className = 'wheel w1';
    const w2 = document.createElement('div');
    w2.className = 'wheel w2';
    el.appendChild(w1);
    el.appendChild(w2);

    return el;
  }

  // Ensure the palette icon shows the train visuals
  function ensureIconVisual() {
    if (!trainIcon.firstChild) {
      const vis = createTrainElement();
      while (vis.firstChild) {
        trainIcon.appendChild(vis.firstChild);
      }
    }
  }

  function clamp(num, min, max) { return Math.max(min, Math.min(num, max)); }

  function pxToPercent(xPx, containerWidth) {
    if (containerWidth <= 0) return 0;
    return (xPx / containerWidth) * 100;
  }

  function percentToPx(pct, containerWidth) { return (pct / 100) * containerWidth; }

  function showDistanceModal(onOk, onCancel) {
    modalOverlay.classList.remove('hidden');
    modalOverlay.setAttribute('aria-hidden', 'false');
    distanceInput.value = '';
    distanceInput.focus();

    function handleOk() {
      const raw = distanceInput.value.trim();
      const distance = raw === '' ? null : Number(raw);
      if (raw !== '' && (Number.isNaN(distance) || distance < 0)) {
        distanceInput.focus();
        distanceInput.select();
        return;
      }
      cleanup();
      onOk(distance);
    }
    function handleCancel() {
      cleanup();
      if (onCancel) onCancel();
    }
    function onKeydown(e) {
      if (e.key === 'Escape') { handleCancel(); }
      if (e.key === 'Enter') { handleOk(); }
    }
    function cleanup() {
      modalOverlay.classList.add('hidden');
      modalOverlay.setAttribute('aria-hidden', 'true');
      modalOk.removeEventListener('click', handleOk);
      modalCancel.removeEventListener('click', handleCancel);
      window.removeEventListener('keydown', onKeydown);
    }

    modalOk.addEventListener('click', handleOk);
    modalCancel.addEventListener('click', handleCancel);
    window.addEventListener('keydown', onKeydown);
  }

  function showDetectModal(html) {
    detectBody.innerHTML = html;
    detectOverlay.classList.remove('hidden');
    detectOverlay.setAttribute('aria-hidden', 'false');
    function close() {
      detectOverlay.classList.add('hidden');
      detectOverlay.setAttribute('aria-hidden', 'true');
      detectClose.removeEventListener('click', close);
      window.removeEventListener('keydown', onKeydown);
    }
    function onKeydown(e) { if (e.key === 'Escape' || e.key === 'Enter') close(); }
    detectClose.addEventListener('click', close);
    window.addEventListener('keydown', onKeydown);
  }

  function renderPlacedTrainLabel(train) {
    // Remove existing label if any
    const prev = train.el.querySelector('.label');
    if (prev) prev.remove();
    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = train.distance == null ? '距离: 未设置' : `距离: ${train.distance}`;
    train.el.appendChild(label);
  }

  function showStepBadge(el, stepNumber) {
    // Remove any existing badge
    const existing = el.querySelector('.step-badge');
    if (existing) existing.remove();
    const badge = document.createElement('div');
    badge.className = 'step-badge';
    badge.textContent = `当前步骤 ${stepNumber} 提示`;
    el.appendChild(badge);
    el.classList.add('highlight');
    setTimeout(() => {
      badge.remove();
      el.classList.remove('highlight');
    }, 1200);
  }

  /** Drag and Drop via Pointer Events **/
  let dragging = {
    isDragging: false,
    ghostEl: null,
    offsetX: 0,
    offsetY: 0
  };

  function startDrag(fromEl, startEvent) {
    const rect = fromEl.getBoundingClientRect();
    dragging.isDragging = true;

    const ghost = createTrainElement();
    ghost.classList.add('drag-ghost');
    document.body.appendChild(ghost);

    dragging.ghostEl = ghost;
    dragging.offsetX = startEvent.clientX - (rect.left + rect.width / 2);
    dragging.offsetY = startEvent.clientY - (rect.top + rect.height / 2);

    moveGhost(startEvent.clientX, startEvent.clientY);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
  }

  function moveGhost(clientX, clientY) {
    if (!dragging.ghostEl) return;
    dragging.ghostEl.style.left = `${clientX - dragging.offsetX}px`;
    dragging.ghostEl.style.top = `${clientY - dragging.offsetY}px`;
  }

  function onPointerMove(e) { moveGhost(e.clientX, e.clientY); }

  function onPointerUp(e) {
    const ghost = dragging.ghostEl;
    window.removeEventListener('pointermove', onPointerMove);

    if (!ghost) { dragging.isDragging = false; return; }

    const dropRect = placementTrackEl.getBoundingClientRect();
    const withinX = e.clientX >= dropRect.left && e.clientX <= dropRect.right;
    const withinY = e.clientY >= dropRect.top && e.clientY <= dropRect.bottom;

    if (withinX && withinY) {
      // Compute drop x within placement track
      const trainWidth = 64; // same as CSS
      const localX = clamp(e.clientX - dropRect.left - trainWidth / 2, 0, dropRect.width - trainWidth);
      // Create temp element on placement track
      const temp = createTrainElement();
      temp.style.left = `${localX}px`;
      temp.style.top = `42px`;
      placementTrackEl.appendChild(temp);

      dropPending = { tempEl: temp, xPx: localX };

      // Ask for distance
      showDistanceModal((distance) => {
        const id = `train-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const xPct = pxToPercent(localX, dropRect.width);
        const record = { id, xPx: localX, xPct, distance, el: temp };
        placedTrains.push(record);
        renderPlacedTrainLabel(record);
        dropPending = null;
      }, () => {
        // Cancelled
        temp.remove();
        dropPending = null;
      });
    }

    // Remove ghost
    ghost.remove();
    dragging.ghostEl = null;
    dragging.isDragging = false;
  }

  // Mouse/Touch accessibility: click + drag
  trainIcon.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    trainIcon.setPointerCapture?.(e.pointerId);
    startDrag(trainIcon, e);
  });

  // Keyboard support: Enter to create at start of track
  trainIcon.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const dropRect = placementTrackEl.getBoundingClientRect();
    const localX = 0;
    const temp = createTrainElement();
    temp.style.left = `${localX}px`;
    temp.style.top = `42px`;
    placementTrackEl.appendChild(temp);
    dropPending = { tempEl: temp, xPx: localX };
    showDistanceModal((distance) => {
      const id = `train-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const xPct = pxToPercent(localX, dropRect.width);
      const record = { id, xPx: localX, xPct, distance, el: temp };
      placedTrains.push(record);
      renderPlacedTrainLabel(record);
      dropPending = null;
    }, () => { temp.remove(); dropPending = null; });
  });

  /** Start game: animate running train from left to right */
  function startGame() {
    // Reset previous animation
    stopGame();

    // Prepare triggers
    const width = runningTrackEl.clientWidth;
    const triggers = placedTrains
      .slice()
      .sort((a, b) => a.xPct - b.xPct)
      .map((t, idx) => ({ xPx: percentToPx(t.xPct, width), el: t.el, stepNumber: idx + 1 }));

    animationState.triggers = triggers;
    animationState.triggerIndex = 0;

    // Position running train at left
    const rt = runningTrainEl;
    if (!rt.firstChild) {
      // Populate visuals only once
      const newEl = createTrainElement('running');
      // Move its children into runningTrainEl container (keep .running-train root)
      while (newEl.firstChild) {
        rt.appendChild(newEl.firstChild);
      }
    }
    rt.classList.remove('hidden');
    rt.setAttribute('aria-hidden', 'false');

    animationState.isRunning = true;
    animationState.currentX = 0;
    animationState.startTs = performance.now();
    animationState.lastTs = animationState.startTs;

    function step(ts) {
      if (!animationState.isRunning) return;
      const dt = (ts - animationState.lastTs) / 1000;
      animationState.lastTs = ts;

      const width = runningTrackEl.clientWidth;
      const maxX = Math.max(0, width - 64); // keep within track
      const dx = animationState.speedPxPerSec * dt;
      animationState.currentX = Math.min(maxX, animationState.currentX + dx);

      runningTrainEl.style.transform = `translateX(${animationState.currentX}px)`;

      // Trigger logic
      const idx = animationState.triggerIndex;
      if (idx < animationState.triggers.length) {
        const next = animationState.triggers[idx];
        if (animationState.currentX + 32 /* center-ish */ >= next.xPx) {
          showStepBadge(next.el, next.stepNumber);
          animationState.triggerIndex++;
        }
      }

      if (animationState.currentX >= maxX) {
        stopGame();
        return;
      }
      animationState.rafId = requestAnimationFrame(step);
    }

    animationState.rafId = requestAnimationFrame(step);
  }

  function stopGame() {
    if (animationState.rafId) cancelAnimationFrame(animationState.rafId);
    animationState.rafId = null;
    animationState.isRunning = false;
    animationState.triggers = [];
    animationState.triggerIndex = 0;
  }

  function resetGame() {
    stopGame();
    runningTrainEl.style.transform = 'translateX(0)';
    runningTrainEl.classList.add('hidden');
    runningTrainEl.setAttribute('aria-hidden', 'true');

    // Remove placed trains
    for (const t of placedTrains) {
      t.el.remove();
    }
    placedTrains = [];
  }

  function detectTrains() {
    if (placedTrains.length === 0) {
      showDetectModal('<p>尚未放置任何火车。</p>');
      return;
    }
    const sorted = placedTrains.slice().sort((a, b) => a.xPx - b.xPx);
    const rows = sorted.map((t, i) => {
      const dist = t.distance == null ? '<em>未设置</em>' : String(t.distance);
      return `<tr><td>${i + 1}</td><td>${dist}</td><td>${Math.round(t.xPct)}%</td></tr>`;
    }).join('');

    const invalidCount = sorted.filter(t => t.distance != null && (Number.isNaN(t.distance) || t.distance < 0)).length;

    const html = `
      <div style="margin-bottom: 10px">已放置 ${sorted.length} 辆火车（按位置从左到右）：</div>
      <table style="width:100%; border-collapse: collapse; font-size: 14px;">
        <thead>
          <tr>
            <th style="text-align:left; border-bottom:1px solid #e5e7eb; padding: 4px 0;">步骤</th>
            <th style="text-align:left; border-bottom:1px solid #e5e7eb; padding: 4px 0;">行驶距离</th>
            <th style="text-align:left; border-bottom:1px solid #e5e7eb; padding: 4px 0;">相对位置</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
      ${invalidCount > 0 ? `<div style="margin-top:8px; color:#b91c1c;">警告：存在无效的距离值（必须为非负数字）。</div>` : ''}
    `;

    showDetectModal(html);
  }

  // Wire buttons
  btnStart.addEventListener('click', startGame);
  btnReset.addEventListener('click', resetGame);
  btnDetect.addEventListener('click', detectTrains);

  // Cleanup on navigation
  window.addEventListener('beforeunload', () => stopGame());

  // Build the train icon visuals on load
  ensureIconVisual();
})();
