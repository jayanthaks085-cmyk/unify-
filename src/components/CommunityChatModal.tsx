import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Image as ImageIcon, Paperclip, FileText, Trash2, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, serverTimestamp, storage } from '../firebase';
import { supabase } from '../supabase';
import { collection, addDoc, query, orderBy, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useAuth } from '../context/AuthContext';
import { CommunityMessage } from '../types';

interface CommunityChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  communityId: string;
}

export default function CommunityChatModal({ isOpen, onClose, communityId }: CommunityChatModalProps) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const messagesRef = collection(db, 'communities', communityId, 'messages');
    const q = query(messagesRef, orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CommunityMessage));
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [isOpen, communityId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    
    // Step 1: User selects file
    console.log("[DEBUG-COMMUNITY] Step 1: File selection detected.");

    if (!file || !user || !profile) {
      console.log("[DEBUG-COMMUNITY] Aborted: missing file, user, or profile.");
      return;
    }

    // Step 2: Store in local context and turn ON loading
    setLoading(true); // LOADING STATE -> ON
    console.log("[DEBUG-COMMUNITY] Step 2: Loading State turned ON.");

    try {
      // Step 3: Upload function called
      console.log("[DEBUG-COMMUNITY] Step 3: Resilient Upload sequence started.");
      const fileUrl = await resilientUpload(file, communityId);
      
      const fileType = file.type.startsWith('image/') ? 'image' : 
                       file.type.includes('pdf') ? 'pdf' : 'document';

      const isLocal = fileUrl.startsWith('blob:');

      // Step 6: Message created with file URL
      console.log("[DEBUG-COMMUNITY] Step 6: Creating message in Firestore...");
      await handleSend({} as React.FormEvent, fileUrl, fileType);
      console.log("[DEBUG-COMMUNITY] Upload Flow Success: File sent.");

      if (isLocal) {
        alert("Note: File is sent as a local preview due to cloud storage CORS limits.");
      }

    } catch (error: any) {
      console.error('[DEBUG-COMMUNITY] FATAL: Upload sequence failed.', error);
      alert(`Community Error: ${error.message || "Unable to process file."}`);
    } finally {
      // Step 7: Loading state turned OFF
      console.log("[DEBUG-COMMUNITY] Step 7: FINALIZING. Loading state turned OFF.");
      if (e.target) e.target.value = '';
      setLoading(false);
    }
  };

  const handleSend = async (e: React.FormEvent, fileUrl?: string, fileType?: string) => {
    if (e && e.preventDefault) e.preventDefault();
    console.log("[DEBUG-COMMUNITY] handleSend called. Input:", input.trim(), "File:", fileUrl);
    
    if ((!input.trim() && !fileUrl) || !user || !profile) {
      console.log("[DEBUG-COMMUNITY] handleSend aborted: Missing requirements.");
      return;
    }

    setLoading(true);
    try {
      console.log("[DEBUG-COMMUNITY] Attempting Firestore write...");
      await addDoc(collection(db, 'communities', communityId, 'messages'), {
        communityId,
        senderId: user.uid,
        senderName: profile.displayName,
        senderPhoto: profile.photoURL || '',
        content: input.trim() || (fileType ? `Sent a ${fileType}` : ''),
        fileUrl: fileUrl || null,
        fileType: fileType || (fileUrl ? 'image' : null),
        createdAt: serverTimestamp(),
      });
      console.log("[DEBUG-COMMUNITY] Firestore write complete.");
      setInput('');
    } catch (error) {
      console.error('[DEBUG-COMMUNITY] Message send error:', error);
      alert("Failed to send message to community.");
    } finally {
      console.log("[DEBUG-COMMUNITY] handleSend finished. Loading OFF.");
      setLoading(false);
    }
  };

  const deleteCommunityMessage = async (msgId: string) => {
    // 🛡️ Safe Deletion (Removing window.confirm for iframe compatibility)
    try {
      console.log(`[DEBUG-COMMUNITY] Attempting to delete message: ${msgId}`);
      await deleteDoc(doc(db, 'communities', communityId, 'messages', msgId));
      console.log("[DEBUG-COMMUNITY] Message deleted successfully.");
    } catch (error) {
      console.error("Error deleting community message:", error);
      alert("Failed to delete message.");
    }
  };

  // 🚀 Resilient Upload (Tries Supabase -> Firebase -> Cloudinary -> Local Fallback)
  const resilientUpload = async (file: File, communityId: string): Promise<string> => {
    const fileName = file.name || `attachment_${Date.now()}`;
    const isImage = file.type.includes("image");
    const isPdf = file.type.includes("pdf") || file.name.toLowerCase().endsWith(".pdf");
    const isDoc = file.name.toLowerCase().endsWith(".doc") || file.name.toLowerCase().endsWith(".docx");

    // Timeout helper
    const timeout = (ms: number) => new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Upload timed out")), ms)
    );

    // 🔥 1. Try Supabase for PDF/DOCs
    if (!isImage && (isPdf || isDoc)) {
      console.log("[DEBUG-COMMUNITY] Step 4: Attempting Supabase Upload...");
      try {
        const path = `community_files/${communityId}/${Date.now()}_${fileName}`;
        const { error } = await supabase.storage
          .from("resources")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (!error) {
          const { data } = supabase.storage.from("resources").getPublicUrl(path);
          if (data?.publicUrl) return data.publicUrl;
        }
      } catch (err: any) {
        console.warn("[DEBUG-COMMUNITY] Supabase failed, trying fallback...");
      }
    }

    // 2. Try Cloudinary (Standard HTTPS POST - 20s timeout)
    console.log("[DEBUG-COMMUNITY] Step 4: Attempting Cloudinary Upload...");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", "unify_upload");

      const res = await Promise.race([
        fetch("https://api.cloudinary.com/v1_1/danovggjv/upload", {
          method: "POST",
          body: formData,
        }),
        timeout(20000)
      ]) as Response;

      if (res && res.ok) {
        const data = await res.json();
        return data.secure_url;
      }
    } catch (err: any) {
      console.warn("[DEBUG-COMMUNITY] Cloudinary failed.", err.message);
    }

    // 3. Final Fallback: Local Blobs
    return URL.createObjectURL(file);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-white/5 backdrop-blur-3xl rounded-[2.5rem] w-full max-w-lg shadow-2xl border border-white/10 flex flex-col h-[70vh] overflow-hidden"
        >
          <div className="flex justify-between items-center p-8 border-b border-white/5 bg-white/5 shrink-0">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/20">
                <MessageSquare className="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-white tracking-tight">Community Chat</h2>
                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Real-time Messaging</p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="p-3 bg-white/5 rounded-xl text-slate-400 hover:text-white transition-colors border border-white/5 hover:rotate-90 transition-transform"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar bg-black/20">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-40">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                  <Send className="w-6 h-6 text-slate-500" />
                </div>
                <p className="text-sm font-medium text-slate-400">Send the first message...</p>
              </div>
            )}
            
            {messages.map((msg, i) => {
              const isMine = msg.senderId === user?.uid;
              const showAvatar = i === 0 || messages[i-1].senderId !== msg.senderId;
              
              return (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={msg.id} 
                  className={`flex items-start gap-4 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  {!isMine && showAvatar && (
                    <motion.div 
                      whileHover={{ scale: 1.1 }}
                      className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 flex-shrink-0 shadow-lg"
                    >
                      <img src={msg.senderPhoto || `https://ui-avatars.com/api/?name=${msg.senderName}&background=random`} alt="" className="w-full h-full object-cover" />
                    </motion.div>
                  )}
                  {!isMine && !showAvatar && <div className="w-10" />}
                  
                  <div className={`max-w-[80%] space-y-1.5 group relative ${isMine ? 'items-end' : 'items-start'}`}>
                    {isMine && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCommunityMessage(msg.id);
                        }}
                        className="absolute -left-12 top-1/2 -translate-y-1/2 p-2.5 text-slate-500 hover:text-red-500 hover:bg-red-500/10 rounded-xl opacity-0 group-hover:opacity-100 transition-all z-10 border border-white/5 bg-white/5 backdrop-blur-md shadow-xl"
                        title="Delete message"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    
                    <div className={`px-5 py-3.5 rounded-2xl shadow-xl backdrop-blur-xl border ${
                      isMine 
                        ? 'bg-indigo-600 text-white rounded-tr-none border-indigo-400/50 shadow-indigo-500/10' 
                        : 'bg-white/10 text-white rounded-tl-none border-white/10'
                    }`}>
                      {!isMine && showAvatar && (
                        <p className="text-[9px] font-black uppercase tracking-widest mb-1 text-indigo-400">
                          {msg.senderName}
                        </p>
                      )}
                      
                      {msg.fileUrl && (
                        <div className="mb-3">
                          {msg.fileType === 'image' || !msg.fileType ? (
                            <a href={msg.fileUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-white/10 bg-black/20">
                               <img 
                                 src={msg.fileUrl} 
                                 alt="Transmission" 
                                 className="max-w-full h-auto hover:brightness-110 hover:scale-105 transition-all duration-500" 
                                 referrerPolicy="no-referrer" 
                               />
                            </a>
                          ) : (
                            <a href={msg.fileUrl} target="_blank" rel="noreferrer" className="flex items-center gap-4 p-4 bg-black/30 rounded-xl border border-white/5 hover:bg-black/50 transition-all">
                               <div className="w-10 h-10 bg-indigo-500/20 rounded-lg flex items-center justify-center shrink-0">
                                  <FileText className="w-5 h-5 text-indigo-400" />
                               </div>
                               <div className="min-w-0">
                                 <p className="text-xs font-bold text-white truncate max-w-[140px]">
                                   {msg.content?.startsWith('Sent a') ? 'Shared Document' : msg.content}
                                 </p>
                                 <p className="text-[8px] font-black text-indigo-500/60 uppercase tracking-widest uppercase">Attachment</p>
                               </div>
                            </a>
                          )
                        }
                        </div>
                      )}
                      
                      {msg.content && !msg.content.startsWith('Sent a') && (
                        <p className="text-sm font-medium leading-relaxed tracking-wide">{msg.content}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="p-8 border-t border-white/5 bg-white/5 relative z-20">
            <div className="flex gap-4 items-center">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*,.pdf,.doc,.docx,.txt"
                className="hidden"
              />
              <motion.button 
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                type="button" 
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="p-4 bg-white/5 hover:bg-indigo-500/10 text-slate-400 hover:text-indigo-400 border border-white/10 rounded-2xl transition-all disabled:opacity-50 shadow-lg"
               >
                 <Paperclip className="w-6 h-6" />
               </motion.button>
              
              <div className="flex-1 relative flex items-center">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type a message..."
                  disabled={loading}
                  className="w-full bg-black/40 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder:text-slate-600 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all text-sm font-medium pr-16 shadow-inner"
                />
                <button
                  type="submit"
                  disabled={loading || (!input.trim())}
                  className="absolute right-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all disabled:opacity-50 shadow-xl shadow-indigo-500/30"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
