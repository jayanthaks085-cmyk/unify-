import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, addDoc, serverTimestamp, orderBy, doc, updateDoc, getDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Class, AttendanceSession, AttendanceRecord } from '../types';
import { 
  QrCode, 
  CheckCircle, 
  Clock, 
  Users, 
  Calendar, 
  Search, 
  Plus,
  ChevronRight,
  AlertCircle,
  ArrowLeft,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format as formatDate } from 'date-fns';
import clsx from 'clsx';
import { formatFirebaseDate } from '../lib/utils';

export default function AttendancePage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [activeSession, setActiveSession] = useState<AttendanceSession | null>(null);
  const [selectedSession, setSelectedSession] = useState<AttendanceSession | null>(null);
  const [sessionRecords, setSessionRecords] = useState<AttendanceRecord[]>([]);
  const [classStudents, setClassStudents] = useState<any[]>([]);
  const [attendanceCode, setAttendanceCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (!profile) return;

    let q;
    if (profile.role === 'teacher') {
      q = query(collection(db, 'classes'), where('teacherId', '==', profile.uid));
    } else {
      q = query(collection(db, 'classes'), where('students', 'array-contains', profile.uid));
    }

    const unsubscribe = onSnapshot(q, (snap) => {
      const classesData = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Class));
      setClasses(classesData);
      
      // Update selectedClass if it exists
      if (selectedClass) {
        const updated = classesData.find(c => c.id === selectedClass.id);
        if (updated) setSelectedClass(updated);
      }
      
      setLoading(false);
    }, (err) => {
      console.error("Error fetching classes:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [profile, selectedClass?.id]);

  // Real-time listener for sessions when a class is selected
  useEffect(() => {
    if (!selectedClass) {
      setSessions([]);
      setActiveSession(null);
      return;
    }

    const q = query(
      collection(db, 'attendance_sessions'), 
      where('classId', '==', selectedClass.id),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const sessionsData = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceSession));
      setSessions(sessionsData);
      
      const active = sessionsData.find(s => s.isActive);
      setActiveSession(active || null);
      
      // Update selectedSession if it exists
      if (selectedSession) {
        const updated = sessionsData.find(s => s.id === selectedSession.id);
        if (updated) setSelectedSession(updated);
      }
    }, (err) => {
      console.error("Error fetching sessions:", err);
    });

    return () => unsubscribe();
  }, [selectedClass?.id]);

  // Fetch student details whenever selected class changes or its students list changes
  useEffect(() => {
    if (!selectedClass) {
      setClassStudents([]);
      return;
    }

    const fetchStudentDetails = async () => {
      const studentIds = selectedClass.students || [];
      const studentsData = await Promise.all(
        studentIds.map(async (uid: string) => {
          try {
            const uDoc = await getDoc(doc(db, 'users', uid));
            if (uDoc.exists()) {
              return { uid, ...uDoc.data() };
            }
            return { uid, displayName: `Student (${uid.substring(0, 4)})`, email: 'N/A' };
          } catch (err) {
            console.error(`Error fetching student ${uid}:`, err);
            return { uid, displayName: 'Error Loading', email: 'N/A' };
          }
        })
      );
      setClassStudents(studentsData);
    };

    fetchStudentDetails();
  }, [selectedClass?.id, selectedClass?.students?.join(',')]);

  // Real-time listener for current session records when session is opened
  useEffect(() => {
    if (!selectedSession) {
      setSessionRecords([]);
      return;
    }

    const q = query(
      collection(db, 'attendance_records'),
      where('sessionId', '==', selectedSession.id)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceRecord));
      setSessionRecords(records);
    }, (err) => {
      console.error("Error fetching session records:", err);
    });

    return () => unsubscribe();
  }, [selectedSession?.id]);

  const handleSelectClass = (c: Class) => {
    setSelectedClass(c);
    setSelectedSession(null);
  };

  const handleOpenSessionDetails = async (session: AttendanceSession) => {
    setSelectedSession(session);
  };

  const handleManualMark = async (studentId: string, studentName: string, currentStatus: string) => {
    if (!selectedSession || !selectedClass) return;

    try {
      if (currentStatus === 'present') {
        // Find and delete
        const record = sessionRecords.find(r => r.studentId === studentId);
        if (record) {
          await deleteDoc(doc(db, 'attendance_records', record.id));
          setSessionRecords(sessionRecords.filter(r => r.id !== record.id));
        }
      } else {
        // Add record
        const newRecord = {
          sessionId: selectedSession.id,
          classId: selectedClass.id,
          studentId,
          studentName,
          status: 'present',
          timestamp: serverTimestamp()
        };
        const docRef = await addDoc(collection(db, 'attendance_records'), newRecord);
        setSessionRecords([...sessionRecords, { id: docRef.id, ...newRecord } as any]);
      }
    } catch (err) {
      console.error("Error manual marking:", err);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    try {
      await updateDoc(doc(db, 'attendance_sessions', activeSession.id), { isActive: false });
      setActiveSession(null);
      setSessions(sessions.map(s => s.id === activeSession.id ? { ...s, isActive: false } : s));
      if (selectedSession?.id === activeSession.id) {
        setSelectedSession({ ...selectedSession, isActive: false });
      }
    } catch (err) {
      console.error("Error ending session:", err);
    }
  };

  const handleStartSession = async () => {
    if (!selectedClass || !profile) return;
    
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const newSession = {
      classId: selectedClass.id,
      date: serverTimestamp(),
      code,
      isActive: true,
      createdBy: profile.uid,
      createdAt: serverTimestamp()
    };

    try {
      const docRef = await addDoc(collection(db, 'attendance_sessions'), newSession);
      const sessionWithId = { id: docRef.id, ...newSession } as any;
      setActiveSession(sessionWithId);
      setSessions([sessionWithId, ...sessions]);
    } catch (err) {
      console.error("Error starting session:", err);
    }
  };

  const handleMarkAttendance = async () => {
    if (!profile || !attendanceCode || !selectedClass) return;
    
    setError('');
    setSuccess('');
    setIsJoining(true); // Reuse loading state for submit button

    try {
      const code = attendanceCode.trim().toUpperCase();
      
      // Find active session for this class with this code
      const q = query(
        collection(db, 'attendance_sessions'), 
        where('classId', '==', selectedClass.id),
        where('isActive', '==', true),
        where('code', '==', code)
      );
      const snap = await getDocs(q);

      if (snap.empty) {
        // Cross-check if it's a class code being entered here
        if (code === selectedClass.classCode) {
          setError('This is the Class Code. Please enter the specific daily attendance code from your teacher.');
        } else {
          // Check if the code exists but for a different class
          const anySessionQ = query(collection(db, 'attendance_sessions'), where('code', '==', code), where('isActive', '==', true));
          const anySnap = await getDocs(anySessionQ);
          if (!anySnap.empty) {
            setError('This code is for a different class. Please ensure you have the correct code for this class.');
          } else {
            setError('Invalid or expired attendance code.');
          }
        }
        setIsJoining(false);
        return;
      }

      const session = snap.docs[0];
      
      // Check if already marked
      const recordQ = query(
        collection(db, 'attendance_records'),
        where('sessionId', '==', session.id),
        where('studentId', '==', profile.uid)
      );
      const recordSnap = await getDocs(recordQ);

      if (!recordSnap.empty) {
        setError('Attendance already marked for this session.');
        setIsJoining(false);
        return;
      }

      // Mark attendance
      await addDoc(collection(db, 'attendance_records'), {
        sessionId: session.id,
        classId: selectedClass.id,
        studentId: profile.uid,
        studentName: profile.displayName,
        status: 'present',
        timestamp: serverTimestamp()
      });

      setSuccess('Attendance marked successfully!');
      setAttendanceCode('');
      
      // Optional: Visual feedback stay for 2s
      setTimeout(() => setSuccess(''), 2000);

    } catch (err) {
      console.error("Error marking attendance:", err);
      setError('Failed to mark attendance. Please try again.');
    } finally {
      setIsJoining(false);
    }
  };

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !joinCode) return;
    
    setIsJoining(true);
    setError('');

    try {
      const q = query(collection(db, 'classes'), where('classCode', '==', joinCode.trim().toUpperCase()));
      const snap = await getDocs(q);

      console.log('Class query executed for code:', joinCode.trim().toUpperCase(), 'Results found:', snap.size);

      if (snap.empty) {
        // Cross-check if it's a session code
        const sessionQ = query(collection(db, 'attendance_sessions'), where('code', '==', joinCode.trim().toUpperCase()), where('isActive', '==', true));
        const sessionSnap = await getDocs(sessionQ);
        
        if (!sessionSnap.empty) {
          setError('This is an attendance code. You must join the class first using the Class Code provided by your teacher.');
        } else {
          setError('Invalid class code. Please check with your teacher.');
        }
        return;
      }

      const classDoc = snap.docs[0];
      const classData = classDoc.data() as Class;

      if (classData.students.includes(profile.uid)) {
        setError('You are already enrolled in this class.');
        return;
      }

      await updateDoc(doc(db, 'classes', classDoc.id), {
        students: [...classData.students, profile.uid]
      });

      setSuccess('Successfully joined the class!');
      setTimeout(() => {
        setShowJoinModal(false);
        setJoinCode('');
        setSuccess('');
      }, 1500);
    } catch (err) {
      console.error("Error joining class:", err);
      setError('Failed to join class.');
    } finally {
      setIsJoining(false);
    }
  };

  const formatDate = (date: any) => formatFirebaseDate(date, 'N/A');

  if (loading) return <div className="flex items-center justify-center h-screen bg-bg-light dark:bg-[#020617] text-emerald-500 font-bold">Loading Attendance...</div>;

  return (
    <div className="max-w-screen-2xl mx-auto space-y-16 pb-32 px-6 sm:px-12 lg:px-20 overflow-hidden relative">
      {/* Decorative Background Intel */}
      <div className="absolute top-20 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none"></div>
      
      {/* Header Evolution */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
        <div className="space-y-4">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 px-3 py-1 bg-indigo-500/5 dark:bg-white/5 rounded-lg border border-indigo-500/10 dark:border-white/10 w-fit shadow-sm"
          >
            <Clock className="w-3 h-3 text-emerald-500" />
            <span className="text-[10px] font-black uppercase tracking-widest opacity-60">Temporal Tracking Active</span>
          </motion.div>
          <h1 className="text-4xl sm:text-6xl md:text-8xl font-display font-bold text-slate-900 dark:text-white tracking-tighter leading-none break-words">
            Attendance <br />
            <span className="opacity-30">Archive</span>
          </h1>
          <p className="text-slate-500 text-lg font-medium max-w-lg">
            {profile?.role === 'teacher' 
              ? 'Orchestrating educational presence through synchronized biometric verification.' 
              : 'Validating your temporal presence within the multidisciplinary network.'}
          </p>
        </div>

        <div className="flex items-center gap-6">
          {selectedClass && (
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setSelectedClass(null)}
              className="flex items-center gap-4 px-8 py-4 bg-slate-900/50 dark:bg-slate-900 text-slate-400 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-sm border border-white/5"
            >
              <ArrowLeft className="w-4 h-4" /> Reset Stream
            </motion.button>
          )}
          {!selectedClass && profile?.role === 'student' && (
            <motion.button 
              whileHover={{ scale: 1.05, y: -4 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowJoinModal(true)}
              className="flex items-center gap-4 px-10 py-5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-[2rem] font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl"
            >
              <Plus className="w-4 h-4" /> Expand Grid
            </motion.button>
          )}
        </div>
      </div>

      {!selectedClass ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-10">
          {classes.map((c, index) => (
            <motion.div 
              key={c.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -10 }}
              onClick={() => handleSelectClass(c)}
              className="bg-slate-900/40 dark:bg-slate-900 p-6 sm:p-10 rounded-[2rem] sm:rounded-[3.5rem] border border-white/5 shadow-2xl hover:shadow-indigo-500/20 hover:border-indigo-500/30 cursor-pointer group transition-all duration-700 relative overflow-hidden backdrop-blur-xl"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-150"></div>
              
              <div className="w-16 h-16 bg-white/5 dark:bg-white/5 rounded-3xl flex items-center justify-center mb-8 border border-white/5 group-hover:bg-indigo-500 group-hover:text-white transition-all duration-500">
                <Users className="w-7 h-7" />
              </div>

              <h3 className="text-3xl font-display font-bold text-slate-900 dark:text-white mb-3 group-hover:text-indigo-500 transition-colors">
                {c.name}
              </h3>
              <p className="text-slate-500 text-sm font-medium line-clamp-2 leading-relaxed mb-10 opacity-70">
                {c.description}
              </p>

              <div className="flex items-center justify-between pt-8 border-t border-white/5">
                <div className="space-y-1">
                  <p className="text-micro opacity-40 uppercase tracking-tighter">Cohort Size</p>
                  <p className="text-lg font-black text-slate-900 dark:text-white font-display">
                    {c.students?.length || 0} <span className="text-[10px] opacity-30 tracking-widest uppercase ml-1">Nodes</span>
                  </p>
                </div>
                <div className="p-4 bg-white/5 dark:bg-white/5 rounded-2xl group-hover:bg-indigo-500 group-hover:text-white transition-all transform group-hover:rotate-12 border border-white/5">
                  <ChevronRight className="w-6 h-6" />
                </div>
              </div>
            </motion.div>
          ))}
          {classes.length === 0 && (
            <div className="col-span-full text-center py-40 bg-white/40 dark:bg-slate-900/40 backdrop-blur-3xl rounded-[4rem] border border-slate-100 dark:border-slate-800 shadow-sm">
              <div className="w-32 h-32 bg-slate-50 dark:bg-slate-800 rounded-[3rem] flex items-center justify-center mx-auto mb-10">
                <Calendar className="w-12 h-12 text-slate-200 dark:text-slate-700" />
              </div>
              <h3 className="text-4xl font-display font-bold text-slate-900 dark:text-white mb-4">No Connections Found</h3>
              <p className="text-slate-500 max-w-md mx-auto mb-12 text-lg font-medium">
                {profile?.role === 'teacher' 
                  ? "You haven't initialized any educational streams. Establish your first class node via the control panel." 
                  : "You are currently disconnected from active educational nodes. Internalize a class code to synchronize."}
              </p>
              {profile?.role === 'student' && (
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setShowJoinModal(true)}
                  className="px-14 py-6 bg-emerald-500 text-white rounded-[2.5rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-emerald-500/30"
                >
                  Initiate Stream Discovery
                </motion.button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          {/* Internal Node Control */}
          <div className="lg:col-span-8 space-y-12">
            <div className="bg-slate-900/50 dark:bg-slate-900/80 p-6 sm:p-12 rounded-[2rem] sm:rounded-[4rem] border border-white/5 shadow-2xl relative overflow-hidden group backdrop-blur-xl">
              <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/5 rounded-full -mr-40 -mt-40 blur-[100px] pointer-events-none transition-transform group-hover:scale-150"></div>
              
              <div className="relative z-10 space-y-10">
                <div>
                  <h2 className="text-3xl md:text-4xl font-display font-bold text-slate-900 dark:text-white tracking-tight mb-2 break-words">{selectedClass.name}</h2>
                  <p className="text-slate-500 text-base md:text-lg font-medium leading-relaxed break-words">{selectedClass.description}</p>
                </div>

                {profile?.role === 'teacher' ? (
                  <div className="space-y-10">
                    {activeSession ? (
                      <div className="bg-indigo-500/5 dark:bg-white/5 p-6 sm:p-12 rounded-[2.5rem] sm:rounded-[4rem] border border-indigo-500/10 dark:border-white/10 text-center shadow-inner relative overflow-hidden max-w-full mx-auto">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-transparent to-transparent pointer-events-none"></div>
                        <p className="text-[10px] font-black uppercase opacity-40 mb-8 tracking-[0.4em] relative z-10">Active Sync Code</p>
                        <div className="text-4xl sm:text-6xl lg:text-7xl font-display font-black text-slate-900 dark:text-white tracking-[0.1em] sm:tracking-[0.2em] mb-10 leading-none relative z-10 break-all px-4">
                          {activeSession.code}
                        </div>
                        <p className="text-slate-400 text-[10px] sm:text-xs font-bold mb-14 max-w-sm mx-auto uppercase tracking-widest px-8 leading-relaxed relative z-10 opacity-60">Transmit this identifier to participants within temporal range.</p>
                        <motion.button 
                          whileHover={{ scale: 1.05, y: -4 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleEndSession}
                          className="px-12 py-6 bg-rose-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] shadow-xl shadow-rose-500/20 relative z-10 hover:bg-rose-600 transition-colors"
                        >
                          Terminate Stream
                        </motion.button>
                      </div>
                    ) : (
                      <div className="text-center py-12 bg-emerald-500/5 rounded-[3.5rem] border border-dashed border-emerald-500/20">
                        <motion.button 
                          whileHover={{ scale: 1.05 }}
                          onClick={handleStartSession}
                          className="px-14 py-6 bg-emerald-500 text-white rounded-[2.5rem] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-emerald-500/30"
                        >
                          Establish New Session
                        </motion.button>
                        <p className="text-micro font-black opacity-30 mt-8 uppercase tracking-[0.4em]">Generate temporal verification node</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6 sm:space-y-12">
                    <div className="bg-indigo-500/5 dark:bg-white/5 p-6 sm:p-12 rounded-[2.5rem] sm:rounded-[3.5rem] border border-indigo-500/10 dark:border-white/10 shadow-inner">
                      <h3 className="text-[10px] sm:text-xs font-black opacity-40 mb-6 sm:mb-10 uppercase tracking-[0.2em] sm:tracking-[0.4em] text-center">Biometric Verification Sequence</h3>
                      <div className="flex flex-col xl:flex-row gap-4 sm:gap-6">
                        <input 
                          type="text" 
                          value={attendanceCode}
                          onChange={(e) => setAttendanceCode(e.target.value.toUpperCase())}
                          placeholder="Node ID"
                          maxLength={6}
                          className="flex-1 w-full min-w-0 px-6 sm:px-10 py-4 sm:py-6 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-2xl sm:rounded-3xl text-xl sm:text-3xl font-display font-bold tracking-[0.1em] sm:tracking-[0.3em] text-center outline-none focus:ring-4 focus:ring-indigo-500/10 placeholder:text-slate-300 dark:placeholder:text-slate-700 text-slate-900 dark:text-white transition-all shadow-inner"
                        />
                        <motion.button 
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleMarkAttendance}
                          disabled={isJoining}
                          className="px-8 sm:px-12 py-4 sm:py-6 bg-indigo-500 text-white rounded-2xl sm:rounded-3xl font-black text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.3em] shadow-2xl shadow-indigo-500/30 disabled:opacity-50 w-full xl:w-auto"
                        >
                          {isJoining ? 'Verifying...' : 'Validate'}
                        </motion.button>
                      </div>
                      <AnimatePresence>
                        {error && (
                          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-8 flex justify-center">
                            <div className="px-6 py-3 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                              <AlertCircle className="w-5 h-5" /> {error}
                            </div>
                          </motion.div>
                        )}
                        {success && (
                          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-8 flex justify-center">
                            <div className="px-6 py-3 bg-emerald-500/10 text-emerald-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                              <CheckCircle className="w-5 h-5" /> {success}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Historical Chronology */}
            <div className="space-y-10">
              <div className="flex items-center justify-between px-4">
                <h3 className="text-micro font-black uppercase opacity-40 tracking-[0.3em]">Temporal Logs</h3>
                <div className="w-32 h-1 bg-slate-100 dark:bg-slate-800 rounded-full"></div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-[2.5rem] border border-slate-100 dark:border-white/5 overflow-hidden shadow-2xl backdrop-blur-xl">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-100/50 dark:bg-white/5">
                        <th className="px-10 py-6 text-left text-micro font-black opacity-30 uppercase tracking-[0.3em]">Temporal Stamp</th>
                        <th className="px-10 py-6 text-left text-micro font-black opacity-30 uppercase tracking-[0.3em]">Node ID</th>
                        <th className="px-10 py-6 text-left text-micro font-black opacity-30 uppercase tracking-[0.3em]">State</th>
                        <th className="px-10 py-6 text-right text-micro font-black opacity-30 uppercase tracking-[0.3em]">Metrics</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-white/5">
                      {sessions.map(s => (
                        <tr key={s.id} className="group hover:bg-slate-50/50 dark:hover:bg-white/5 transition-all duration-300">
                          <td className="px-10 py-8">
                            <p className="text-base font-bold text-slate-900 dark:text-white">
                              {formatDate(s.date)}
                            </p>
                          </td>
                          <td className="px-10 py-8">
                            <span className="font-mono text-indigo-500 dark:text-emerald-400 font-black tracking-widest text-lg px-4 py-2 bg-indigo-500/5 dark:bg-emerald-500/5 rounded-xl border border-indigo-500/10 dark:border-emerald-500/10">
                              {s.code}
                            </span>
                          </td>
                          <td className="px-10 py-8">
                            <div className="flex items-center gap-3">
                              <div className={clsx("w-2.5 h-2.5 rounded-full ring-4", s.isActive ? "bg-emerald-500 ring-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.5)]": "bg-slate-300 ring-slate-300/10")}></div>
                              <span className={clsx("text-micro font-black uppercase tracking-widest", s.isActive ? "text-emerald-500": "text-slate-400")}>
                                {s.isActive ? 'Open' : 'Archive'}
                              </span>
                            </div>
                          </td>
                          <td className="px-10 py-8 text-right">
                            <motion.button 
                              whileHover={{ scale: 1.1, x: 5 }}
                              onClick={() => handleOpenSessionDetails(s)}
                              className="p-4 bg-slate-50 dark:bg-white/5 text-slate-400 rounded-2xl hover:bg-slate-900 dark:hover:bg-white hover:text-white dark:hover:text-slate-900 transition-all border border-transparent dark:border-white/5"
                            >
                              <ChevronRight className="w-5 h-5" />
                            </motion.button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Performance Intelligence Sidebar */}
          <div className="lg:col-span-4 space-y-12">
            <div className="bg-slate-900 dark:bg-slate-950 text-white p-12 rounded-[3.5rem] shadow-2xl space-y-12 relative overflow-hidden border border-white/5">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full -mr-32 -mt-32 blur-[60px] pointer-events-none"></div>
              <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-indigo-500"></div>
              <h3 className="text-micro font-black uppercase tracking-[0.4em] opacity-40">System Metrics</h3>
              
              <div className="space-y-12 relative z-10">
                <div className="flex items-center justify-between p-6 bg-white/5 rounded-3xl border border-white/5">
                  <div className="space-y-1">
                    <p className="text-micro font-black opacity-30 tracking-widest uppercase">Connectivity</p>
                    <p className="text-4xl font-display font-black">{selectedClass.students?.length || 0}</p>
                  </div>
                  <Users className="w-8 h-8 opacity-20" />
                </div>

                <div className="flex items-center justify-between p-6 bg-white/5 rounded-3xl border border-white/5">
                  <div className="space-y-1">
                    <p className="text-micro font-black opacity-30 tracking-widest uppercase">Total Streams</p>
                    <p className="text-4xl font-display font-black">{sessions.length}</p>
                  </div>
                  <CheckCircle className="w-8 h-8 opacity-20" />
                </div>

                <div className="space-y-4 pt-8 border-t border-white/10 dark:border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-micro font-black opacity-30 tracking-widest uppercase">Convergence Efficiency</span>
                    <span className="text-2xl font-display font-black text-emerald-500">85%</span>
                  </div>
                  <div className="w-full h-3 bg-white/10 dark:bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: '85%' }}
                      transition={{ duration: 1.5, ease: 'easeOut' }}
                      className="h-full bg-emerald-500 rounded-full shadow-[0_0_20px_rgba(16,185,129,0.5)]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/50 dark:bg-slate-900 p-12 rounded-[4rem] border border-white/5 shadow-2xl backdrop-blur-3xl space-y-8">
              <h3 className="text-micro font-black uppercase opacity-40 tracking-[0.3em]">Transmission Hub</h3>
              <p className="text-xl font-medium text-slate-200 italic opacity-60 leading-relaxed">Synchronize project updates and structural announcements across the network.</p>
              <div className="flex gap-4">
                <button className="flex-1 py-6 bg-white/5 dark:bg-white/5 text-white rounded-[2rem] font-black text-[10px] uppercase tracking-[0.2em] hover:bg-white hover:text-slate-900 transition-all border border-white/10">
                  Broadcast
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Synchronized Modals */}
      <AnimatePresence>
        {selectedSession && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-2xl">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 40 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 40 }}
              className="bg-slate-900 dark:bg-slate-950 w-full max-w-2xl max-h-[85vh] rounded-[2.5rem] sm:rounded-[4rem] overflow-hidden shadow-2xl border border-white/5 flex flex-col"
            >
              <div className="p-8 sm:p-14 border-b border-white/5 flex justify-between items-start bg-slate-900/50">
                <div className="space-y-3">
                  <h2 className="text-4xl font-display font-black text-white uppercase tracking-tighter">Cohort Insights</h2>
                  <div className="flex items-center gap-4">
                    <span className="px-6 py-2 bg-white/5 rounded-full text-micro font-black opacity-40 uppercase tracking-widest border border-white/5">{formatDate(selectedSession.date)}</span>
                    <span className="font-mono text-indigo-400 font-black tracking-widest text-lg px-4 py-2 bg-indigo-500/10 rounded-xl border border-indigo-500/10">{selectedSession.code}</span>
                  </div>
                </div>
                <button onClick={() => setSelectedSession(null)} className="p-5 bg-white/5 rounded-3xl hover:bg-rose-500 hover:text-white transition-all border border-white/5">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 sm:p-14 space-y-6 bg-slate-950/50">
                {classStudents.sort((a,b) => a.displayName.localeCompare(b.displayName)).map((student, i) => {
                  const record = sessionRecords.find(r => r.studentId === student.uid);
                  const isPresent = !!record;
                  
                  return (
                    <motion.div 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      key={student.uid} 
                      className="group flex items-center justify-between p-7 bg-white/5 dark:bg-slate-900 rounded-3xl border border-white/5 hover:border-indigo-500/20 shadow-sm transition-all duration-300"
                    >
                      <div className="flex items-center gap-6">
                        <div className="relative">
                          <img 
                            src={student.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.displayName)}`} 
                            alt="" 
                            className="w-16 h-16 rounded-[1.5rem] border-2 border-white/10 object-cover group-hover:rotate-6 transition-transform"
                          />
                          {isPresent && <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-slate-900 shadow-lg"></div>}
                        </div>
                        <div className="space-y-1">
                          <p className="text-xl font-bold text-white tracking-tight">{student.displayName}</p>
                          <p className="text-micro font-black opacity-30 uppercase tracking-widest">{student.email || 'Encrypted Channel'}</p>
                          {isPresent && (
                            <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest mt-2 flex items-center gap-2">
                              <div className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse"></div>
                              Synchronized {record?.timestamp ? formatFirebaseDate(record.timestamp, 'HH:mm') : 'N/A'}
                            </p>
                          )}
                        </div>
                      </div>

                      {profile?.role === 'teacher' ? (
                        <motion.button 
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleManualMark(student.uid, student.displayName, isPresent ? 'present' : 'absent')}
                          className={clsx(
                            "px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all border",
                            isPresent 
                              ? "bg-emerald-500 border-emerald-500 text-white shadow-xl shadow-emerald-500/20" 
                              : "bg-white/5 border-white/10 text-slate-400 hover:bg-emerald-500/10 hover:text-emerald-500 hover:border-emerald-500/20"
                          )}
                        >
                          {isPresent ? 'Verified' : 'Manual Sync'}
                        </motion.button>
                      ) : (
                        <div className={clsx(
                          "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border",
                          isPresent ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-white/5 border-white/5 text-slate-500"
                        )}>
                          {isPresent ? 'Active' : 'Missing'}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
                {classStudents.length === 0 && (
                  <p className="text-center py-20 text-slate-400 italic text-lg font-medium opacity-40">No participants identified in this node.</p>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {showJoinModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-2xl">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 30 }}
              className="bg-slate-900 border border-white/5 w-full max-w-md rounded-[2.5rem] sm:rounded-[4rem] overflow-hidden shadow-2xl"
            >
              <div className="p-10 sm:p-14 border-b border-white/5 flex justify-between items-center bg-slate-950/50">
                <h2 className="text-3xl font-display font-black text-white uppercase tracking-tighter">Join Segment</h2>
                <button onClick={() => setShowJoinModal(false)} className="p-5 bg-white/5 rounded-2xl hover:bg-rose-500 hover:text-white transition-all border border-white/5">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <form onSubmit={handleJoinClass} className="p-10 sm:p-14 space-y-10 bg-slate-900/50">
                <div className="space-y-6 text-center">
                  <label className="text-[10px] sm:text-xs font-black text-slate-500 uppercase tracking-[0.3em] opacity-40">Access Code</label>
                  <input 
                    type="text" 
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="SEG-XXX"
                    className="w-full min-w-0 px-8 py-6 bg-slate-950 border border-white/5 focus:border-indigo-500 rounded-3xl outline-none transition-all text-center text-3xl sm:text-4xl font-display font-bold tracking-[0.3em] text-white shadow-inner placeholder:text-slate-800"
                    maxLength={6}
                  />
                  <p className="text-[10px] font-black opacity-30 uppercase tracking-[0.2em] px-4">Class codes are persistent across temporal boundaries.</p>
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-center">
                      <div className="px-6 py-3 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 border border-rose-500/20">
                         <AlertCircle className="w-5 h-5" /> {error}
                      </div>
                    </motion.div>
                  )}
                  {success && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-center">
                      <div className="px-6 py-3 bg-emerald-500/10 text-emerald-500 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 border border-emerald-500/20">
                         <CheckCircle className="w-5 h-5" /> {success}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex gap-4">
                  <motion.button 
                    whileHover={{ scale: 1.02 }}
                    type="button"
                    onClick={() => setShowJoinModal(false)}
                    className="flex-1 py-6 bg-white/5 text-slate-500 font-black text-[10px] tracking-[0.3em] uppercase rounded-[2rem] border border-white/5"
                  >
                    Abort
                  </motion.button>
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    type="submit"
                    disabled={isJoining || !joinCode}
                    className="flex-1 py-6 bg-indigo-500 text-white font-black text-[10px] tracking-[0.3em] uppercase rounded-[2rem] shadow-2xl shadow-indigo-500/20 disabled:opacity-50"
                  >
                    {isJoining ? 'Processing...' : 'Verify'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
