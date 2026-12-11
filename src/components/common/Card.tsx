import React, { ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '' }) => {
  return (
    <div className={`p-5 rounded-[28px] bg-white dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#FAF8F5] shadow-xs transition-colors ${className}`}>
      {children}
    </div>
  );
};
