import React, { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-bold transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none rounded-[18px]';

  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-xs sm:text-sm px-4 py-2.5 gap-2',
    lg: 'text-sm sm:text-base px-6 py-3 gap-2.5',
  }[size];

  const variantClasses = {
    primary:
      'bg-[#26364A] text-[#FAF8F5] hover:bg-[#1B2735] border border-[#C1A46B]/40 shadow-xs focus:ring-[#C1A46B]',
    secondary:
      'bg-[#FAF6EE] text-[#87672B] hover:bg-[#F3ECE0] border border-[#C1A46B]/50 dark:bg-[#26364A] dark:text-[#D4BC84] focus:ring-[#C1A46B]',
    outline:
      'border border-[#E5DFD3] dark:border-[#2F435C] bg-transparent text-[#26364A] dark:text-[#FAF8F5] hover:bg-[#F2EEE5] dark:hover:bg-[#26364A] focus:ring-[#C1A46B]',
    ghost:
      'bg-transparent text-[#758496] hover:bg-[#F2EEE5] hover:text-[#26364A] dark:hover:bg-[#26364A] dark:hover:text-[#FAF8F5]',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500',
  }[variant];

  return (
    <button
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : null}
      {children}
    </button>
  );
};
