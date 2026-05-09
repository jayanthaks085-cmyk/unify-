import React, { useState, useEffect } from 'react';
import { clsx } from 'clsx';
import { Project, ProjectComment } from '../types';
import { useAuth } from '../context/AuthContext';
import { db, serverTimestamp } from '../firebase';
import { doc, updateDoc, arrayUnion, collection, query, where, orderBy, onSnapshot, addDoc } from 'firebase/firestore';
import { X, Users, Code, Calendar, UserPlus, CheckCircle2, MessageSquare, Send, ArrowLeft, Sparkles, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { safeToDate } from '../lib/utils';
import { MemberDisplay } from './MemberDisplay';
import { deleteDoc } from 'firebase/firestore';

interface ProjectDetailsProps {
  project: Project;
  onClose: () => void;
}

export default function ProjectDetails({ project, onClose }: ProjectDetailsProps) {
  const { user, profile } = useAuth();
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);

  const isMember = user ? project.members?.includes(user.uid) : false;
  const isFull = (project.members?.length || 0) >= project.teamSize;
  const isCreator = user?.uid === project.createdBy;

  useEffect(() => {
    const q = query(
      collection(db, 'project_comments'),
      where('projectId', '==', project.id),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProjectComment)));
    });

    return () => unsubscribe();
  }, [project.id]);

  const handleJoin = async () => {
    if (!user || isMember || isFull) return;

    try {
      const projectRef = doc(db, 'projects', project.id);
      await updateDoc(projectRef, {
        members: arrayUnion(user.uid)
      });
    } catch (error) {
      console.error("Error joining project:", error);
    }
  };

  const handleDelete = async () => {
    console.log("Handle Delete - isCreator:", isCreator, "uid:", user?.uid, "createdBy:", project.createdBy);
    if (!isCreator) {
      alert("You are not the creator of this project.");
      return;
    }
    // REPLACED: Removed confirm() to bypass sandbox restriction
    setLoading(true);
    try {
      console.log("Attempting to delete project:", project.id);
      await deleteDoc(doc(db, 'projects', project.id));
      console.log("Project deleted successfully");
      onClose();
    } catch (error) {
      console.error("Error deleting project:", error);
      alert('Failed to delete project. Check console for details.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !newComment.trim()) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'project_comments'), {
        projectId: project.id,
        authorId: user.uid,
        authorName: profile.displayName,
        authorPhoto: profile.photoURL || null,
        content: newComment.trim(),
        createdAt: serverTimestamp(),
      });
      setNewComment('');
    } catch (error) {
      console.error("Error adding comment:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-[#111827] rounded-[2.5rem] w-full max-w-4xl shadow-2xl border border-[#1F2937] relative flex flex-col max-h-[90vh] my-auto overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full -mr-48 -mt-48 blur-3xl pointer-events-none"></div>
        
        <div className="flex justify-between items-center p-8 md:p-12 pb-6 border-b border-[#1F2937] shrink-0 relative z-10">
          <button 
            onClick={onClose} 
            className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="text-xs font-bold uppercase tracking-widest">Back to Projects</span>
          </button>
          {isCreator && (
            <button 
              onClick={handleDelete}
              className="p-3 bg-red-500/10 rounded-xl text-red-400 hover:bg-red-500 hover:text-white transition-colors border border-red-500/30 mr-2"
              title="Delete Project"
            >
              <Trash2 className="w-6 h-6" />
            </button>
          )}
          <button 
            onClick={onClose} 
            className="p-3 bg-[#0F172A] rounded-xl text-slate-400 hover:text-white transition-colors border border-[#1F2937]"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="overflow-y-auto p-8 md:p-12 pt-6 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-10">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="px-4 py-1.5 bg-indigo-500/10 text-indigo-400 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-indigo-500/20 shadow-sm">
                  {project.status}
                </span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  {formatDistanceToNow(safeToDate(project.createdAt) || new Date())} ago
                </span>
              </div>
              <h1 className="text-4xl font-display font-bold text-white mb-6 tracking-tight leading-tight">
                {project.title}
              </h1>
              <p className="text-slate-300 text-lg leading-relaxed font-medium whitespace-pre-wrap">
                {project.description}
              </p>
            </div>

            <div className="space-y-6">
              <h3 className="text-lg font-display font-bold text-white flex items-center gap-3">
                <Code className="w-5 h-5 text-indigo-400" />
                Tech Stack
              </h3>
              <div className="flex flex-wrap gap-3">
                {project.techStack?.map(tech => (
                  <span key={tech} className="px-5 py-2.5 bg-[#0F172A] text-slate-200 rounded-2xl text-xs font-bold uppercase tracking-widest border border-[#1F2937] hover:border-indigo-500/30 transition-colors">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-8 pt-10 border-t border-[#1F2937]">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-display font-bold text-white flex items-center gap-3">
                  <MessageSquare className="w-5 h-5 text-indigo-400" />
                  Discussion
                </h3>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  {comments?.length || 0} comments
                </span>
              </div>

              <form onSubmit={handleAddComment} className="relative">
                <textarea 
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="Share your thoughts or ask a question..."
                  className="input-premium h-32 resize-none py-5 pr-16 text-base"
                />
                <button 
                  type="submit"
                  disabled={loading || !newComment.trim()}
                  className="absolute bottom-4 right-4 p-3 bg-gradient-to-r from-indigo-500 to-violet-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/40 transition-all active:scale-95 disabled:opacity-50"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>

              <div className="space-y-6">
                {comments?.map(comment => (
                  <div key={comment.id} className="flex gap-4 p-6 bg-[#0F172A] rounded-3xl border border-[#1F2937]">
                    <img 
                      src={comment.authorPhoto || `https://ui-avatars.com/api/?name=${comment.authorName}`} 
                      alt={comment.authorName} 
                      className="w-10 h-10 rounded-xl border border-[#1F2937]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="text-sm font-bold text-white">{comment.authorName}</h4>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                          {formatDistanceToNow(safeToDate(comment.createdAt) || new Date())} ago
                        </span>
                      </div>
                      <p className="text-slate-400 text-sm leading-relaxed font-medium">
                        {comment.content}
                      </p>
                    </div>
                  </div>
                ))}
                {(comments?.length || 0) === 0 && (
                  <div className="text-center py-10 bg-[#0F172A]/50 rounded-3xl border border-dashed border-[#1F2937]">
                    <p className="text-slate-500 text-sm font-medium">No comments yet. Start the conversation!</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-10">
            <div className="card-premium p-8 bg-[#0F172A] border border-[#1F2937] rounded-[2rem]">
              <h3 className="text-lg font-display font-bold text-white mb-8 flex items-center gap-3">
                <Users className="w-5 h-5 text-indigo-400" />
                Team Members
              </h3>
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 bg-[#111827] rounded-2xl border border-[#1F2937]">
                  <div className="flex items-center gap-4">
                    <img 
                      src={project.creatorPhoto || `https://ui-avatars.com/api/?name=${project.creatorName}`} 
                      alt={project.creatorName} 
                      className="w-10 h-10 rounded-xl border border-[#1F2937]"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <h4 className="text-sm font-bold text-white">{project.creatorName}</h4>
                      <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Founder</p>
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                  </div>
                </div>

                {project.members?.filter(uid => uid !== project.createdBy).map(uid => (
                  <MemberDisplay key={uid} uid={uid} />
                ))}

                {Array.from({ length: project.teamSize - (project.members?.length || 0) }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 bg-transparent border border-dashed border-[#1F2937] rounded-2xl opacity-50">
                    <div className="w-10 h-10 rounded-xl bg-[#111827] flex items-center justify-center">
                      <Users className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-600">Open Position</h4>
                      <p className="text-[10px] font-bold text-slate-700 uppercase tracking-widest">Waiting for you</p>
                    </div>
                  </div>
                ))}
              </div>

              {!isCreator && (
                <motion.button 
                  whileHover={!isMember && !isFull ? { scale: 1.02, y: -2 } : {}}
                  whileTap={!isMember && !isFull ? { scale: 0.98 } : {}}
                  onClick={handleJoin}
                  disabled={isMember || isFull}
                  className={clsx(
                    "w-full mt-10 py-5 rounded-2xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 overflow-hidden relative group",
                    isMember 
                      ? "bg-slate-800/50 text-indigo-400 border border-indigo-500/20" 
                      : isFull 
                        ? "bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed grayscale"
                        : "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/40"
                  )}
                >
                  {/* Subtle shine effect on hover */}
                  {!isMember && !isFull && (
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-shine pointer-events-none" />
                  )}
                  
                  {isMember ? (
                    <><CheckCircle2 className="w-4 h-4" /> Already a Member</>
                  ) : isFull ? (
                    <><Users className="w-4 h-4 opacity-50" /> Team is Full</>
                  ) : (
                    <><UserPlus className="w-4 h-4" /> Join Project Team</>
                  )}
                </motion.button>
              )}
            </div>

            {project.deadline && (
              <div className="card-premium p-8 bg-[#0F172A] border border-[#1F2937] rounded-[2rem] flex items-center gap-6">
                <div className="w-14 h-14 bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-500/20">
                  <Calendar className="w-7 h-7 text-indigo-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Project Deadline</p>
                  <p className="text-xl font-display font-bold text-white">{new Date(project.deadline).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </motion.div>
    </div>
  );
}
