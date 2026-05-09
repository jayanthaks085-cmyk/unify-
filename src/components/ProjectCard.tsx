import React from 'react';
import { clsx } from 'clsx';
import { Project } from '../types';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { Users, Code, Calendar, ArrowRight, UserPlus, CheckCircle2, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { safeToDate } from '../lib/utils';

interface ProjectCardProps {
  project: Project;
  onViewDetails: (project: Project) => void;
}

export default function ProjectCard({ project, onViewDetails }: ProjectCardProps) {
  const { user } = useAuth();
  const isMember = user ? project.members?.includes(user.uid) : false;
  const isFull = (project.members?.length || 0) >= project.teamSize;
  const isCreator = user?.uid === project.createdBy;

  const handleJoin = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || isMember || isFull) return;

    try {
      const projectRef = doc(db, 'projects', project.id);
      await updateDoc(projectRef, {
        members: arrayUnion(user.uid)
      });
    } catch (error) {
      console.error("Error joining project:", error);
    }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -8, scale: 1.02 }}
      onClick={() => onViewDetails(project)}
      className="group relative h-full flex flex-col cursor-pointer perspective-1000"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent rounded-[3rem] blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
      
      <div className="relative flex flex-col h-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-6 overflow-hidden transition-all duration-500 shadow-sm hover:shadow-2xl dark:hover:shadow-indigo-500/10 active:scale-[0.98]">
        {/* Top Section */}
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center border border-indigo-100 dark:border-indigo-500/20 group-hover:bg-indigo-500 group-hover:text-white transition-all duration-500 overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-tr from-indigo-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <Code className="w-5 h-5 text-indigo-500 dark:text-indigo-400 relative z-10 group-hover:text-white transition-colors" />
            </div>
            <div>
              <p className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.1em]">
                {formatDistanceToNow(safeToDate(project.createdAt) || new Date())}
              </p>
              <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-[0.05em] mt-0.5 flex items-center gap-1">
                <span className="w-1 h-1 bg-indigo-500 rounded-full animate-pulse"></span>
                {project.status}
              </p>
            </div>
          </div>
          
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-border-light dark:border-slate-800 flex items-center gap-1.5 group/members">
            <Users className="w-3 h-3 text-slate-400 group-hover/members:text-indigo-500 transition-colors" />
            <span className="text-[9px] font-bold text-slate-600 dark:text-slate-400 tracking-wider">
              {project.members?.length || 0}/{project.teamSize}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="flex-grow">
          <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white mb-3 line-clamp-1">
            {project.title}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 text-[13px] leading-relaxed mb-6 line-clamp-3">
            {project.description}
          </p>

          <div className="flex flex-wrap gap-1.5 mb-6">
            {project.techStack?.slice(0, 3).map(tech => (
              <span key={tech} className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800/30 text-slate-600 dark:text-slate-300 rounded-md text-[8px] font-bold uppercase tracking-[0.1em] border border-border-light dark:border-slate-800">
                {tech}
              </span>
            ))}
            {(project.techStack?.length || 0) > 3 && (
              <span className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800/30 text-slate-400 rounded-md text-[8px] font-bold uppercase tracking-widest border border-border-light dark:border-slate-800">
                +{(project.techStack?.length || 0) - 3}
              </span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between mt-auto">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <img 
                src={project.creatorPhoto || `https://ui-avatars.com/api/?name=${project.creatorName}`} 
                alt={project.creatorName} 
                className="w-8 h-8 rounded-lg object-cover border border-white dark:border-slate-800 shadow-lg"
                referrerPolicy="no-referrer"
              />
              <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-indigo-500 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center">
                <Sparkles className="w-1.5 h-1.5 text-white" />
              </div>
            </div>
            <div className="hidden sm:block">
              <p className="text-[8px] leading-none mb-0.5 uppercase opacity-40 font-black">Founder</p>
              <p className="text-[10px] font-bold text-slate-900 dark:text-white truncate max-w-[70px]">
                {project.creatorName || 'User'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isCreator && (
              <motion.button 
                whileTap={{ scale: 0.95 }}
                onClick={handleJoin}
                disabled={isMember || isFull}
                className={clsx(
                  "px-4 py-2 rounded-xl text-[8px] font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 relative overflow-hidden group/join",
                  isMember 
                    ? "bg-indigo-500/10 text-indigo-600 border border-indigo-500/20" 
                    : isFull 
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed opacity-50"
                      : "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg active:shadow-inner"
                )}
              >
                {!isMember && !isFull && (
                  <div className="absolute inset-0 bg-white/20 -translate-x-full group-hover/join:translate-x-full transition-transform duration-700" />
                )}
                {isMember ? (
                  <><CheckCircle2 className="w-3 h-3" /> Done</>
                ) : isFull ? (
                  'Full'
                ) : (
                  <><UserPlus className="w-3 h-3" /> Join</>
                )}
              </motion.button>
            )}
            <div 
              className="p-2 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-500 hover:text-white transition-all rounded-lg border border-border-light dark:border-slate-800 group-hover:border-indigo-500/50"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

