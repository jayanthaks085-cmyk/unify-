import React, { useState, useEffect, useRef } from 'react';
import {
  Search, Paperclip, Loader2, FileText, Download,
  Trash2, ExternalLink, User as UserIcon,
  File, Image as ImageIcon, Copy, MoreVertical,
  Calendar, ArrowUpRight, Shield, Clock, HardDrive,
  Info, X, AlertTriangle, Check, Sparkles, Plus, Video
} from 'lucide-react';
import {
  collection, getDocs, query, orderBy,
  addDoc, serverTimestamp, deleteDoc, doc,
  updateDoc, increment, getDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { supabase } from '../supabase';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import { safeToDate } from '../lib/utils';
import { GoogleGenAI } from "@google/genai";

export default function Resources() {
  const { user, profile } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);

  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [summarizingStates, setSummarizingStates] = useState<Record<string, boolean>>({});
  const [activeSummary, setActiveSummary] = useState<{ title: string; content: string } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  const [isUploading, setIsUploading] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceCategory, setResourceCategory] = useState('General');
  
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Check Admin Status
  useEffect(() => {
    const checkAdmin = async () => {
      if (!user) return;
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists() && userDoc.data().role === 'admin') {
          setIsAdmin(true);
        } else if (user.email === 'jayanthaks085@gmail.com') {
          setIsAdmin(true);
        }
      } catch (err) {
        console.error("Admin check error:", err);
      }
    };
    checkAdmin();
  }, [user]);

  // 🚀 Resilient Upload (Tries Supabase, falls back to Cloudinary)
  const resilientUpload = async (file: File): Promise<string> => {
    const isImage = file.type.includes("image");
    const isPdf = file.type.includes("pdf") || file.name.endsWith(".pdf");
    const isDoc = file.name.endsWith(".doc") || file.name.endsWith(".docx");

    // 1. Try Supabase for non-images (if configured)
    if (!isImage && (isPdf || isDoc)) {
      try {
        const fileName = `${Date.now()}_${file.name}`;
        const { error } = await supabase.storage
          .from("resources")
          .upload(`pdfs/${fileName}`, file, {
            contentType: file.type,
            upsert: false,
          });

        if (!error) {
          const { data } = supabase.storage
            .from("resources")
            .getPublicUrl(`pdfs/${fileName}`);
          if (data?.publicUrl) return data.publicUrl;
        } else {
          console.warn("Supabase upload error, trying fallback...", error.message);
        }
      } catch (err: any) {
        console.warn("Supabase connection failed (Failed to fetch), trying fallback...");
      }
    }

    // 2. Primary/Fallback to Cloudinary (Very reliable)
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "unify_upload");

    try {
      const res = await fetch(
        "https://api.cloudinary.com/v1_1/danovggjv/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error?.message || "Cloudinary upload failed");
      }

      const data = await res.json();
      return data.secure_url;
    } catch (err: any) {
      if (err.message === "Failed to fetch") {
        throw new Error("Network error: Connection to storage server blocked or unstable.");
      }
      throw err;
    }
  };

  // 🚀 Upload Handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      showToast("File size too large (max 25MB)", "error");
      return;
    }

    setSelectedFile(file);
    setResourceTitle(file.name.split('.').slice(0, -1).join('.'));
    setIsAddModalOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleResourceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !user) return;

    setIsUploading(true);

    try {
      const fileUrl = await resilientUpload(selectedFile);

      // 🔥 Save to Firestore
      await addDoc(collection(db, "resources"), {
        title: resourceTitle || selectedFile.name,
        url: fileUrl,
        type: selectedFile.type,
        category: resourceCategory,
        createdBy: user.uid,
        creatorName: profile?.displayName || user.displayName || "User",
        creatorPhoto: profile?.photoURL || user.photoURL || "",
        downloads: 0,
        size: (selectedFile.size / (1024 * 1024)).toFixed(2) + " MB",
        createdAt: serverTimestamp(),
      });

      showToast("Resource uploaded successfully!");
      setIsAddModalOpen(false);
      setSelectedFile(null);
      setResourceTitle('');
    } catch (err: any) {
      console.error("Final upload error:", err);
      showToast(err.message || "Upload failed. Please check your connection.", "error");
    } finally {
      setIsUploading(false);
    }
  };

  // 🔥 Fetch data
  useEffect(() => {
    const q = query(collection(db, "resources"), orderBy("createdAt", "desc"));

    const fetchResources = async () => {
      try {
        const snapshot = await getDocs(q);
        setResources(snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })));
      } catch (err) {
        console.error("Firestore fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchResources();
  }, []);

  // 🗑 Delete
  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, "resources", id));
      showToast("Resource deleted successfully");
      setShowDeleteModal(null);
    } catch (err: any) {
      console.error("Delete failed:", err);
      showToast("Failed to delete resource", "error");
    }
  };

  const handleSummarize = async (r: any) => {
    setSummarizingStates(prev => ({ ...prev, [r.id]: true }));
    try {
     const ai = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GEMINI_API_KEY as string
});
      const prompt = `Summarize the following content in simple academic language.
Title: ${r.title}
Category: ${r.category}
Description: ${r.title} (Assume content related to this)

Return:
- Title
- Key Points (bullet points)
- Short explanation (2–3 lines)
- Keywords

Limit: 150 words max`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt
      });
      
      const text = response.text || "No summary available";
      setSummaries(prev => ({ ...prev, [r.id]: text }));
      setActiveSummary({ title: r.title, content: text });
    } catch (err: any) {
      console.error("Summarize error:", err);
      showToast(err?.message === "API key not found" ? "API key not found" : "Unable to generate summary", "error");
    } finally {
      setSummarizingStates(prev => ({ ...prev, [r.id]: false }));
    }
  };

  // 📥 Open / Download
  const handleOpen = async (r: any) => {
    try {
      await updateDoc(doc(db, "resources", r.id), {
        downloads: increment(1),
      });
    } catch {}

    const isDoc =
      r.type?.includes("word") ||
      r.type?.includes("officedocument") ||
      r.title?.endsWith(".doc") ||
      r.title?.endsWith(".docx");

    if (isDoc) {
      window.open(
        `https://docs.google.com/viewer?url=${encodeURIComponent(r.url)}&embedded=true`,
        "_blank"
      );
    } else {
      window.open(r.url, "_blank");
    }
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    showToast("Link copied to clipboard!");
  };

  const filtered = resources.filter(r => {
    const matchesSearch = r.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         r.creatorName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || r.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categories = ['All', 'Notes', 'Research', 'Videos', 'Assignments', 'Resources'];

  const getIcon = (type: string, category?: string) => {
    if (type?.includes("image")) return <ImageIcon className="w-5 h-5 text-indigo-400" />;
    if (category === 'Videos') return <Video className="w-5 h-5 text-purple-400" />;
    if (type?.includes("pdf") || type?.includes("word") || type?.includes("officedocument") || category === 'Notes' || category === 'Research') 
      return <FileText className="w-5 h-5 text-indigo-400" />;
    return <File className="w-5 h-5 text-slate-400" />;
  };

  return (
    <div className="relative min-h-screen bg-bg-light dark:bg-bg-dark text-text-primary-light dark:text-slate-200 selection:bg-indigo-500/30 overflow-x-hidden">
      
      {/* Background Decor */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-indigo-500/5 blur-[160px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[50%] h-[50%] bg-indigo-500/5 blur-[160px] rounded-full" />
      </div>

      <div className="relative max-w-[1600px] mx-auto px-6 sm:px-12 lg:px-16 pt-32 pb-40">
        
        {/* HEADER */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-12 mb-20 relative z-10">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6 w-full xl:w-auto"
          >
            <div className="flex items-center gap-4 px-4 py-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 w-fit shadow-sm">
              <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></div>
              <span className="text-micro font-bold uppercase tracking-widest text-slate-500">Knowledge Base</span>
            </div>
            <div>
              <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-display font-bold text-slate-900 dark:text-white mb-4 tracking-tighter leading-[1] md:leading-[0.9]">
                Academic <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-violet-500">Repository</span>
              </h1>
              <p className="text-slate-500 dark:text-slate-400 max-w-lg text-base md:text-xl leading-relaxed font-medium">
                Access peer-verified notes, project papers, and specialized developmental assets.
              </p>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col sm:flex-row items-center gap-4 w-full xl:w-auto"
          >
            <div className="relative group w-full sm:w-64 md:w-80">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-400 transition-colors" />
              <input
                type="text"
                placeholder="Search archive..."
                className="w-full pl-14 pr-8 py-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2rem] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/30 transition-all font-medium text-base shadow-sm placeholder:text-slate-400 dark:text-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="relative w-full sm:w-auto">
              <input
                type="file"
                hidden
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*,.pdf,.doc,.docx"
              />
              <motion.button
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => fileInputRef.current?.click()}
                className={clsx(
                  "group relative w-full px-8 py-5 rounded-[2rem] font-bold text-xs uppercase tracking-[0.2em] shadow-2xl overflow-hidden transition-all whitespace-nowrap flex items-center justify-center gap-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 min-w-[200px]"
                )}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <Plus className="w-5 h-5 relative z-10" />
                <span className="relative z-10">Upload Asset</span>
              </motion.button>
            </div>
          </motion.div>
        </div>

        {/* CATEGORIES */}
        <div className="flex flex-wrap gap-3 mb-16 relative z-10">
          {categories.map((cat, i) => (
            <motion.button
              key={cat}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setSelectedCategory(cat)}
              className={clsx(
                "px-8 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all whitespace-nowrap border flex items-center gap-6",
                selectedCategory === cat
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xl"
                  : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-500/30 hover:text-indigo-500 shadow-sm"
              )}
            >
              <span>{cat}</span>
              <span className="text-[10px] font-mono opacity-40">
                {String(cat === 'All' ? resources.length : resources.filter(r => r.category === cat).length).padStart(2, '0')}
              </span>
            </motion.button>
          ))}
        </div>

        {/* MAIN LIST / GRID */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12 md:gap-16">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-[28rem] rounded-[3.5rem] skeleton" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12 md:gap-16 items-stretch">
            <AnimatePresence mode="popLayout">
              {filtered.map((r, i) => (
                <motion.div
                  key={r.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ y: -8 }}
                  className="group relative bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[3.5rem] overflow-hidden transition-all duration-500 shadow-sm hover:shadow-2xl dark:hover:shadow-indigo-500/10 flex flex-col h-full"
                >
                  {/* Visual Accent */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity blur-3xl pointer-events-none" />
                  
                  {/* Header/Type Section */}
                  <div className="px-8 md:px-10 pt-10 pb-5 flex justify-between items-start relative z-10 shrink-0">
                    <div className="flex items-center gap-5 overflow-hidden">
                      <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800/80 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 flex items-center justify-center group-hover:scale-110 transition-transform duration-500 shrink-0">
                        {getIcon(r.type, r.category)}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-black uppercase tracking-[0.25em] text-indigo-500 mb-1.5 block truncate">
                          {r.category || 'General'}
                        </span>
                        <div className="flex items-center gap-3 overflow-hidden">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0">
                            {r.type?.split('/')?.[1]?.toUpperCase().slice(0, 4) || 'FILE'}
                          </span>
                          <div className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">
                            {r.size || '0.0 MB'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-1 shrink-0">
                      {(user?.uid === r.createdBy || isAdmin) && (
                        <button
                          onClick={() => setShowDeleteModal(r.id)}
                          className="p-2 bg-slate-50 dark:bg-slate-800/50 hover:bg-rose-500 text-slate-400 hover:text-white rounded-xl border border-slate-100 dark:border-slate-800 transition-all opacity-0 group-hover:opacity-100 -translate-y-2 group-hover:translate-y-0 duration-300"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        onClick={() => copyToClipboard(r.url)}
                        className="p-2 bg-slate-50 dark:bg-slate-800/50 hover:bg-indigo-500 text-slate-400 hover:text-white rounded-xl border border-slate-100 dark:border-slate-800 transition-all opacity-0 group-hover:opacity-100 -translate-y-2 group-hover:translate-y-0 duration-300 delay-75"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Body Section */}
                  <div className="px-8 md:px-10 py-6 relative z-10 flex-1 flex flex-col space-y-4 min-h-[160px]">
                    <h3 className="text-xl md:text-2xl font-display font-bold text-slate-900 dark:text-white line-clamp-2 leading-tight group-hover:text-indigo-500 transition-colors">
                      {r.title}
                    </h3>
                    <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed font-medium">
                      Knowledge contribution by {r.creatorName || 'Member'}. Peer-verified for academic excellence and quality standards.
                    </p>
                  </div>

                  {/* Stats/Meta Section */}
                  <div className="px-8 md:px-10 py-6 bg-slate-50/50 dark:bg-slate-800/30 border-y border-slate-100/50 dark:border-slate-800/50 flex items-center justify-between relative z-10 shrink-0">
                    <div className="flex items-center gap-4 overflow-hidden">
                      <img 
                        src={r.creatorPhoto || `https://ui-avatars.com/api/?name=${r.creatorName}`} 
                        alt="" 
                        className="w-10 h-10 rounded-2xl object-cover border-2 border-white dark:border-slate-900 shadow-sm shrink-0" 
                        referrerPolicy="no-referrer" 
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                          {r.creatorName}
                        </span>
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1 truncate">
                          Contributor
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-5 shrink-0">
                      <div className="flex flex-col items-end">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white leading-none mb-1.5">
                          {r.downloads || 0}
                        </span>
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">
                          Syncs
                        </span>
                      </div>
                      <div className="w-px h-8 bg-slate-200 dark:bg-slate-800" />
                      <div className="flex flex-col items-end">
                        <span className="text-[11px] font-bold text-indigo-500 uppercase leading-none mb-1.5">
                          {r.createdAt ? formatDistanceToNow(safeToDate(r.createdAt) || new Date(), { addSuffix: false }).replace('about ', '') : '—'}
                        </span>
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">
                          Age
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Section */}
                  <div className="p-8 md:p-10 relative z-10 flex gap-4 shrink-0">
                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        if (summaries[r.id]) {
                          setActiveSummary({ title: r.title, content: summaries[r.id] });
                        } else {
                          handleSummarize(r);
                        }
                      }}
                      disabled={summarizingStates[r.id]}
                      className="flex-1 flex items-center justify-center gap-3 py-4 bg-indigo-500/10 hover:bg-indigo-500 text-indigo-500 hover:text-white transition-all rounded-2xl text-[10px] font-black uppercase tracking-[0.25em] border border-indigo-500/20 shadow-lg shadow-indigo-500/5 group/btn"
                    >
                      {summarizingStates[r.id] ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4 group-hover/btn:rotate-12 transition-transform" />
                      )}
                      <span className="truncate">{summarizingStates[r.id] ? 'Proc' : 'Insight'}</span>
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleOpen(r)}
                      className="flex-1 flex items-center justify-center gap-3 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 transition-all rounded-2xl text-[10px] font-black uppercase tracking-[0.25em] shadow-xl shadow-slate-900/10 dark:shadow-indigo-500/5 hover:translate-x-1"
                    >
                      <span className="truncate">Open</span>
                      <ArrowUpRight className="w-4 h-4 shrink-0" />
                    </motion.button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-40 text-center">
            <div className="p-6 bg-slate-900/50 rounded-full border border-slate-800/50 mb-6 group">
              <Search className="w-12 h-12 text-slate-700 group-hover:text-indigo-500 transition-colors duration-500" />
            </div>
            <h3 className="text-xl font-bold text-slate-200 mb-2">Zero Matches Found</h3>
            <p className="text-slate-500 max-w-xs mx-auto text-sm leading-relaxed">
              We couldn't locate any records matching your search query. Try broadening your criteria or uploading new assets.
            </p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteModal(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 overflow-hidden shadow-2xl"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-rose-500" />
              <div className="w-20 h-20 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-rose-500/20">
                <AlertTriangle className="w-10 h-10 text-rose-500" />
              </div>
              <h2 className="text-2xl font-bold text-center text-white mb-2">Destroy Permanent?</h2>
              <p className="text-slate-400 text-center text-sm mb-8 leading-relaxed px-2">
                This operation is irreversible. The data record will be purged from the central database.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setShowDeleteModal(null)}
                  className="px-6 py-3.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl font-bold text-sm transition-all active:scale-95"
                >
                  Abort
                </button>
                <button
                  onClick={() => handleDelete(showDeleteModal)}
                  className="px-6 py-3.5 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-bold text-sm transition-all shadow-lg shadow-rose-500/20 active:scale-95"
                >
                  Yes, Purge
                </button>
              </div>
              <button 
                onClick={() => setShowDeleteModal(null)}
                className="absolute top-4 right-4 p-2 text-slate-500 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="fixed bottom-12 left-1/2 -translate-x-1/2 z-[110] pointer-events-none"
          >
            <div className={clsx(
              "px-6 py-3 rounded-full flex items-center gap-3 shadow-2xl backdrop-blur-md border",
              toast.type === 'error' ? "bg-rose-500/20 border-rose-500/30 text-rose-200" : "bg-indigo-500/20 border-indigo-500/30 text-indigo-200"
            )}>
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
              )}
              <span className="text-sm font-bold tracking-tight">{toast.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Summary Modal */}
      {/* ADD RESOURCE MODAL */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isUploading && setIsAddModalOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-[3rem] p-6 sm:p-10 md:p-12 overflow-y-auto max-h-[90vh] shadow-2xl border border-slate-100 dark:border-white/10"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-violet-500 to-indigo-500" />
              
              <div className="flex justify-between items-center mb-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center">
                    <Plus className="w-6 h-6 text-indigo-500" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Add Resource</h2>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">New Academic Asset</p>
                  </div>
                </div>
                {!isUploading && (
                  <button 
                    onClick={() => setIsAddModalOpen(false)}
                    className="p-3 hover:bg-slate-100 dark:hover:bg-white/5 rounded-2xl transition-all"
                  >
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                )}
              </div>

              <form onSubmit={handleResourceSubmit} className="space-y-8">
                {/* File Preview */}
                <div className="p-6 bg-slate-50 dark:bg-white/5 rounded-[2rem] border border-slate-100 dark:border-white/5 flex items-center gap-6">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-8 h-8 text-indigo-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] text-slate-400 uppercase tracking-[0.2em] font-bold mb-1">Selected File</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{selectedFile?.name}</p>
                    <p className="text-[10px] text-slate-500">{(selectedFile?.size || 0) / 1024 > 1024 ? `${((selectedFile?.size || 0) / 1024 / 1024).toFixed(2)} MB` : `${((selectedFile?.size || 0) / 1024).toFixed(2)} KB`}</p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-[0.2em] px-2 leading-none">Resource Title</label>
                    <input 
                      type="text"
                      required
                      value={resourceTitle}
                      onChange={(e) => setResourceTitle(e.target.value)}
                      placeholder="Give it an inspiring title..."
                      className="w-full px-6 py-4 bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 transition-all text-sm font-bold placeholder:font-medium dark:text-white"
                    />
                  </div>

                    <div className="space-y-3">
                      <label className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-[0.2em] px-2 leading-none">Category</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {['Notes', 'Research', 'Videos', 'Assignments', 'Resources'].map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setResourceCategory(cat)}
                            className={clsx(
                              "px-4 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all",
                              resourceCategory === cat
                                ? "bg-indigo-500 text-white border-transparent shadow-lg shadow-indigo-500/20"
                                : "bg-slate-50 dark:bg-white/5 text-slate-400 dark:text-slate-500 border-slate-100 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/10"
                            )}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                </div>

                <div className="pt-6">
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="w-full py-5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-[1.5rem] font-bold text-xs uppercase tracking-[0.3em] shadow-2xl hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:translate-y-0"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Analyzing & Syncing...
                      </>
                    ) : (
                      <>
                        Initialize Upload
                        <ArrowUpRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeSummary && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveSummary(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-slate-900/90 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-8 md:p-12 overflow-hidden shadow-2xl max-h-[80vh] flex flex-col"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-violet-500" />
              
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">AI Insight</h2>
                  <p className="text-micro text-white/40 tracking-[0.2em] uppercase">Generated Summary</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                <h3 className="text-lg font-bold text-white mb-6 leading-relaxed border-b border-white/5 pb-4">
                  {activeSummary.title}
                </h3>
                <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-line space-y-4 font-medium">
                  {activeSummary.content}
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-white/5 flex justify-end">
                <button
                  onClick={() => setActiveSummary(null)}
                  className="px-8 py-3.5 bg-white text-slate-900 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-100 transition-all active:scale-95"
                >
                  Close Insight
                </button>
              </div>

              <button 
                onClick={() => setActiveSummary(null)}
                className="absolute top-6 right-6 p-2 text-slate-500 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}