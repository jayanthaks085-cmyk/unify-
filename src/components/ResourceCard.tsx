import React, { useState } from 'react';
import { ExternalLink, Star, FileText, Video, Link as LinkIcon, File, Bookmark, BookmarkCheck, Code, FileArchive, FileImage, Loader2, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Resource } from '../types';
import { useAuth } from '../context/AuthContext';
import { doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db } from '../firebase';
import { formatFirebaseDate } from '../lib/utils';
import { GoogleGenAI } from "@google/genai";

interface ResourceCardProps {
  resource: Resource;
  index: number;
}

export default function ResourceCard({ resource, index }: ResourceCardProps) {
  const { user } = useAuth();
  const [likeLoading, setLikeLoading] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [showSummaryModal, setShowSummaryModal] = useState(false);

  const handleSummarize = async () => {
    if (summary) {
      setShowSummaryModal(true);
      return;
    }
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
      const prompt = `Summarize the following content in simple academic language.
Title: ${resource.title}
Description: ${resource.description}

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
      
      const text = response.text || "No summary generated.";
      setSummary(text);
      setShowSummaryModal(true);
    } catch (error: any) {
      console.error('Error summarizing resource:', error);
      setSummary(error?.message === "API key not found" ? "API key not found" : "Unable to generate summary");
      setShowSummaryModal(true);
    } finally {
      setLoading(false);
    }
  };

  const isLiked = user ? resource.likes?.includes(user.uid) : false;
  const isBookmarked = user ? resource.bookmarks?.includes(user.uid) : false;

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;

    setLikeLoading(true);
    try {
      const resourceRef = doc(db, 'resources', resource.id);
      if (isLiked) {
        await updateDoc(resourceRef, {
          likes: arrayRemove(user.uid)
        });
      } else {
        await updateDoc(resourceRef, {
          likes: arrayUnion(user.uid)
        });
      }
    } catch (error) {
      console.error('Error liking resource:', error);
    } finally {
      setLikeLoading(false);
    }
  };

  const handleBookmark = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return;

    setBookmarkLoading(true);
    try {
      const resourceRef = doc(db, 'resources', resource.id);
      if (isBookmarked) {
        await updateDoc(resourceRef, {
          bookmarks: arrayRemove(user.uid)
        });
      } else {
        await updateDoc(resourceRef, {
          bookmarks: arrayUnion(user.uid)
        });
      }
    } catch (error) {
      console.error('Error bookmarking resource:', error);
    } finally {
      setBookmarkLoading(false);
    }
  };

  const handleOpen = () => {
    window.open(resource.fileUrl, '_blank');
  };

  const getResourceIcon = () => {
    if (resource.fileType?.startsWith('image/')) return <FileImage className="w-6 h-6" />;
    if (resource.fileType === 'application/pdf') return <FileText className="w-6 h-6" />;
    
    switch (resource.category?.toLowerCase()) {
      case 'video': return <Video className="w-6 h-6" />;
      case 'code': return <Code className="w-6 h-6" />;
      case 'notes': return <FileText className="w-6 h-6" />;
      default: return <LinkIcon className="w-6 h-6" />;
    }
  };

  const getCategoryColor = () => {
    if (resource.fileType?.startsWith('image/')) return 'from-purple-500 to-indigo-600';
    if (resource.fileType === 'application/pdf') return 'from-red-500 to-rose-600';
    
    switch (resource.category?.toLowerCase()) {
      case 'video': return 'from-purple-500 to-indigo-600';
      case 'code': return 'from-orange-500 to-amber-600';
      case 'notes': return 'from-indigo-500 to-violet-600';
      default: return 'from-indigo-500 to-violet-500';
    }
  };

  const colorClass = getCategoryColor();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05 }}
      className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl transition-all group flex flex-col h-full"
    >
      <div className={`h-2 bg-gradient-to-r ${colorClass}`} />
      
      <div className="p-6 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-4">
          <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colorClass} p-0.5 shadow-lg`}>
            <div className="w-full h-full bg-[#111827] rounded-[10px] flex items-center justify-center text-white">
              {getResourceIcon()}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleBookmark}
              disabled={bookmarkLoading}
              className={`p-2 rounded-xl transition-all ${
                isBookmarked 
                  ? 'bg-indigo-500/20 text-indigo-400' 
                  : 'bg-[#1F2937] text-gray-400 hover:text-white hover:bg-[#374151]'
              }`}
            >
              {isBookmarked ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="mb-4">
          <span className="inline-block px-3 py-1 bg-[#1F2937] text-gray-300 text-xs font-bold uppercase tracking-wider rounded-lg mb-3">
            {resource.category}
          </span>
          <h3 className="text-xl font-bold text-white mb-2 line-clamp-2 group-hover:text-indigo-400 transition-colors">
            {resource.title}
          </h3>
          <p className="text-gray-400 text-sm line-clamp-2 leading-relaxed">
            {resource.description}
          </p>
        </div>

        {resource.tags && resource.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6 mt-auto">
            {resource.tags.map(tag => (
              <span key={tag} className="text-xs font-medium text-gray-500 bg-[#0F172A] px-2.5 py-1 rounded-lg border border-[#1F2937]">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between pt-6 border-t border-[#1F2937] mt-auto gap-4">
          <div className="flex items-center gap-3">
            <img 
              src={resource.creatorPhoto || `https://ui-avatars.com/api/?name=${resource.creatorName}`} 
              alt={resource.creatorName}
              className="w-8 h-8 rounded-full border border-[#1F2937]"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate max-w-[100px]">{resource.creatorName}</p>
              <p className="text-[10px] text-gray-500">
                {formatFirebaseDate(resource.createdAt, 'Recently')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end flex-1">
            <button 
              onClick={handleSummarize}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-400 hover:bg-[#1F2937] transition-all disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3 h-3 animate-spin"/> : <Sparkles className="w-3 h-3" />}
              <span className="hidden sm:inline">{loading ? 'Generating...' : 'Summarize'}</span>
              <span className="sm:hidden">{loading ? '...' : 'AI'}</span>
            </button>
            <button 
              onClick={handleLike}
              disabled={likeLoading}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold transition-all ${
                isLiked 
                  ? 'bg-indigo-500/20 text-indigo-400' 
                  : 'text-gray-400 hover:bg-[#1F2937] hover:text-white'
              }`}
            >
              <Star className={`w-4 h-4 ${isLiked ? 'fill-indigo-400' : ''}`} />
              {resource.likes?.length || 0}
            </button>

            <button 
              onClick={handleOpen}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-500/20 whitespace-nowrap"
            >
              Open
              <ExternalLink className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showSummaryModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSummaryModal(false)}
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
                  <p className="text-micro text-white/40 tracking-[0.2em] uppercase">Resource Summary</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                <h3 className="text-lg font-bold text-white mb-6 leading-relaxed border-b border-white/5 pb-4">
                  {resource.title}
                </h3>
                <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-line space-y-4 font-medium">
                  {summary}
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-white/5 flex justify-end">
                <button
                  onClick={() => setShowSummaryModal(false)}
                  className="px-8 py-3.5 bg-white text-slate-900 rounded-2xl font-bold text-xs uppercase tracking-widest hover:bg-slate-100 transition-all active:scale-95"
                >
                  Close Insight
                </button>
              </div>

              <button 
                onClick={() => setShowSummaryModal(false)}
                className="absolute top-6 right-6 p-2 text-slate-500 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
