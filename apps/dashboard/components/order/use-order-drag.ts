import type { PointerEvent } from 'react';

import { useEffect, useRef, useState } from 'react';

export type Group = 'pinned' | 'entries';
export type Position = { group: Group; index: number };
type Slot = Position & { top: number; bottom: number; append: boolean };
type Drag = { from: Slot; to: Slot | undefined; step: number };
type Pointer = Drag & {
  id: number;
  row: HTMLLIElement;
  board: HTMLElement;
  x: number;
  y: number;
  gripX: number;
  gripY: number;
  slots: Slot[];
  frame?: number;
};

function matches(slot: Position | undefined, group: Group, index: number) {
  return slot?.group === group && slot.index === index;
}

// Measure before translating the rows. A moving target must not change its own hit area.
function measure(board: HTMLElement, top: number) {
  const slots: Slot[] = [];
  for (const list of board.querySelectorAll<HTMLElement>(
    '[data-order-group]'
  )) {
    const group = list.dataset.orderGroup as Group;
    list
      .querySelectorAll<HTMLElement>('[data-order-id], [data-append]')
      .forEach((row, index) => {
        const rect = row.getBoundingClientRect();
        const last = slots.at(-1);
        const start = rect.top - top;
        const append = row.hasAttribute('data-append');
        if (last && last.group === group && !append)
          last.bottom = (last.bottom + start) / 2;
        slots.push({
          group,
          index,
          top: start,
          bottom: rect.bottom - top,
          append,
        });
      });
  }
  return slots;
}

function position(p: Pointer, show: (value: Drag) => void) {
  const rect = p.board.getBoundingClientRect();
  const x = p.x - rect.left;
  const y = p.y - rect.top;
  p.row.style.translate = `${x - p.gripX}px ${y - p.gripY - p.from.top}px`;
  const to =
    x >= 0 && x <= rect.width
      ? p.slots.find(
          (slot) =>
            y <= slot.bottom &&
            y >= slot.top - (slot.append ? 0 : 4) &&
            (!slot.append || slot.group !== p.from.group)
        )
      : undefined;
  if (p.to !== to) {
    p.to = to;
    show({ from: p.from, to, step: p.step });
  }
}

function resetPointer(p: Pointer) {
  if (p.frame !== undefined) cancelAnimationFrame(p.frame);
  p.row.style.removeProperty('translate');
  p.row.style.removeProperty('transform-origin');
  if (p.row.hasPointerCapture(p.id)) p.row.releasePointerCapture(p.id);
}

export function useOrderDrag(
  move: (from: Position, to: Position) => void,
  swapGroups: boolean
) {
  const board = useRef<HTMLDivElement>(null);
  const pointer = useRef<Pointer | null>(null);
  const [drag, setDrag] = useState<Drag>();

  function start(e: PointerEvent<HTMLLIElement>, group: Group, index: number) {
    if (!e.isPrimary || e.button !== 0 || pointer.current || !board.current)
      return;
    const target = e.target as Element;
    // Menu items render in a portal but bubble through the row in React.
    if (!e.currentTarget.contains(target)) return;
    if (
      !target.closest('[data-grip]') &&
      (e.pointerType !== 'mouse' || target.closest('button'))
    )
      return;
    const row = e.currentTarget;
    const rect = row.getBoundingClientRect();
    const step =
      rect.height + parseFloat(getComputedStyle(row.parentElement!).rowGap);
    const slots = measure(
      board.current,
      board.current.getBoundingClientRect().top
    );
    const from = slots.find((slot) => matches(slot, group, index))!;
    row.setPointerCapture(e.pointerId);
    const initial = { from, to: from, step };
    row.style.transformOrigin = `${e.clientX - rect.left}px ${e.clientY - rect.top}px`;
    pointer.current = {
      ...initial,
      slots,
      id: e.pointerId,
      row,
      board: board.current,
      x: e.clientX,
      y: e.clientY,
      gripX: e.clientX - rect.left,
      gripY: e.clientY - rect.top,
    };
    setDrag(initial);
  }

  function scrollAtEdge() {
    const p = pointer.current;
    if (!p) return;
    p.frame = undefined;
    const edge = 72;
    const speed = p.y < edge ? -1 : p.y > window.innerHeight - edge ? 1 : 0;
    if (!speed) return;
    const before = window.scrollY;
    window.scrollBy({ top: speed * 9, behavior: 'instant' });
    if (window.scrollY !== before)
      p.frame = requestAnimationFrame(scrollAtEdge);
  }

  function track(e: PointerEvent) {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    p.x = e.clientX;
    p.y = e.clientY;
    position(p, setDrag);
    if (p.frame === undefined) p.frame = requestAnimationFrame(scrollAtEdge);
  }

  function reset() {
    const p = pointer.current;
    if (!p) return;
    pointer.current = null;
    resetPointer(p);
    setDrag(undefined);
  }

  function drop(e: PointerEvent) {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    track(e);
    reset();
    if (p.to) move(p.from, p.to);
  }

  const active = drag !== undefined;
  useEffect(() => {
    if (!active) return;
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') reset();
    }
    function onScroll() {
      if (pointer.current) position(pointer.current, setDrag);
    }
    window.addEventListener('keydown', cancelOnEscape);
    window.addEventListener('blur', reset);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', reset);
    return () => {
      window.removeEventListener('keydown', cancelOnEscape);
      window.removeEventListener('blur', reset);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', reset);
      if (pointer.current) resetPointer(pointer.current);
    };
  }, [active]);

  function preview(group: Group, i: number) {
    const grabbed = matches(drag?.from, group, i);
    let offset = 0;
    let rank = i + 1;
    if (drag?.to) {
      const { from, to, step } = drag;
      if (grabbed) rank = to.index + 1;
      else if (from.group !== to.group) {
        if (swapGroups && matches(to, group, i)) {
          offset = from.top - to.top;
          rank = from.index + 1;
        }
      } else if (group === from.group) {
        if (i > from.index && i <= to.index) offset = -step;
        if (i < from.index && i >= to.index) offset = step;
        rank += Math.sign(offset);
      }
    }
    return { grabbed, offset, rank };
  }

  function cancel(e: PointerEvent) {
    if (pointer.current?.id === e.pointerId) reset();
  }
  return {
    board,
    drag,
    start,
    preview,
    events: {
      onPointerMove: track,
      onPointerUp: drop,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    },
  };
}
