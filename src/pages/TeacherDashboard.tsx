import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, addDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Class, AttendanceSession, Announcement, UserProfile } from '../types';
import { 
  Users, 
  Calendar, 
  Plus, 
  BookOpen, 
  TrendingUp, 
  ChevronRight,
  MoreVertical,
  QrCode,
  Shield,
  X,
  MessageSquare,
  GraduationCap,
  Bell,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { DashboardCard, DashButton } from '../components/DashboardTheme';

export default function TeacherDashboard() {
  const { user, profile, toggleRole } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showCreateAnnouncement, setShowCreateAnnouncement] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassDesc, setNewClassDesc] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [studentProfiles, setStudentProfiles] = useState<Record<string, UserProfile>>({});

  useEffect(() => {
    if (!profile || profile.role !== 'teacher') return;

    const fetchTeacherData = async () => {
      try {
        const classesQuery = query(collection(db, 'classes'), where('teacherId', '==', profile.uid));
        const classesSnap = await getDocs(classesQuery);
        const classesData = classesSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Class));
        setClasses(classesData);
        if (classesData.length > 0 && !selectedClassId) {
          setSelectedClassId(classesData[0].id);
        }

        const annQuery = query(
          collection(db, 'announcements'), 
          where('teacherId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(10)
        );
        const annSnap = await getDocs(annQuery);
        setAnnouncements(annSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Announcement)));

        setLoading(false);
      } catch (error) {
        console.error("Error fetching teacher data:", error);
        setLoading(false);
      }
    };

    fetchTeacherData();
  }, [profile]);

  useEffect(() => {
    const selectedClass = classes.find(c => c.id === selectedClassId);
    if (!selectedClass || !selectedClass.students || selectedClass.students.length === 0) return;

    const fetchStudentProfiles = async () => {
      try {
        const studentIds = selectedClass.students;
        
        // Only fetch profiles we don't have yet
        const idsToFetch = studentIds.filter(id => !studentProfiles[id]);
        if (idsToFetch.length === 0) return;

        // Batching for 'in' query (limit 30)
        const chunks = [];
        for (let i = 0; i < idsToFetch.length; i += 30) {
          chunks.push(idsToFetch.slice(i, i + 30));
        }

        const newProfiles: Record<string, UserProfile> = {};
        
        for (const chunk of chunks) {
          const q = query(collection(db, 'users'), where('uid', 'in', chunk));
          const querySnapshot = await getDocs(q);
          querySnapshot.forEach((doc) => {
            newProfiles[doc.id] = doc.data() as UserProfile;
          });
        }
        
        setStudentProfiles(prev => ({ ...prev, ...newProfiles }));
      } catch (error) {
        console.error("Error fetching student profiles:", error);
      }
    };

    fetchStudentProfiles();
  }, [selectedClassId, classes]);

  const handleCreateClass = async () => {
    if (!profile || !newClassName) return;
    
    try {
      const classCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const newClass = {
        name: newClassName,
        description: newClassDesc,
        teacherId: profile.uid,
        teacherName: profile.displayName,
        students: [],
        classCode,
        createdAt: serverTimestamp()
      };
      
      const docRef = await addDoc(collection(db, 'classes'), newClass);
      setClasses([...classes, { id: docRef.id, ...newClass } as Class]);
      setShowCreateClass(false);
      setNewClassName('');
      setNewClassDesc('');
    } catch (error) {
      console.error("Error creating class:", error);
    }
  };

  const handleSendAnnouncement = async () => {
    if (!user || !annTitle || !annContent || !selectedClassId) return;
    try {
      await addDoc(collection(db, 'announcements'), {
        title: annTitle,
        content: annContent,
        classId: selectedClassId,
        teacherId: user.uid,
        teacherName: user.displayName || 'Teacher',
        createdAt: serverTimestamp()
      });
      setShowCreateAnnouncement(false);
      setAnnTitle('');
      setAnnContent('');
    } catch (err) {
      console.error("Error sending announcement:", err);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-600"></div>
    </div>
  );

  const selectedClass = classes.find(c => c.id === selectedClassId);
  const classAnnouncements = selectedClass 
    ? announcements.filter(a => a.classId === selectedClass.id)
    : [];

  return (
    <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-8 pb-12">
      
      {/* Sidebar: Navigation & Classes */}
      <div className={clsx(
        "w-full lg:w-80 shrink-0 flex flex-col gap-6",
        selectedClassId ? "hidden lg:flex" : "flex"
      )}>
        {/* Profile / Switch Role Card */}
        <DashboardCard className="relative p-6">
          <div className="flex items-center gap-2 mb-6 border border-white/20 rounded-lg p-2 inline-flex w-fit bg-white/5">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white tracking-widest uppercase">Faculty Command</span>
          </div>
          <h2 className="text-3xl font-bold text-white mb-2">Good day, {profile?.displayName?.split(' ')[0] || 'Prof.'}</h2>
          <p className="text-sm text-white/70 mb-6">Your faculty dashboard is synchronized with {classes.length} active streams.</p>
          
          <div className="flex gap-2">
            <DashButton onClick={() => setShowCreateClass(true)} className="flex-1">DASHBOARD</DashButton>
            <DashButton variant="secondary" className="flex-1" onClick={async () => {
              try {
                await toggleRole();
                navigate('/');
              } catch (error) {
                console.error("Error switching role:", error);
              }
            }}>
              SWITCH TO STUDENT
            </DashButton>
          </div>
        </DashboardCard>

        {/* Classes List */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] flex flex-col flex-1 shadow-xl min-h-[auto] lg:min-h-[400px]">
          <div className="p-6 border-b border-white/5 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Your Classes</h3>
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowCreateClass(true)}
              className="p-2 bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 rounded-xl transition-colors border border-violet-500/20"
            >
              <Plus className="w-5 h-5" />
            </motion.button>
          </div>
          
          <div className="p-4 flex-1 space-y-2">
            {classes.map((c) => (
              <motion.button
                key={c.id}
                whileHover={{ scale: 1.01 }}
                onClick={() => setSelectedClassId(c.id)}
                className={clsx(
                  "w-full p-4 rounded-2xl flex items-center gap-4 transition-all text-left relative overflow-hidden group border",
                  selectedClassId === c.id 
                    ? 'bg-violet-900/20 border-violet-900/30 shadow-inner' 
                    : 'bg-transparent border-transparent hover:bg-white/5'
                )}
              >
                <div className={clsx(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                  selectedClassId === c.id ? 'bg-violet-900 text-white shadow-lg shadow-violet-900/30' : 'bg-white/10 text-white/50 group-hover:text-white/80'
                )}>
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <p className={clsx("font-semibold text-sm truncate", selectedClassId === c.id ? 'text-white' : 'text-white/80 group-hover:text-white')}>{c.name}</p>
                  <p className="text-xs text-white/50 mt-0.5">{c.students?.length || 0} enrolled</p>
                </div>
                {selectedClassId === c.id && (
                  <ChevronRight className="w-4 h-4 text-violet-300" />
                )}
              </motion.button>
            ))}
            
            {classes.length === 0 && (
              <div className="flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 border border-white/5">
                  <BookOpen className="w-6 h-6 text-white/20" />
                </div>
                <p className="text-sm font-medium text-white/70">No classes found</p>
                <p className="text-xs text-white/40 mt-1">Create a new class to begin.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className={clsx(
        "flex-1 flex flex-col gap-8 min-w-0",
        !selectedClassId ? "hidden lg:flex" : "flex"
      )}>
        {selectedClass ? (
          <>
            {/* Header / Actions Card */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-[100px] -mr-64 -mt-64 pointer-events-none"></div>
              
              <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6">
                <div>
                  <button 
                    onClick={() => setSelectedClassId(null)} 
                    className="lg:hidden mb-4 flex items-center gap-2 text-sm font-medium text-violet-300 hover:text-violet-200 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4 rotate-180" /> Back to class list
                  </button>
                  <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight">{selectedClass.name}</h1>
                  <p className="text-white/60 text-base md:text-lg mt-3 max-w-2xl leading-relaxed">{selectedClass.description || 'No description provided for this class.'}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                  <motion.button 
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setShowCreateAnnouncement(true)}
                    className="px-5 py-3 bg-white/10 hover:bg-white/15 text-white rounded-xl text-sm font-medium transition-colors border border-white/10 flex items-center justify-center gap-2 shadow-sm"
                  >
                    <MessageSquare className="w-4 h-4" />
                    New Announcement
                  </motion.button>
                  <motion.button 
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => navigate('/attendance')}
                    className="px-5 py-3 bg-violet-700 hover:bg-violet-600 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2"
                  >
                    <Calendar className="w-4 h-4" />
                    Take Attendance
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-6 shadow-lg flex items-start justify-between group">
                <div>
                  <p className="text-sm font-medium text-white/50 mb-1">Total Enrolled</p>
                  <h3 className="text-4xl font-bold text-white">{selectedClass.students?.length || 0}</h3>
                  <div 
                    className="mt-4 flex items-center gap-2 text-xs font-semibold text-violet-300 cursor-pointer hover:text-violet-200 transition-colors"
                    onClick={() => navigator.clipboard.writeText(selectedClass.classCode)}
                    title="Click to copy Invite Code"
                  >
                    Code: <span className="font-mono tracking-wider">{selectedClass.classCode}</span>
                    <QrCode className="w-3 h-3" />
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-violet-300" />
                </div>
              </div>

              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-6 shadow-lg flex items-start justify-between">
                <div className="w-full">
                  <p className="text-sm font-medium text-white/50 mb-1">Avg. Attendance</p>
                  <h3 className="text-4xl font-bold text-white">94%</h3>
                  <div className="mt-5 w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-violet-400 w-[94%] h-full rounded-full"></div>
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center shrink-0 ml-4">
                  <GraduationCap className="w-5 h-5 text-violet-300" />
                </div>
              </div>

              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-6 shadow-lg flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-white/50 mb-1">Course Status</p>
                  <h3 className="text-3xl font-bold text-white mt-2">Active</h3>
                  <div className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
                    Semester Ongoing
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
            </div>

            {/* Content Split: Roster & Announcements */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Student Roster (Left, 2 cols) */}
              <div className="lg:col-span-2 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-xl overflow-hidden flex flex-col">
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Student Roster</h3>
                  <span className="text-sm text-white/50">{selectedClass.students?.length || 0} Total</span>
                </div>

                <div className="flex-1 p-2">
                  {selectedClass.students && selectedClass.students.length > 0 ? (
                    <div className="space-y-1">
                      {selectedClass.students.map((studentId: string, i: number) => {
                        const student = studentProfiles[studentId];
                        return (
                          <div key={studentId} className="flex items-center justify-between p-4 rounded-xl hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-4">
                              {student?.photoURL ? (
                                <div className="relative">
                                  <img 
                                    src={student.photoURL} 
                                    className="w-10 h-10 rounded-xl object-cover border border-violet-500/20 shadow-sm"
                                    alt=""
                                    referrerPolicy="no-referrer"
                                  />
                                  <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-500 border-2 border-[#111827] rounded-full"></div>
                                </div>
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-sm font-bold text-violet-300">
                                  {student?.displayName?.charAt(0) || i + 1}
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-white">
                                  {student?.displayName || `Student ${studentId.substring(0, 6).toUpperCase()}`}
                                </p>
                                <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest mt-0.5">
                                  {student?.branch || 'Enrolled Student'}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="hidden sm:flex flex-col items-end mr-4">
                                <p className="text-[10px] text-white/30 font-bold uppercase">Membership</p>
                                <p className="text-[10px] text-emerald-400 font-bold">ACTIVE</p>
                              </div>
                              <button className="p-2 text-white/30 hover:text-white transition-colors rounded-lg hover:bg-white/10">
                                <MoreVertical className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-20 flex flex-col items-center justify-center text-center">
                      <Users className="w-12 h-12 text-white/10 mb-4" />
                      <p className="text-white/60 font-medium">No students enrolled yet</p>
                      <p className="text-sm text-white/40 mt-1">Students can join using the class code: <span className="font-mono text-amber-300">{selectedClass.classCode}</span></p>
                    </div>
                  )}
                </div>
              </div>

              {/* Announcements (Right, 1 col) */}
              <div className="lg:col-span-1 bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-xl flex flex-col">
                <div className="p-6 border-b border-white/5 flex items-center gap-3">
                  <Bell className="w-5 h-5 text-violet-400" />
                  <h3 className="text-lg font-bold text-white">Announcements</h3>
                </div>

                <div className="p-4 space-y-3">
                  {classAnnouncements.length > 0 ? (
                    classAnnouncements.map((ann) => (
                      <div key={ann.id} className="p-4 rounded-xl border border-white/5 bg-white/5">
                        <div className="text-[10px] font-bold text-violet-400 uppercase tracking-wider mb-2">
                          {format(ann.createdAt?.toDate ? ann.createdAt.toDate() : new Date(), 'MMM dd')}
                        </div>
                        <h4 className="text-sm font-semibold text-white mb-2">{ann.title}</h4>
                        <p className="text-xs text-white/60 leading-relaxed">{ann.content}</p>
                      </div>
                    ))
                  ) : (
                    <div className="py-12 flex flex-col items-center justify-center text-center opacity-70">
                      <MessageSquare className="w-8 h-8 text-white/20 mb-3" />
                      <p className="text-sm text-white/50">No announcements yet</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </>
        ) : (
          <div className="h-full min-h-[600px] flex flex-col items-center justify-center text-center p-8 bg-white/5 backdrop-blur-xl rounded-[2rem] border border-white/10 shadow-xl">
            <div className="w-24 h-24 rounded-3xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6">
              <BookOpen className="w-10 h-10 text-amber-300" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">Welcome to your Dashboard</h2>
            <p className="text-white/50 max-w-sm mx-auto mb-8 text-sm leading-relaxed">Select an existing class from the sidebar to manage your roster, or create a new class to get started.</p>
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowCreateClass(true)}
              className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-medium shadow-lg shadow-amber-500/25 transition-colors flex items-center gap-2 text-sm"
            >
              <Plus className="w-4 h-4" /> Create New Class
            </motion.button>
          </div>
        )}
      </div>

      {/* Create Class Modal */}
      <AnimatePresence>
        {showCreateClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm relative">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-lg bg-white/5 backdrop-blur-2xl rounded-[2rem] overflow-hidden shadow-2xl border border-white/10"
            >
              <div className="p-6 md:p-8 flex justify-between items-center border-b border-white/5">
                <h2 className="text-2xl font-bold text-white">Create New Class</h2>
                <button onClick={() => setShowCreateClass(false)} className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 md:p-8 space-y-6">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Class Name</label>
                  <input 
                    type="text" 
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="e.g. Introduction to Physics"
                    className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl outline-none focus:border-amber-500 text-white transition-all placeholder:text-white/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Description</label>
                  <textarea 
                    rows={4}
                    value={newClassDesc}
                    onChange={(e) => setNewClassDesc(e.target.value)}
                    placeholder="Describe the course content and goals..."
                    className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl outline-none focus:border-amber-500 text-white transition-all placeholder:text-white/20 resize-none text-sm"
                  />
                </div>
              </div>

              <div className="p-6 md:p-8 border-t border-white/5 flex gap-4 bg-white/5">
                <button 
                  onClick={() => setShowCreateClass(false)}
                  className="flex-1 py-3 bg-transparent hover:bg-white/5 text-white font-medium rounded-xl transition-colors border border-white/10 text-sm"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleCreateClass}
                  disabled={!newClassName}
                  className="flex-1 py-3 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded-xl shadow-lg disabled:opacity-50 transition-colors text-sm"
                >
                  Create Class
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Announcement Modal */}
      <AnimatePresence>
        {showCreateAnnouncement && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-lg bg-white/5 backdrop-blur-2xl rounded-[2rem] overflow-hidden shadow-2xl border border-white/10"
            >
              <div className="p-6 md:p-8 flex justify-between items-center border-b border-white/5">
                <h2 className="text-2xl font-bold text-white">Post Announcement</h2>
                <button onClick={() => setShowCreateAnnouncement(false)} className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 md:p-8 space-y-6">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Target Class</label>
                  <select 
                    value={selectedClassId || ''}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl outline-none focus:border-amber-500 text-white transition-all appearance-none cursor-pointer text-sm"
                  >
                    <option value="" disabled className="text-black">Select a class...</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id} className="text-black">{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Title</label>
                  <input 
                    type="text" 
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g. Midterm Exam Schedule"
                    className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl outline-none focus:border-amber-500 text-white transition-all placeholder:text-white/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Message</label>
                  <textarea 
                    rows={4}
                    value={annContent}
                    onChange={(e) => setAnnContent(e.target.value)}
                    placeholder="Type your announcement here..."
                    className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl outline-none focus:border-amber-500 text-white transition-all placeholder:text-white/20 resize-none text-sm"
                  />
                </div>
              </div>

              <div className="p-6 md:p-8 border-t border-white/5 flex gap-4 bg-white/5">
                <button 
                  onClick={() => setShowCreateAnnouncement(false)}
                  className="flex-1 py-3 bg-transparent hover:bg-white/5 text-white font-medium rounded-xl transition-colors border border-white/10 text-sm"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSendAnnouncement}
                  disabled={!annTitle || !annContent || !selectedClassId}
                  className="flex-1 py-3 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded-xl shadow-lg disabled:opacity-50 transition-colors text-sm"
                >
                  Post Announcement
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
