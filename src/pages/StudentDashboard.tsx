import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  getDoc,
  doc, 
  updateDoc, 
  onSnapshot, 
  orderBy,
  Timestamp,
  limit,
  addDoc,
  serverTimestamp
} from 'firebase/firestore';
import { UserProfile, Post, Project, Resource } from '../types';
import { 
  User as UserIcon, 
  Mail, 
  Briefcase, 
  MapPin, 
  Edit2, 
  Check, 
  Plus, 
  MessageSquare, 
  FolderOpen, 
  Zap, 
  Award, 
  TrendingUp, 
  BookOpen, 
  Github, 
  Linkedin, 
  Globe,
  ChevronRight,
  Star,
  Clock,
  Layout,
  FileText,
  Users,
  Camera,
  CheckCircle,
  AlertCircle,
  Shield,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import { DashboardCard, DashButton } from '../components/DashboardTheme';
import PostCard from '../components/PostCard';

// --- Components ---

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
}

const StatCard = ({ icon: Icon, label, value, color }: StatCardProps) => (
  <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-6 rounded-[2rem] shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 group overflow-hidden relative">
    <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-[50px] -mr-16 -mt-16 pointer-events-none transition-transform duration-700 group-hover:scale-150 group-hover:bg-white/10"></div>
    <div className="flex items-center gap-4 relative z-10">
      <div className={clsx("w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg", color)}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest mb-1">{label}</p>
        <h3 className="text-2xl font-bold text-white">{value}</h3>
      </div>
    </div>
  </div>
);

interface SkillBadgeProps {
  name: string;
  level: number; // 0-100
}

const SkillBadge = ({ name, level }: SkillBadgeProps) => {
  const getLevelLabel = (l: number) => {
    if (l > 75) return 'Advanced';
    if (l > 40) return 'Intermediate';
    return 'Beginner';
  };

  const getColor = (l: number) => {
    if (l > 75) return 'bg-purple-500 shadow-purple-500/50';
    if (l > 40) return 'bg-indigo-500 shadow-indigo-500/50';
    return 'bg-blue-500 shadow-blue-500/50';
  };

  return (
    <div className="bg-white/5 p-4 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-bold text-white">{name}</span>
        <span className={clsx("text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-sm", getColor(level).split(' ')[0])}>
          {getLevelLabel(level)}
        </span>
      </div>
      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${level}%` }}
          className={clsx("h-full rounded-full shadow-lg", getColor(level))}
        />
      </div>
    </div>
  );
};

// --- Main Component ---

export default function StudentDashboard() {
  const { user: currentUser, profile: currentProfile, refreshProfile, toggleRole } = useAuth();
  const { userId } = useParams();
  const navigate = useNavigate();
  // ... existing state ...
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'posts' | 'projects' | 'resources'>('posts');
  
  // Stats & Data
  const [stats, setStats] = useState({
    posts: 0,
    projects: 0,
    resources: 0,
    messages: 0,
    attendance: 0
  });
  const [userPosts, setUserPosts] = useState<Post[]>([]);
  const [userProjects, setUserProjects] = useState<Project[]>([]);
  const [userResources, setUserResources] = useState<Resource[]>([]);
  const [calculatedSkills, setCalculatedSkills] = useState<{name: string, level: number}[]>([]);
  const [achievements, setAchievements] = useState<{title: string, icon: any, color: string}[]>([]);

  const [attendanceCode, setAttendanceCode] = useState('');
  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const targetUserId = userId || currentUser?.uid;
  const isOwnProfile = !userId || userId === currentUser?.uid;

  useEffect(() => {
    if (!targetUserId) return;

    const fetchProfile = async () => {
      setLoading(true);
      try {
        const userDoc = await getDoc(doc(db, 'users', targetUserId));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [targetUserId]);

  useEffect(() => {
    if (!targetUserId) return;

    // Fetch Stats & Activity
    const fetchData = async () => {
      try {
        // Posts
        const postsQuery = query(collection(db, 'posts'), where('authorId', '==', targetUserId), orderBy('createdAt', 'desc'));
        const postsSnap = await getDocs(postsQuery);
        const posts = postsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Post));
        setUserPosts(posts);

        // Projects
        const projectsQuery = query(collection(db, 'projects'), where('members', 'array-contains', targetUserId));
        const projectsSnap = await getDocs(projectsQuery);
        const projects = projectsSnap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
        setUserProjects(projects);

        // Resources
        const resourcesQuery = query(collection(db, 'resources'), where('createdBy', '==', targetUserId));
        const resourcesSnap = await getDocs(resourcesQuery);
        const resources = resourcesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Resource));
        setUserResources(resources);

        // Messages (Chats) - Only fetch if viewing own profile
        let messagesCount = 0;
        if (currentUser && targetUserId === currentUser.uid) {
          const chatsQuery = query(collection(db, 'chats'), where('participants', 'array-contains', targetUserId));
          const chatsSnap = await getDocs(chatsQuery);
          messagesCount = chatsSnap.size * 12;
        }

        // Attendance
        const attendanceQuery = query(collection(db, 'attendance_records'), where('studentId', '==', targetUserId));
        const attendanceSnap = await getDocs(attendanceQuery);
        
        setStats({
          posts: posts.length,
          projects: projects.length,
          resources: resources.length,
          messages: messagesCount,
          attendance: attendanceSnap.size
        });

        // Calculate Skills based on activity
        calculateActivitySkills(posts, projects);
        
        // Calculate Achievements
        calculateAchievements(posts.length, resources.length, projects.length);

      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      }
    };

    fetchData();
  }, [targetUserId]);

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !attendanceCode) return;
    
    setIsSubmittingAttendance(true);
    setAttendanceStatus(null);

    try {
      // 1. Find active session with this code
      const q = query(
        collection(db, 'attendance_sessions'), 
        where('isActive', '==', true),
        where('code', '==', attendanceCode.trim().toUpperCase())
      );
      const snap = await getDocs(q);

      if (snap.empty) {
        const code = attendanceCode.trim().toUpperCase();
        // Cross-check if it's a class code
        const classQ = query(collection(db, 'classes'), where('classCode', '==', code));
        const classSnap = await getDocs(classQ);
        
        if (!classSnap.empty) {
          setAttendanceStatus({ 
            type: 'error', 
            message: 'This is a Class Code. Use this in the Attendance tab to join the class first. For daily attendance, use the code from your teacher.' 
          });
        } else {
          setAttendanceStatus({ type: 'error', message: 'Invalid or expired attendance code.' });
        }
        return;
      }

      const session = snap.docs[0];
      const sessionData = session.data();

      // 2. Check if student is in this class
      const classDoc = await getDoc(doc(db, 'classes', sessionData.classId));
      if (!classDoc.exists() || !classDoc.data().students.includes(currentUser.uid)) {
        setAttendanceStatus({ 
          type: 'error', 
          message: `Session found for "${classDoc.data()?.name || 'Class'}", but you are not enrolled. Please join the class first in the Attendance tab.` 
        });
        return;
      }

      // 3. Check if already marked
      const recordQ = query(
        collection(db, 'attendance_records'),
        where('sessionId', '==', session.id),
        where('studentId', '==', currentUser.uid)
      );
      const recordSnap = await getDocs(recordQ);

      if (!recordSnap.empty) {
        setAttendanceStatus({ type: 'error', message: 'Attendance already marked.' });
        return;
      }

      // 4. Record attendance
      await addDoc(collection(db, 'attendance_records'), {
        sessionId: session.id,
        studentId: currentUser.uid,
        classId: sessionData.classId,
        timestamp: serverTimestamp(),
        status: 'present'
      });

      setAttendanceStatus({ type: 'success', message: 'Attendance marked successfully!' });
      setAttendanceCode('');
      
      // Update local stats
      setStats(prev => ({ ...prev, attendance: prev.attendance + 1 }));

    } catch (err) {
      console.error("Error marking attendance:", err);
      setAttendanceStatus({ type: 'error', message: 'Failed to mark attendance.' });
    } finally {
      setIsSubmittingAttendance(false);
    }
  };

  const calculateActivitySkills = (posts: Post[], projects: Project[]) => {
    const skillMap: Record<string, number> = {};
    
    // Keywords to skills
    const keywords: Record<string, string[]> = {
      'AI/ML': ['ai', 'ml', 'machine learning', 'neural', 'python', 'data'],
      'Web Dev': ['react', 'web', 'frontend', 'backend', 'css', 'html', 'javascript', 'typescript'],
      'DBMS': ['sql', 'database', 'mongodb', 'firebase', 'postgre'],
      'Cloud': ['aws', 'azure', 'cloud', 'docker', 'kubernetes'],
      'Mobile': ['flutter', 'react native', 'android', 'ios', 'swift', 'kotlin']
    };

    // Analyze posts
    posts.forEach(p => {
      const content = p.content.toLowerCase();
      Object.entries(keywords).forEach(([skill, keys]) => {
        if (keys.some(k => content.includes(k))) {
          skillMap[skill] = (skillMap[skill] || 0) + 15;
        }
      });
    });

    // Analyze projects
    projects.forEach(p => {
      p.techStack?.forEach(tech => {
        const t = tech.toLowerCase();
        Object.entries(keywords).forEach(([skill, keys]) => {
          if (keys.some(k => t.includes(k))) {
            skillMap[skill] = (skillMap[skill] || 0) + 25;
          }
        });
      });
    });

    const skills = Object.entries(skillMap).map(([name, level]) => ({
      name,
      level: Math.min(level, 100)
    })).sort((a, b) => b.level - a.level);

    setCalculatedSkills(skills);
  };

  const calculateAchievements = (postCount: number, resourceCount: number, projectCount: number) => {
    const newAchievements = [];
    if (postCount >= 10) newAchievements.push({ title: 'Top Contributor', icon: Award, color: 'bg-amber-500' });
    if (resourceCount >= 5) newAchievements.push({ title: 'Active Learner', icon: BookOpen, color: 'bg-emerald-500' });
    if (projectCount >= 3) newAchievements.push({ title: 'Project Builder', icon: Briefcase, color: 'bg-blue-500' });
    if (postCount + resourceCount + projectCount > 20) newAchievements.push({ title: 'Rising Star', icon: Star, color: 'bg-purple-500' });
    
    setAchievements(newAchievements);
  };

  const handleUpdateProfile = async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), data);
      setProfile(prev => prev ? { ...prev, ...data } : null);
      refreshProfile();
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating profile:", error);
    }
  };

  const [isSwitchingRole, setIsSwitchingRole] = useState(false);

  const handleToggleRole = async () => {
    if (!currentUser || !currentProfile) return;
    const newRole = currentProfile.role === 'student' ? 'teacher' : 'student';
    
    setIsSwitchingRole(true);
    try {
      await toggleRole();
      // Sync local profile state if viewing own profile
      if (isOwnProfile) {
        setProfile(prev => prev ? { ...prev, role: newRole } : null);
      }
      setIsSwitchingRole(false);
      navigate('/');
    } catch (error) {
      console.error("Error toggling role:", error);
      setIsSwitchingRole(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Profile not found</h2>
        <button onClick={() => navigate('/')} className="mt-4 text-emerald-500 font-bold">Go Home</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-white selection:bg-indigo-500/30">
      <div className="max-w-6xl mx-auto space-y-10 pb-20 px-4 overflow-x-hidden pt-8">
        
        {/* --- Header / Basic Profile --- */}
        <section className="relative">
          {/* Cover Photo */}
          <div className="h-64 md:h-80 w-full rounded-[3rem] overflow-hidden relative group">
            <img 
              src={profile.coverPhoto || 'https://images.unsplash.com/photo-1557683316-973673baf926?q=80&w=2029&auto=format&fit=crop'} 
              alt="Cover" 
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#020617] via-[#020617]/40 to-transparent"></div>
            {isOwnProfile && (
              <button className="absolute top-6 right-6 p-3 bg-white/10 backdrop-blur-md text-white rounded-2xl border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="w-5 h-5" />
              </button>
            )}
          </div>

        {/* Profile Info Card */}
        <div className="px-6 md:px-12 -mt-24 relative z-10">
          <DashboardCard className="p-8 md:p-12 flex flex-col md:flex-row items-center md:items-end gap-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent opacity-50" />
            <div className="relative group z-10">
              <img 
                src={profile.photoURL || `https://ui-avatars.com/api/?name=${profile.displayName}&size=200&background=6366f1&color=fff`} 
                alt={profile.displayName} 
                className="w-40 h-40 md:w-48 md:h-48 rounded-[2.5rem] border-8 border-slate-900/50 shadow-xl object-cover"
              />
              {isOwnProfile && (
                <button className="absolute bottom-4 right-4 p-2.5 bg-indigo-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform">
                  <Camera className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex-1 text-center md:text-left space-y-4 relative z-10">
              <div className="space-y-1">
                <div className="flex items-center justify-center md:justify-start gap-3">
                  <h1 className="text-3xl md:text-4xl font-display font-bold text-white tracking-tight">
                    {profile.displayName}
                  </h1>
                  {profile.isVerified && <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center"><Check className="w-3.5 h-3.5 text-white" /></div>}
                </div>
                <p className="text-lg text-indigo-400 font-medium">
                  {profile.role === 'teacher' ? 'Teacher' : (profile.branch || 'Student')} • {profile.department || 'Academic'}
                </p>
              </div>

              <div className="flex flex-wrap justify-center md:justify-start gap-4 text-sm text-white/60">
                <div className="flex items-center gap-2 bg-white/5 border border-white/10 backdrop-blur-sm px-4 py-2 rounded-xl">
                  <Mail className="w-4 h-4" />
                  <span>{profile.email}</span>
                </div>
                {profile.location && (
                  <div className="flex items-center gap-2 bg-white/5 border border-white/10 backdrop-blur-sm px-4 py-2 rounded-xl">
                    <MapPin className="w-4 h-4" />
                    <span>{profile.location}</span>
                  </div>
                )}
              </div>

              <p className="text-white/80 max-w-2xl leading-relaxed">
                {profile.bio || "No bio added yet. Share something about your academic journey!"}
              </p>
            </div>

            <div className="flex flex-col gap-3 w-full md:w-auto relative z-10">
              {isOwnProfile ? (
                <div className="flex flex-col gap-3">
                  <DashButton variant="primary" className="w-full md:w-48 flex items-center justify-center gap-2" onClick={() => setIsEditing(true)}>
                    <Edit2 className="w-4 h-4" />
                    EDIT PROFILE
                  </DashButton>
                  <DashButton variant="secondary" className="w-full md:w-48 flex items-center justify-center gap-2" onClick={handleToggleRole}>
                    {isSwitchingRole ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Shield className="w-4 h-4 text-indigo-400" />
                    )}
                    {isSwitchingRole ? 'SWITCHING...' : (currentProfile?.role === 'student' ? 'Switch to Teacher' : 'Switch to Student')}
                  </DashButton>
                </div>
              ) : (
                <DashButton variant="primary" className="w-full md:w-48 flex items-center justify-center gap-2" onClick={() => navigate('/messages')}>
                  <MessageSquare className="w-4 h-4" />
                  MESSAGE
                </DashButton>
              )}
              <div className="flex gap-2">
                {[
                  { icon: Github, url: profile.github },
                  { icon: Linkedin, url: profile.linkedin },
                  { icon: Globe, url: profile.website }
                ].map((social, i) => social.url && (
                  <a 
                    key={i}
                    href={social.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex-1 p-3 bg-white/5 border border-white/10 text-white/70 rounded-xl hover:bg-indigo-500/20 hover:text-indigo-400 transition-all flex items-center justify-center"
                  >
                    <social.icon className="w-5 h-5" />
                  </a>
                ))}
              </div>
            </div>
          </DashboardCard>
        </div>
      </section>

      {/* --- Dashboard Stats --- */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 px-4">
        <StatCard icon={MessageSquare} label="Posts" value={stats.posts} color="bg-emerald-500" />
        <StatCard icon={Briefcase} label="Projects" value={stats.projects} color="bg-blue-500" />
        <StatCard icon={FolderOpen} label="Resources" value={stats.resources} color="bg-amber-500" />
        <StatCard icon={CheckCircle} label="Attendance" value={`${stats.attendance}%`} color="bg-indigo-500" />
        <StatCard icon={Zap} label="Activity Score" value={stats.messages} color="bg-purple-500" />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 px-4">
        
        {/* Left Column: Skills & Achievements */}
        <div className="space-y-10">
          {/* Quick Attendance Section - Only for own profile */}
          {isOwnProfile && (
          <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 shadow-xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-indigo-500" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Quick Attendance</h3>
              </div>
              
              <form onSubmit={handleMarkAttendance} className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    value={attendanceCode}
                    onChange={(e) => setAttendanceCode(e.target.value.toUpperCase())}
                    placeholder="ENTER 6-DIGIT CODE"
                    className="w-full px-6 py-4 bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl text-center text-lg font-bold tracking-[0.2em] focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-white placeholder-white/30"
                    maxLength={6}
                  />
                </div>
                
                <button
                  type="submit"
                  disabled={isSubmittingAttendance || !attendanceCode}
                  className="w-full py-4 bg-indigo-500 text-white font-bold rounded-2xl hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/20"
                >
                  {isSubmittingAttendance ? 'VALIDATING...' : 'MARK PRESENT'}
                </button>

                <AnimatePresence>
                  {attendanceStatus && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={clsx(
                        "p-4 rounded-xl text-xs font-bold flex items-center gap-2",
                        attendanceStatus.type === 'success' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
                      )}
                    >
                      {attendanceStatus.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                      {attendanceStatus.message}
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </div>
          )}

          {/* Skills Section */}
          <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 shadow-xl mt-10">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center">
                  <Zap className="w-5 h-5 text-emerald-500" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Skills</h3>
              </div>
              <TrendingUp className="w-5 h-5 text-gray-300" />
            </div>
            
            <div className="space-y-4">
              {calculatedSkills.length > 0 ? (
                calculatedSkills.map(skill => (
                  <SkillBadge key={skill.name} name={skill.name} level={skill.level} />
                ))
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400 italic text-center py-4">
                  Start posting and joining projects to build your skills!
                </p>
              )}
            </div>
          </div>

          {/* Achievements Section */}
          <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 shadow-xl mt-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center">
                <Award className="w-5 h-5 text-amber-500" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Achievements</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              {achievements.length > 0 ? (
                achievements.map(ach => (
                  <div key={ach.title} className="flex flex-col items-center text-center p-4 bg-white/5 hover:bg-white/10 transition-colors rounded-2xl border border-white/10 group">
                    <div className={clsx("w-12 h-12 rounded-full flex items-center justify-center mb-3 shadow-lg transition-transform group-hover:rotate-12", ach.color)}>
                      <ach.icon className="w-6 h-6 text-white" />
                    </div>
                    <span className="text-[10px] font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider">{ach.title}</span>
                  </div>
                ))
              ) : (
                <div className="col-span-2 text-center py-4">
                  <p className="text-sm text-gray-500 dark:text-gray-400 italic">No badges earned yet.</p>
                </div>
              )}
            </div>
          </div>

          {/* Progress Insights */}
          <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-emerald-500/20">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Progress Insights
            </h3>
            <div className="space-y-4">
              <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20">
                <p className="text-sm font-medium">
                  {stats.posts > 5 
                    ? "You've been very active in the community lately! Keep sharing your knowledge." 
                    : "Try posting more questions to engage with other students."}
                </p>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/20">
                <p className="text-sm font-medium">
                  {calculatedSkills.some(s => s.name === 'DBMS' && s.level < 30) 
                    ? "Focus more on DBMS concepts to balance your technical profile." 
                    : "Your technical breadth is looking great!"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: My Work Tabs */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white/5 backdrop-blur-xl rounded-[2.5rem] border border-white/10 shadow-xl overflow-hidden mt-8">
            {/* Tabs Header */}
            <div className="flex border-b border-white/10">
              {[
                { id: 'posts', label: 'My Posts', icon: Layout },
                { id: 'projects', label: 'My Projects', icon: Briefcase },
                { id: 'resources', label: 'My Resources', icon: FolderOpen }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={clsx(
                    "flex-1 py-6 flex items-center justify-center gap-3 text-xs font-bold uppercase tracking-widest transition-all relative",
                    activeTab === tab.id 
                      ? "text-emerald-500" 
                      : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  )}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {activeTab === tab.id && (
                    <motion.div 
                      layoutId="active-tab"
                      className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500 rounded-full"
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Tabs Content */}
            <div className="p-8">
              <AnimatePresence mode="wait">
                {activeTab === 'posts' && (
                  <motion.div 
                    key="posts"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    {userPosts.length > 0 ? (
                      userPosts.map(post => <PostCard key={post.id} post={post} />)
                    ) : (
                      <div className="text-center py-20 bg-white/5 backdrop-blur-md rounded-3xl border-2 border-dashed border-white/10">
                        <FileText className="w-12 h-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50">You haven't posted anything yet.</p>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'projects' && (
                  <motion.div 
                    key="projects"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-6"
                  >
                    {userProjects.length > 0 ? (
                      userProjects.map(project => (
                        <div key={project.id} className="bg-white/5 backdrop-blur-md p-6 rounded-3xl border border-white/10 hover:border-indigo-500/50 hover:shadow-lg transition-all group">
                          <h4 className="font-bold text-white mb-2 group-hover:text-indigo-400 transition-colors">{project.title}</h4>
                          <p className="text-sm text-white/60 line-clamp-2 mb-4">{project.description}</p>
                          <div className="flex flex-wrap gap-2 mb-4">
                            {project.techStack?.slice(0, 3).map(tech => (
                              <span key={tech} className="text-[10px] font-bold px-2 py-1 bg-white/10 rounded-lg text-indigo-300">
                                {tech}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex -space-x-2">
                              {project.members?.slice(0, 3).map((m, i) => (
                                <div key={i} className="w-8 h-8 rounded-full border-2 border-slate-900 bg-indigo-500 flex items-center justify-center text-[10px] text-white font-bold">
                                  {m.slice(0, 1).toUpperCase()}
                                </div>
                              ))}
                            </div>
                            <button className="text-indigo-400 text-xs font-bold flex items-center gap-1 group-hover:text-indigo-300">
                              VIEW <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="col-span-2 text-center py-20 bg-white/5 backdrop-blur-md rounded-3xl border-2 border-dashed border-white/10">
                        <Briefcase className="w-12 h-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50">No projects joined yet.</p>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'resources' && (
                  <motion.div 
                    key="resources"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                    {userResources.length > 0 ? (
                      userResources.map(res => (
                        <div key={res.id} className="flex items-center gap-4 p-4 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 hover:bg-white/10 transition-all">
                          <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center">
                            <FolderOpen className="w-6 h-6 text-indigo-400" />
                          </div>
                          <div className="flex-1">
                            <h4 className="text-sm font-bold text-white">{res.title}</h4>
                            <p className="text-xs text-white/50">{res.category}</p>
                          </div>
                          <button className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                            <Globe className="w-4 h-4 text-indigo-400" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-20 bg-white/5 backdrop-blur-md rounded-3xl border-2 border-dashed border-white/10">
                        <FolderOpen className="w-12 h-12 text-white/20 mx-auto mb-4" />
                        <p className="text-white/50">No resources uploaded yet.</p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* --- Edit Profile Modal --- */}
      <AnimatePresence>
        {isEditing && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-[#020617] w-full max-w-2xl rounded-[3rem] overflow-hidden shadow-2xl border border-gray-100 dark:border-[#1F2937]"
            >
              <div className="p-8 border-b border-gray-50 dark:border-[#1F2937] flex justify-between items-center bg-gray-50/50 dark:bg-[#0F172A]/50">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Profile</h2>
                <button onClick={() => setIsEditing(false)} className="p-2 hover:bg-gray-200 dark:hover:bg-[#1F2937] rounded-full transition-colors">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              
              <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Display Name</label>
                    <input 
                      type="text" 
                      defaultValue={profile.displayName}
                      onChange={(e) => setProfile(p => p ? {...p, displayName: e.target.value} : null)}
                      className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Branch / Department</label>
                    <input 
                      type="text" 
                      defaultValue={profile.branch}
                      onChange={(e) => setProfile(p => p ? {...p, branch: e.target.value} : null)}
                      className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Bio</label>
                  <textarea 
                    rows={4}
                    defaultValue={profile.bio}
                    onChange={(e) => setProfile(p => p ? {...p, bio: e.target.value} : null)}
                    className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Github URL</label>
                    <input 
                      type="text" 
                      defaultValue={profile.github}
                      onChange={(e) => setProfile(p => p ? {...p, github: e.target.value} : null)}
                      className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">LinkedIn URL</label>
                    <input 
                      type="text" 
                      defaultValue={profile.linkedin}
                      onChange={(e) => setProfile(p => p ? {...p, linkedin: e.target.value} : null)}
                      className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-2">Website</label>
                    <input 
                      type="text" 
                      defaultValue={profile.website}
                      onChange={(e) => setProfile(p => p ? {...p, website: e.target.value} : null)}
                      className="w-full px-6 py-4 bg-gray-50 dark:bg-[#0F172A] border border-transparent focus:border-emerald-500 rounded-2xl outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-50 dark:border-[#1F2937] flex gap-4">
                <button 
                  onClick={() => setIsEditing(false)}
                  className="flex-1 py-4 bg-gray-100 dark:bg-[#1F2937] text-gray-600 dark:text-gray-300 font-bold rounded-2xl hover:bg-gray-200 transition-all"
                >
                  CANCEL
                </button>
                <button 
                  onClick={() => handleUpdateProfile(profile)}
                  className="flex-1 py-4 bg-emerald-500 text-white font-bold rounded-2xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
                >
                  SAVE CHANGES
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      </div>
    </div>
  );
}
