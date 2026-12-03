// Ultra-low-latency input manager: Toque (default), Arraste (pointerrawupdate), and Keyboard.

export function createInputManager(stageEl, initialMode = 'tap', handlers = {}) {
  const queue = [];
  let mode = initialMode === 'swipe' ? 'swipe' : 'tap';
  let active = false;

  const pointers = new Map();
  const INITIAL_SWIPE_PX = 22;
  const CHAIN_SWIPE_PX = 42;

  function isInteractiveTarget(target) {
    return Boolean(target && target.closest && target.closest('button, .modal, .overlay:not(.hidden)'));
  }

  function pushLane(dir) {
    queue.push({ dir, time: performance.now() * 0.001 });
  }

  function onPointerDown(e) {
    if (!active || isInteractiveTarget(e.target)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (mode === 'tap') {
      const rect = stageEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const dir = relX < rect.width * 0.5 ? -1 : 1;
      pushLane(dir);
    } else {
      pointers.set(e.pointerId, {
        anchorX: e.clientX,
        threshold: INITIAL_SWIPE_PX,
      });
    }
  }

  function processSwipeMove(e) {
    if (!active || mode !== 'swipe') return;
    const p = pointers.get(e.pointerId);
    if (!p) return;

    let dx = e.clientX - p.anchorX;
    while (Math.abs(dx) >= p.threshold) {
      const dir = dx > 0 ? 1 : -1;
      pushLane(dir);
      p.anchorX += dir * p.threshold;
      p.threshold = CHAIN_SWIPE_PX;
      dx = e.clientX - p.anchorX;
    }
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
  }

  function onKeyDown(e) {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (handlers.onPauseToggle) handlers.onPauseToggle();
      return;
    }
    if (e.code === 'KeyM') {
      if (handlers.onMuteToggle) handlers.onMuteToggle();
      return;
    }
    if (!active) {
      if (e.code === 'Space' || e.code === 'Enter') {
        if (handlers.onPrimaryAction) handlers.onPrimaryAction();
      }
      return;
    }

    if (e.repeat) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      pushLane(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      pushLane(1);
    }
  }

  stageEl.addEventListener('pointerdown', onPointerDown, { passive: true });
  const moveEvt = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove';
  window.addEventListener(moveEvt, processSwipeMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  return {
    setMode(nextMode) {
      mode = nextMode === 'swipe' ? 'swipe' : 'tap';
      pointers.clear();
    },
    getMode() {
      return mode;
    },
    setActive(isActive) {
      active = isActive;
      if (!isActive) {
        queue.length = 0;
        pointers.clear();
      }
    },
    drain(outArray) {
      outArray.length = 0;
      for (let i = 0; i < queue.length; i++) {
        outArray.push(queue[i]);
      }
      queue.length = 0;
    },
  };
}
