import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth, db, storage } from '../firebase';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc, collection, query, where, getDocs, orderBy, onSnapshot, getDoc, setDoc, deleteDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { UserProfile, Post } from '../types';
import PostCard from '../components/PostCard';
import { Mail, BookOpen, Briefcase, MapPin, Edit2, Check, Grid, Award, MessageSquare, Github, Linkedin, Globe, Star, Bookmark, TrendingUp, Users, Heart, Eye, Share2, Plus, UserPlus, UserMinus, Trash2, X, Camera, Link as LinkIcon, Info, ArrowUpRight, Shield, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx } from 'clsx';
import { format } from 'date-fns';
import { safeToDate, resizeImage, getCroppedImg } from '../lib/utils';
import Cropper, { Area } from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';

interface EditProfileModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (data: Partial<UserProfile>) => Promise<void>;
}

function EditProfileModal({ profile, onClose, onSave }: EditProfileModalProps) {
  const [formData, setFormData] = useState<Partial<UserProfile>>({
    displayName: profile.displayName || '',
    bio: profile.bio || '',
    department: profile.department || '',
    photoURL: profile.photoURL || '',
    coverPhoto: profile.coverPhoto || '',
    location: profile.location || '',
    github: profile.github || '',
    linkedin: profile.linkedin || '',
    website: profile.website || '',
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<'photo' | 'cover' | null>(null);

  // Cropper State
  const [cropState, setCropState] = useState<{
    imageSrc: string | null;
    type: 'photo' | 'cover' | null;
    crop: { x: number; y: number };
    zoom: number;
    aspect: number;
    croppedAreaPixels: Area | null;
  }>({
    imageSrc: null,
    type: null,
    crop: { x: 0, y: 0 },
    zoom: 1,
    aspect: 1,
    croppedAreaPixels: null,
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'photo' | 'cover') => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        setCropState({
          imageSrc: reader.result?.toString() || null,
          type,
          crop: { x: 0, y: 0 },
          zoom: 1,
          aspect: type === 'photo' ? 1 : 3, // cover approx 3:1
          croppedAreaPixels: null,
        });
        e.target.value = ''; // Reset input
      });
      reader.readAsDataURL(file);
    }
  };

  const onCropComplete = (croppedArea: Area, croppedAreaPixels: Area) => {
    setCropState(prev => ({ ...prev, croppedAreaPixels }));
  };

  const applyCrop = async () => {
    try {
      if (!cropState.imageSrc || !cropState.croppedAreaPixels || !cropState.type) return;
      
      setUploading(cropState.type);
      const type = cropState.type;
      
      console.log(`Starting optimized crop processing for ${type}`);
      const maxDim = type === 'photo' ? 400 : 1200;
      const dataUrl = await getCroppedImg(cropState.imageSrc, cropState.croppedAreaPixels, maxDim);
      
      console.log(`${type} processed to cropped base64 successfully`);
      
      setFormData(prev => ({ ...prev, [type === 'photo' ? 'photoURL' : 'coverPhoto']: dataUrl }));
      setCropState(prev => ({ ...prev, imageSrc: null })); // Close cropper
      
      // Background sync attempt
      const userId = profile.uid || auth.currentUser?.uid;
      if (userId) {
        // Convert base64 to file for Storage just in case
        const fetchRes = await fetch(dataUrl);
        const blob = await fetchRes.blob();
        const file = new File([blob], `${type}.jpg`, { type: 'image/jpeg' });
        
        const storageRef = ref(storage, `profiles/${userId}/${type}_${Date.now()}.jpg`);
        uploadBytes(storageRef, file).then(async () => {
          const cloudUrl = await getDownloadURL(storageRef);
          setFormData(prev => ({ ...prev, [type === 'photo' ? 'photoURL' : 'coverPhoto']: cloudUrl }));
        }).catch(err => {
          console.warn(`Storage sync failed, using base64 for ${type}`);
        });
      }
    } catch (error: any) {
      console.error(`Error applying crop (${cropState.type}):`, error);
      alert(`Failed to process image: ${error.message}`);
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error("Error saving profile:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
    >
      <motion.div 
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl relative border border-slate-200 dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center relative z-10">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Edit Profile</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 max-h-[75vh] overflow-y-auto space-y-6 relative z-10">
          
          {/* Cropper Modal Overlay */}
          {cropState.imageSrc && (
            <div className="fixed inset-0 z-[200] flex flex-col bg-black/90 p-4 sm:p-8">
              <div className="relative flex-1 bg-black rounded-lg overflow-hidden">
                <Cropper
                  image={cropState.imageSrc}
                  crop={cropState.crop}
                  zoom={cropState.zoom}
                  aspect={cropState.aspect}
                  onCropChange={(crop) => setCropState(prev => ({ ...prev, crop }))}
                  onZoomChange={(zoom) => setCropState(prev => ({ ...prev, zoom }))}
                  onCropComplete={onCropComplete}
                />
              </div>
              <div className="flex justify-end gap-4 mt-6">
                <button
                  type="button"
                  onClick={() => setCropState(prev => ({ ...prev, imageSrc: null }))}
                  className="px-6 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applyCrop}
                  disabled={!!uploading}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition disabled:opacity-50"
                >
                  {uploading ? 'Processing...' : 'Crop & Save'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Avatar Signature</label>
              <div className="relative group/avatar w-24 h-24">
                <div className="w-24 h-24 rounded-2xl border-4 border-slate-100 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-800">
                  <img 
                    key={formData.photoURL}
                    src={formData.photoURL || `https://ui-avatars.com/api/?name=${formData.displayName}&size=128`} 
                    className="w-full h-full object-cover" 
                    referrerPolicy="no-referrer"
                  />
                  {uploading === 'photo' && (
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center">
                      <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                <label className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity cursor-pointer rounded-2xl">
                  <Camera className="w-6 h-6 text-white" />
                  <input type="file" className="hidden" accept="image/*" onChange={e => handleImageSelect(e, 'photo')} />
                </label>
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cover Uplink</label>
              <div className="relative group/cover w-full h-24">
                <div className="w-full h-24 rounded-2xl border-4 border-slate-100 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-800">
                  {formData.coverPhoto ? (
                    <img 
                      key={formData.coverPhoto}
                      src={formData.coverPhoto} 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-900 opacity-20" />
                  )}
                  {uploading === 'cover' && (
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center">
                      <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                <label className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover/cover:opacity-100 transition-opacity cursor-pointer rounded-2xl">
                  <Camera className="w-6 h-6 text-white" />
                  <input type="file" className="hidden" accept="image/*" onChange={e => handleImageSelect(e, 'cover')} />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Full Name</label>
              <input 
                type="text" 
                value={formData.displayName}
                onChange={e => setFormData({ ...formData, displayName: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                placeholder="Enter name"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Department</label>
              <input 
                type="text" 
                value={formData.department}
                onChange={e => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                placeholder="e.g. Computer Science"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Bio</label>
            <textarea 
              value={formData.bio}
              onChange={e => setFormData({ ...formData, bio: e.target.value })}
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all min-h-[120px] resize-none"
              placeholder="Tell us about yourself..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Location</label>
              <input 
                type="text" 
                value={formData.location}
                onChange={e => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                placeholder="City, State"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">GitHub</label>
              <input 
                type="text" 
                value={formData.github}
                onChange={e => setFormData({ ...formData, github: e.target.value })}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all"
                placeholder="URL"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex gap-4">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-6 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={loading || !!uploading}
              className="flex-1 py-3 px-6 bg-indigo-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-indigo-700 transition-all disabled:opacity-50"
            >
              {loading ? 'Saving...' : (uploading ? 'Uploading...' : 'Save Changes')}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default function Profile() {
  const { user: currentUser, profile: currentProfile, refreshProfile, toggleRole } = useAuth();
  const { userId } = useParams();
  const navigate = useNavigate();
  
  const targetUserId = userId || currentUser?.uid;
  const isOwnProfile = !userId || userId === currentUser?.uid;

  const [profile, setProfile] = useState<UserProfile | null>(isOwnProfile ? currentProfile : null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<Partial<UserProfile>>(profile || {});
  const [activeTab, setActiveTab] = useState<'posts' | 'analytics' | 'saved'>('posts');
  const [userPosts, setUserPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);

  // Fetch profile if not own
  useEffect(() => {
    if (!targetUserId) return;

    const profileRef = doc(db, 'users', targetUserId);
    const fetchProfile = async () => {
      try {
        const docSnap = await getDoc(profileRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
          if (isOwnProfile) setEditedProfile(docSnap.data());
        }
      } catch (error) {
        console.error("Error fetching profile in Profile:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [targetUserId, isOwnProfile]);

  // Fetch posts and status
  useEffect(() => {
    if (!targetUserId) return;

    const q = query(
      collection(db, 'posts'),
      where('authorId', '==', targetUserId),
      orderBy('createdAt', 'desc')
    );

    const fetchData = async () => {
      try {
        const snapshot = await getDocs(q);
        const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
        setUserPosts(posts);

        const statusSnap = await getDoc(statusRef);
        setIsOnline(statusSnap.data()?.online || false);

        if (currentUser && !isOwnProfile) {
          const followRef = doc(db, 'followers', `${currentUser.uid}_${targetUserId}`);
          const followSnap = await getDoc(followRef);
          setIsFollowing(followSnap.exists());
        }
      } catch (error) {
        console.error("Error fetching data in Profile:", error);
      }
    };
    fetchData();
  }, [targetUserId, currentUser, isOwnProfile]);

  // Fetch saved posts
  useEffect(() => {
    if (!isOwnProfile || !profile?.savedPosts || profile.savedPosts.length === 0) {
      setSavedPosts([]);
      return;
    }

    // Firestore 'in' query limit is 10 (or 30 in newer versions, but 10 is safer)
    const savedIds = profile.savedPosts.slice(0, 10);
    const q = query(
      collection(db, 'posts'),
      where('__name__', 'in', savedIds)
    );

    const fetchSaved = async () => {
      try {
        const snapshot = await getDocs(q);
        const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
        setSavedPosts(posts);
      } catch (error) {
        console.error("Error fetching saved posts in Profile:", error);
      }
    };
    fetchSaved();
  }, [profile?.savedPosts, isOwnProfile]);

  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleFollow = async () => {
    if (!currentUser || !targetUserId) return;
    const followId = `${currentUser.uid}_${targetUserId}`;
    const followRef = doc(db, 'followers', followId);

    try {
      if (isFollowing) {
        await deleteDoc(followRef);
      } else {
        await setDoc(followRef, {
          followerId: currentUser.uid,
          followingId: targetUserId,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
    }
  };

  const handleMessage = async () => {
    if (!currentUser || !targetUserId) return;

    // Check if chat exists
    const chatsRef = collection(db, 'chats');
    const q = query(chatsRef, where('participants', 'array-contains', currentUser.uid));
    const snapshot = await getDocs(q);
    
    let existingChat = snapshot.docs.find(doc => doc.data().participants.includes(targetUserId));
    
    if (existingChat) {
      navigate(`/messages/${existingChat.id}`);
    } else {
      // Create new chat
      const newChat = await addDoc(chatsRef, {
        participants: [currentUser.uid, targetUserId],
        participantNames: {
            [currentUser.uid]: currentProfile.displayName,
            [targetUserId]: profile.displayName
        },
        lastMessage: 'Started a conversation',
        updatedAt: serverTimestamp(),
        unreadCount: { [currentUser.uid]: 0, [targetUserId]: 0 }
      });
      navigate(`/messages/${newChat.id}`);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
      setDeletingPostId(null);
    } catch (error) {
      console.error("Error deleting post:", error);
    }
  };

  const handleSave = async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, data);
      
      // Update Firebase Auth profile as well to keep in sync
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, {
          displayName: data.displayName || auth.currentUser.displayName,
          // Only sync photoURL to Firebase Auth if it's NOT a base64 string to avoid "payload too large" errors
          photoURL: (data.photoURL && !data.photoURL.startsWith('data:')) ? data.photoURL : auth.currentUser.photoURL
        });
      }

      await refreshProfile();
      showToast("Profile updated successfully");
    } catch (error) {
      console.error("Error updating profile:", error);
      throw error;
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#020617]">
      <div className="space-y-4 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500 mx-auto"></div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest animate-pulse">Loading Profile</p>
      </div>
    </div>
  );

  if (!profile) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#020617]">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto">
          <Info className="w-10 h-10 text-gray-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">User not found</h2>
        <p className="text-gray-500">The profile you're looking for doesn't exist or has been removed.</p>
        <button onClick={() => navigate('/')} className="px-6 py-3 bg-indigo-500 text-white font-bold rounded-xl">Go Home</button>
      </div>
    </div>
  );

  const totalLikes = userPosts.reduce((acc, post) => acc + (post.likes?.length || 0), 0);
  const totalComments = userPosts.reduce((acc, post) => acc + (post.commentCount || 0), 0);

  const analyticsStats = [
    { label: 'Total Reach', value: (userPosts.length * 150 + totalLikes * 10).toLocaleString(), icon: Eye, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-500/10' },
    { label: 'Engagement', value: userPosts.length ? `${((totalLikes + totalComments) / userPosts.length).toFixed(1)}%` : '0%', icon: TrendingUp, color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-500/10' },
    { label: 'Followers', value: profile.followers?.length || 0, icon: Users, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-500/10' },
    { label: 'Total Posts', value: userPosts.length.toLocaleString(), icon: Grid, color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-500/10' },
  ];

  return (
    <div className="min-h-screen bg-transparent relative pb-20">
      <AnimatePresence>
        {isEditing && (
          <EditProfileModal 
            profile={profile} 
            onClose={() => setIsEditing(false)} 
            onSave={handleSave} 
          />
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 relative z-10">
        {/* Cinematic Header Container */}
        <div className="relative mb-12 mt-8">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="h-[100px] md:h-[130px] rounded-[2.5rem] overflow-hidden relative group shadow-2xl"
          >
            {profile.coverPhoto ? (
              <img 
                src={profile.coverPhoto} 
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" 
                referrerPolicy="no-referrer" 
              />
            ) : (
              <div className="w-full h-full bg-slate-900 overflow-hidden">
                <div className="absolute inset-0 mesh-gradient opacity-30 animate-mesh" />
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-transparent to-transparent" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
          </motion.div>

          <div className="absolute -bottom-24 left-8 right-8 flex flex-col md:flex-row items-center md:items-end justify-between gap-8">
            <div className="flex flex-col md:flex-row items-center md:items-end gap-8">
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="relative group"
              >
                <div className="w-36 h-36 md:w-48 md:h-48 rounded-[2rem] border-8 border-white dark:border-slate-950 overflow-hidden shadow-2xl bg-white dark:bg-slate-900">
                  <img 
                    src={profile.photoURL || `https://ui-avatars.com/api/?name=${profile.displayName}&size=256`} 
                    className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500"
                    referrerPolicy="no-referrer"
                  />
                </div>
                {isOnline && (
                  <div className="absolute bottom-4 right-4 w-5 h-5 bg-indigo-500 rounded-full border-4 border-white dark:border-slate-950 shadow-lg z-20" />
                )}
              </motion.div>

              <div className="pb-4 text-center md:text-left z-10">
                <div className="flex flex-col md:flex-row items-center gap-4 mb-3">
                  <h1 className="text-4xl md:text-5xl font-bold text-white drop-shadow-xl tracking-tight">{profile.displayName}</h1>
                  <div className={clsx(
                    "px-4 py-1 rounded-xl text-[10px] font-black uppercase tracking-[3px] border backdrop-blur-md",
                    profile.role === 'teacher' ? "bg-amber-500/10 text-amber-500 border-amber-500/30" : "bg-indigo-500/10 text-indigo-400 border-indigo-500/30"
                  )}>
                    {profile.role === 'teacher' ? 'Professor' : 'Member'}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center md:justify-start items-center gap-8 text-white/80">
                  {profile.location && (
                    <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest">
                       <MapPin className="w-4 h-4 text-indigo-400" /> {profile.location}
                    </div>
                  )}
                  {profile.department && (
                    <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest">
                       <Briefcase className="w-4 h-4 text-indigo-400" /> {profile.department}
                    </div>
                  )}
                  <div className="flex items-center gap-2.5 text-xs font-black uppercase tracking-[2px] text-indigo-400">
                     <Star className="w-4 h-4 fill-indigo-500/30" /> {profile.reputationScore || 0} REP
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pb-4 z-10">
              {isOwnProfile ? (
                 <>
                   <button 
                    onClick={() => setIsEditing(true)} 
                    className="px-8 py-3.5 bg-white text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-[2px] shadow-2xl hover:bg-slate-50 transition-all hover:scale-[1.03] active:scale-[0.97]"
                   >
                     Edit Profile
                   </button>
                   <button 
                    onClick={toggleRole} 
                    className="p-3.5 bg-white/10 backdrop-blur-md border border-white/20 text-white rounded-2xl hover:bg-white/20 transition-all group"
                   >
                     <Zap className="w-5 h-5 group-hover:fill-current transition-all" />
                   </button>
                 </>
              ) : (
                 <>
                    <button 
                      onClick={handleFollow} 
                      className={clsx(
                        "px-10 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[3px] transition-all shadow-2xl hover:scale-[1.03] active:scale-[0.97]", 
                        isFollowing ? "bg-white/10 backdrop-blur-md border border-white/20 text-white" : "bg-indigo-600 text-white hover:bg-indigo-700"
                      )}
                    >
                       {isFollowing ? 'Following' : 'Follow Link'}
                    </button>
                    <button 
                      onClick={handleMessage} 
                      className="p-3.5 bg-white text-slate-900 rounded-2xl hover:bg-slate-50 transition-all shadow-2xl"
                    >
                       <MessageSquare className="w-5 h-5" />
                    </button>
                 </>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-40">
          {/* Information Column */}
          <div className="lg:col-span-4 space-y-8">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden group max-w-full"
            >
               <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                 <Info className="w-20 h-20 -mr-6 -mt-6 rotate-12" />
               </div>
               <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[4px] mb-8">Executive Summary</h3>
               <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed font-medium relative z-10 break-words">
                 {profile.bio || "No background information provided."}
               </p>
               
               <div className="mt-12 grid grid-cols-2 gap-4 sm:gap-6 relative z-10">
                  <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 group/item hover:border-indigo-500/30 transition-all overflow-hidden">
                     <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums truncate">142</p>
                     <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-[1px] sm:tracking-[2px] mt-1 truncate">Days Active</p>
                  </div>
                  <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 group/item hover:border-indigo-500/30 transition-all overflow-hidden">
                     <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums truncate">{userPosts.length}</p>
                     <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-[1px] sm:tracking-[2px] mt-1 truncate">Transmissions</p>
                  </div>
               </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm"
            >
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[4px] mb-8">Digital Connects</h3>
              <div className="space-y-4">
                {[
                  { id: 'github', icon: Github, label: 'GitHub', value: profile.github },
                  { id: 'linkedin', icon: Linkedin, label: 'LinkedIn', value: profile.linkedin },
                  { id: 'website', icon: Globe, label: 'Portal', value: profile.website }
                ].filter(link => link.value).map(link => (
                  <a key={link.id} href={link.value} target="_blank" className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all group/link border border-transparent hover:border-indigo-500/20">
                     <div className="flex items-center gap-4">
                        <link.icon className="w-5 h-5 text-slate-400 group-hover/link:text-indigo-500 transition-colors" />
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{link.label}</span>
                     </div>
                     <ArrowUpRight className="w-4 h-4 text-slate-300 opacity-0 group-hover/link:opacity-100 transition-all" />
                  </a>
                ))}
                {(!profile.github && !profile.linkedin && !profile.website) && (
                   <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                     <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">No Links Added</p>
                   </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Activity Section */}
          <div className="lg:col-span-8 space-y-8">
            {/* Quick Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
               {analyticsStats.map((stat, i) => (
                  <motion.div 
                    key={i} 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + (i * 0.1) }}
                    className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:border-indigo-500/30 transition-all"
                  >
                      <stat.icon className={clsx("w-6 h-6 mb-4", stat.color)} />
                      <p className="text-3xl font-bold text-slate-900 dark:text-white mb-1 tabular-nums">{stat.value}</p>
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-[2px]">{stat.label}</p>
                  </motion.div>
               ))}
            </div>

            {/* Content Feed Container */}
            <div className="bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden min-h-[600px]">
              <div className="flex p-3 bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                {[
                  { id: 'posts', label: 'Feeds', icon: Grid },
                  { id: 'analytics', label: 'Metrics', icon: TrendingUp },
                  ...(isOwnProfile ? [{ id: 'saved', label: 'Archive', icon: Bookmark }] : [])
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={clsx(
                      "flex-1 flex items-center justify-center gap-3 px-8 py-5 text-[10px] font-black uppercase tracking-[3px] transition-all rounded-2xl relative",
                      activeTab === tab.id 
                        ? "bg-white dark:bg-slate-900 text-indigo-600 shadow-lg shadow-indigo-500/5 ring-1 ring-slate-200 dark:ring-slate-700" 
                        : "text-slate-400 hover:text-slate-600 hover:bg-slate-100/50 dark:hover:bg-slate-800/50"
                    )}
                  >
                    <tab.icon className="w-5 h-5" />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="p-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.99 }}
                    transition={{ duration: 0.3, ease: "circOut" }}
                  >
                    {activeTab === 'posts' && (
                      <div className="grid grid-cols-1 gap-10">
                        {userPosts.map((post) => (
                          <PostCard key={post.id} post={post} onDelete={() => handleDeletePost(post.id)} />
                        ))}
                        {userPosts.length === 0 && (
                          <div className="py-32 text-center">
                             <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-[2rem] flex items-center justify-center mx-auto mb-6 opacity-50">
                               <Plus className="w-8 h-8 text-slate-300" />
                             </div>
                             <p className="text-[10px] font-black text-slate-300 uppercase tracking-[4px]">No transmissions detected</p>
                          </div>
                        )}
                      </div>
                    )}

                    {activeTab === 'analytics' && (
                      <div className="py-32 text-center space-y-6">
                         <div className="w-20 h-20 bg-indigo-500/10 rounded-[2rem] flex items-center justify-center mx-auto group">
                           <TrendingUp className="w-8 h-8 text-indigo-500 group-hover:scale-110 transition-transform" />
                         </div>
                         <div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Intelligence Layer</h3>
                            <p className="text-slate-500 text-sm max-w-xs mx-auto mt-2 leading-relaxed font-medium">Detailed performance metrics will populate as operational activity increases.</p>
                         </div>
                      </div>
                    )}

                    {activeTab === 'saved' && (
                      <div className="grid grid-cols-1 gap-10">
                        {savedPosts.map(post => (
                          <PostCard key={post.id} post={post} />
                        ))}
                        {savedPosts.length === 0 && (
                          <div className="py-32 text-center">
                             <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-[2rem] flex items-center justify-center mx-auto mb-6 opacity-30">
                               <Bookmark className="w-8 h-8 text-slate-300" />
                             </div>
                             <p className="text-[10px] font-black text-slate-300 uppercase tracking-[4px]">Archives empty</p>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {deletingPostId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white dark:bg-slate-900 p-8 rounded-3xl max-w-sm w-full text-center shadow-2xl"
            >
              <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-rose-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Delete Post?</h3>
              <p className="text-slate-500 mb-8 text-sm">Are you sure you want to remove this post? This cannot be undone.</p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeletingPostId(null)}
                  className="flex-1 px-6 py-3 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleDeletePost(deletingPostId)}
                  className="flex-1 px-6 py-3 bg-rose-500 text-white rounded-xl text-xs font-bold hover:bg-rose-600 transition-all font-bold"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-8 py-3 rounded-full shadow-2xl flex items-center gap-3"
          >
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-widest">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
