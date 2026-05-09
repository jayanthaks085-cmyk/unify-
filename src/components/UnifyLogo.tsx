import React from 'react';
import { motion } from 'motion/react';
import { clsx } from 'clsx';

interface UnifyLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export default function UnifyLogo({ className, size = 'md', showText = true }: UnifyLogoProps) {
  const sizes = {
    sm: 'w-6 h-6',
    md: 'w-10 h-10',
    lg: 'w-16 h-16'
  };

  const fontSizes = {
    sm: 'text-sm',
    md: 'text-2xl',
    lg: 'text-4xl'
  };

  return (
    <div className={clsx("flex items-center gap-4 select-none group", className)}>
      <div className={clsx("relative", sizes[size])}>
        {/* Foundation: Multi-layered Glow */}
        <motion.div 
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 bg-indigo-500/20 rounded-[30%] blur-xl opacity-0 group-hover:opacity-100 transition-opacity"
        />
        
        {/* Main Logo Container */}
        <div className="absolute inset-0 bg-slate-950 rounded-2xl overflow-hidden border border-white/5 shadow-2xl flex items-center justify-center">
            {/* Ambient Background Gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-fuchsia-500/10 opacity-50" />
            
            {/* The "U" Engine Graphic */}
            <motion.div 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative w-[65%] h-[65%]"
            >
              <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-[0_0_8px_rgba(99,102,241,0.5)]">
                {/* Left Pillar */}
                <rect x="6" y="6" width="8" height="20" rx="3" fill="url(#p-grad-1)" />
                {/* Right Pillar */}
                <rect x="26" y="6" width="8" height="20" rx="3" fill="url(#p-grad-2)" />
                {/* Connecting Arc */}
                <path d="M6 22C6 30 14 34 20 34C26 34 34 30 34 22" stroke="url(#p-grad-main)" strokeWidth="8" strokeLinecap="round" />
                {/* Central Focus Point */}
                <circle cx="20" cy="20" r="3" fill="white" className="animate-pulse" />
                
                <defs>
                  <linearGradient id="p-grad-1" x1="6" y1="6" x2="6" y2="26" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#6366f1" />
                    <stop offset="1" stopColor="#4f46e5" />
                  </linearGradient>
                  <linearGradient id="p-grad-2" x1="26" y1="6" x2="26" y2="26" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#a855f7" />
                    <stop offset="1" stopColor="#9333ea" />
                  </linearGradient>
                  <linearGradient id="p-grad-main" x1="6" y1="22" x2="34" y2="34" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#4f46e5" />
                    <stop offset="0.5" stopColor="#818cf8" />
                    <stop offset="1" stopColor="#9333ea" />
                  </linearGradient>
                </defs>
              </svg>
            </motion.div>
        </div>

        {/* Dynamic Border */}
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
           className="absolute -inset-[2px] rounded-2xl border border-transparent bg-gradient-to-r from-indigo-500/40 via-transparent to-fuchsia-500/40 [mask-image:linear-gradient(white,transparent)]" 
        />
      </div>

      {showText && (
        <div className="flex flex-col -space-y-1 mt-0.5">
          <span className={clsx("font-display font-black tracking-tighter text-slate-900 dark:text-white leading-[0.8] transition-colors group-hover:text-indigo-500", fontSizes[size])}>
            UNIFY
          </span>
          <span className="text-[8px] font-black tracking-[0.4em] uppercase text-slate-400 dark:text-slate-500 mt-1">
            PROJECT ENGINE
          </span>
        </div>
      )}
    </div>
  );
}
