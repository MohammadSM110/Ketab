import React, { ReactNode } from 'react';

export interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'info' | 'neutral';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => {
  const variantClasses = {
    default:
      'bg-[#FAF6EE] text-[#87672B] border-[#C1A46B]/40 dark:bg-[#26364A] dark:text-[#D4BC84] dark:border-[#C1A46B]/40',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300',
    warning: 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950 dark:text-amber-300',
    info: 'bg-[#F2EEE5] text-[#26364A] border-[#C1A46B]/30 dark:bg-[#26364A] dark:text-[#FAF8F5]',
    neutral:
      'bg-[#F2EEE5] text-[#758496] border-[#E5DFD3] dark:bg-[#26364A] dark:text-[#9EAAB8] dark:border-[#2F435C]',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${variantClasses} ${className}`}
    >
      {children}
    </span>
  );
};
