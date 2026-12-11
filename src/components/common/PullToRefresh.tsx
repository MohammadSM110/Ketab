import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

const MAX_PULL = 112;
const TRIGGER_THRESHOLD = 62;
const REFRESHING_DOCK_Y = 56;
const MIN_REFRESH_SPIN_MS = 450;

function getWindowScrollTop(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
}

function hasBlockingModalOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[aria-modal="true"], [role="dialog"], .kg-sheet-backdrop'));
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  children,
  className = '',
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const iconWrapRef = useRef<HTMLDivElement>(null);

  const [pullPhase, setPullPhase] = useState<'idle' | 'pulling' | 'ready' | 'refreshing'>('idle');
  const pullPhaseRef = useRef<'idle' | 'pulling' | 'ready' | 'refreshing'>('idle');
  const isRefreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const resetTimerRef = useRef<number | null>(null);

  const updatePhase = (next: 'idle' | 'pulling' | 'ready' | 'refreshing') => {
    if (pullPhaseRef.current !== next) {
      pullPhaseRef.current = next;
      setPullPhase(next);
    }
  };

  useEffect(() => {
    const containerEl = containerRef.current;
    const contentEl = contentRef.current;
    const indicatorEl = indicatorRef.current;
    if (!containerEl || !contentEl || !indicatorEl) return;

    const gesture = {
      mode: 'idle' as 'idle' | 'pending' | 'pulling' | 'rejected',
      startX: 0,
      startY: 0,
      pullY: 0,
    };

    const clearResetTimer = () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };

    const snapBackToIdle = () => {
      clearResetTimer();
      contentEl.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
      indicatorEl.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease';
      void contentEl.offsetHeight;
      contentEl.style.transform = 'translate3d(0, 0, 0)';
      indicatorEl.style.transform = 'translate3d(0, -16px, 0) scale(0.75)';
      indicatorEl.style.opacity = '0';

      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        if (!isRefreshingRef.current && gesture.mode !== 'pulling') {
          contentEl.style.transform = 'none';
          contentEl.style.transition = '';
          updatePhase('idle');
        }
      }, 290);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (disabled || isRefreshingRef.current || e.touches.length !== 1) return;
      if (hasBlockingModalOpen()) {
        gesture.mode = 'rejected';
        return;
      }
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) {
        gesture.mode = 'rejected';
        return;
      }
      if (getWindowScrollTop() > 2) {
        gesture.mode = 'rejected';
        return;
      }

      clearResetTimer();
      const touch = e.touches[0];
      gesture.mode = 'pending';
      gesture.startX = touch.clientX;
      gesture.startY = touch.clientY;
      gesture.pullY = 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (gesture.mode === 'idle' || gesture.mode === 'rejected') return;
      if (e.touches.length !== 1 || isRefreshingRef.current) return;

      const touch = e.touches[0];
      const dx = touch.clientX - gesture.startX;
      const dy = touch.clientY - gesture.startY;

      if (gesture.mode === 'pending') {
        if (dy < -4 || Math.abs(dx) > Math.abs(dy) + 4) {
          gesture.mode = 'rejected';
          return;
        }
        if (dy > 8 && dy > Math.abs(dx) * 1.15) {
          if (getWindowScrollTop() > 2 || hasBlockingModalOpen()) {
            gesture.mode = 'rejected';
            return;
          }
          gesture.mode = 'pulling';
          gesture.startY = touch.clientY;
          contentEl.style.transition = 'none';
          indicatorEl.style.transition = 'none';
          updatePhase('pulling');
        }
      }

      if (gesture.mode === 'pulling') {
        if (e.cancelable) {
          e.preventDefault();
        }
        const rawDy = Math.max(0, touch.clientY - gesture.startY);
        const damped = MAX_PULL * (rawDy / (rawDy + 130));
        gesture.pullY = damped;

        contentEl.style.transform = `translate3d(0, ${damped}px, 0)`;

        const progress = Math.min(1, damped / TRIGGER_THRESHOLD);
        indicatorEl.style.opacity = String(Math.min(1, progress * 1.25));
        indicatorEl.style.transform = `translate3d(0, ${Math.max(0, damped - 14)}px, 0) scale(${0.78 + progress * 0.22})`;

        if (iconWrapRef.current) {
          iconWrapRef.current.style.transform = `rotate(${Math.round(progress * 270)}deg)`;
        }

        updatePhase(damped >= TRIGGER_THRESHOLD ? 'ready' : 'pulling');
      }
    };

    const finishPull = async () => {
      if (gesture.mode !== 'pulling') {
        gesture.mode = 'idle';
        return;
      }

      const finalPull = gesture.pullY;
      gesture.mode = 'idle';

      if (finalPull >= TRIGGER_THRESHOLD && !isRefreshingRef.current) {
        isRefreshingRef.current = true;
        updatePhase('refreshing');

        contentEl.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
        indicatorEl.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease';
        void contentEl.offsetHeight;

        contentEl.style.transform = `translate3d(0, ${REFRESHING_DOCK_Y}px, 0)`;
        indicatorEl.style.transform = `translate3d(0, ${REFRESHING_DOCK_Y - 14}px, 0) scale(1)`;
        indicatorEl.style.opacity = '1';
        if (iconWrapRef.current) {
          iconWrapRef.current.style.transform = 'rotate(0deg)';
        }

        try {
          await Promise.all([
            Promise.resolve(onRefreshRef.current()),
            new Promise((resolve) => window.setTimeout(resolve, MIN_REFRESH_SPIN_MS)),
          ]);
        } finally {
          isRefreshingRef.current = false;
          snapBackToIdle();
        }
      } else {
        snapBackToIdle();
      }
    };

    let suppressNextClick = false;

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || disabled || isRefreshingRef.current) return;
      if (hasBlockingModalOpen()) return;
      if (e.target instanceof Element && e.target.closest('button, a, input, textarea, select, [role="button"]')) {
        return;
      }
      if (getWindowScrollTop() > 2) return;

      clearResetTimer();
      const mouseStartX = e.clientX;
      const mouseStartY = e.clientY;
      let mouseMode: 'pending' | 'pulling' | 'rejected' = 'pending';
      let mouseBaseY = mouseStartY;
      let mousePullY = 0;

      const onMouseMove = (moveEvt: MouseEvent) => {
        if (mouseMode === 'rejected' || isRefreshingRef.current) return;
        const dx = moveEvt.clientX - mouseStartX;
        const dy = moveEvt.clientY - mouseStartY;

        if (mouseMode === 'pending') {
          if (dy < -4 || Math.abs(dx) > Math.abs(dy) + 4) {
            mouseMode = 'rejected';
            return;
          }
          if (dy > 10 && dy > Math.abs(dx) * 1.15) {
            if (getWindowScrollTop() > 2 || hasBlockingModalOpen()) {
              mouseMode = 'rejected';
              return;
            }
            mouseMode = 'pulling';
            mouseBaseY = moveEvt.clientY;
            contentEl.style.transition = 'none';
            indicatorEl.style.transition = 'none';
            updatePhase('pulling');
          }
        }

        if (mouseMode === 'pulling') {
          moveEvt.preventDefault();
          const rawDy = Math.max(0, moveEvt.clientY - mouseBaseY);
          const damped = MAX_PULL * (rawDy / (rawDy + 130));
          mousePullY = damped;

          contentEl.style.transform = `translate3d(0, ${damped}px, 0)`;

          const progress = Math.min(1, damped / TRIGGER_THRESHOLD);
          indicatorEl.style.opacity = String(Math.min(1, progress * 1.25));
          indicatorEl.style.transform = `translate3d(0, ${Math.max(0, damped - 14)}px, 0) scale(${0.78 + progress * 0.22})`;

          if (iconWrapRef.current) {
            iconWrapRef.current.style.transform = `rotate(${Math.round(progress * 270)}deg)`;
          }

          updatePhase(damped >= TRIGGER_THRESHOLD ? 'ready' : 'pulling');
        }
      };

      const onMouseUp = async () => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);

        if (mouseMode !== 'pulling') return;

        suppressNextClick = true;
        window.setTimeout(() => {
          suppressNextClick = false;
        }, 80);

        if (mousePullY >= TRIGGER_THRESHOLD && !isRefreshingRef.current) {
          isRefreshingRef.current = true;
          updatePhase('refreshing');

          contentEl.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
          indicatorEl.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease';
          void contentEl.offsetHeight;

          contentEl.style.transform = `translate3d(0, ${REFRESHING_DOCK_Y}px, 0)`;
          indicatorEl.style.transform = `translate3d(0, ${REFRESHING_DOCK_Y - 14}px, 0) scale(1)`;
          indicatorEl.style.opacity = '1';
          if (iconWrapRef.current) {
            iconWrapRef.current.style.transform = 'rotate(0deg)';
          }

          try {
            await Promise.all([
              Promise.resolve(onRefreshRef.current()),
              new Promise((resolve) => window.setTimeout(resolve, MIN_REFRESH_SPIN_MS)),
            ]);
          } finally {
            isRefreshingRef.current = false;
            snapBackToIdle();
          }
        } else {
          snapBackToIdle();
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    const handleClickCapture = (e: MouseEvent) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressNextClick = false;
      }
    };

    containerEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    containerEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    containerEl.addEventListener('touchend', finishPull, { passive: true });
    containerEl.addEventListener('touchcancel', finishPull, { passive: true });
    containerEl.addEventListener('mousedown', handleMouseDown);
    containerEl.addEventListener('click', handleClickCapture, true);

    return () => {
      clearResetTimer();
      containerEl.removeEventListener('touchstart', handleTouchStart);
      containerEl.removeEventListener('touchmove', handleTouchMove);
      containerEl.removeEventListener('touchend', finishPull);
      containerEl.removeEventListener('touchcancel', finishPull);
      containerEl.removeEventListener('mousedown', handleMouseDown);
      containerEl.removeEventListener('click', handleClickCapture, true);
    };
  }, [disabled]);

  const isReadyOrRefreshing = pullPhase === 'ready' || pullPhase === 'refreshing';

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Floating Pull-to-Refresh Indicator Pill */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center"
      >
        <div
          ref={indicatorRef}
          style={{ opacity: 0, transform: 'translate3d(0, -16px, 0) scale(0.75)' }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border shadow-lg backdrop-blur-md transition-colors duration-150 ${
            isReadyOrRefreshing
              ? 'bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6]'
              : 'bg-[#FAF8F5]/90 dark:bg-[#1B2735]/90 border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9EAAB8]'
          }`}
        >
          <div ref={iconWrapRef} className="flex items-center justify-center">
            <RefreshCw
              className={`w-4 h-4 stroke-[2.2] ${
                pullPhase === 'refreshing'
                  ? 'animate-spin text-[#C1A46B] dark:text-[#D4BC84]'
                  : pullPhase === 'ready'
                  ? 'text-[#C1A46B] dark:text-[#D4BC84]'
                  : 'text-[#4B627F] dark:text-[#9EAAB8]'
              }`}
            />
          </div>
          <span className="text-[11px] font-bold whitespace-nowrap">
            {pullPhase === 'refreshing'
              ? 'در حال به‌روزرسانی...'
              : pullPhase === 'ready'
              ? 'رها کنید تا به‌روز شود'
              : 'برای به‌روزرسانی به پایین بکشید'}
          </span>
        </div>
      </div>

      {/* Pull-translated Feed Content */}
      <div ref={contentRef} className="w-full will-change-transform">
        {children}
      </div>
    </div>
  );
};
