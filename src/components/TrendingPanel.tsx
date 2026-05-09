import React from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';

const TrendingPanel: React.FC = () => {
  const navigate = useNavigate();
  const trendingTags = [
    { tag: '#AI', posts: '2.4k' },
    { tag: '#Hackathon', posts: '1.8k' },
    { tag: '#Internship', posts: '1.2k' },
    { tag: '#Java', posts: '980' },
    { tag: '#React', posts: '850' },
  ];

  return (
    <div className="bg-white/5 backdrop-blur-2xl p-8 rounded-[2rem] border border-white/10 shadow-xl hover:shadow-2xl transition-all duration-300 mb-8 relative overflow-hidden group" id="trending-panel">
      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-[40px] pointer-events-none" />
      
      <div className="flex items-center justify-between mb-8 relative z-10">
        <h3 className="text-xl font-bold text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-400" />
          Trending
        </h3>
        <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.8)]"></div>
      </div>

      <div className="space-y-6 relative z-10">
        {trendingTags.map((item, index) => (
          <motion.div 
            key={item.tag}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            onClick={() => navigate(`/?search=${item.tag.replace('#', '')}`)}
            className="flex items-center justify-between group/tag cursor-pointer p-2 -mx-2 rounded-xl hover:bg-white/5 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center text-white/40 group-hover/tag:border-indigo-500/50 group-hover/tag:text-indigo-400 transition-all shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white group-hover/tag:text-indigo-400 transition-colors tracking-wider">{item.tag}</h4>
                <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest mt-0.5">
                  {item.posts} posts
                </p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default TrendingPanel;
