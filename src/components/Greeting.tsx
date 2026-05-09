import React from 'react';
import { useAuth } from '../context/AuthContext';
import { motion } from 'motion/react';

const Greeting: React.FC = () => {
  const { profile } = useAuth();
  const hour = new Date().getHours();
  
  let greeting = 'Good morning';
  if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
  if (hour >= 17) greeting = 'Good evening';

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="mb-16 relative"
      id="personalized-greeting"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="flex items-center gap-3 mb-6"
          >
            <div className="w-12 h-px bg-indigo-500/50"></div>
            <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-indigo-400">Dashboard</span>
          </motion.div>
          
          <h1 className="text-4xl sm:text-6xl md:text-8xl font-bold leading-[0.9] tracking-tighter text-white mb-6">
            {greeting}, <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-indigo-500 animate-gradient-x">
              {profile?.displayName || 'User'}
            </span>
          </h1>
          
          <p className="text-xl text-white/50 font-medium max-w-md leading-relaxed">
            Welcome back. Your network has grown by <span className="text-indigo-400 font-bold">12%</span> since your last visit.
          </p>
        </div>

        <div className="hidden lg:block">
          <div className="flex flex-col items-end text-right">
            <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/40 mb-2">Current Status</div>
            <div className="flex items-center gap-3 px-6 py-3 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-xl shadow-indigo-500/5">
              <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.8)]"></div>
              <span className="text-sm font-bold text-white">Active in 4 Communities</span>
            </div>
          </div>
        </div>
      </div>

      {/* Decorative oversized background text */}
      <div className="absolute -top-20 -right-20 text-[20vw] font-display font-black text-emerald-500/[0.03] dark:text-emerald-500/[0.02] pointer-events-none select-none z-[-1] leading-none">
        {new Date().toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
      </div>
    </motion.div>
  );
};

export default Greeting;
