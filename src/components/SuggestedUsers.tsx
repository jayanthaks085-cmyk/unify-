import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, getDocs, limit, query, where, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../types';
import { UserPlus, UserMinus, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const SuggestedUserRow = ({ suggestedUser, currentUserUid }: { suggestedUser: UserProfile, currentUserUid: string }) => {
  const navigate = useNavigate();
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUserUid || !suggestedUser.uid) return;
    const fetchFollowStatus = async () => {
      try {
        const followId = `${currentUserUid}_${suggestedUser.uid}`;
        const followRef = doc(db, 'followers', followId);
        const docSnap = await getDoc(followRef);
        setIsFollowing(docSnap.exists());
      } catch (error) {
        console.error("Error fetching follow status:", error);
      }
    };
    fetchFollowStatus();
  }, [currentUserUid, suggestedUser.uid]);

  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUserUid || !suggestedUser.uid) return;

    setLoading(true);
    setErrorMsg(null);
    const followId = `${currentUserUid}_${suggestedUser.uid}`;
    const followRef = doc(db, 'followers', followId);

    try {
      if (isFollowing) {
        await deleteDoc(followRef);
        setIsFollowing(false);
      } else {
        await setDoc(followRef, {
          followerId: currentUserUid,
          followingId: suggestedUser.uid,
          createdAt: serverTimestamp()
        });
        setIsFollowing(true);
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
      setErrorMsg("Unable to follow user");
      setTimeout(() => setErrorMsg(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="flex items-center justify-between group/user cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 -mx-2 rounded-xl transition-all relative"
      onClick={() => navigate(`/profile/${suggestedUser.uid}`)}
    >
      <div className="flex items-center gap-4">
        <img 
          src={suggestedUser.photoURL || `https://ui-avatars.com/api/?name=${suggestedUser.displayName}`} 
          alt={suggestedUser.displayName} 
          className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm group-hover/user:scale-105 transition-transform"
          referrerPolicy="no-referrer"
        />
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover/user:text-indigo-500 transition-colors">{suggestedUser.displayName}</h4>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
            {suggestedUser.branch || 'Student'}
          </p>
        </div>
      </div>
      <button 
        onClick={handleFollow}
        disabled={loading}
        className={`p-2.5 rounded-xl transition-all active:scale-90 shadow-sm flex items-center justify-center min-w-[36px] ${
          isFollowing 
            ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500' 
            : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-700'
        } disabled:opacity-50`}
        title={isFollowing ? 'Unfollow' : 'Follow'}
      >
        {isFollowing ? <UserMinus className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
      </button>

      {/* Inline Error Toast */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute top-full right-0 mt-2 bg-red-500 text-white text-[10px] uppercase font-bold tracking-widest py-1 px-3 rounded-lg shadow-lg z-50 whitespace-nowrap"
          >
            {errorMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const SuggestedUsers: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchUsers = async () => {
      try {
        const q = query(
          collection(db, 'users'), 
          where('uid', '!=', user.uid), 
          limit(5)
        );
        const snapshot = await getDocs(q);
        const usersData = snapshot.docs.map(doc => doc.data() as UserProfile);
        setUsers(usersData);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching suggested users:", error);
        setLoading(false);
      }
    };

    fetchUsers();
  }, [user]);

  if (loading) return <div className="card-premium p-8 h-64 skeleton" />;

  return (
    <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10 shadow-2xl mb-8 relative overflow-hidden group" id="suggested-users-panel">
      <div className="flex items-center justify-between mb-8 relative z-10">
        <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          Who to follow
        </h3>
        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest cursor-pointer hover:underline">View all</span>
      </div>

      <div className="space-y-4 relative z-10">
        {users.map((suggestedUser) => (
          <SuggestedUserRow key={suggestedUser.uid} suggestedUser={suggestedUser} currentUserUid={user?.uid || ''} />
        ))}
      </div>
    </div>
  );
};

export default SuggestedUsers;
