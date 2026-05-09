import React from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { doc, updateDoc, arrayUnion, arrayRemove, deleteDoc, collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, getDoc, setDoc } from 'firebase/firestore';
import { Post, Comment } from '../types';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, Heart, Share2, GraduationCap, Lightbulb, Briefcase, FileText, Trash2, Send, MoreHorizontal, Loader2, Link as LinkIcon, Plus, Bookmark, Volume2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { safeToDate } from '../lib/utils';
import { GoogleGenAI, Modality } from '@google/genai';

interface PostCardProps {
  post: Post;
  onUpdate?: () => void;
  onDelete?: () => Promise<void>;
}

const PostCard: React.FC<PostCardProps> = ({ post, onUpdate, onDelete }) => {
  const { user, profile: userProfile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [showComments, setShowComments] = React.useState(false);
  const [comments, setComments] = React.useState<Comment[]>([]);
  const [isFollowing, setIsFollowing] = React.useState(false);
  const [isSpeaking, setIsSpeaking] = React.useState(false);

  const playPcm = (base64Data: string) => {
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const dataView = new DataView(new ArrayBuffer(len));
    for (let i = 0; i < len; i++) {
        dataView.setUint8(i, binaryString.charCodeAt(i));
    }
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const audioBuffer = audioContext.createBuffer(1, len / 2, 24000);
    const channelData = audioBuffer.getChannelData(0);
    
    for (let i = 0; i < len / 2; i++) {
        const intSample = dataView.getInt16(i * 2, true);
        channelData[i] = intSample / 32768.0;
    }
    
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    
    source.onended = () => {
        setIsSpeaking(false);
    };
    source.start();
  };

  const handleSpeak = async () => {
    if (isSpeaking || !post.content) return;
    
    setIsSpeaking(true);
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
        const response = await ai.models.generateContent({
            model: "gemini-3.1-flash-tts-preview",
            contents: [{ parts: [{ text: post.content }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
            playPcm(base64Audio);
        } else {
            setIsSpeaking(false);
            showToast("Failed to load audio");
        }
    } catch (e) {
        console.error("TTS Error:", e);
        setIsSpeaking(false);
        showToast("Error synthesizing speech.");
    }
  };

  React.useEffect(() => {
    if (!user || !post.authorId || user.uid === post.authorId) return;
    const fetchFollowStatus = async () => {
      try {
        const followId = `${user.uid}_${post.authorId}`;
        const followRef = doc(db, 'followers', followId);
        const docSnap = await getDoc(followRef);
        setIsFollowing(docSnap.exists());
      } catch (error) {
        console.error("Error fetching follow status:", error);
      }
    };
    fetchFollowStatus();
  }, [user, post.authorId]);

  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !post.authorId || post.authorId === user.uid) return;

    const followId = `${user.uid}_${post.authorId}`;
    const followRef = doc(db, 'followers', followId);

    try {
      if (isFollowing) {
        await deleteDoc(followRef);
        setIsFollowing(false);
      } else {
        await setDoc(followRef, {
          followerId: user.uid,
          followingId: post.authorId,
          createdAt: serverTimestamp()
        });
        setIsFollowing(true);
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
    }
  };
  const [newComment, setNewComment] = React.useState('');
  const [isSubmittingComment, setIsSubmittingComment] = React.useState(false);
  const [showOptions, setShowOptions] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  };
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);

  const isLiked = user ? post.likes?.includes(user.uid) : false;
  const isAuthor = user?.uid === post.authorId;

  React.useEffect(() => {
    if (showComments) {
      const fetchComments = async () => {
        try {
          const q = query(
            collection(db, 'comments'),
            where('postId', '==', post.id),
            orderBy('createdAt', 'desc')
          );
          const snapshot = await getDocs(q);
          const commentsData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Comment[];
          setComments(commentsData);
        } catch (error) {
          console.error("Error fetching comments in PostCard:", error);
        }
      };
      fetchComments();
    }
  }, [showComments, post.id]);

  const handleLike = async () => {
    if (!user) return;
    
    try {
      const postRef = doc(db, 'posts', post.id);
      await updateDoc(postRef, {
        likes: isLiked ? arrayRemove(user.uid) : arrayUnion(user.uid)
      });
    } catch (error) {
      console.error("Error updating like:", error);
    }
  };

  const handleDelete = async () => {
    if (!isAuthor) return;
    
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'posts', post.id));
      setShowOptions(false);
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error("Error deleting post:", error);
      showToast("Failed to delete post. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      await addDoc(collection(db, 'comments'), {
        postId: post.id,
        authorId: user.uid,
        authorName: user.displayName || 'Anonymous',
        authorPhoto: user.photoURL || '',
        content: newComment.trim(),
        createdAt: serverTimestamp()
      });
      
      // Update comment count on post
      const postRef = doc(db, 'posts', post.id);
      await updateDoc(postRef, {
        commentCount: (post.commentCount || 0) + 1
      });
      
      setNewComment('');
    } catch (error) {
      console.error("Error adding comment:", error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const typeIcons = {
    question: <GraduationCap className="w-4 h-4" />,
    note: <FileText className="w-4 h-4" />,
    internship: <Briefcase className="w-4 h-4" />,
    idea: <Lightbulb className="w-4 h-4" />,
  };

  const typeColors = {
    question: "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/20",
    note: "bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-100 dark:border-violet-500/20",
    internship: "bg-indigo-50 dark:bg-indigo-600/10 text-indigo-700 dark:text-indigo-400 border-indigo-100 dark:border-indigo-600/20",
    idea: "bg-violet-50 dark:bg-violet-600/10 text-violet-700 dark:text-violet-400 border-violet-100 dark:border-violet-600/20",
  };

  // Safe date formatting
  const getFormattedDate = () => {
    try {
      const date = safeToDate(post.createdAt);
      if (!date) return 'Just now';
      return formatDistanceToNow(date, { addSuffix: true });
    } catch (e) {
      return 'Recently';
    }
  };

  const [isBookmarked, setIsBookmarked] = React.useState(false);

  React.useEffect(() => {
    if (userProfile?.savedPosts) {
      setIsBookmarked(userProfile.savedPosts.includes(post.id));
    }
  }, [userProfile?.savedPosts, post.id]);

  const handleBookmark = async () => {
    if (!user) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      const newSavedPosts = isBookmarked
        ? (userProfile?.savedPosts || []).filter(id => id !== post.id)
        : [...(userProfile?.savedPosts || []), post.id];
      
      await updateDoc(userRef, { savedPosts: newSavedPosts });
      setIsBookmarked(!isBookmarked);
      refreshProfile();
    } catch (error) {
      console.error('Error bookmarking post:', error);
    }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -5 }}
      className="relative bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] mb-10 overflow-hidden shadow-2xl transition-all duration-500"
      id={`post-${post.id}`}
    >
      {/* Decorative gradient blob */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 dark:bg-indigo-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />

      {/* Premium Header */}
      <div className="flex justify-between items-center p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <div 
            className="relative cursor-pointer group flex-shrink-0"
            onClick={() => navigate(`/profile/${post.authorId}`)}
          >
            <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-2xl opacity-20 group-hover:opacity-40 transition-opacity"></div>
            <img 
              src={post.authorPhoto || `https://ui-avatars.com/api/?name=${post.authorName}`} 
              alt={post.authorName} 
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-white dark:border-slate-800 relative z-10 transition-transform group-hover:scale-105 duration-500"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h4 
                className="font-bold text-slate-900 dark:text-white text-sm sm:text-base cursor-pointer hover:text-indigo-500 transition-colors"
                onClick={() => navigate(`/profile/${post.authorId}`)}
              >
                {post.authorName}
              </h4>
              {!isAuthor && (
                <button 
                  onClick={handleFollow}
                  className="text-[10px] font-bold uppercase tracking-widest text-indigo-500 hover:text-indigo-600 bg-indigo-500/10 px-2 py-1 rounded-lg ml-1 hover:bg-indigo-500/20 transition-colors"
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mt-1">
              {getFormattedDate()}
            </p>
          </div>
        </div>
        
        <div className={clsx("px-4 py-2 rounded-xl text-[9px] font-bold uppercase tracking-[2px] border backdrop-blur-md shadow-sm", typeColors[post.type])}>
          {post.type}
        </div>
      </div>
          {isAuthor && (
            <div className="relative">
              <button 
                onClick={() => setShowOptions(!showOptions)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-[#1F2937] rounded-full transition-colors text-gray-400"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              
              <AnimatePresence>
                {showOptions && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-[#1F2937] rounded-2xl shadow-xl z-50 overflow-hidden"
                  >
                    <button 
                      onClick={() => {
                        setShowDeleteConfirm(true);
                        setShowOptions(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors font-medium"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Post
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

      {/* Delete Confirmation Overlay */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[60] bg-white/90 dark:bg-[#020617]/90 backdrop-blur-sm flex items-center justify-center p-6 text-center"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="max-w-xs"
            >
              <div className="w-16 h-16 bg-rose-100 dark:bg-rose-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-rose-500" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete Post?</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">This action cannot be undone. Are you sure you want to delete this post?</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 bg-gray-100 dark:bg-[#1F2937] text-gray-900 dark:text-white rounded-xl text-sm font-bold hover:bg-gray-200 dark:hover:bg-[#374151] transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2 bg-rose-500 text-white rounded-xl text-sm font-bold hover:bg-rose-600 transition-colors disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Delete'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative">
        {post.imageUrl ? (
          <div className="relative aspect-square md:aspect-video bg-gray-100 dark:bg-[#0F172A] overflow-hidden">
            <img 
              src={post.imageUrl} 
              alt="Post content" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : (
          <div className="px-6 py-8 bg-gradient-to-br from-indigo-500/5 to-violet-500/5 dark:from-indigo-500/10 dark:to-violet-500/10 min-h-[200px] flex items-center justify-center text-center">
            <p className="text-xl md:text-2xl font-display font-medium text-text-primary-light dark:text-indigo-50 leading-relaxed italic break-words whitespace-pre-wrap w-full">
              "{post.content}"
            </p>
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex gap-6 items-center">
            <button 
              onClick={handleLike}
              className={clsx("transition-all active:scale-150", isLiked ? "text-rose-500" : "text-slate-400 dark:hover:text-white")}
            >
              <Heart className={clsx("w-6 h-6", isLiked && "fill-current")} />
            </button>
            <button 
              onClick={() => setShowComments(!showComments)}
              className="text-slate-400 dark:hover:text-white transition-colors"
            >
              <MessageSquare className="w-6 h-6" />
            </button>
            <button 
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/feed?post=${post.id}`);
                showToast('Link copied');
              }}
              className="text-slate-400 dark:hover:text-white transition-colors"
            >
              <Share2 className="w-6 h-6" />
            </button>
            <button 
              onClick={handleSpeak}
              disabled={isSpeaking}
              className={clsx("transition-colors", isSpeaking ? "text-indigo-500 animate-pulse" : "text-slate-400 dark:hover:text-white")}
              title="Listen to Post"
            >
              <Volume2 className="w-6 h-6" />
            </button>
          </div>
          <button 
            onClick={handleBookmark}
            className={clsx(
              "transition-all active:scale-125",
              isBookmarked ? "text-indigo-500" : "text-slate-400 dark:hover:text-white"
            )}
          >
            <Bookmark className={clsx("w-6 h-6", isBookmarked && "fill-current")} />
          </button>
        </div>

        {/* Caption & Metadata */}
        <div className="space-y-4">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {(post.likes?.length || 0).toLocaleString()} <span className="font-medium text-slate-400 ml-1">Interactions</span>
          </p>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-800">
            <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
              {post.content}
            </p>
          </div>
          
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {post.tags.map(tag => (
                <span 
                  key={tag} 
                  onClick={() => navigate(`/feed?search=${tag}`)}
                  className="px-3 py-1 bg-indigo-500/5 text-indigo-500 text-[10px] font-bold uppercase tracking-widest rounded-lg border border-indigo-500/10 hover:bg-indigo-500/10 cursor-pointer"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Comments Link */}
        {!showComments && post.commentCount > 0 && (
          <button 
            onClick={() => setShowComments(true)}
            className="text-sm text-gray-400 hover:text-gray-500 transition-colors px-1 font-medium"
          >
            View all {post.commentCount} comments
          </button>
        )}

        {/* Add Comment Input (Instagram Style) */}
        <form onSubmit={handleCommentSubmit} className="flex items-center gap-3 pt-3 border-t border-gray-50 dark:border-gray-800/50">
          <input 
            type="text" 
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 bg-transparent text-sm text-gray-900 dark:text-white focus:outline-none placeholder-gray-400"
          />
          <button 
            type="submit"
            disabled={!newComment.trim() || isSubmittingComment}
            className="text-indigo-500 font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:text-indigo-600 transition-colors"
          >
            Post
          </button>
        </form>
      </div>

      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-8 mt-8 border-t border-gray-50 dark:border-[#1F2937]">
              <form onSubmit={handleCommentSubmit} className="flex gap-4 mb-8">
                <img 
                  src={user?.photoURL || `https://ui-avatars.com/api/?name=${user?.displayName}`} 
                  alt="Me" 
                  className="w-10 h-10 rounded-full border border-gray-100 dark:border-white/10"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="w-full bg-gray-50 dark:bg-[#0F172A] border-none rounded-2xl px-6 py-3 text-sm focus:ring-2 focus:ring-indigo-500/40 transition-all dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!newComment.trim() || isSubmittingComment}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-xl transition-all disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>

              <div className="space-y-6">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-4 group/comment">
                    <img 
                      src={comment.authorPhoto || `https://ui-avatars.com/api/?name=${comment.authorName}`} 
                      alt={comment.authorName} 
                      className="w-10 h-10 rounded-full object-cover border border-gray-100 dark:border-white/10"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1">
                      <div className="bg-gray-50 dark:bg-[#0F172A] rounded-2xl p-4">
                        <div className="flex justify-between items-center mb-1">
                          <h5 className="text-xs font-bold text-text-primary-light dark:text-text-dark">{comment.authorName}</h5>
                          <span className="text-[10px] text-text-secondary-light dark:text-gray-600 font-medium">
                            {formatDistanceToNow(safeToDate(comment.createdAt) || new Date(), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="text-sm text-text-primary-light dark:text-indigo-50/80 leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-center py-4 text-xs font-bold text-text-secondary-light dark:text-gray-600 uppercase tracking-widest">No comments yet. Be the first!</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3"
          >
            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
            <span className="text-sm font-medium">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default PostCard;
