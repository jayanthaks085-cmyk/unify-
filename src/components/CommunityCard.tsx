import React from 'react';
import { Users, ArrowRight, Lock, Globe, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { clsx } from 'clsx';
import { Community } from '../types';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { doc, updateDoc, arrayUnion, arrayRemove, increment } from 'firebase/firestore';
import { db } from '../firebase';

interface CommunityCardProps {
  community: Community;
  index: number;
}

export default function CommunityCard({ community, index }: CommunityCardProps) {
  const { user } = useAuth();
  const isMember = user ? community.members?.includes(user.uid) : false;
  const [loading, setLoading] = React.useState(false);

  const handleJoinLeave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;

    setLoading(true);
    try {
      const communityRef = doc(db, 'communities', community.id);
      if (isMember) {
        await updateDoc(communityRef, {
          members: arrayRemove(user.uid),
          memberCount: increment(-1)
        });
      } else {
        await updateDoc(communityRef, {
          members: arrayUnion(user.uid),
          memberCount: increment(1)
        });
      }
    } catch (error) {
      console.error('Error joining/leaving community:', error);
    } finally {
      setLoading(false);
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category?.toLowerCase()) {
      case 'ai': return 'from-purple-500 to-indigo-600';
      case 'web dev': return 'from-indigo-500 to-violet-600';
      case 'java': return 'from-orange-500 to-red-600';
      case 'design': return 'from-pink-500 to-rose-600';
      case 'data science': return 'from-blue-500 to-cyan-600';
      default: return 'from-gray-500 to-slate-600';
    }
  };

  const colorClass = getCategoryColor(community.category);

  return (
    <Link to={`/communities/${community.id}`} className="block h-full group">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: index * 0.05 }}
        whileHover={{ y: -12 }}
        className="relative h-full flex flex-col bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-6 overflow-hidden transition-all duration-500 shadow-2xl active:scale-[0.98]"
      >
        <div className={`absolute top-0 right-0 w-64 h-64 bg-gradient-to-br ${colorClass} opacity-[0.03] dark:opacity-[0.08] rounded-full -mr-32 -mt-32 blur-[80px] group-hover:opacity-10 dark:group-hover:opacity-20 transition-all duration-1000 group-hover:scale-150`}></div>
        
        <div className="flex justify-between items-start mb-8 relative z-10">
          <div className={`w-16 h-16 bg-gradient-to-br ${colorClass} rounded-[1.5rem] flex items-center justify-center text-white shadow-2xl group-hover:rotate-[8deg] group-hover:scale-110 transition-all duration-500 relative overflow-hidden`}>
            {/* Glossy overlay */}
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-700"></div>
            <span className="text-2xl font-display font-black tracking-tighter relative z-10">{community.name.charAt(0).toUpperCase()}</span>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm transition-all group-hover:border-indigo-500/30">
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              <span className="text-[10px] font-black text-slate-900 dark:text-white tracking-widest">{community.memberCount || community.members?.length || 0}</span>
            </div>
            <div className="flex items-center gap-1.5 py-1 px-2.5 bg-white/50 dark:bg-transparent rounded-full border border-transparent dark:border-slate-800/50">
              {community.isPrivate ? <Lock className="w-2.5 h-2.5 text-amber-500" /> : <Globe className="w-2.5 h-2.5 text-indigo-500" />}
              <span className="text-[8px] tracking-[0.1em] font-bold opacity-70 uppercase">
                {community.isPrivate ? 'Private' : 'Public'}
              </span>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <span className="inline-block px-3 py-1 bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 rounded-lg text-[8px] font-black uppercase tracking-[0.15em] mb-3 border border-slate-100 dark:border-slate-800">
            {community.category || 'General'}
          </span>
          <h3 className="text-2xl font-display font-bold text-slate-900 dark:text-white group-hover:text-indigo-500 transition-colors leading-tight mb-3">
            {community.name}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed line-clamp-3 font-medium opacity-80 group-hover:opacity-100 transition-opacity">
            {community.description}
          </p>
        </div>
        
        <div className="flex items-center justify-between pt-6 border-t border-slate-50 dark:border-slate-800 relative z-10 mt-auto">
          <div className="flex -space-x-2 group/avatars">
            {community.members?.slice(0, 3).map((memberId, i) => (
              <img 
                key={memberId}
                src={`https://i.pravatar.cc/150?u=${memberId}`} 
                className="w-8 h-8 rounded-lg border-2 border-white dark:border-slate-900 shadow-xl group-hover/avatars:translate-x-1 group-hover/avatars:rotate-3 transition-all duration-300"
                alt="Member"
              />
            ))}
            {(community.members?.length || 0) > 3 && (
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-black text-slate-600 dark:text-slate-400 shadow-xl">
                +{(community.members?.length || 0) - 3}
              </div>
            )}
          </div>
          
          <motion.button 
            whileTap={{ scale: 0.95 }}
            onClick={handleJoinLeave}
            disabled={loading || (!isMember && community.isPrivate)}
            className={clsx(
              "px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] transition-all flex items-center gap-2 relative overflow-hidden",
              isMember 
                ? "bg-slate-50 dark:bg-slate-800/50 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 border border-slate-100 dark:border-slate-800 hover:border-red-200 dark:hover:border-red-500/20 shadow-sm" 
                : (!isMember && community.isPrivate)
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed opacity-50"
                  : "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40"
            )}
          >
            {loading ? (
              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : isMember ? (
              'Leave'
            ) : (!isMember && community.isPrivate) ? (
              <><Lock className="w-3 h-3" /> Private</>
            ) : (
              <><Plus className="w-3 h-3" /> Join</>
            )}
          </motion.button>
        </div>
      </motion.div>
    </Link>
  );
}
