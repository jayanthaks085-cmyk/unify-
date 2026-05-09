import React, { createContext, useContext, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { auth, db, logout } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { UserProfile } from './types';
import ChatBot from './components/ChatBot';
import { Home as HomeIcon, User as UserIcon, MessageSquare, Users, FolderOpen, Search, LogOut, Menu, X, PlusCircle, Plus, Briefcase, Zap, Bell, Settings, Moon, Sun, Calendar, Layout as LayoutIcon, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';



import { AuthContext } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { cn } from './lib/utils';
import { clsx } from 'clsx';

import { useAuth } from './context/AuthContext';
import Feed from './pages/Feed';
import Home from './pages/Home';
import Profile from './pages/Profile';
import TeacherDashboard from './pages/TeacherDashboard';
import Attendance from './pages/Attendance';
import Projects from './pages/Projects';
import Communities from './pages/Communities';
import CommunityDetails from './pages/CommunityDetails';
import Resources from './pages/Resources';
import Messages from './pages/Messages';
import LoginPage from './pages/Login';

import UnifyLogo from './components/UnifyLogo';

const Navbar = ({ onShowNotifications, onShowCreatePost }: { onShowNotifications: () => void, onShowCreatePost: () => void }) => {
  const { user, profile } = useAuth();

  return (
    <nav className="sticky top-0 z-50 glass">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex justify-between h-24">
          <div className="flex items-center">
            <Link to="/" className="flex-shrink-0">
              <UnifyLogo size="md" />
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-10">
            <button 
              onClick={onShowCreatePost}
              className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-[12px] font-bold uppercase tracking-widest transition-all shadow-lg shadow-indigo-600/20 hover:-translate-y-0.5 active:translate-y-0"
            >
              <Plus className="w-4 h-4" />
              CREATE
            </button>

            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 group-focus-within:text-indigo-500 transition-colors" />
              <input 
                type="text" 
                placeholder="Search..." 
                className="pl-12 pr-8 py-2.5 bg-slate-100/50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 w-[300px] transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 text-[13px] font-medium"
              />
            </div>
            {user && (
              <div className="flex items-center gap-4">
                <Link to="/messages" className="p-3 text-white/50 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-2xl transition-all border border-transparent hover:border-indigo-500/20 relative">
                  <MessageSquare className="w-5 h-5" />
                  <span className="absolute top-3 right-3 w-2 h-2 bg-indigo-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
                </Link>
                <button 
                  onClick={onShowNotifications}
                  className="p-3 text-white/50 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-2xl transition-all border border-transparent hover:border-indigo-500/20"
                >
                  <Bell className="w-5 h-5" />
                </button>
                
                <div className="h-8 w-[1px] bg-slate-200 dark:bg-white/10 mx-2" />

                <Link to="/profile" className="flex items-center gap-4 p-1.5 pr-6 rounded-[1.25rem] hover:bg-white/5 transition-all group border border-transparent hover:border-white/10">
                  <div className="relative">
                    <img 
                      src={profile?.photoURL || user.photoURL || `https://ui-avatars.com/api/?name=${profile?.displayName || user.displayName}`} 
                      alt="Profile" 
                      className="w-10 h-10 rounded-xl object-cover border-2 border-slate-900 shadow-lg group-hover:scale-105 transition-transform"
                      referrerPolicy="no-referrer"
                    />
                    <div className={clsx(
                      "absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 border-[#020617] flex items-center justify-center",
                      profile?.role === 'teacher' ? "bg-amber-500" : "bg-indigo-500"
                    )}>
                      {profile?.role === 'teacher' ? <Shield className="w-2 h-2 text-white" /> : <Zap className="w-2 h-2 text-white" />}
                    </div>
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="text-[13px] font-bold text-white leading-none mb-1 capitalize truncate max-w-[120px]">
                      {profile?.displayName || user.displayName || user.email?.split('@')[0] || 'User'}
                    </p>
                    <p className="text-[10px] text-white/50 font-bold uppercase tracking-widest leading-none flex items-center gap-1.5">
                      <span className={clsx("w-1 h-1 rounded-full", profile?.role === 'teacher' ? "bg-violet-900" : "bg-indigo-500")}></span>
                      {profile?.role === 'teacher' ? 'Professor' : 'Student'}
                    </p>
                  </div>
                </Link>
                <button onClick={logout} className="p-3 text-white/50 hover:text-rose-400 hover:bg-rose-500/10 rounded-2xl transition-all border border-transparent hover:border-rose-500/20">
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          {/* Mobile Actions */}
          {user && (
            <div className="flex md:hidden items-center gap-1">
              <button 
                onClick={onShowNotifications}
                className="p-2.5 text-white/50 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-2xl transition-all relative"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-2.5 right-2 w-2 h-2 bg-indigo-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

const Sidebar = ({ onShowPro }: { onShowPro: () => void }) => {
  const { profile } = useAuth();
  const location = useLocation();
  
  const navItems = [
    { icon: HomeIcon, label: 'Home', path: '/' },
    { icon: MessageSquare, label: 'Feed', path: '/feed' },
    { icon: Briefcase, label: 'Projects', path: '/projects' },
    { icon: Users, label: 'Communities', path: '/communities' },
    { icon: FolderOpen, label: 'Project Resources', path: '/resources' },
    { icon: Calendar, label: 'Attendance', path: '/attendance' },
    { icon: UserIcon, label: 'Profile', path: '/profile' },
  ];

  if (profile?.role === 'teacher') {
    navItems.splice(1, 0, { icon: LayoutIcon, label: 'Teacher Dashboard', path: '/teacher-dashboard' });
  }

  return (
    <div className="hidden md:block w-72 fixed left-0 top-24 bottom-0 p-8 overflow-y-auto border-r border-slate-100 dark:border-white/5 bg-white/50 dark:bg-transparent backdrop-blur-sm">
      <div className="space-y-3">
        <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[3px] mb-8 px-6">Navigation</p>
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "flex items-center gap-5 px-6 py-4 rounded-2xl text-[11px] font-black uppercase tracking-[1.5px] transition-all duration-500 group relative",
              location.pathname === item.path 
                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xl shadow-indigo-500/20 translate-x-1" 
                : "text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5"
            )}
          >
            <item.icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", location.pathname === item.path ? (profile?.role === 'teacher' ? "text-violet-900" : "text-indigo-400") : "text-slate-400")} />
            <span>{item.label}</span>
            {location.pathname === item.path && (
              <motion.div 
                layoutId="active-indicator" 
                className={cn("absolute right-4 w-1.5 h-1.5 rounded-full", profile?.role === 'teacher' ? "bg-violet-900" : "bg-indigo-500")} 
              />
            )}
          </Link>
        ))}
      </div>
      
      <div className="mt-20">
        <div className="flex items-center justify-between px-6 mb-8">
          <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[3px]">Tuning</h3>
          <div className="flex gap-1">
             <div className="w-1.5 h-1.5 rounded-full bg-violet-900 animate-pulse" />
             <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse delay-75" />
          </div>
        </div>
        <div className="space-y-6 px-6">
          {['#quantum_ai', '#neural_sys', '#nexus_v1', '#core_arch'].map(tag => (
            <div key={tag} className="flex items-center justify-between group cursor-pointer">
              <span className="text-[11px] font-bold text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors tracking-[1px]">{tag}</span>
              <div className="h-[1px] flex-1 mx-4 bg-slate-100 dark:bg-white/5 group-hover:bg-indigo-500/30 transition-colors" />
              <span className="text-[10px] font-bold tabular-nums text-slate-300">{(Math.random() * 5).toFixed(1)}k</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-24 px-4">
        <div className="bg-slate-900 dark:bg-indigo-600 rounded-[2.5rem] p-10 text-white relative overflow-hidden group shadow-2xl">
          <div className="absolute inset-0 opacity-20 pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
          <div className="absolute -right-8 -top-8 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-1000"></div>
          <div className="relative z-10">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-6 backdrop-blur-md border border-white/20">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[3px] mb-2 opacity-60">Nexus Prime</p>
            <h4 className="text-xl font-bold mb-8 leading-tight">Sync with the elite layer.</h4>
            <button 
              onClick={onShowPro}
              className="w-full py-4 bg-white text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-[2px] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl"
            >
              Initialize Sync
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const BottomNav = ({ onShowMenu }: { onShowMenu: () => void }) => {
  const { profile } = useAuth();
  const location = useLocation();
  const navItems = [
    { icon: HomeIcon, label: 'HOME', path: '/' },
    { icon: MessageSquare, label: 'MESSAGES', path: '/messages' },
    { icon: Briefcase, label: 'PROJECTS', path: '/projects' },
    { icon: FolderOpen, label: 'RESOURCES', path: '/resources' },
    { icon: Calendar, label: 'ATTENDANCE', path: '/attendance' },
  ];

  return (
    <div className={clsx(
      "md:hidden fixed bottom-0 left-0 right-0 backdrop-blur-2xl border-t border-white/10 px-4 py-3 z-50 flex justify-between items-center pb-safe transition-colors duration-1000",
      profile?.role === 'teacher' ? "bg-[#120800]/90" : "bg-[#020617]/90"
    )}>
      {navItems.map((item) => {
        const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
        return (
          <Link
            key={item.path}
            to={item.path}
            className="flex flex-col items-center justify-center py-1"
          >
            <div className={cn(
              "p-2 rounded-xl transition-all duration-300",
              isActive ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/25 scale-110" : "text-white/40"
            )}>
              <item.icon className="w-5 h-5" />
            </div>
          </Link>
        );
      })}
      
      <button
        onClick={onShowMenu}
        className="flex flex-col items-center justify-center py-1 group"
      >
        <div className="p-2 rounded-xl text-white/40 hover:bg-white/5 transition-all">
          <Menu className="w-6 h-6" />
        </div>
      </button>
    </div>
  );
};

const MobileFAB = ({ onShowCreatePost }: { onShowCreatePost: () => void }) => {
  const { profile } = useAuth();
  return (
    <button 
      onClick={onShowCreatePost}
      className={clsx(
        "md:hidden fixed bottom-24 right-4 w-14 h-14 text-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-all z-40",
        profile?.role === 'teacher' 
          ? "bg-violet-900 hover:bg-violet-950 shadow-violet-900/30" 
          : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/30"
      )}
    >
      <Plus className="w-8 h-8" />
    </button>
  );
};

const Layout = ({ 
  children, 
  onShowPro, 
  onShowCreatePost, 
  onShowNotifications 
}: { 
  children: React.ReactNode, 
  onShowPro: () => void, 
  onShowCreatePost: () => void, 
  onShowNotifications: () => void 
}) => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-light dark:bg-[#020617]">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-indigo-100 dark:border-white/5 rounded-full"></div>
          <div className="absolute top-0 left-0 w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  return (
    <div className={clsx(
      "min-h-screen text-white overflow-x-hidden transition-colors duration-1000",
      profile?.role === 'teacher' 
        ? "bg-[#0C1220] selection:bg-violet-900/30" 
        : "bg-[#020617] selection:bg-indigo-500/30"
    )}>
      <Navbar onShowNotifications={onShowNotifications} onShowCreatePost={onShowCreatePost} />
      <div className="max-w-screen-2xl mx-auto flex lg:px-4">
        <Sidebar onShowPro={onShowPro} />
        <main className="flex-1 md:ml-64 p-3 md:p-8 lg:p-10 pb-32 md:pb-10 w-full overflow-x-hidden pt-24 md:pt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <BottomNav onShowMenu={() => setShowMobileMenu(true)} />
      <MobileFAB onShowCreatePost={onShowCreatePost} />
      
      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {showMobileMenu && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileMenu(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] md:hidden"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={clsx(
                "fixed bottom-0 left-0 right-0 rounded-t-[3rem] p-8 z-[101] border-t border-gray-100 dark:border-white/5 md:hidden transition-colors duration-1000",
                profile?.role === 'teacher' ? "bg-white dark:bg-[#120800]" : "bg-white dark:bg-[#020617]"
              )}
            >
              <div className="w-12 h-1.5 bg-gray-200 dark:bg-gray-800 rounded-full mx-auto mb-8" />
              <div className="grid grid-cols-3 gap-6">
                {[
                  { icon: HomeIcon, label: 'Home', path: '/' },
                  { icon: MessageSquare, label: 'Feed', path: '/feed' },
                  { icon: Briefcase, label: 'Projects', path: '/projects' },
                  { icon: Users, label: 'Groups', path: '/communities' },
                  { icon: FolderOpen, label: 'Resources', path: '/resources' },
                  { icon: Calendar, label: 'Attendance', path: '/attendance' },
                  { icon: UserIcon, label: 'Profile', path: '/profile' },
                  { icon: LayoutIcon, label: 'Teacher Panel', path: '/teacher-dashboard', condition: profile?.role === 'teacher' },
                ].filter(item => item.condition !== false).map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setShowMobileMenu(false)}
                    className="flex flex-col items-center gap-3 p-4 rounded-3xl hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                  >
                    <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-500">
                      <item.icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold text-gray-900 dark:text-white uppercase tracking-widest">{item.label}</span>
                  </Link>
                ))}
              </div>
              <button 
                onClick={logout}
                className="w-full mt-8 p-4 bg-red-50 dark:bg-red-500/10 text-red-600 rounded-2xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-3"
              >
                <LogOut className="w-5 h-5" /> Logout
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <ChatBot />
    </div>
  );
};

import CreatePost from './components/CreatePost';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('darkMode', JSON.stringify(true));
  }, []);

  const refreshProfile = async () => {
    if (user) {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        setProfile(userDoc.data() as UserProfile);
      }
    }
  };

  const toggleRole = async () => {
    if (!user || !profile) return;
    const newRole = profile.role === 'student' ? 'teacher' : 'student';
    
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { role: newRole });
      
      // Update local state immediately so UI reflects change without reload
      setProfile(prev => prev ? { ...prev, role: newRole } : null);
      
      return newRole;
    } catch (error) {
      console.error("Error toggling role:", error);
      throw error;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        } else {
          // Create initial profile
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Member',
            email: firebaseUser.email || '',
            photoURL: firebaseUser.photoURL || '',
            role: 'student', // Default role
            createdAt: serverTimestamp() as any,
            skills: [],
            interests: [],
            projects: [],
          };
          await setDoc(doc(db, 'users', firebaseUser.uid), newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const statusRef = doc(db, 'status', user.uid);
    const setOnline = async () => {
      try {
        await setDoc(statusRef, { 
          online: true, 
          lastSeen: serverTimestamp(),
          displayName: profile?.displayName || user.displayName || 'Anonymous'
        }, { merge: true });
      } catch (err) {
        console.error("Error setting presence:", err);
      }
    };

    setOnline();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setOnline();
      } else {
        updateDoc(statusRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', () => {
       // Best effort, navigator.sendBeacon is better but Firestore doesn't support it directly from client
       updateDoc(statusRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
    });

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      updateDoc(statusRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
    };
  }, [user]);

  const [showProModal, setShowProModal] = useState(false);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile, toggleRole }}>
      <NotificationProvider>
        <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Home /></Layout>} />
          <Route path="/feed" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Feed /></Layout>} />
          <Route path="/profile" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Profile /></Layout>} />
          <Route path="/profile/:userId" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Profile /></Layout>} />
          <Route path="/projects" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Projects /></Layout>} />
          <Route path="/communities" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Communities /></Layout>} />
          <Route path="/communities/:id" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><CommunityDetails /></Layout>} />
          <Route path="/resources" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Resources /></Layout>} />
          <Route path="/messages" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Messages /></Layout>} />
          <Route path="/messages/:chatId" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Messages /></Layout>} />
          <Route path="/attendance" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><Attendance /></Layout>} />
          <Route path="/teacher-dashboard" element={<Layout onShowPro={() => setShowProModal(true)} onShowCreatePost={() => setShowCreatePost(true)} onShowNotifications={() => setShowNotifications(true)}><TeacherDashboard /></Layout>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>

        {/* Global Modals */}
        <AnimatePresence>
          {showCreatePost && (
            <CreatePost onClose={() => setShowCreatePost(false)} />
          )}
          
          {showProModal && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-slate-900/40 backdrop-blur-3xl w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] border border-white/10 p-8 text-center relative"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent opacity-50 pointer-events-none" />
                <div className="relative z-10">
                  <div className="w-20 h-20 bg-indigo-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-indigo-500/10">
                    <Zap className="w-10 h-10 text-indigo-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2">Upgrade to Elite</h2>
                  <p className="text-white/60 mb-8 max-w-[260px] mx-auto leading-relaxed">Get exclusive access to premium academic resources and AI analytics.</p>
                  <div className="space-y-4">
                    <button className="w-full py-4 bg-indigo-500 text-white font-bold rounded-2xl hover:bg-indigo-600 transition-all shadow-lg shadow-indigo-500/20">
                      START 7-DAY FREE TRIAL
                    </button>
                    <button 
                      onClick={() => setShowProModal(false)}
                      className="w-full py-4 bg-white/5 border border-white/10 text-white/70 font-bold rounded-2xl hover:bg-white/10 transition-all"
                    >
                      MAYBE LATER
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}

          {showNotifications && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-slate-900/40 backdrop-blur-3xl w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] border border-white/10 relative"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-transparent opacity-50 pointer-events-none" />
                <div className="p-6 border-b border-white/10 flex justify-between items-center relative z-10">
                  <h2 className="text-xl font-bold text-white">Notifications</h2>
                  <button onClick={() => setShowNotifications(false)} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/50 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-8 text-center space-y-4 relative z-10">
                  <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto">
                    <Bell className="w-8 h-8 text-white/30" />
                  </div>
                  <p className="text-white/50 italic">No new notifications at this time.</p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        </Router>
      </NotificationProvider>
    </AuthContext.Provider>
  );
}
