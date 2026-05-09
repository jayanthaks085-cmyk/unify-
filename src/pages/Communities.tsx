import React, { useState, useEffect } from 'react';
import { Search, Plus, Sparkles, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { Community } from '../types';
import { useAuth } from '../context/AuthContext';
import { DashButton } from '../components/DashboardTheme';
import CreateCommunityModal from '../components/CreateCommunityModal';
import CommunityCard from '../components/CommunityCard';

export default function Communities() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', 'AI', 'Web Dev', 'Java', 'Design', 'Data Science', 'Other'];

  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'communities'), orderBy('createdAt', 'desc'));
    
    const fetchCommunities = async () => {
      try {
        const snapshot = await getDocs(q);
        const commsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Community[];
        setCommunities(commsData);
      } catch (error) {
        console.error("Error fetching communities:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCommunities();
  }, [user]);

  const filteredCommunities = communities.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || c.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-6xl mx-auto pb-20 px-4 md:px-8 overflow-x-hidden">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-12 mb-16 relative">
        <div className="relative z-10 space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 w-fit shadow-sm"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Groups</span>
          </motion.div>
          <div>
            <h1 className="text-5xl md:text-7xl font-bold text-slate-900 dark:text-white mb-4 tracking-tight leading-[1]">
              Our <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-violet-500">Communities</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 max-w-xl text-lg leading-relaxed font-medium">
              Join a community to learn and grow with others.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full xl:w-auto relative z-10">
          <div className="relative group flex-1 md:w-72">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              type="text" 
              placeholder="Search groups..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-6 py-3.5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/30 transition-all font-medium text-sm shadow-sm placeholder:text-slate-400 dark:text-white"
            />
          </div>
          <motion.button 
            whileHover={{ scale: 1.05, y: -4 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsCreateModalOpen(true)}
            className="group relative px-8 py-3.5 bg-indigo-600 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest shadow-lg overflow-hidden transition-all whitespace-nowrap"
          >
            <div className="relative z-10 flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" />
              New Community
            </div>
          </motion.button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-16 relative z-10">
        {categories.map(category => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-8 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] transition-all whitespace-nowrap border ${
              selectedCategory === category
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xl'
                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-500/30 hover:text-indigo-500'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="h-80 rounded-[3.5rem] skeleton" />
          ))}
        </div>
      ) : filteredCommunities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {filteredCommunities.map((community, index) => (
            <CommunityCard key={community.id} community={community} index={index} />
          ))}
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-40 bg-white/40 dark:bg-slate-900/40 backdrop-blur-3xl rounded-[4rem] border border-slate-50 dark:border-slate-800"
        >
          <div className="w-28 h-28 bg-slate-50 dark:bg-slate-800 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 shadow-inner">
            <Users className="w-14 h-14 text-slate-200 dark:text-slate-700" />
          </div>
          <h3 className="text-3xl font-display font-bold text-slate-900 dark:text-white mb-4">The map is empty</h3>
          <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto text-lg leading-relaxed font-medium">
            {searchQuery 
              ? `We couldn't locate any communities matching "${searchQuery}".` 
              : "No communities have been created here yet. Start the first one!"}
          </p>
          <DashButton 
            onClick={() => searchQuery ? setSearchQuery('') : setIsCreateModalOpen(true)}
            variant="primary"
            className="mt-12 px-12 py-5"
          >
            {searchQuery ? 'Clear Search' : 'Create First Community'}
          </DashButton>
        </motion.div>
      )}

      <div className="mt-32 text-center relative">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-800 to-transparent"></div>
        <div className="relative inline-flex items-center gap-4 px-10 py-4 bg-bg-light dark:bg-bg-dark text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-[0.3em]">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          Discover more communities
        </div>
      </div>

      <CreateCommunityModal 
        isOpen={isCreateModalOpen} 
        onClose={() => setIsCreateModalOpen(false)} 
      />
    </div>
  );
}
