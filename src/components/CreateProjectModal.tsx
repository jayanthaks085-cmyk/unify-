import React, { useState } from 'react';
import { db, serverTimestamp } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { X, Sparkles, Code, Users, Calendar, Type, AlignLeft } from 'lucide-react';
import { motion } from 'motion/react';

interface CreateProjectModalProps {
  onClose: () => void;
}

export default function CreateProjectModal({ onClose }: CreateProjectModalProps) {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    techStack: '',
    teamSize: 4,
    deadline: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;

    setLoading(true);
    try {
      const techStackArray = formData.techStack
        .split(',')
        .map(s => s.trim())
        .filter(s => s !== '');

      await addDoc(collection(db, 'projects'), {
        title: formData.title,
        description: formData.description,
        techStack: techStackArray,
        teamSize: Number(formData.teamSize),
        deadline: formData.deadline || null,
        createdBy: user.uid,
        creatorName: profile.displayName,
        creatorPhoto: profile.photoURL || null,
        members: [user.uid],
        status: 'open',
        createdAt: serverTimestamp(),
      });
      onClose();
    } catch (err) {
      console.error("Error creating project:", err);
      setError("Failed to create project. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white/5 backdrop-blur-2xl rounded-[2.5rem] w-full max-w-2xl shadow-2xl border border-white/10 relative flex flex-col max-h-[90vh] my-auto overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full -mr-32 -mt-32 blur-3xl pointer-events-none"></div>
        
        <div className="flex justify-between items-center p-8 md:p-12 pb-6 border-b border-[#1F2937] shrink-0 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0F172A] rounded-2xl flex items-center justify-center border border-[#1F2937]">
              <Sparkles className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-3xl font-display font-bold text-white tracking-tight">Launch Project</h2>
              <p className="text-slate-400 text-sm font-medium">Bring your vision to life with a team</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-3 bg-[#0F172A] rounded-xl text-slate-400 hover:text-white transition-colors border border-[#1F2937]"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="overflow-y-auto p-8 md:p-12 pt-6 relative z-10">
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm font-bold flex items-center gap-3">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-6" id="create-project-form">
            <div className="space-y-2">
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
              <Type className="w-3 h-3" /> Project Title
            </label>
            <input 
              required
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
              className="input-premium py-4 text-lg"
              placeholder="e.g., AI-powered Campus Map"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
              <AlignLeft className="w-3 h-3" /> Description
            </label>
            <textarea 
              required
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              className="input-premium h-32 resize-none py-4 text-base"
              placeholder="Describe your vision, goals, and the impact you want to create..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                <Code className="w-3 h-3" /> Tech Stack
              </label>
              <input 
                required
                value={formData.techStack}
                onChange={e => setFormData({...formData, techStack: e.target.value})}
                className="input-premium py-4"
                placeholder="React, Firebase, Tailwind..."
              />
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                <Users className="w-3 h-3" /> Team Size
              </label>
              <input 
                type="number"
                min="2"
                max="20"
                required
                value={formData.teamSize}
                onChange={e => setFormData({...formData, teamSize: Number(e.target.value)})}
                className="input-premium py-4"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
              <Calendar className="w-3 h-3" /> Deadline (Optional)
            </label>
            <input 
              type="date"
              value={formData.deadline}
              onChange={e => setFormData({...formData, deadline: e.target.value})}
              className="input-premium py-4"
            />
          </div>
          </form>
        </div>

        <div className="flex gap-4 p-8 md:p-12 pt-6 border-t border-white/5 shrink-0 bg-white/5 rounded-b-[2.5rem] z-20">
          <button 
            type="button"
            onClick={onClose}
            className="btn-premium btn-secondary flex-1 py-4"
          >
            Discard
          </button>
          <button 
            type="submit"
            form="create-project-form"
            disabled={loading}
            className="btn-premium btn-primary flex-1 py-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Publishing...' : 'Publish Project'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
