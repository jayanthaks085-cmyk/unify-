import React from 'react';
import { signInWithGoogle } from '../firebase';
import { Zap, ArrowRight, ShieldCheck, Globe, Sparkles, Rocket } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'motion/react';

import UnifyLogo from '../components/UnifyLogo';

export default function LoginPage() {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (user) return <Navigate to="/" />;

  return (
    <div className="min-h-screen bg-bg-light dark:bg-[#020617] flex flex-col lg:flex-row overflow-hidden relative">
      <div className="absolute inset-0 mesh-gradient animate-mesh opacity-20 pointer-events-none" />
      
      {/* Left Side - Branding & Visuals */}
      <div className="flex-1 dark:bg-transparent relative p-12 lg:p-24 flex flex-col justify-between text-slate-900 dark:text-white overflow-hidden">
        <div className="relative z-10">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 mb-20"
          >
            <UnifyLogo size="lg" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <h1 className="text-6xl lg:text-8xl font-display font-black leading-[0.88] tracking-tighter mb-10 uppercase italic">
              Connect.<br />
              Collaborate.<br />
              Sync.
            </h1>
            <p className="text-xl text-slate-500 dark:text-slate-400 max-w-lg font-medium leading-relaxed">
              The neural system for academic excellence. Sync your projects, discovery, and professional identity.
            </p>
          </motion.div>
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="relative z-10 grid grid-cols-2 gap-12 mt-20"
        >
          <div className="space-y-3">
            <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[3px]">Node Network</p>
            <p className="text-3xl font-display font-bold tabular-nums">12.4k+</p>
          </div>
          <div className="space-y-3">
            <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[3px]">Active Streams</p>
            <p className="text-3xl font-display font-bold tabular-nums">450+</p>
          </div>
        </motion.div>
      </div>

      {/* Right Side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8 lg:p-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-white dark:bg-slate-900/50 backdrop-blur-3xl" />
        
        {/* Vertical Rail Text */}
        <div className="hidden lg:block absolute right-12 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] rotate-180 opacity-20">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-[5px]">Nexus Authorization Sequence</p>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="max-w-md w-full relative z-10"
        >
          <div className="mb-16">
            <p className="text-micro mb-4">Initialize Session</p>
            <h2 className="text-5xl font-display font-bold text-slate-900 dark:text-white mb-6 tracking-tighter">Enter the Nexus.</h2>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
              Authenticate with your academic identity to sync with your peers and access your workspace.
            </p>
          </div>

          <div className="space-y-10">
            <button
              onClick={signInWithGoogle}
              className="btn-premium btn-primary w-full shadow-2xl py-5"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 group-hover:scale-110 transition-transform" />
              Continue with Identity Sync
              <ArrowRight className="w-4 h-4 text-indigo-500 group-hover:translate-x-2 transition-transform" />
            </button>

            <div className="relative py-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-100 dark:border-white/5"></div>
              </div>
              <div className="relative flex justify-center">
                <span className="px-6 bg-transparent text-[9px] font-black uppercase tracking-[4px] text-slate-400">Trusted Academic Layer</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
              <div className="flex items-center gap-6 p-6 bg-slate-50 dark:bg-white/5 rounded-[2rem] border border-slate-100 dark:border-white/5 group transition-all hover:bg-white dark:hover:bg-white/10">
                <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:rotate-12">
                  <ShieldCheck className="w-6 h-6 text-indigo-500" />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-[1px] text-slate-900 dark:text-white mb-1">Encrypted Tunnel</p>
                  <p className="text-[10px] text-slate-400 font-bold tracking-wide">AES-256 standard authorization protocols.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-20 flex justify-center gap-8 opacity-20 filter grayscale hover:grayscale-0 hover:opacity-100 transition-all duration-700">
             <Globe className="w-6 h-6" />
             <Rocket className="w-6 h-6" />
             <Zap className="w-6 h-6" />
             <Sparkles className="w-6 h-6" />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

