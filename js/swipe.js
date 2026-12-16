const OPEN_OFFSET = -88;
const OPEN_THRESHOLD = -50;
const START_DISTANCE = 10;

// Sveip en .set-row til venstre for å vise .swipe-delete bak den. Returnerer en opprydder.
export function enableSwipeToDelete(container) {
  let drag = null;
  let openRow = null;
  let suppressClick = false;

  const setOffset = (row, offset, animate) => {
    row.style.transition = animate ? 'transform 0.2s ease' : 'none';
    row.style.transform = offset ? `translateX(${offset}px)` : '';
  };

  const close = (row) => {
    if (!row) return;
    setOffset(row, 0, true);
    row.closest('.swipe')?.classList.remove('open');
    if (openRow === row) openRow = null;
  };

  function onPointerDown(event) {
    const row = event.target.closest('.swipe .set-row');
    // .no-swipe brukes for rader som ikke kan slettes, som det siste draget i en kondisjonsøkt.
    if (!row || row.closest('.no-swipe') || event.button > 0) return;
    if (openRow && openRow !== row) close(openRow);
    drag = {
      row,
      startX: event.clientX,
      startY: event.clientY,
      base: row === openRow ? OPEN_OFFSET : 0,
      swiping: false,
      offset: 0,
    };
  }

  function onPointerMove(event) {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.swiping) {
      if (Math.abs(dy) > START_DISTANCE && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < START_DISTANCE) return;
      drag.swiping = true;
      drag.row.closest('.swipe').classList.add('open');
      document.activeElement?.blur();
    }
    drag.offset = Math.min(0, Math.max(OPEN_OFFSET * 1.5, drag.base + dx));
    setOffset(drag.row, drag.offset, false);
  }

  function onPointerUp() {
    if (!drag) return;
    if (drag.swiping) {
      // Et eventuelt klikk fra selve sveipet kommer før timeouten, og bare det skal slukes.
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (drag.offset < OPEN_THRESHOLD) {
        setOffset(drag.row, OPEN_OFFSET, true);
        openRow = drag.row;
      } else {
        close(drag.row);
      }
    }
    drag = null;
  }

  function onClickCapture(event) {
    if (suppressClick) {
      suppressClick = false;
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    // Raden kan ha forsvunnet fra DOM-en (slettet eller tegnet på nytt).
    if (openRow && !openRow.isConnected) openRow = null;
    if (event.target.closest('.swipe-delete')) {
      openRow = null;
      return;
    }
    if (openRow) {
      close(openRow);
      event.stopPropagation();
      event.preventDefault();
    }
  }

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  container.addEventListener('click', onClickCapture, true);

  return () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  };
}
