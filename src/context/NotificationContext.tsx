import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, MessageSquare, UserPlus, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'message' | 'system' | 'join';
  icon?: React.ReactNode;
}

interface NotificationContextType {
  showNotification: (notification: Omit<Notification, 'id'>) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const showNotification = useCallback((notif: Omit<Notification, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    setNotifications(prev => [...prev, { ...notif, id }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000); // 4 seconds
  }, []);

  const lastNotified = useRef<Record<string, { lastMessage: string; unread: number }>>({});

  // Listen for new messages across all chats
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid)
    );

    let isInitialLoad = true;
    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        const chatData = change.doc.data();
        const chatId = change.doc.id;
        const unread = chatData.unreadCount?.[user.uid] || 0;
        const prev = lastNotified.current[chatId];

        if (change.type === 'added') {
          lastNotified.current[chatId] = { lastMessage: chatData.lastMessage, unread };
        } else if (change.type === 'modified') {
          const isNewMessage = unread > 0 && (
            !prev || 
            unread > prev.unread || 
            (chatData.lastMessage !== prev.lastMessage && unread >= prev.unread)
          );

          if (isNewMessage && !isInitialLoad) {
            const otherId = chatData.participants.find((p: string) => p !== user.uid);
            const senderName = chatData.participantNames?.[otherId] || 'Unknown Unit';
            
            showNotification({
              title: 'New Message',
              message: `${senderName}: ${chatData.lastMessage}`,
              type: 'message',
              icon: <MessageSquare className="w-4 h-4 text-emerald-500" />
            });
          }
          lastNotified.current[chatId] = { lastMessage: chatData.lastMessage, unread };
        }
      });
      isInitialLoad = false;
    });

    return () => unsubscribe();
  }, [user, showNotification]);

  // Listen for new members in user's projects
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'projects'),
      where('createdBy', '==', user.uid)
    );

    const projectMemberCounts = new Map<string, number>();
    let isInitialLoadProject = true;

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        const data = change.doc.data();
        const memberCount = data.members?.length || 0;
        const projectId = change.doc.id;

        if (change.type === 'added') {
          projectMemberCounts.set(projectId, memberCount);
        } else if (change.type === 'modified') {
          const prevCount = projectMemberCounts.get(projectId) || 0;
          if (memberCount > prevCount && !isInitialLoadProject) {
            showNotification({
              title: 'Project Update',
              message: `Someone joined your project: ${data.title}`,
              type: 'join',
              icon: <UserPlus className="w-4 h-4 text-emerald-500" />
            });
          }
          projectMemberCounts.set(projectId, memberCount);
        }
      });
      isInitialLoadProject = false;
    });

    return () => unsubscribe();
  }, [user, showNotification]);

  return (
    <NotificationContext.Provider value={{ showNotification }}>
      {children}
      <div className="fixed bottom-8 right-8 z-[200] flex flex-col gap-4 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {notifications.map((notif) => (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.9, transition: { duration: 0.2 } }}
              className="pointer-events-auto bg-slate-900 dark:bg-white text-white dark:text-slate-900 p-5 rounded-[2rem] shadow-2xl border border-white/10 dark:border-slate-200 flex items-start gap-4 backdrop-blur-xl"
            >
              <div className="w-10 h-10 bg-emerald-500/10 rounded-2xl flex items-center justify-center shrink-0">
                {notif.icon || <Bell className="w-5 h-5 text-emerald-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-display font-bold text-sm tracking-tight">{notif.title}</h4>
                <p className="text-xs opacity-60 font-medium truncate">{notif.message}</p>
              </div>
              <button 
                onClick={() => setNotifications(prev => prev.filter(n => n.id !== notif.id))}
                className="p-1 hover:bg-white/10 dark:hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-4 h-4 opacity-40" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
};
