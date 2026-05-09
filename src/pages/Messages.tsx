import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Send, MoreVertical, Phone, Video, Image as ImageIcon, Paperclip, Smile, CheckCheck, MessageSquare, ChevronLeft, FileText, Clock, Check, Loader2, Trash2, X as CloseIcon, Maximize, Minimize } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { db, serverTimestamp, storage } from '../firebase';
import { supabase } from '../supabase';
import { collection, query, where, orderBy, onSnapshot, addDoc, doc, updateDoc, writeBatch, getDocs, increment, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useAuth } from '../context/AuthContext';
import { Chat, Message } from '../types';
import { safeToDate } from '../lib/utils';

export default function Messages() {
  const { user } = useAuth();
  const { chatId } = useParams<{ chatId: string }>();
  const navigate = useNavigate();
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploadingFile, setUploadingFile] = useState<File | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const [typingStatus, setTypingStatus] = useState<Record<string, boolean>>({});
  const [isTyping, setIsTyping] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'status'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const statusData: Record<string, boolean> = {};
      snapshot.docs.forEach(doc => statusData[doc.id] = doc.data().online);
      setOnlineUsers(statusData);
    }, (error) => {
      console.error("Error listening to status in Messages:", error);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Chat));
      setChats(chatData);
      
      // Extract typing status
      const typing: Record<string, boolean> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.typing) {
          Object.entries(data.typing).forEach(([uid, isTyping]) => {
            if (uid !== user.uid) {
              typing[doc.id] = isTyping as boolean;
            }
          });
        }
      });
      setTypingStatus(typing);
    }, (error) => {
      console.error("Error listening to chats:", error);
    });
    return () => unsubscribe();
  }, [user]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    
    if (!chatId || !user) return;
    
    if (!isTyping) {
      setIsTyping(true);
      updateDoc(doc(db, 'chats', chatId), {
        [`typing.${user.uid}`]: true
      }).catch(console.error);
    }
    
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      updateDoc(doc(db, 'chats', chatId), {
        [`typing.${user.uid}`]: false
      }).catch(console.error);
    }, 2000);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (file) {
                await handleFileUpload({ target: { files: [file] } } as any);
            }
        }
    }
  };

  useEffect(() => {
    if (!chatId || !user) return;
    const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('timestamp', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    }, (error) => {
      console.error("Error listening to messages:", error);
    });
    return () => unsubscribe();
  }, [chatId, user]);

  useEffect(() => {
    if (!user || !chatId) return;
    
    // Clear unread count for current user
    updateDoc(doc(db, 'chats', chatId), {
      [`unreadCount.${user.uid}`]: 0
    }).catch(console.error);

    const unseenMessages = messages.filter(msg => msg.senderId !== user.uid && !msg.seen);
    if (unseenMessages.length === 0) return;

    const batch = writeBatch(db);
    unseenMessages.forEach(msg => {
      batch.update(doc(db, 'chats', chatId, 'messages', msg.id), { seen: true });
    });
    batch.commit().catch(console.error);
  }, [messages, user, chatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[DEBUG] handleSend started. Input:", input.trim());
    if (!input.trim() || !user || !chatId) {
      console.log("[DEBUG] handleSend aborted: Missing input, user, or chatId");
      return;
    }

    setLoading(true); // LOADING STATE -> ON
    try {
      const currentChat = chats.find(c => c.id === chatId);
      const recipientId = currentChat?.participants.find(p => p !== user.uid);

      console.log("[DEBUG] Attempting to create message document...");
      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        chatId,
        senderId: user.uid,
        text: input.trim(),
        timestamp: serverTimestamp(),
        seen: false,
      });
      console.log("[DEBUG] Message document created successfully.");

      const updateData: any = {
        lastMessage: input.trim(),
        updatedAt: serverTimestamp(),
      };
      
      if (recipientId) {
        updateData[`unreadCount.${recipientId}`] = increment(1);
      }

      console.log("[DEBUG] Updating chat metadata...");
      await updateDoc(doc(db, 'chats', chatId), updateData);
      console.log("[DEBUG] Chat metadata updated.");
      setInput('');
    } catch (error) {
      console.error('[DEBUG] Error sending message:', error);
      alert("Failed to send message. Please check your connection.");
    } finally {
      console.log("[DEBUG] handleSend sequence finished. Loading turned OFF.");
      setLoading(false); // LOADING STATE -> OFF
    }
  };

  const deleteMessage = async (msgId: string) => {
    // 🛡️ Safe Deletion (Removing window.confirm for iframe compatibility)
    try {
      console.log(`[DEBUG] Attempting to delete message: ${msgId}`);
      await deleteDoc(doc(db, 'chats', chatId, 'messages', msgId));
      console.log("[DEBUG] Message deleted successfully.");
    } catch (error) {
      console.error("Error deleting message:", error);
      alert("Failed to delete message.");
    }
  };

  // 🚀 Fast Upload (Prioritizes Cloudinary/Supabase over Firebase to prevent CORS timeouts)
  const resilientUpload = async (file: File, chatId: string): Promise<string> => {
    const fileName = file.name || `attachment_${Date.now()}`;
    const storageRef = ref(storage, `chats/${chatId}/${Date.now()}_${fileName}`);
    
    const isImage = file.type.includes("image");
    const isPdf = file.type.includes("pdf") || file.name.toLowerCase().endsWith(".pdf");
    const isDoc = file.name.toLowerCase().endsWith(".doc") || file.name.toLowerCase().endsWith(".docx");

    const timeout = (ms: number) => new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Upload timed out")), ms)
    );

    // 🔥 1. Images: Cloudinary First (Extremely fast, no CORS issues)
    if (isImage) {
      console.log("[DEBUG] Step 4: Attempting Cloudinary Upload for Image...");
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", "unify_upload");

        const res = await Promise.race([
          fetch("https://api.cloudinary.com/v1_1/danovggjv/upload", {
            method: "POST",
            body: formData,
          }),
          timeout(10000)
        ]) as Response;

        if (res && res.ok) {
          const data = await res.json();
          console.log("[DEBUG] Step 5: Cloudinary Success.");
          return data.secure_url;
        }
      } catch (err: any) {
        console.warn("[DEBUG] Cloudinary failed.", err.message);
      }
    }

    // 🔥 2. Docs/PDFs: Try Supabase First
    if (!isImage && (isPdf || isDoc)) {
      console.log("[DEBUG] Step 4: Attempting Supabase Upload (Priority for Docs)...");
      try {
        const path = `chat_files/${chatId}/${Date.now()}_${fileName}`;
        const { error } = await supabase.storage
          .from("resources")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (!error) {
          const { data } = supabase.storage.from("resources").getPublicUrl(path);
          if (data?.publicUrl) {
            console.log("[DEBUG] Step 5: Supabase Success.");
            return data.publicUrl;
          }
        }
        console.warn("[DEBUG] Supabase failed, moving to next provider...", error?.message);
      } catch (err: any) {
        console.warn("[DEBUG] Supabase connection error.", err.message);
      }
    }

    // 🔥 3. Try Firebase Storage (Fallback, short timeout)
    console.log("[DEBUG] Step 4: Attempting Firebase Storage Upload...");
    try {
      const uploadTask = await Promise.race([
        uploadBytes(storageRef, file),
        timeout(8000)
      ]) as any;
      
      console.log("[DEBUG] Step 5: Firebase Upload Success.");
      return await getDownloadURL(uploadTask.ref);
    } catch (err: any) {
      console.warn("[DEBUG] Firebase failed (likely CORS or Timeout).", err.message);
    }

    // 🔥 4. Final Fallback: Cloudinary for non-images if everything else failed
    if (!isImage) {
      console.log("[DEBUG] Step 4 (Fallback): Attempting Cloudinary Upload for Generic File...");
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", "unify_upload");

        const res = await Promise.race([
          fetch("https://api.cloudinary.com/v1_1/danovggjv/upload", {
            method: "POST",
            body: formData,
          }),
          timeout(10000)
        ]) as Response;

        if (res && res.ok) {
          const data = await res.json();
          return data.secure_url;
        }
      } catch (err: any) {
        console.warn("[DEBUG] Cloudinary failed.", err.message);
      }
    }

    // 5. Final Fallback: Local Blobs (Sender-only persistence)
    console.log("[DEBUG] Step 4 (Fallback 2): Using local Blob URL (Offline mode).");
    const localUrl = URL.createObjectURL(file);
    return localUrl;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    
    // Step 1: User selects file
    console.log("[DEBUG] Step 1: File selection detected.");
    if (!file) {
      console.log("[DEBUG] Aborted: No file selected.");
      return;
    }

    // Stop early for massive files
    if (file.size > 25 * 1024 * 1024) {
      alert("File is too large (max 25MB)");
      return;
    }

    if (!user || !chatId) {
      console.error("[DEBUG] Aborted: User or chatId missing.");
      return;
    }

    // Step 2: Optimistic UI Setup
    console.log("[DEBUG] Step 2: Setting up optimistic upload.");
    setUploadingFile(null); // Don't block UI input
    if (fileInputRef.current) fileInputRef.current.value = '';

    const fileType = file.type.startsWith('image/') ? 'image' : 
                     file.type.includes('pdf') ? 'pdf' : 
                     file.type.includes('word') || file.type.includes('officedocument') ? 'document' : 'file';
    
    const fileName = file.name || `attachment_${Date.now()}`;
    const localUrl = URL.createObjectURL(file);
    let tempMessageId = '';

    // Step 3: Create Placeholder Firestore message instantly
    try {
      console.log("[DEBUG] Step 3: Writing placeholder to Firestore...");
      const docRef = await addDoc(collection(db, 'chats', chatId, 'messages'), {
        chatId,
        senderId: user.uid,
        text: fileName + " (Uploading...)",
        timestamp: serverTimestamp(),
        seen: false,
        fileUrl: localUrl,
        fileType,
        isUploading: true, // Optimistic flag
        isOfflineMode: true
      });
      tempMessageId = docRef.id;
    } catch (err: any) {
      console.error("[DEBUG] Initial DB write failed:", err.message);
      alert("Failed to send message immediately. Check connection.");
      return;
    }

    try {
      // Step 4: Background resilient upload
      console.log("[DEBUG] Step 4: Resilient Upload sequence started in background.");
      const fileUrl = await resilientUpload(file, chatId);
      const isLocal = fileUrl.startsWith('blob:');

      // Step 5: Update the message with real URL
      console.log("[DEBUG] Step 5: Updating Firestore message with final URL...");
      await updateDoc(doc(db, 'chats', chatId, 'messages', tempMessageId), {
        fileUrl,
        isUploading: false,
        text: fileName + (isLocal ? " (Local Preview)" : ""),
        isOfflineMode: isLocal
      });

      // Update chat metadata
      const currentChat = chats.find(c => c.id === chatId);
      const recipientId = currentChat?.participants.find(p => p !== user.uid);
      const updateData: any = {
        lastMessage: `Sent a ${fileType}: ${fileName}`,
        updatedAt: serverTimestamp(),
      };

      if (recipientId) {
        updateData[`unreadCount.${recipientId}`] = increment(1);
      }

      await updateDoc(doc(db, 'chats', chatId), updateData);
      console.log("[DEBUG] SUCCESS: File metadata fully updated.");

      if (isLocal) {
        alert("Warning: Storage temporarily unavailable. File visible locally but may not sync.");
      }

    } catch (error: any) {
      console.error("[DEBUG] FATAL: File flow failed completely.", error);
      // Failsafe: Optional message update
      try {
        await updateDoc(doc(db, 'chats', chatId, 'messages', tempMessageId), {
          text: fileName + " (Upload failed)",
          isUploading: false
        });
      } catch(e) {}
    }
  };

  const filteredChats = chats.filter(chat => 
    chat.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={clsx(
      "flex gap-0 md:gap-6 mx-auto px-0 sm:px-6 py-0 md:py-2 overflow-hidden transition-all duration-500",
      isFullscreen 
        ? "fixed inset-0 z-50 bg-bg-light dark:bg-bg-dark h-screen w-screen max-w-none pt-4 pb-4 md:pt-6 md:pb-6" 
        : "h-[calc(100vh-12rem)] md:h-[75vh] min-h-[400px] max-w-screen-2xl"
    )}>
      {/* Chat List Sidebar */}
      <div className={clsx(
        "w-full md:w-80 lg:w-96 flex-col gap-6 relative z-10 shrink-0",
        chatId ? "hidden md:flex" : "flex",
        isFullscreen && "md:hidden" // Hide sidebar on desktop if fullscreen
      )}>
        <div className="space-y-6">
          <div className="flex flex-col gap-2">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 px-3 py-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 w-fit shadow-sm"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
              <span className="text-[10px] font-black uppercase tracking-widest opacity-60">Communication Protocol Active</span>
            </motion.div>
            <h1 className="text-5xl font-display font-bold text-slate-900 dark:text-white tracking-tighter leading-none">
              Nexus <br />
              <span className="opacity-30">Matrix</span>
            </h1>
          </div>
          
          <div className="relative group">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search matrix nodes..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl pl-14 pr-6 py-4 text-sm font-medium focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/30 transition-all shadow-sm placeholder:text-slate-400 dark:text-white"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 pr-3 custom-scrollbar basis-0 min-h-0">
          {filteredChats.map((chat, index) => {
            const unread = chat.unreadCount[user.uid] || 0;
            const otherParticipantId = chat.participants.find(p => p !== user.uid);
            const otherParticipantName = chat.participantNames[otherParticipantId || ''] || 'Unknown';
            const isOnline = onlineUsers[otherParticipantId || ''];
            
            return (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                key={chat.id}
                onClick={() => navigate(`/messages/${chat.id}`)}
                className={`w-full group p-5 rounded-[2.5rem] flex items-center gap-5 transition-all duration-500 border cursor-pointer ${
                  chatId === chat.id 
                    ? 'bg-white dark:bg-slate-900 border-indigo-500/30 shadow-2xl shadow-indigo-500/10' 
                    : 'bg-white/40 dark:bg-slate-900/40 border-slate-50 dark:border-slate-800 hover:border-indigo-500/20 hover:bg-white dark:hover:bg-slate-900'
                }`}
              >
                <div className="relative flex-shrink-0">
                  <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-3xl overflow-hidden border-2 border-white dark:border-slate-900 group-hover:rotate-6 transition-transform">
                    <img 
                      src={`https://ui-avatars.com/api/?name=${otherParticipantName}&background=random`} 
                      className="w-full h-full object-cover" 
                      alt=""
                    />
                  </div>
                  {isOnline && (
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-indigo-500 border-2 border-white dark:border-slate-900 rounded-full shadow-lg"></div>
                  )}
                </div>
                
                <div className="flex-1 text-left min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <h3 className="font-bold text-slate-900 dark:text-white truncate text-base tracking-tight">{otherParticipantName}</h3>
                    <span className="text-[10px] font-mono opacity-30">
                      {chat.updatedAt ? format(safeToDate(chat.updatedAt) || new Date(), 'HH:mm') : ''}
                    </span>
                  </div>
                  <div className={clsx(
                    "text-xs truncate font-medium flex items-center gap-2",
                    unread > 0 ? "text-indigo-500 font-bold" : "text-slate-400"
                  )}>
                    {unread > 0 && <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>}
                    {chat.lastMessage}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Primary Communication Interface */}
      <div className={clsx(
        "flex-1 bg-white/60 dark:bg-slate-900/60 backdrop-blur-3xl rounded-3xl md:rounded-[2.5rem] border border-slate-100 dark:border-slate-800 overflow-hidden shadow-2xl relative",
        !chatId ? "hidden md:flex flex-col" : "flex flex-col w-full"
      )}>
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full -mr-48 -mt-48 blur-[100px] pointer-events-none"></div>
        {chatId ? (
          <>
            <div className="px-4 md:px-6 py-4 md:py-5 border-b border-slate-50 dark:border-slate-800/50 flex items-center justify-between relative z-10 shrink-0">
              <div className="flex items-center gap-4 md:gap-6">
                <button onClick={() => navigate('/messages')} className="md:hidden p-2.5 bg-white xl:bg-slate-50 dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700"><ChevronLeft className="w-5 h-5" /></button>
                <div className="flex items-center gap-3 md:gap-4">
                  {(() => {
                    const currentChat = chats.find(c => c.id === chatId);
                    const otherParticipantId = currentChat?.participants.find(p => p !== user.uid);
                    const isOtherOnline = onlineUsers[otherParticipantId || ''];
                    const otherParticipantName = currentChat?.participantNames[otherParticipantId || ''] || 'Active Node';
                    return (
                      <>
                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                          <img src={`https://ui-avatars.com/api/?name=${otherParticipantName}&background=random`} className="w-full h-full object-cover" alt="" />
                        </div>
                        <div>
                          <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white">{otherParticipantName}</h3>
                          <div className="flex items-center gap-2">
                            <div className={clsx("w-1.5 h-1.5 rounded-full", isOtherOnline ? "bg-indigo-500": "bg-slate-300")}></div>
                            <span className="text-micro font-bold opacity-60 uppercase tracking-widest">
                              {typingStatus[chatId] ? 'Synchronizing...' : (isOtherOnline ? 'Linked' : 'Dormant')}
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="hidden md:block p-4 text-slate-400 hover:text-indigo-500 transition-colors" onClick={() => setIsFullscreen(!isFullscreen)}>
                  {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                </button>
                <div className="hidden md:block w-[1px] h-6 bg-slate-200 dark:bg-slate-700"></div>
                <button className="p-4 text-slate-400 hover:text-indigo-500 transition-colors"><Phone className="w-5 h-5" /></button>
                <button className="p-4 text-slate-400 hover:text-indigo-500 transition-colors"><Video className="w-5 h-5" /></button>
                <button className="p-4 text-slate-400 hover:text-indigo-500 transition-colors"><MoreVertical className="w-5 h-5" /></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 pb-2 space-y-6 custom-scrollbar relative z-10 basis-0 min-h-0">
              <div className="text-center py-4">
                <div className="inline-flex items-center gap-4 px-6 py-2 bg-slate-50 dark:bg-slate-800 rounded-full border border-slate-100 dark:border-slate-700 text-micro opacity-30">
                  Encryption Layer Active
                </div>
              </div>
              
              {messages.map((msg, i) => {
                const isMine = msg.senderId === user.uid;
                const showAvatar = i === 0 || messages[i-1].senderId !== msg.senderId;
                const messageDate = safeToDate(msg.timestamp);
                const prevMessageDate = i > 0 ? safeToDate(messages[i-1].timestamp) : null;
                const showDateSeparator = !prevMessageDate || (messageDate && messageDate.toDateString() !== prevMessageDate.toDateString());
                
                return (
                  <React.Fragment key={msg.id}>
                    {showDateSeparator && messageDate && (
                      <div className="flex justify-center my-8">
                        <div className="px-4 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[10px] font-black uppercase tracking-[2px] opacity-40">
                          {format(messageDate, 'MMMM d, yyyy')}
                        </div>
                      </div>
                    )}
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className={clsx(
                        "flex items-end gap-5",
                        isMine ? 'flex-row-reverse' : 'flex-row'
                      )}
                    >
                    {!isMine && (
                      <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex-shrink-0 border border-slate-200 overflow-hidden">
                        {showAvatar && <img src={`https://ui-avatars.com/api/?name=Active&background=random`} className="w-full h-full object-cover" alt="" />}
                      </div>
                    )}
                    <div className={clsx(
                      "max-w-[80%] md:max-w-[70%] space-y-2 group/msg relative",
                      isMine ? 'items-end' : 'items-start'
                    )}>
                      {isMine && (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMessage(msg.id);
                          }}
                          className="absolute -left-12 top-1/2 -translate-y-1/2 p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-full opacity-0 group-hover/msg:opacity-100 transition-all z-[100] cursor-pointer touch-manipulation shadow-sm bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800"
                          title="Unsend message"
                        >
                          <Trash2 className="w-4 h-4 pointer-events-none" />
                        </button>
                      )}
                      <div className={clsx(
                        "p-4 px-6 text-[15px] leading-relaxed relative",
                        isMine 
                          ? 'bg-indigo-600 text-white rounded-[1.5rem] rounded-tr-none shadow-indigo-500/10' 
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-[1.5rem] rounded-tl-none border border-slate-100 dark:border-slate-700 shadow-sm'
                      )}>
                        {msg.fileUrl ? (
                          msg.fileType === 'image' ? (
                            <div className="space-y-3">
                              <a href={msg.fileUrl} target="_blank" rel="noreferrer" className="block relative group cursor-zoom-in">
                                <img src={msg.fileUrl} alt="file" className={clsx("max-w-full max-h-64 object-contain rounded-xl shadow-md border border-white/10 mx-auto transition-all", msg.isUploading ? "opacity-30 mix-blend-luminosity grayscale" : "bg-black/20 group-hover:brightness-75")} referrerPolicy="no-referrer" />
                                {msg.isUploading ? (
                                  <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="p-3 bg-black/60 rounded-full text-white backdrop-blur-md">
                                      <Loader2 className="w-6 h-6 animate-spin" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <div className="p-2 bg-black/50 rounded-full text-white">
                                      <Search className="w-5 h-5" />
                                    </div>
                                  </div>
                                )}
                              </a>
                              <p className="text-xs opacity-80">{msg.text}</p>
                            </div>
                          ) : (
                            <a href={msg.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-4 px-4 py-3 bg-white/10 dark:bg-slate-900/50 rounded-xl hover:bg-white/20 transition-all border border-white/5 relative overflow-hidden">
                              <div className="w-10 h-10 bg-indigo-500/20 rounded-lg flex items-center justify-center relative z-10">
                                {msg.isUploading ? <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" /> : <FileText className="w-5 h-5 text-indigo-400" />}
                              </div>
                              <div className="flex flex-col min-w-0 relative z-10">
                                <span className="font-bold text-xs truncate">{msg.text}</span>
                                <span className="text-[10px] opacity-50 uppercase tracking-wider">{msg.isUploading ? "Uploading Data Phase..." : "Open Document"}</span>
                              </div>
                              {msg.isUploading && (
                                <div className="absolute inset-0 bg-white/5 animate-pulse" />
                              )}
                            </a>
                          )
                        ) : (
                          <p className="font-medium tracking-normal whitespace-pre-wrap">{msg.text}</p>
                        )}
                          <div className={clsx(
                            "flex items-center gap-2 mt-2 text-[9px] font-bold tracking-wider uppercase",
                            isMine ? 'justify-end text-white/60' : 'justify-start text-slate-400'
                          )}>
                            {!msg.timestamp ? (
                              <div className="flex items-center gap-1.5 font-bold tracking-[3px]">
                                <span>Wait</span>
                                <Loader2 className="w-3 h-3 animate-spin opacity-50" />
                              </div>
                            ) : (
                              <>
                                {format(safeToDate(msg.timestamp)!, 'HH:mm')}
                                {isMine && (
                                  <div className="flex items-center ml-1">
                                    {msg.seen ? (
                                      <CheckCheck className="w-4 h-4 text-indigo-400 stroke-[3px]" />
                                    ) : (
                                      <Check className="w-4 h-4 text-white/40 stroke-[3px]" />
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                      </div>
                    </div>
                    </motion.div>
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 md:p-6 relative z-10 shrink-0">
              <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-2 md:gap-4 items-center p-1.5 md:p-2 bg-white dark:bg-slate-900 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-xl md:shadow-2xl">
                <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*,.pdf,.doc,.docx,.txt" className="hidden" />
                <button 
                  type="button" 
                  disabled={loading}
                  onClick={() => fileInputRef.current?.click()} 
                  className="p-3 md:p-4 text-slate-400 hover:text-indigo-500 transition-colors bg-slate-50 dark:bg-slate-800 rounded-full md:rounded-[2rem] disabled:opacity-50 relative overflow-hidden"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 md:w-6 md:h-6 animate-spin text-indigo-500" />
                  ) : (
                    <Paperclip className="w-5 h-5 md:w-6 md:h-6" />
                  )}
                </button>
        <input
          value={input}
          onChange={handleInputChange}
          onPaste={handlePaste}
          placeholder="Type a message..."
          className="flex-1 bg-transparent py-3 md:py-4 px-2 md:px-4 text-base md:text-lg font-medium text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/40 outline-none border-none min-w-0"
        />
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white p-3 md:p-4 lg:p-5 rounded-full md:rounded-[2rem] shadow-lg md:shadow-xl shadow-indigo-500/20 disabled:opacity-20 disabled:grayscale transition-all"
                >
                  <Send className="w-5 h-5 md:w-6 md:h-6" />
                </motion.button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-20 text-center">
            <div className="w-40 h-40 bg-slate-50 dark:bg-slate-800 rounded-[3rem] flex items-center justify-center mb-10 shadow-inner">
              <MessageSquare className="w-16 h-16 text-slate-200 dark:text-slate-700" />
            </div>
            <h3 className="text-3xl font-display font-bold text-slate-900 dark:text-white mb-4">No Matrix Link Established</h3>
            <p className="text-slate-500 dark:text-slate-400 max-w-sm text-lg leading-relaxed font-medium">
              Establish a link with a peer to begin synchronized operations.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
