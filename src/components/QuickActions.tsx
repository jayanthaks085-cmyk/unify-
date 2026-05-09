import React from 'react';
import { Plus, FolderPlus, Users, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

interface QuickActionsProps {
  onCreatePost: () => void;
  onStartProject: () => void;
  onJoinCommunity: () => void;
}

const QuickActions: React.FC<QuickActionsProps> = ({ onCreatePost, onStartProject, onJoinCommunity }) => {
  const actions = [
    { label: 'Post', icon: Plus, color: 'bg-indigo-600', onClick: onCreatePost },
    { label: 'Project', icon: FolderPlus, color: 'bg-indigo-600', onClick: onStartProject },
    { label: 'Community', icon: Users, color: 'bg-indigo-600', onClick: onJoinCommunity },
  ];

  return (
    <div className="bg-white/60 dark:bg-slate-900/40 backdrop-blur-2xl p-8 rounded-[2.5rem] border border-white/40 dark:border-white/5 shadow-xl hover:shadow-2xl transition-all duration-300 mb-8 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden group" id="quick-action-panel">
      {/* Decorative gradient blob */}
      <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none group-hover:bg-purple-500/20 transition-all duration-700" />
      
      <div className="flex items-center gap-6 relative z-10">
        <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-500/20 group-hover:scale-110 transition-transform duration-500">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-1 tracking-tight">Quick Actions</h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Create something today</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 relative z-10">
        {actions.map((action, index) => (
          <motion.button
            key={action.label}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={action.onClick}
            className={`px-8 py-4 rounded-2xl text-white font-bold text-[10px] sm:text-xs tracking-widest uppercase flex items-center gap-3 shadow-lg transition-all duration-300 ${action.color} hover:shadow-indigo-500/30 hover:scale-[1.02]`}
          >
            <action.icon className="w-5 h-5" />
            {action.label}
          </motion.button>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
