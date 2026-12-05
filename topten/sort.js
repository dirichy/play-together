/* Pointer-based sorting: touch uses the handle; mouse can grab anywhere except controls. */
(function (scope) {
  'use strict';
  function attachPointerSort(root, { isEnabled, getOrder, setOrder, onEnd }) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    let gesture = null;
    let frame = null;
    function rowFor(id) { return root.querySelector(`[data-id="${id}"]`); }
    function place() {
      if (!gesture?.active) return;
      const others = getOrder().filter(id => id !== gesture.id);
      let index = others.findIndex(id => {
        const rect = rowFor(id).getBoundingClientRect();
        return gesture.y < rect.top + rect.height / 2;
      });
      if (index < 0) index = others.length;
      const order = [...others.slice(0, index), gesture.id, ...others.slice(index)];
      if (order.some((id, i) => id !== getOrder()[i])) {
        setOrder(order);
        gesture.row.parentNode.insertBefore(gesture.row, index < others.length ? rowFor(others[index]) : null);
      }
      gesture.ghost.style.top = `${gesture.y - gesture.offset}px`;
    }
    function tick() {
      if (!gesture?.active) return;
      const list = gesture.row.parentNode;
      const scrollList = list.scrollHeight > list.clientHeight;
      const bounds = scrollList ? list.getBoundingClientRect() : {top:0,height:view.innerHeight};
      const top = Math.max(0,bounds.top), bottom = Math.min(view.innerHeight,bounds.top + bounds.height);
      const edge = Math.min(70,(bottom-top)/3);
      const speed = gesture.y < top + edge ? -Math.ceil((top + edge - gesture.y) / 7)
        : gesture.y > bottom - edge ? Math.ceil((gesture.y - bottom + edge) / 7) : 0;
      if (speed) {
        const step = Math.max(-14, Math.min(14, speed));
        if (scrollList) list.scrollTop += step;
        else view.scrollBy(0, step);
        place();
      }
      frame = view.requestAnimationFrame(tick);
    }
    function finish(cancelled = false, notify = true) {
      if (!gesture) return;
      const previous = gesture;
      gesture = null;
      if (frame !== null) { view.cancelAnimationFrame(frame); frame = null; }
      previous.ghost?.remove();
      previous.row.classList.remove('drag-placeholder');
      if (cancelled) {
        setOrder(previous.original);
        const list = previous.row.parentNode;
        previous.original.forEach(id => list.appendChild(rowFor(id)));
      }
      if (root.hasPointerCapture(previous.pointer)) root.releasePointerCapture(previous.pointer);
      if (notify && previous.active) onEnd();
    }
    root.addEventListener('pointerdown', event => {
      if (!isEnabled() || gesture || event.isPrimary === false || event.button !== 0 || event.target.closest('[data-move]')) return;
      const row = event.target.closest('[data-sortable]');
      if (!row || (event.pointerType !== 'mouse' && !event.target.closest('[data-drag-handle]'))) return;
      const rect = row.getBoundingClientRect();
      gesture = { id: Number(row.dataset.id), pointer: event.pointerId, row, x: event.clientX, startY: event.clientY, y: event.clientY, offset: event.clientY - rect.top, rect, active: false, original: [...getOrder()] };
      root.setPointerCapture(event.pointerId);
    });
    root.addEventListener('pointermove', event => {
      if (!gesture || gesture.pointer !== event.pointerId) return;
      gesture.y = event.clientY;
      if (!gesture.active) {
        if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.startY) < 6) return;
        gesture.active = true;
        gesture.ghost = gesture.row.cloneNode(true);
        gesture.ghost.removeAttribute('data-id');
        gesture.ghost.removeAttribute('data-sortable');
        gesture.ghost.setAttribute('aria-hidden', 'true');
        gesture.ghost.classList.add('sort-ghost');
        gesture.ghost.querySelectorAll('button').forEach(button => button.setAttribute('tabindex', '-1'));
        Object.assign(gesture.ghost.style, { left: `${gesture.rect.left}px`, width: `${gesture.rect.width}px` });
        doc.body.appendChild(gesture.ghost);
        gesture.row.classList.add('drag-placeholder');
        frame = view.requestAnimationFrame(tick);
      }
      event.preventDefault();
      place();
    }, { passive: false });
    root.addEventListener('pointerup', event => { if (gesture?.pointer === event.pointerId) finish(); });
    root.addEventListener('pointercancel', event => { if (gesture?.pointer === event.pointerId) finish(true); });
    root.addEventListener('lostpointercapture', event => { if (gesture?.pointer === event.pointerId) finish(true); });
    root.addEventListener('dragstart', event => { if (event.target.closest('[data-sortable]')) event.preventDefault(); });
    return { cancel: () => finish(true, false) };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { attachPointerSort };
  else scope.TopTenSort = { attachPointerSort };
})(globalThis);
