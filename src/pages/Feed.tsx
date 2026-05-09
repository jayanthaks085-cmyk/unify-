import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, query, orderBy, getDocs, limit } from 'firebase/firestore';
import { Post } from '../types';
import { useAuth } from '../context/AuthContext';
import { Users, Plus, Sparkles, Loader2, X, Image as ImageIcon, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import PostCard from '../components/PostCard';
import CreatePost from '../components/CreatePost';
import Greeting from '../components/Greeting';
import StatsCards from '../components/StatsCards';
import QuickActions from '../components/QuickActions';
import SuggestedUsers from '../components/SuggestedUsers';
import TrendingPanel from '../components/TrendingPanel';

export default function Feed() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const searchQuery = searchParams.get('search') || '';
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [filteredPosts, setFilteredPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Real-time listener for posts
    const q = query(
      collection(db, 'posts'), 
      orderBy('createdAt', 'desc'), 
      limit(50)
    );

    const fetchPosts = async () => {
      try {
        const snapshot = await getDocs(q);
        const postsData = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        } as Post));
        setPosts(postsData);
      } catch (error) {
        console.error("Error fetching posts on Feed:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, [user]);

  useEffect(() => {
    if (!searchQuery) {
      setFilteredPosts(posts);
      return;
    }

    const filtered = posts.filter(post => 
      post.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.authorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    );
    setFilteredPosts(filtered);
  }, [searchQuery, posts]);

  const clearSearch = () => {
    setSearchParams({});
  };

  return (
    <div className="max-w-6xl mx-auto pb-10 px-4 md:px-8" id="home-page">
      {/* Welcome Section */}
      <div className="relative mb-6 py-8 overflow-hidden rounded-3xl">
        <div className="absolute inset-0 mesh-gradient opacity-[0.03]"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent"></div>
        <div className="relative z-10 px-4 md:px-8">
          <Greeting />
          <div className="mt-6">
            <StatsCards />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-8 space-y-6">
          {/* Create Post Area */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative bg-white/5 backdrop-blur-2xl p-6 rounded-[2.5rem] border border-white/10 shadow-xl overflow-hidden group hover:border-indigo-500/30 hover:shadow-indigo-500/10 transition-all"
          >
            {/* Decorative background blob */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl -z-10 pointer-events-none group-hover:bg-indigo-500/20 transition-colors" />
            
            <div className="flex gap-4 items-start relative z-10">
              <div className="relative flex-shrink-0">
                <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-2xl opacity-20 group-hover:opacity-40 transition-opacity"></div>
                <img 
                  src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName || 'User'}`} 
                  alt="Me" 
                  className="w-12 h-12 rounded-2xl border-2 border-slate-900 shadow-lg object-cover relative z-10"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex-1 mt-1">
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="w-full text-left px-6 py-4 bg-black/20 hover:bg-black/40 backdrop-blur-sm border border-white/5 hover:border-white/10 rounded-2xl text-white/50 hover:text-white/80 hover:-translate-y-0.5 transition-all font-medium text-sm shadow-inner"
                >
                  Share an update, question, or resource...
                </button>
              </div>
            </div>
          </motion.div>

          <QuickActions 
            onCreatePost={() => setShowCreateModal(true)}
            onStartProject={() => navigate('/projects')}
            onJoinCommunity={() => navigate('/communities')}
          />

          <div className="space-y-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/50 mb-1">Recent Updates</p>
                <h2 className="text-3xl font-bold text-white tracking-tight">
                  {searchQuery ? (
                    <span>Searching <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-600">#{searchQuery}</span></span>
                  ) : (
                    <span>Network <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-600">Feed</span></span>
                  )}
                </h2>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white/5 backdrop-blur-2xl rounded-[2.5rem] border border-white/10 shadow-xl">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mb-4" />
                <p className="text-xs font-bold text-white/50 uppercase tracking-widest">Loading Feed...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <AnimatePresence>
                  {filteredPosts.map((post) => (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      layout
                    >
                      <PostCard post={post} />
                    </motion.div>
                  ))}
                </AnimatePresence>
                {filteredPosts.length === 0 && (
                  <div className="text-center py-20 bg-white/5 backdrop-blur-2xl rounded-[2.5rem] border border-dashed border-white/10">
                    <p className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4">No posts found</p>
                    <button onClick={clearSearch} className="text-indigo-400 hover:text-indigo-300 font-bold text-xs uppercase tracking-widest underline transition-colors">Reset</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-4 space-y-8">
           <SuggestedUsers />
           <TrendingPanel />
        </div>
      </div>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setShowCreateModal(true)}
        className="fixed bottom-8 right-8 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-xl flex items-center justify-center z-40"
        id="fab-create-post"
      >
        <Plus className="w-6 h-6" />
      </motion.button>

      {/* Create Post Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <CreatePost onClose={() => setShowCreateModal(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
