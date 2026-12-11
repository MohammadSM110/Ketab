import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Tailwind classes for the full-screen overlay backdrop */
  overlayClassName?: string;
  /** Tailwind classes for the sheet panel itself */
  sheetClassName?: string;
  dir?: 'rtl' | 'ltr';
  role?: string;
  ariaModal?: boolean;
  /** Renders a subtle swipe-down handle pill at the top of the sheet */
  showHandle?: boolean;
  /** Sticky handle wrapper (useful when sheetClassName has overflow-y-auto and no sticky header wrapper) */
  stickyHandle?: boolean;
}

const ENTER_TRANSFORM_MS = 360;
const EXIT_DURATION_MS = 280;

function canStartSheetDrag(target: EventTarget | null, sheetEl: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;

  if (target.closest('[data-sheet-handle="true"]')) {
    return true;
  }

  if (target.closest('input[type="range"], select')) {
    return false;
  }

  let el: Element | null = target;
  while (el && el !== sheetEl.parentElement) {
    if (el instanceof HTMLElement) {
      if (el.tagName === 'TEXTAREA' && el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 1) {
        return false;
      }

      const style = window.getComputedStyle(el);
      if (
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 1 &&
        el.scrollTop > 1
      ) {
        return false;
      }
    }

    if (el === sheetEl) break;
    el = el.parentElement;
  }

  return true;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  children,
  overlayClassName = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141B24]/60 backdrop-blur-xs p-0 sm:p-4',
  sheetClassName = 'w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl border flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]',
  dir = 'rtl',
  role = 'dialog',
  ariaModal = true,
  showHandle = true,
  stickyHandle = false,
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeTimerRef = useRef<number | null>(null);
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);
  const internalClosingRef = useRef(false);

  const dragRef = useRef<{
    mode: 'idle' | 'pending' | 'dragging' | 'rejected';
    startX: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    currentDragY: number;
    startedOnHandle: boolean;
  }>({
    mode: 'idle',
    startX: 0,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    currentDragY: 0,
    startedOnHandle: false,
  });

  const clearScheduledTimers = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (raf1Ref.current !== null) {
      window.cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (raf2Ref.current !== null) {
      window.cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
  }, []);

  const requestClose = useCallback(() => {
    if (internalClosingRef.current) return;
    internalClosingRef.current = true;
    clearScheduledTimers();
    setIsVisible(false);

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, EXIT_DURATION_MS);
  }, [clearScheduledTimers]);

  // Synchronize open/close transitions with parent `isOpen` prop
  useEffect(() => {
    if (isOpen) {
      clearScheduledTimers();
      internalClosingRef.current = false;

      if (!shouldRender) {
        setShouldRender(true);
        setIsVisible(false);
        raf1Ref.current = window.requestAnimationFrame(() => {
          raf2Ref.current = window.requestAnimationFrame(() => {
            setIsVisible(true);
          });
        });
      } else {
        raf1Ref.current = window.requestAnimationFrame(() => {
          setIsVisible(true);
        });
      }
      return;
    }

    // isOpen became false
    if (!shouldRender) return;

    if (internalClosingRef.current) {
      // Exit animation already ran before calling onClose()
      internalClosingRef.current = false;
      setShouldRender(false);
      return;
    }

    // Closed externally (e.g. X button, item click, or form submit) -> animate down smoothly
    clearScheduledTimers();
    setIsVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setShouldRender(false);
    }, EXIT_DURATION_MS);
  }, [isOpen, shouldRender, clearScheduledTimers]);

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  // Escape key dismissal
  useEffect(() => {
    if (!shouldRender || !isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        requestClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shouldRender, isOpen, requestClose]);

  // Touch swipe-down gesture (scroll-aware on body, always active on handle)
  useEffect(() => {
    if (!shouldRender) return;
    const sheetEl = sheetRef.current;
    const overlayEl = overlayRef.current;
    if (!sheetEl || !overlayEl) return;

    const finishDrag = () => {
      const state = dragRef.current;
      if (state.mode !== 'dragging') {
        state.mode = 'idle';
        return;
      }

      const dragY = state.currentDragY;
      const velocityY = state.velocityY;
      state.mode = 'idle';

      const sheetHeight = sheetEl.offsetHeight || 400;
      const dismissDistance = Math.min(125, sheetHeight * 0.26);
      const shouldDismiss = dragY > dismissDistance || (velocityY > 0.38 && dragY > 28);

      if (shouldDismiss) {
        sheetEl.style.transition = `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`;
        overlayEl.style.transition = `opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`;
        void sheetEl.offsetHeight;
        requestClose();
      } else {
        sheetEl.style.transition = `transform 320ms cubic-bezier(0.22, 1, 0.36, 1)`;
        overlayEl.style.transition = `opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)`;
        void sheetEl.offsetHeight;
        sheetEl.style.transform = 'translate3d(0, 0, 0)';
        overlayEl.style.opacity = '1';
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || internalClosingRef.current) return;
      const touch = e.touches[0];
      const startedOnHandle =
        e.target instanceof Element && Boolean(e.target.closest('[data-sheet-handle="true"]'));

      if (!canStartSheetDrag(e.target, sheetEl)) {
        dragRef.current.mode = 'rejected';
        return;
      }

      dragRef.current = {
        mode: 'pending',
        startX: touch.clientX,
        startY: touch.clientY,
        lastY: touch.clientY,
        lastTime: performance.now(),
        velocityY: 0,
        currentDragY: 0,
        startedOnHandle,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const state = dragRef.current;
      if (state.mode === 'idle' || state.mode === 'rejected') return;
      if (e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - state.startX;
      const dy = touch.clientY - state.startY;

      if (state.mode === 'pending') {
        if (state.startedOnHandle) {
          if (Math.abs(dy) > 3 || Math.abs(dx) > 3) {
            if (dy >= -2 && Math.abs(dy) >= Math.abs(dx) * 0.7) {
              state.mode = 'dragging';
              state.startY = touch.clientY;
              sheetEl.style.transition = 'none';
              overlayEl.style.transition = 'none';
            } else if (Math.abs(dx) > Math.abs(dy) + 6) {
              state.mode = 'rejected';
              return;
            }
          }
        } else {
          if (dy < -5 || Math.abs(dx) > Math.abs(dy) + 5) {
            state.mode = 'rejected';
            return;
          }
          if (dy > 7 && dy > Math.abs(dx) * 1.15) {
            if (!canStartSheetDrag(e.target, sheetEl)) {
              state.mode = 'rejected';
              return;
            }
            state.mode = 'dragging';
            state.startY = touch.clientY;
            sheetEl.style.transition = 'none';
            overlayEl.style.transition = 'none';
          }
        }
      }

      if (state.mode === 'dragging') {
        if (e.cancelable) {
          e.preventDefault();
        }
        const now = performance.now();
        const dt = Math.max(1, now - state.lastTime);
        const instantVelocity = (touch.clientY - state.lastY) / dt;
        state.velocityY = state.velocityY * 0.6 + instantVelocity * 0.4;
        state.lastY = touch.clientY;
        state.lastTime = now;

        const nextDragY = Math.max(0, touch.clientY - state.startY);
        state.currentDragY = nextDragY;

        sheetEl.style.transform = `translate3d(0, ${nextDragY}px, 0)`;
        const sheetHeight = sheetEl.offsetHeight || 400;
        const progress = Math.min(1, nextDragY / (sheetHeight * 0.85));
        overlayEl.style.opacity = String(Math.max(0, 1 - progress * 0.9));
      }
    };

    const handleTouchEnd = () => finishDrag();
    const handleTouchCancel = () => finishDrag();

    sheetEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    sheetEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    sheetEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    sheetEl.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      sheetEl.removeEventListener('touchstart', handleTouchStart);
      sheetEl.removeEventListener('touchmove', handleTouchMove);
      sheetEl.removeEventListener('touchend', handleTouchEnd);
      sheetEl.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [shouldRender, requestClose]);

  // Desktop mouse drag support on the top handle bar
  const handleMouseDownOnHandle = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || internalClosingRef.current) return;
    const sheetEl = sheetRef.current;
    const overlayEl = overlayRef.current;
    if (!sheetEl || !overlayEl) return;

    e.preventDefault();
    const startY = e.clientY;
    let lastY = startY;
    let lastTime = performance.now();
    let velocityY = 0;
    let currentDragY = 0;

    sheetEl.style.transition = 'none';
    overlayEl.style.transition = 'none';

    const onMouseMove = (moveEvent: MouseEvent) => {
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const instantVelocity = (moveEvent.clientY - lastY) / dt;
      velocityY = velocityY * 0.6 + instantVelocity * 0.4;
      lastY = moveEvent.clientY;
      lastTime = now;

      currentDragY = Math.max(0, moveEvent.clientY - startY);
      sheetEl.style.transform = `translate3d(0, ${currentDragY}px, 0)`;
      const sheetHeight = sheetEl.offsetHeight || 400;
      const progress = Math.min(1, currentDragY / (sheetHeight * 0.85));
      overlayEl.style.opacity = String(Math.max(0, 1 - progress * 0.9));
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);

      const sheetHeight = sheetEl.offsetHeight || 400;
      const dismissDistance = Math.min(125, sheetHeight * 0.26);
      const shouldDismiss = currentDragY > dismissDistance || (velocityY > 0.38 && currentDragY > 28);

      if (shouldDismiss) {
        sheetEl.style.transition = `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`;
        overlayEl.style.transition = `opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`;
        void sheetEl.offsetHeight;
        requestClose();
      } else {
        sheetEl.style.transition = `transform 320ms cubic-bezier(0.22, 1, 0.36, 1)`;
        overlayEl.style.transition = `opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)`;
        void sheetEl.offsetHeight;
        sheetEl.style.transform = 'translate3d(0, 0, 0)';
        overlayEl.style.opacity = '1';
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  if (!shouldRender) return null;

  const overlayStyle: React.CSSProperties = isVisible
    ? {
        opacity: 1,
        transition: 'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      }
    : {
        opacity: 0,
        transition: `opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`,
        pointerEvents: 'none',
      };

  const sheetStyle: React.CSSProperties = isVisible
    ? {
        transform: 'translate3d(0, 0, 0)',
        opacity: 1,
        transition: `transform ${ENTER_TRANSFORM_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }
    : {
        transform: 'translate3d(0, 100%, 0)',
        opacity: 0.35,
        transition: `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms cubic-bezier(0.32, 0.72, 0, 1)`,
      };

  return (
    <div
      ref={overlayRef}
      style={overlayStyle}
      onClick={(e) => {
        if (e.target === overlayRef.current) {
          requestClose();
        }
      }}
      className={`kg-sheet-backdrop ${overlayClassName}`}
      dir={dir}
    >
      <div
        ref={sheetRef}
        style={sheetStyle}
        role={role}
        aria-modal={ariaModal}
        dir={dir}
        className={`kg-sheet-panel overscroll-y-contain ${sheetClassName}`}
      >
        {showHandle && (
          <div
            data-sheet-handle="true"
            onMouseDown={handleMouseDownOnHandle}
            className={`w-full flex justify-center pt-2.5 pb-1.5 shrink-0 touch-none cursor-grab active:cursor-grabbing select-none ${
              stickyHandle ? 'sticky top-0 z-30' : ''
            }`}
            aria-hidden="true"
          >
            <span className="w-10 h-1 rounded-full bg-[#C1A46B]/45 dark:bg-[#9EAAB8]/40 transition-colors hover:bg-[#C1A46B]/75" />
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
