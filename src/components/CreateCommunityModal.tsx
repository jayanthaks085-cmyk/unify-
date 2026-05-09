import React, { useState } from 'react';
import { X, Upload, Users, Lock, Globe, Sparkles, MessageSquare, Shield, Hash, Type, AlignLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { clsx } from 'clsx';
import { DashButton } from './DashboardTheme';

interface CreateCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CreateCommunityModal({ isOpen, onClose }: CreateCommunityModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const categories = ['AI', 'Web Dev', 'Java', 'Design', 'Data Science', 'Other'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    
    setLoading(true);
    setError('');

    try {
      await addDoc(collection(db, 'communities'), {
        name,
        description,
        category: category || 'Other',
        createdBy: auth.currentUser.uid,
        creatorName: auth.currentUser.displayName || 'Anonymous Founder',
        creatorPhoto: auth.currentUser.photoURL || '',
        createdAt: serverTimestamp(),
        members: [auth.currentUser.uid],
        isPrivate,
        memberCount: 1,
      });
      
      onClose();
      setName('');
      setDescription('');
      setCategory('');
      setIsPrivate(false);
    } catch (err: any) {
      console.error('Error creating community:', err);
      setError(err.message || 'Failed to create community');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-white/5 backdrop-blur-3xl rounded-[2.5rem] w-full max-w-2xl shadow-2xl border border-white/10 relative flex flex-col max-h-[90vh] my-auto overflow-hidden"
        >
          {/* Background Decorative Gradient */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none"></div>
          
          {/* Modal Header */}
          <div className="flex justify-between items-center p-8 md:p-12 pb-6 border-b border-white/5 shrink-0 relative z-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10">
                <Sparkles className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-3xl font-display font-bold text-white tracking-tight">Create Community</h2>
                <p className="text-slate-400 text-sm font-medium">Start a new space for collaboration and growth</p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="p-3 bg-white/5 rounded-xl text-slate-400 hover:text-white transition-colors border border-white/5"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="overflow-y-auto p-8 md:p-12 pt-6 relative z-10 custom-scrollbar">
            <form onSubmit={handleSubmit} className="space-y-8" id="create-community-form">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm font-bold flex items-center gap-3"
                >
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                  {error}
                </motion.div>
              )}

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <Type className="w-3 h-3" /> Community Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-premium py-5 text-lg"
                  placeholder="e.g., Computer Science Hub"
                />
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <AlignLeft className="w-3 h-3" /> Description
                </label>
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="input-premium h-40 resize-none py-5 text-base"
                  placeholder="Describe your community's purpose and member expectations..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                    <Hash className="w-3 h-3" /> Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input-premium py-5 appearance-none cursor-pointer"
                  >
                    <option value="" className="bg-slate-900">Select Category</option>
                    {categories.map(cat => (
                      <option key={cat} value={cat} className="bg-slate-900">{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                    <Shield className="w-3 h-3" /> Privacy Level
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setIsPrivate(false)}
                      className={clsx(
                        "flex items-center justify-center gap-2 py-4 rounded-xl border transition-all font-bold text-[10px] tracking-widest uppercase",
                        !isPrivate 
                          ? "bg-indigo-500/10 border-indigo-500 text-indigo-400" 
                          : "bg-white/5 border-white/5 text-slate-500 hover:border-white/10 hover:text-slate-300"
                      )}
                    >
                      <Globe className="w-4 h-4" />
                      Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPrivate(true)}
                      className={clsx(
                        "flex items-center justify-center gap-2 py-4 rounded-xl border transition-all font-bold text-[10px] tracking-widest uppercase",
                        isPrivate 
                          ? "bg-indigo-500/10 border-indigo-500 text-indigo-400" 
                          : "bg-white/5 border-white/5 text-slate-500 hover:border-white/10 hover:text-slate-300"
                      )}
                    >
                      <Lock className="w-4 h-4" />
                      Private
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          <div className="flex gap-4 p-8 md:p-12 pt-6 border-t border-white/5 shrink-0 bg-white/5 rounded-b-[2.5rem] z-20">
            <button
              type="button"
              onClick={onClose}
              className="btn-premium btn-secondary flex-1 py-5"
            >
              Discard
            </button>
            <button
              type="submit"
              form="create-community-form"
              disabled={loading || !name || !description}
              className="btn-premium btn-primary flex-1 py-5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Community'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
