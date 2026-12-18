import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

interface Position {
  x: number;
  y: number;
}

export function useDraggablePanel(isOpen: boolean) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const dragRef = useRef<{
    startMouseX: number;
    startMouseY: number;
    startX: number;
    startY: number;
    width: number;
    height: number;
  } | null>(null);

  const clampPos = useCallback((x: number, y: number, width: number, height: number): Position => {
    const maxX = Math.max(8, window.innerWidth - width - 8);
    const maxY = Math.max(8, window.innerHeight - height - 8);
    return {
      x: Math.max(8, Math.min(maxX, x)),
      y: Math.max(8, Math.min(maxY, y)),
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      dragRef.current = null;
      return;
    }

    const onMouseMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startMouseX;
      const dy = e.clientY - drag.startMouseY;
      setPosition(clampPos(drag.startX + dx, drag.startY + dy, drag.width, drag.height));
    };

    const onMouseUp = () => {
      dragRef.current = null;
    };

    const onResize = () => {
      const el = panelRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setPosition((prev) => (prev ? clampPos(prev.x, prev.y, rect.width, rect.height) : prev));
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen, clampPos]);

  const onHeaderMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, select, a')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: rect.left,
      startY: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }, []);

  const containerStyle: React.CSSProperties = position
    ? { left: position.x, top: position.y }
    : { right: 312, top: 12 };

  return {
    panelRef,
    containerStyle,
    onHeaderMouseDown,
  };
}
