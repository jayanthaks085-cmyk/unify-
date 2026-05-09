import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { FileText, Briefcase, Users, TrendingUp } from 'lucide-react';
import { motion } from 'motion/react';
import clsx from 'clsx';

const StatsCards: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    posts: 0,
    projects: 0,
    connections: 124,
    trending: 12,
  });

  useEffect(() => {
    if (!user) return;

    const fetchStats = async () => {
      try {
        const postsQuery = query(collection(db, 'posts'), where('authorId', '==', user.uid));
        const postsSnapshot = await getDocs(postsQuery);
        
        const projectsQuery = query(collection(db, 'projects'));
        const projectsSnapshot = await getDocs(projectsQuery);

        setStats(prev => ({
          ...prev,
          posts: postsSnapshot.size,
          projects: projectsSnapshot.size,
        }));
      } catch (error) {
        console.error("Error fetching stats:", error);
      }
    };

    fetchStats();
  }, [user]);

  const cards = [
    { label: 'My Posts', value: stats.posts, icon: FileText, color: 'indigo', path: '/profile' },
    { label: 'Followers', value: stats.connections, icon: Users, color: 'violet', path: '/communities' },
    { label: 'Projects', value: stats.projects, icon: Briefcase, color: 'indigo', path: '/projects' },
    { label: 'Recent Likes', value: stats.trending, icon: TrendingUp, color: 'violet', path: '/' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16" id="stats-dashboard">
      {cards.map((card, index) => (
        <motion.div
          key={card.label}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: index * 0.1, duration: 0.5 }}
          onClick={() => navigate(card.path)}
          className="relative group cursor-pointer"
        >
          {/* Hardware-style container */}
          <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[2rem] p-8 h-full transition-all duration-500 shadow-2xl group-hover:border-indigo-500/30 group-hover:shadow-indigo-500/20 group-hover:-translate-y-1 relative overflow-hidden">
            <div className="absolute -inset-24 bg-gradient-to-tr from-indigo-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 duration-700 transition-opacity"></div>
            
            <div className="flex justify-between items-start mb-8 relative z-10">
              <div className={`w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform`}>
                <card.icon className="w-6 h-6" />
              </div>
              <div className="flex gap-1">
                {[1, 2, 3].map(i => (
                  <div key={i} className={`w-1 h-1 rounded-full bg-white/20`}></div>
                ))}
              </div>
            </div>

            <div className="space-y-1 relative z-10">
              <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">{card.label}</div>
              <div className="text-4xl font-display font-bold text-white flex items-baseline gap-2">
                {card.value}
                <span className="text-xs font-bold text-indigo-400">+2.4%</span>
              </div>
            </div>

            {/* Dot-matrix style visualization */}
            <div className="mt-8 grid grid-cols-10 gap-1 opacity-20 group-hover:opacity-40 transition-opacity relative z-10">
              {Array.from({ length: 20 }).map((_, i) => (
                <div 
                  key={i} 
                  className={clsx(
                    "h-1 rounded-full",
                    i < (card.value % 20) ? `bg-indigo-400` : "bg-white/20"
                  )}
                ></div>
              ))}
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
};

export default StatsCards;
