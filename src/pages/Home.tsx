import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Zap, 
  Users, 
  FolderOpen, 
  MessageSquare, 
  Briefcase,
  Plus, 
  Sparkles, 
  TrendingUp, 
  Award, 
  ArrowRight,
  Layout,
  Cpu,
  Target,
  BarChart3,
  Globe,
  Rocket,
  Star,
  ChevronRight,
  Shield,
  Clock,
  BookOpen,
  Bell
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { db } from '../firebase';
import { collection, query, orderBy, limit, getDocs, where } from 'firebase/firestore';
import { Post, Project, Community, Class, Announcement } from '../types';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';
import SuggestedUsers from '../components/SuggestedUsers';
import CreatePost from '../components/CreatePost';
import { DashboardCard, DashButton } from '../components/DashboardTheme';
import { clsx } from 'clsx';

// Mock data for charts
const activityData = [
  { name: 'Mon', value: 30 },
  { name: 'Tue', value: 45 },
  { name: 'Wed', value: 40 },
  { name: 'Thu', value: 60 },
  { name: 'Fri', value: 50 },
  { name: 'Sat', value: 80 },
  { name: 'Sun', value: 70 },
];

export default function Home() {
  const { user, profile, toggleRole } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<Post[]>([]);
  const [teacherStats, setTeacherStats] = useState({ classes: 0, students: 0, announcements: 0 });
  const [loading, setLoading] = useState(true);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    // Fetch Feed
    const postsQuery = query(
      collection(db, 'posts'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );

    const fetchPosts = async () => {
      try {
        const snapshot = await getDocs(postsQuery);
        const postsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Post));
        setPosts(postsData);
      } catch (error) {
        console.error("Error fetching posts on Home:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();

    // Fetch Teacher Specific Stats if role is teacher
    if (profile?.role === 'teacher') {
      const fetchTeacherStats = async () => {
        try {
          const classesQuery = query(collection(db, 'classes'), where('teacherId', '==', profile.uid));
          const classesSnap = await getDocs(classesQuery);
          let studentCount = 0;
          classesSnap.docs.forEach(d => {
            studentCount += (d.data().students?.length || 0);
          });
          
          const annQuery = query(collection(db, 'announcements'), where('teacherId', '==', profile.uid));
          const annSnap = await getDocs(annQuery);

          setTeacherStats({
            classes: classesSnap.size,
            students: studentCount,
            announcements: annSnap.size
          });
        } catch (error) {
          console.error("Error fetching teacher stats for Home:", error);
        }
      };
      fetchTeacherStats();
    }
  }, [user, profile]);

  if (!user) return null;

  const isTeacher = profile?.role === 'teacher';

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.2 }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { type: 'spring' as const, stiffness: 100 } }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="max-w-screen-2xl mx-auto px-4 sm:px-8 lg:px-12 py-4 space-y-6"
    >
      {/* Welcome Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-4 gap-4 lg:gap-6">
        {/* Main Welcome Card */}
        <motion.div variants={itemVariants} className="md:col-span-2">
          <DashboardCard className="h-full relative overflow-hidden group">
            {/* Noise Overlay */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
            
            <div className="relative z-10 flex flex-col h-full">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-white/10 backdrop-blur-md rounded-lg border border-white/10 shadow-inner">
                  {isTeacher ? <Shield className="w-4 h-4 text-violet-900" /> : <Sparkles className="w-4 h-4 text-indigo-400" />}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                  {isTeacher ? 'Teacher Area' : 'Student Hub'}
                </span>
              </div>
              
              <div className="space-y-2 mb-8">
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                  Hi, {profile?.displayName || (isTeacher ? 'Teacher' : 'Friend')}
                </h1>
                <p className="text-slate-400 text-sm max-w-sm font-medium leading-relaxed">
                  {isTeacher 
                    ? `You have ${teacherStats.classes} active classes.`
                    : "You're doing great with your work this week!"
                  }
                </p>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-4">
                <DashButton 
                  onClick={() => navigate(isTeacher ? '/teacher-dashboard' : '/projects')}
                  className="px-8"
                >
                  {isTeacher ? 'DASHBOARD' : 'MY PROJECTS'}
                </DashButton>
                
                <DashButton 
                  variant="secondary"
                  onClick={() => toggleRole()}
                  className="flex items-center gap-2 px-8"
                >
                  <div className={clsx("w-2 h-2 rounded-full animate-pulse", isTeacher ? "bg-violet-900 shadow-[0_0_8px_rgba(76,29,149,0.8)]" : "bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.8)]")} />
                  SWITCH TO {isTeacher ? 'STUDENT' : 'TEACHER'}
                </DashButton>
              </div>
            </div>
          </DashboardCard>
        </motion.div>

        {/* Live Metrics Card */}
        <motion.div variants={itemVariants} className={clsx("bg-white/5 backdrop-blur-2xl p-8 rounded-[2rem] border border-white/10 shadow-xl flex flex-col items-center justify-between text-center group transition-all hover:-translate-y-1 relative overflow-hidden", isTeacher ? "hover:border-violet-900/30 hover:shadow-violet-900/10" : "hover:border-indigo-500/30 hover:shadow-indigo-500/10")}>
          <div className={clsx("absolute -inset-24 bg-gradient-to-tr via-transparent to-transparent opacity-0 group-hover:opacity-100 duration-700 transition-opacity", isTeacher ? "from-violet-900/10" : "from-indigo-500/10")}></div>
          <div className="w-full flex justify-between items-start mb-6 relative z-10">
            <span className="text-micro text-white/50">Real-time</span>
            <div className="flex gap-1">
               <motion.div animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className={clsx("w-1 h-1 rounded-full", isTeacher ? "bg-violet-800" : "bg-indigo-400")} />
               <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.5 }} className={clsx("w-1 h-1 rounded-full", isTeacher ? "bg-violet-800" : "bg-indigo-400")} />
            </div>
          </div>

          <div className="relative w-32 h-32 flex items-center justify-center relative z-10">
            <svg className="w-full h-full -rotate-90">
              <circle cx="64" cy="64" r="58" fill="none" strokeWidth="8" className="stroke-white/10" />
              <motion.circle 
                cx="64" cy="64" r="58" fill="none" strokeWidth="8" strokeDasharray="364.4" 
                initial={{ strokeDashoffset: 364.4 }}
                animate={{ strokeDashoffset: 364.4 * (1 - 0.78) }}
                transition={{ duration: 2, ease: "easeOut" }}
                className={clsx("rounded-full", isTeacher ? "stroke-violet-900" : "stroke-indigo-400")}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-3xl font-bold tracking-tighter tabular-nums text-white">78%</span>
              <span className="text-[9px] font-bold text-white/50 uppercase tracking-widest">Efficiency</span>
            </div>
          </div>

          <div className="w-full pt-6 mt-6 border-t border-white/10 flex justify-between relative z-10">
            <div className="text-left">
              <p className="text-lg font-bold text-white">{isTeacher ? teacherStats.students : '12.4h'}</p>
              <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">{isTeacher ? 'Students' : 'Focus Time'}</p>
            </div>
            <div className="text-right">
              <p className={clsx("text-lg font-bold", isTeacher ? "text-violet-900" : "text-indigo-400")}>+14%</p>
              <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">Progress</p>
            </div>
          </div>
        </motion.div>

        {/* Quick Insights Column */}
        <motion.div variants={itemVariants} className="flex flex-col gap-4">
          <div className={clsx("flex-1 rounded-[2rem] p-6 group transition-all duration-300 shadow-xl overflow-hidden relative", isTeacher ? "bg-violet-900/10 border border-violet-900/20 hover:bg-violet-900" : "bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500")}>
             <Star className={clsx("w-6 h-6 mb-4 transition-colors relative z-10 group-hover:text-white", isTeacher ? "text-violet-900" : "text-indigo-400")} />
             <p className="text-micro text-white/50 group-hover:text-white/80 transition-colors relative z-10">Achievements</p>
             <h4 className="text-2xl font-bold text-white transition-colors tracking-tight relative z-10">Level 24</h4>
          </div>
          <div className={clsx("flex-1 bg-white/5 backdrop-blur-2xl rounded-[2rem] p-6 border border-white/10 relative overflow-hidden shadow-xl hover:shadow-2xl transition-all", isTeacher ? "hover:border-violet-900/30" : "hover:border-indigo-500/30")}>
             <div className="absolute top-0 right-0 p-4">
               <div className={clsx("w-2 h-2 rounded-full animate-pulse", isTeacher ? "bg-violet-900 shadow-[0_0_8px_rgba(76,29,149,0.8)]" : "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]")} />
             </div>
             <p className="text-micro text-white/50 mb-0.5">Upcoming</p>
             <h4 className="text-lg font-bold text-white mb-3 tracking-tight">AI Masterclass</h4>
             <div className="flex -space-x-2">
                {[1,2,3].map(i => (
                  <img key={i} src={`https://i.pravatar.cc/100?u=${i}`} className="w-6 h-6 rounded-full border-2 border-slate-900" alt="avatar" />
                ))}
                <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[8px] font-bold text-white">+12</div>
             </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-4">
        {/* Feed Section */}
        <motion.div variants={itemVariants} className="lg:col-span-8 space-y-10">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight">Nexus Intelligence Stream</h2>
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest">Aggregated professional synchronization data</p>
            </div>
            <div className="bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl flex gap-1">
               <button className="px-5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all bg-white dark:bg-slate-800 shadow-sm text-slate-900 dark:text-white">Recent</button>
               <button className="px-5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all text-slate-400 hover:text-indigo-500">Popular</button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8">
            {loading ? (
              [1, 2, 3].map(i => (
                <div key={i} className="bg-slate-50 dark:bg-slate-900/50 rounded-[2.5rem] p-8 animate-pulse h-80 border border-slate-100 dark:border-slate-800" />
              ))
            ) : (
              <AnimatePresence mode="popLayout">
                {posts.map((post, index) => (
                  <motion.div
                    key={post.id}
                    initial={{ opacity: 0, scale: 0.98, y: 30 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                  >
                    <PostCard post={post} />
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </motion.div>

        {/* Fixed Right Side Panel */}
        <motion.div variants={itemVariants} className="lg:col-span-4 lg:block hidden">
          <div className="sidebar-rail">
            {/* Premium Profile Glass Card */}
            <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[3rem] border border-white/10 shadow-2xl relative group overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
              
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-6">
                  <div className="w-24 h-24 rounded-[2rem] overflow-hidden border-[4px] border-white dark:border-slate-800 shadow-xl group-hover:scale-105 transition-transform duration-500">
                    <img 
                      src={profile?.photoURL || `https://ui-avatars.com/api/?name=${profile?.displayName || 'User'}&background=random`}
                      alt={profile?.displayName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-indigo-500 border-4 border-white dark:border-slate-900 shadow-lg" />
                </div>
                
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{profile?.displayName}</h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1 mb-8">Member</p>

                <div className="grid grid-cols-3 w-full gap-4 pt-8 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-col items-center">
                    <span className="text-lg font-bold">12k</span>
                    <span className="text-[8px] font-bold uppercase tracking-widest text-slate-400">Total XP</span>
                  </div>
                  <div className="flex flex-col items-center border-x border-slate-100 dark:border-slate-800">
                    <span className="text-lg font-bold">{profile?.followers?.length || 0}</span>
                    <span className="text-[8px] font-bold uppercase tracking-widest text-slate-400">Following</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-lg font-bold">1.2</span>
                    <span className="text-[8px] font-bold uppercase tracking-widest text-slate-400">GPA</span>
                  </div>
                </div>
              </div>
            </div>

            {/* trending Topics Section */}
            <div className="space-y-6">
              <p className="text-micro px-2 tracking-[3px]">Trending Topics</p>
              <div className="flex flex-wrap gap-2">
                 {['#artificial_intelligence', '#web3', '#rust_lang', '#machine_learning', '#design_systems'].map((tag) => (
                   <span key={tag} className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:border-indigo-500 hover:text-indigo-500 transition-all cursor-pointer">
                     {tag}
                   </span>
                 ))}
              </div>
            </div>

            {/* Premium Call to Action */}
            <div className="bg-slate-900 dark:bg-indigo-600 p-10 rounded-[3rem] text-white relative overflow-hidden group shadow-2xl">
              <div className="absolute inset-0 opacity-20 pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
              <div className="relative z-10">
                <Globe className="w-10 h-10 mb-6 text-indigo-400" />
                <h3 className="text-2xl font-bold mb-4 leading-tight">Build the future with Unify Elite.</h3>
                <p className="text-sm text-white/60 mb-8 leading-relaxed">Unlock advanced collaboration tools and global networking capabilities.</p>
                <button className="w-full py-4 bg-white text-slate-900 rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all">
                  Join Elite Network
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Post Creation Modal */}
      <AnimatePresence>
        {showCreatePost && (
          <CreatePost onClose={() => setShowCreatePost(false)} />
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 right-10 z-[100] bg-slate-900 border border-white/10 px-6 py-4 rounded-3xl shadow-2xl flex items-center gap-4"
          >
            <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span className="text-sm font-semibold">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
