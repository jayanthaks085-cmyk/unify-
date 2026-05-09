import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { doc, getDocs, onSnapshot, collection, query, orderBy, addDoc, serverTimestamp, updateDoc, arrayUnion, arrayRemove, increment, getDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { supabase } from '../supabase';
import { Community, CommunityPost, UserProfile } from '../types';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Users, Lock, Globe, Send, Image as ImageIcon, MessageSquare, Trash2, Shield, MoreVertical, X, Calendar, User, Layout, Hash, Loader2, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CommunityChatModal from '../components/CommunityChatModal';
import { formatFirebaseDate, safeToDate } from '../lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { clsx } from 'clsx';
import { DashboardCard, DashButton } from '../components/DashboardTheme';

export default function CommunityDetails() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPostContent, setNewPostContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    if (!id || !user) return;

    const fetchData = async () => {
      try {
        const communityRef = doc(db, 'communities', id);
        const docSnap = await getDoc(communityRef);
        
        if (docSnap.exists()) {
          const data = { id: docSnap.id, ...docSnap.data() } as Community;
          setCommunity(data);
          
          setIsMember(data.members?.includes(user.uid) || false);

          // Fetch members data
          const memberIds = data.members || [];
          if (memberIds.length > 0) {
            const memberData: UserProfile[] = [];
            for (const uid of memberIds.slice(0, 5)) {
              const userSnap = await getDoc(doc(db, 'users', uid));
              if (userSnap.exists()) {
                memberData.push({ uid: userSnap.id, ...userSnap.data() } as UserProfile);
              }
            }
            setMembers(memberData);
          }
        } else {
          navigate('/communities');
        }

        const postsRef = collection(db, 'communities', id, 'posts');
        const q = query(postsRef, orderBy('createdAt', 'desc'));
        const snapshot = await getDocs(q);
        const postsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as (CommunityPost & { imageUrl?: string })[];
        setPosts(postsData);
      } catch (error) {
        console.error("Error fetching community data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, navigate, user]);

  const handleDeleteCommunity = async () => {
    if (!community || community.createdBy !== user?.uid) {
      showToast("Unauthorized request", "error");
      return;
    }
    try {
      await deleteDoc(doc(db, 'communities', community.id));
      navigate('/communities');
    } catch (error) {
      console.error('Error deleting community:', error);
      showToast('Failed to delete community', 'error');
    }
  };

  const isMember = user ? community?.members?.includes(user.uid) : false;

  const handleJoinLeave = async () => {
    if (!user || !community) return;

    setJoinLoading(true);
    try {
      const communityRef = doc(db, 'communities', community.id);
      if (isMember) {
        await updateDoc(communityRef, {
          members: arrayRemove(user.uid),
          memberCount: increment(-1)
        });
        showToast("Left community");
      } else {
        await updateDoc(communityRef, {
          members: arrayUnion(user.uid),
          memberCount: increment(1)
        });
        showToast("Joined community!");
      }
    } catch (error) {
      console.error('Error joining/leaving community:', error);
      showToast('Action failed', 'error');
    } finally {
      setJoinLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        showToast("File too large (max 5MB)", "error");
        return;
      }
      setSelectedFile(file);
    }
  };

  const resilientUpload = async (file: File): Promise<string> => {
    const fileName = `${Date.now()}_${file.name}`;
    
    // Attempt Cloudinary for simplicity and reliability
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "unify_upload");

    try {
      const res = await fetch(
        "https://api.cloudinary.com/v1_1/danovggjv/upload",
        { method: "POST", body: formData }
      );
      if (!res.ok) throw new Error("Cloudinary upload failed");
      const data = await res.json();
      return data.secure_url;
    } catch (err) {
      console.warn("Upload failed, trying local fallback...");
      return URL.createObjectURL(file);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || (!newPostContent.trim() && !selectedFile) || !community || !isMember) return;

    setSubmittingPost(true);
    try {
      let fileUrl = '';
      let isImage = false;
      if (selectedFile) {
        fileUrl = await resilientUpload(selectedFile);
        isImage = selectedFile.type.includes('image');
      }

      await addDoc(collection(db, 'communities', community.id, 'posts'), {
        communityId: community.id,
        authorId: user.uid,
        authorName: profile.displayName,
        authorPhoto: profile.photoURL || '',
        content: newPostContent.trim(),
        imageUrl: isImage ? fileUrl : null,
        fileUrl: !isImage ? fileUrl : null,
        fileType: selectedFile?.type || null,
        createdAt: serverTimestamp(),
      });
      setNewPostContent('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showToast("Post shared!");
    } catch (error) {
      console.error('Error creating post:', error);
      showToast("Failed to post", "error");
    } finally {
      setSubmittingPost(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="text-micro animate-pulse">Loading Community Data...</p>
      </div>
    );
  }

  if (!community) return null;

  return (
    <div className="max-w-[1400px] mx-auto pb-24 px-4 sm:px-6 lg:px-8">
      {/* Top Navigation */}
      <div className="flex items-center justify-between mb-12 pt-8">
        <Link 
          to="/communities" 
          className="group flex items-center gap-3 px-6 py-3 bg-white/5 hover:bg-white/10 dark:bg-white/5 dark:hover:bg-white/10 border border-white/10 rounded-2xl transition-all hover:-translate-x-1"
        >
          <ArrowLeft className="w-4 h-4 text-indigo-500 group-hover:-translate-x-1 transition-transform" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300">All Communities</span>
        </Link>
        <div className="flex items-center gap-3">
          <button className="p-3 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white transition-all">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left Column: Community Main Info */}
        <div className="lg:col-span-8 space-y-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative bg-white/5 backdrop-blur-3xl rounded-[3rem] border border-white/15 overflow-hidden shadow-2xl p-8 lg:p-12"
          >
            {/* Visual Accent */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-500/10 to-transparent blur-[100px] pointer-events-none opacity-50" />
            
            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-4 mb-8">
                <span className="badge-premium">
                  {community.category || 'General'}
                </span>
                <div className="flex items-center gap-2 px-4 py-1.5 bg-white/5 rounded-xl border border-white/5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {community.isPrivate ? <Lock className="w-3 h-3 text-amber-500" /> : <Globe className="w-3 h-3 text-indigo-500" />}
                  {community.isPrivate ? 'Private' : 'Public'}
                </div>
                <div className="flex items-center gap-2 px-4 py-1.5 bg-white/5 rounded-xl border border-white/5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  <Calendar className="w-3 h-3 text-indigo-500" />
                  Established {community.createdAt ? formatDistanceToNow(safeToDate(community.createdAt) || new Date(), { addSuffix: true }) : 'Recently'}
                </div>
              </div>

              <h1 className="text-4xl md:text-6xl font-display font-bold text-white mb-6 tracking-tight leading-tight">
                {community.name}
              </h1>
              <p className="text-lg md:text-xl text-slate-400 max-w-2xl leading-relaxed mb-10 font-medium">
                {community.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-10 border-t border-white/5">
                <DashButton 
                  onClick={handleJoinLeave}
                  disabled={joinLoading || (!isMember && community.isPrivate)}
                  variant={isMember ? "secondary" : "primary"}
                  className="px-10 h-14"
                >
                  {joinLoading ? '...' : isMember ? 'Leave Community' : 'Join Community'}
                </DashButton>

                <button 
                  onClick={() => setIsChatModalOpen(true)}
                  className="flex items-center justify-center gap-3 h-14 px-8 bg-white/5 hover:bg-white/10 dark:bg-white/5 dark:hover:bg-white/10 border border-white/10 rounded-2xl transition-all group"
                >
                  <MessageSquare className="w-5 h-5 text-indigo-500 group-hover:rotate-12 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Chat</span>
                </button>

                {community.createdBy === user?.uid && (
                  <button 
                    onClick={handleDeleteCommunity}
                    className="flex items-center justify-center w-14 h-14 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/20 rounded-2xl transition-all"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          {/* Social Feed Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between px-4">
              <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-4">
                Community Feed
                <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-slate-500 tracking-widest">{posts.length} Posts</span>
              </h2>
            </div>

            {!isMember && community.isPrivate ? (
              <div className="text-center py-24 bg-white/5 backdrop-blur-xl rounded-[3rem] border border-white/10">
                <div className="w-24 h-24 bg-white/5 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner">
                  <Lock className="w-10 h-10 text-amber-500/50" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">Private Community</h3>
                <p className="text-slate-400 max-w-sm mx-auto font-medium">This community is private. You must join to see the posts.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {isMember && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white/5 backdrop-blur-2xl rounded-[2.5rem] p-8 border border-white/15 shadow-xl relative overflow-hidden group"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500/50 opacity-0 group-focus-within:opacity-100 transition-opacity" />
                    <form onSubmit={handleCreatePost} className="space-y-6">
                      <div className="flex gap-6">
                        <img 
                          src={profile?.photoURL || `https://ui-avatars.com/api/?name=${profile?.displayName}`} 
                          className="w-14 h-14 rounded-2xl object-cover border-2 border-white/10 shadow-lg hidden sm:block" 
                          alt="Me" 
                        />
                        <div className="flex-1">
                          <textarea
                            value={newPostContent}
                            onChange={(e) => setNewPostContent(e.target.value)}
                            placeholder="Write something to the community..."
                            className="w-full bg-transparent border-none p-0 text-lg font-medium text-white placeholder:text-slate-600 focus:ring-0 resize-none min-h-[80px]"
                          />
                        </div>
                      </div>

                      {selectedFile && (
                        <div className="relative rounded-2xl overflow-hidden aspect-video max-h-64 border border-white/10 group/img shadow-2xl">
                          <img 
                            src={URL.createObjectURL(selectedFile)} 
                            className="w-full h-full object-cover" 
                            alt="Upload preview" 
                          />
                          <button 
                            type="button" 
                            onClick={() => setSelectedFile(null)}
                            className="absolute top-3 right-3 p-2 bg-black/60 text-white rounded-xl hover:bg-red-500 transition-all opacity-0 group-hover/img:opacity-100"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-6 border-t border-white/5">
                        <div className="flex items-center gap-2">
                          <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={handleFileChange} 
                            accept="image/*,.pdf,.doc,.docx" 
                            className="hidden" 
                          />
                          <button 
                            type="button" 
                            onClick={() => fileInputRef.current?.click()}
                            className={clsx(
                              "p-3 rounded-xl transition-all",
                              selectedFile ? "bg-indigo-500 text-white" : "text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10"
                            )}
                          >
                            <ImageIcon className="w-5 h-5" />
                          </button>
                        </div>
                        <button
                          type="submit"
                          disabled={(!newPostContent.trim() && !selectedFile) || submittingPost}
                          className="flex items-center gap-3 px-10 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold text-[10px] uppercase tracking-widest transition-all disabled:opacity-50 shadow-lg shadow-indigo-500/20"
                        >
                          <Send className="w-4 h-4" />
                          {submittingPost ? 'Posting...' : 'Post'}
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 gap-8">
                  {posts.length > 0 ? (
                    posts.map((post, i) => (
                      <motion.div
                        key={post.id}
                        initial={{ opacity: 0, scale: 0.98, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="bg-white/5 backdrop-blur-xl rounded-[2.5rem] p-8 border border-white/10 shadow-xl group hover:shadow-indigo-500/5 transition-all"
                      >
                        <div className="flex items-center justify-between mb-8">
                          <div className="flex items-center gap-4">
                            <img 
                              src={post.authorPhoto || `https://ui-avatars.com/api/?name=${post.authorName}`} 
                              alt="" 
                              className="w-12 h-12 rounded-2xl object-cover border border-white/10" 
                            />
                            <div>
                              <h4 className="font-bold text-white tracking-tight">{post.authorName}</h4>
                              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                {formatDistanceToNow(safeToDate(post.createdAt) || new Date(), { addSuffix: true })}
                              </p>
                            </div>
                          </div>
                          <button className="p-2 text-slate-600 hover:text-white transition-colors">
                            <MoreVertical className="w-5 h-5" />
                          </button>
                        </div>
                        <p className="text-slate-300 text-lg leading-relaxed mb-6 font-medium whitespace-pre-wrap break-words">{post.content}</p>
                        {post.imageUrl && (
                          <div className="rounded-[2rem] overflow-hidden border border-white/10 shadow-2xl mb-6">
                            <img 
                              src={post.imageUrl} 
                              alt="Post visual" 
                              className="w-full max-h-[500px] object-cover hover:scale-105 transition-transform duration-700" 
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        {post.fileUrl && !post.imageUrl && (
                           <a href={post.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-4 p-5 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-all mb-6">
                              <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center shrink-0">
                                <FileText className="w-6 h-6 text-indigo-500" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">Shared Resource</p>
                                <p className="text-[10px] font-black text-indigo-500/60 uppercase tracking-widest">View Attachment</p>
                              </div>
                           </a>
                        )}
                      </motion.div>
                    ))
                  ) : (
                    <div className="text-center py-20 bg-white/5 rounded-[3rem] border border-white/10">
                      <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Layout className="w-8 h-8 text-slate-600" />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">No posts yet</h3>
                      <p className="text-slate-500">Be the first to share something with the community!</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Community Stats & Discovery */}
        <div className="lg:col-span-4 space-y-8">
          {/* Members Panel */}
          <div className="bg-white/5 backdrop-blur-2xl rounded-[3rem] p-8 border border-white/10 shadow-2xl">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-white flex items-center gap-3">
                <Users className="w-5 h-5 text-indigo-500" />
                Members
              </h3>
              <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-slate-500">
                {community.memberCount || community.members?.length || 0}
              </span>
            </div>

            <div className="space-y-4">
              {members.map((member) => (
                <Link key={member.uid} to={`/profile/${member.uid}`} className="flex items-center gap-4 p-3 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 transition-all group">
                  <img 
                    src={member.photoURL || `https://ui-avatars.com/api/?name=${member.displayName}`} 
                    className="w-10 h-10 rounded-xl object-cover border border-white/10 group-hover:scale-110 transition-transform" 
                    alt="" 
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white text-sm truncate">{member.displayName}</p>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest truncate">{member.branch || 'Innovator'}</p>
                  </div>
                  {member.uid === community.createdBy && (
                    <Shield className="w-4 h-4 text-indigo-500" />
                  )}
                </Link>
              ))}
            </div>

            <button className="w-full mt-8 py-4 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all border border-white/10">
              View All Members
            </button>
          </div>

          {/* Quick Context Card */}
          <div className="bg-indigo-600/10 backdrop-blur-2xl rounded-[3rem] p-10 border border-indigo-500/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="relative z-10">
              <Hash className="w-10 h-10 text-indigo-500 mb-6" />
              <h4 className="text-xl font-bold text-white mb-4">Community Guidelines</h4>
              <p className="text-sm text-slate-400 leading-relaxed mb-8">This community follows the {community.category} category. Respect fellow members and maintain academic integrity at all times.</p>
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em] block mb-2">Lead Strategist</span>
                <div className="flex items-center gap-3">
                  <User className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-bold text-white truncate">{community.creatorName || 'Authorized User'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CommunityChatModal 
        isOpen={isChatModalOpen} 
        onClose={() => setIsChatModalOpen(false)} 
        communityId={community.id}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className={clsx(
              "fixed bottom-10 left-1/2 -translate-x-1/2 z-[200] px-8 py-4 rounded-full shadow-2xl font-bold text-xs uppercase tracking-widest flex items-center gap-3 border backdrop-blur-xl",
              toastMessage.type === 'error' 
                ? "bg-red-500/90 text-white border-red-500/50" 
                : "bg-slate-900/90 text-white border-white/20"
            )}
          >
            <div className={clsx(
              "w-2 h-2 rounded-full animate-pulse",
              toastMessage.type === 'error' ? "bg-white" : "bg-indigo-500"
            )} />
            {toastMessage.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
