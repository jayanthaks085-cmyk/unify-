import React from 'react';
import { clsx } from 'clsx';
import { motion } from 'motion/react';

interface DashboardCardProps {
  children: React.ReactNode;
  className?: string;
  gradient?: boolean;
}

export const DashboardCard = ({ children, className, gradient = true }: DashboardCardProps) => (
  <div className={clsx(
    "backdrop-blur-xl border border-white/10 rounded-[3rem] p-8 shadow-2xl relative overflow-hidden",
    gradient ? "bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950" : "bg-white/5",
    className
  )}>
    {children}
  </div>
);

interface DashButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  disabled?: boolean;
}

export const DashButton = ({ children, variant = 'primary', onClick, className, disabled }: DashButtonProps) => (
  <motion.button
    whileHover={!disabled ? { scale: 1.02 } : {}}
    whileTap={!disabled ? { scale: 0.98 } : {}}
    onClick={onClick}
    disabled={disabled}
    className={clsx(
      "px-6 py-3 rounded-xl text-sm font-bold transition-all border disabled:opacity-50 disabled:cursor-not-allowed",
      variant === 'primary' 
        ? "bg-white text-slate-900 border-white hover:bg-slate-100" 
        : "bg-white/5 text-white border-white/20 hover:bg-white/10",
      className
    )}
  >
    {children}
  </motion.button>
);
