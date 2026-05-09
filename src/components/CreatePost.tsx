import React, { useState } from 'react';
import { db, serverTimestamp } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { Send, Sparkles, X, Wand2, Loader2, Heart, Zap, Image as ImageIcon, Link as LinkIcon } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'motion/react';
import { Post } from '../types';
import { GoogleGenAI } from "@google/genai";

interface CreatePostProps {
  onClose?: () => void;
}

const CreatePost: React.FC<CreatePostProps> = ({ onClose }) => {
  const { user, profile } = useAuth();
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [tags, setTags] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showTagsInput, setShowTagsInput] = useState(false);
  const [showAIGenerateInput, setShowAIGenerateInput] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [postType, setPostType] = useState<Post['type']>('question');
  const [isPosting, setIsPosting] = useState(false);
  const [isImproving, setIsImproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateOrEditImageWithAI = async () => {
      if (!aiImagePrompt.trim()) return;
      
      setIsGeneratingImage(true);
      setError(null);
      
      try {
         const ai = new GoogleGenAI({ 
  apiKey: import.meta.env.VITE_GEMINI_API_KEY as string 
});
          
          let partsData: any[] = [{ text: aiImagePrompt }];
          let targetModel = 'gemini-2.5-flash-image';
          
          if (imageUrl) {
               // We need to pass the base64 part, so we extract it.
               if(imageUrl.startsWith('data:image')) {
                 const mimeType = imageUrl.split(';')[0].split(':')[1];
                 const base64Data = imageUrl.split(',')[1];
                 partsData = [
                    { inlineData: { data: base64Data, mimeType } },
                    { text: aiImagePrompt }
                 ];
               } else {
                 throw new Error("Can only edit uploaded images that are locally converted to base64.");
               }
          }
          
          const configObj: any = {};
          
          const response = await ai.models.generateContent({
              model: targetModel,
              contents: {
                  parts: partsData
              },
              config: configObj
          });
          
          for (const part of response.candidates?.[0]?.content?.parts || []) {
             if (part.inlineData) {
                 const base64EncodeString: string = part.inlineData.data;
                 
                 // If the base64 string is too large, we attempt to compress it by creating an Image and drawing it to a smaller canvas
                 let finalBase64 = base64EncodeString;
                 
                 if (`data:${part.inlineData.mimeType || 'image/png'};base64,${finalBase64}`.length > 800000) {
                     // 800KB limit allows room for other document data
                     const img = new Image();
                     img.src = `data:${part.inlineData.mimeType || 'image/png'};base64,${finalBase64}`;
                     await new Promise(resolve => img.onload = resolve);
                     
                     const canvas = document.createElement('canvas');
                     const scale = 0.5; // Scale down by 50%
                     canvas.width = img.width * scale;
                     canvas.height = img.height * scale;
                     const ctx = canvas.getContext('2d');
                     ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
                     
                     finalBase64 = canvas.toDataURL(part.inlineData.mimeType || 'image/png').split(',')[1];
                 }

                 const newImageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${finalBase64}`;
                 
                 if (newImageUrl.length > 900000) {
                     setError("Generated image is still too large after compression. Please try a different prompt.");
                     return;
                 }
                 setImageUrl(newImageUrl);
                 setShowImageInput(true);
                 setAiImagePrompt('');
             }
          }
      } catch (err: any) {
          console.error("Image Gen Error:", err);
          setError("Failed to create/edit image. Try changing the prompt.");
      } finally {
          setIsGeneratingImage(false);
      }
  };

  const handleImproveWithAI = async () => {
    if (!content.trim()) return;

    setIsImproving(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GEMINI_API_KEY as string
});
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Improve the following post content to make it more professional, engaging, and clear for a student network. Keep it concise. Content: "${content}"`,
        config: {
          systemInstruction: "You are a helpful assistant that improves post content to be more professional, engaging, and clear for a student network. Keep the response concise and only return the improved content.",
        },
      });
      
      if (response.text) {
        setContent(response.text.trim());
      }
    } catch (err) {
      console.error("AI Improvement error:", err);
      setError("Failed to improve post with AI. Please try again.");
    } finally {
      setIsImproving(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 300 * 1024) { // 300KB limit for base64 encoding to fit within Firestore document limit
        setError("Image size must be less than 300KB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError("You must be logged in to post.");
      return;
    }
    if (!content.trim()) {
      setError("Post content cannot be empty.");
      return;
    }

    setIsPosting(true);
    setError(null);

    const tagList = tags.split(',').map(t => t.trim().toLowerCase()).filter(t => t !== '');

    try {
      await addDoc(collection(db, 'posts'), {
        authorId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Anonymous',
        authorPhoto: profile?.photoURL || user.photoURL || '',
        authorBio: profile?.bio || '',
        content: content.trim(),
        imageUrl: imageUrl.trim() || null,
        linkUrl: linkUrl.trim() || null,
        type: postType,
        tags: tagList, 
        likes: [],
        commentCount: 0,
        createdAt: serverTimestamp()
      });
      
      setContent('');
      setImageUrl('');
      setLinkUrl('');
      setTags('');
      if (onClose) onClose();
    } catch (err: any) {
      console.error("Error creating post:", err);
      setError("Failed to publish post. Please try again.");
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 dark:bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white/5 backdrop-blur-2xl rounded-[3rem] w-full max-w-xl p-6 sm:p-10 shadow-2xl border border-white/10 relative flex flex-col max-h-[90vh] my-auto overflow-y-auto"
        id="create-post-modal"
      >
        <div className="relative" id="create-post-container">
          {/* Background Decorative Elements */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 dark:bg-indigo-500/20 rounded-full -mr-32 -mt-32 blur-3xl animate-pulse"></div>
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-violet-500/10 dark:bg-violet-500/20 rounded-full -ml-24 -mb-24 blur-3xl"></div>
          
          <div className="relative z-10">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-display font-bold text-text-primary-light dark:text-text-dark flex items-center gap-3">
              <Sparkles className="w-8 h-8 text-indigo-500" />
              Disseminate Research
            </h2>
            <p className="text-text-secondary-light dark:text-gray-400 text-sm mt-1 font-medium">Select a protocol to establish a new synaptic link.</p>
          </div>
          {onClose && (
            <button 
              onClick={onClose} 
              className="p-3 bg-white dark:bg-[#0F172A] border border-gray-100 dark:border-[#1F2937] rounded-2xl text-text-secondary-light hover:text-red-500 transition-all hover:rotate-90"
              id="close-create-post"
            >
              <X className="w-6 h-6" />
            </button>
          )}
        </div>

        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20 rounded-2xl text-red-600 dark:text-red-400 text-sm font-bold flex items-center gap-3"
          >
            <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
            {error}
          </motion.div>
        )}

        {/* Premium Input Section */}
        <div className="bg-white/5 dark:bg-[#0F172A]/50 backdrop-blur-xl rounded-3xl p-5 sm:p-8 mb-8 shadow-2xl shadow-indigo-500/5 hover:shadow-indigo-500/10 transition-all duration-500 group">
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-start">
            <div className="relative flex-shrink-0 hidden sm:block">
              <div className="absolute inset-0 bg-indigo-500 blur-lg opacity-20 group-focus-within:opacity-40 transition-opacity"></div>
              <img 
                src={profile?.photoURL || user?.photoURL || `https://ui-avatars.com/api/?name=${profile?.displayName || user?.displayName}`} 
                alt="Me" 
                className="w-16 h-16 rounded-full border-2 border-white dark:border-[#1F2937] shadow-2xl relative z-10 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-indigo-500 border-4 border-white dark:border-[#0F172A] rounded-full z-20"></div>
            </div>
            
            <div className="flex-1 min-w-0 w-full pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-3">
                <div className="flex items-center gap-3">
                  <img 
                    src={profile?.photoURL || user?.photoURL || `https://ui-avatars.com/api/?name=${profile?.displayName || user?.displayName}`} 
                    alt="Me" 
                    className="w-10 h-10 rounded-full border border-gray-200 dark:border-[#1F2937] object-cover sm:hidden"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-text-primary-light dark:text-text-dark">{user?.displayName}</span>
                    {profile?.bio && (
                      <span className="text-[10px] text-text-secondary-light dark:text-gray-500 font-medium line-clamp-1">{profile.bio}</span>
                    )}
                  </div>
                </div>
                {/* User Stats Badge inside the oval */}
                <div className="flex items-center gap-3 px-4 py-1.5 bg-gray-50 dark:bg-[#111827] rounded-full border border-gray-100 dark:border-[#1F2937] self-start sm:self-auto">
                  <div className="flex items-center gap-1.5">
                    <Heart className="w-3 h-3 text-red-500 fill-current" />
                    <span className="text-[10px] font-bold text-text-primary-light dark:text-white">1.2k</span>
                  </div>
                  <div className="w-px h-3 bg-gray-200 dark:bg-gray-800"></div>
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-indigo-500" />
                    <span className="text-[10px] font-bold text-text-primary-light dark:text-white">85</span>
                  </div>
                </div>
              </div>
              
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Start typing your masterpiece..."
                className="w-full bg-transparent border-none p-0 text-lg sm:text-xl font-medium focus:ring-0 focus:outline-none resize-none min-h-[120px] transition-all placeholder:text-slate-300 dark:placeholder:text-slate-700 dark:text-white"
                id="post-content-input"
              />

              <AnimatePresence>
                {showImageInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mt-4 space-y-3"
                  >
                    <div className="flex items-center justify-center p-4 bg-gray-50 dark:bg-[#111827] rounded-2xl border border-dashed border-gray-200 dark:border-[#1F2937] hover:border-indigo-500/50 transition-colors relative group/upload">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      />
                      <div className="flex items-center gap-2 text-xs font-bold text-text-secondary-light dark:text-gray-500 group-hover/upload:text-indigo-500 transition-colors">
                        <ImageIcon className="w-4 h-4" />
                        Upload from Device (Max 300KB)
                      </div>
                    </div>
                    {imageUrl && (
                      <div className="mt-4 relative rounded-2xl overflow-hidden border border-gray-100 dark:border-[#1F2937] aspect-video shadow-lg">
                        <img 
                          src={imageUrl} 
                          alt="Preview" 
                          className="w-full h-full object-cover"
                          onError={() => setError("Invalid image URL")}
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
                        <button 
                          onClick={() => setImageUrl('')}
                          className="absolute top-3 right-3 p-2 bg-black/50 text-white rounded-full hover:bg-red-500 transition-all shadow-xl"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <div className="absolute bottom-3 left-3 flex items-center gap-2 px-3 py-1 bg-black/50 backdrop-blur-md rounded-lg text-[10px] font-bold text-white uppercase tracking-widest">
                          <ImageIcon className="w-3 h-3" />
                          Image Ready
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {showLinkInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mt-4"
                  >
                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-[#111827] rounded-2xl border border-gray-100 dark:border-[#1F2937]">
                      <LinkIcon className="w-4 h-4 text-indigo-500" />
                      <input 
                        type="text"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="Paste link URL here..."
                        className="bg-transparent border-none p-0 text-sm w-full focus:ring-0 dark:text-white"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {showTagsInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mt-4"
                  >
                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-[#111827] rounded-2xl border border-gray-100 dark:border-[#1F2937]">
                      <Sparkles className="w-4 h-4 text-indigo-500" />
                      <input 
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder="Add tags (comma separated, e.g. ai, coding, college)"
                        className="bg-transparent border-none p-0 text-sm w-full focus:ring-0 dark:text-white"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {showAIGenerateInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden mt-4"
                  >
                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-[#111827] rounded-2xl border border-gray-100 dark:border-[#1F2937]">
                      <Wand2 className="w-4 h-4 text-indigo-500" />
                      <input 
                        type="text"
                        value={aiImagePrompt}
                        onChange={(e) => setAiImagePrompt(e.target.value)}
                        placeholder={imageUrl ? "Edit the image (e.g. 'add a dog')" : "Describe an image to generate..."}
                        className="bg-transparent border-none p-0 text-sm w-full focus:ring-0 dark:text-white"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleGenerateOrEditImageWithAI();
                          }
                        }}
                      />
                      <button 
                        onClick={handleGenerateOrEditImageWithAI}
                        disabled={isGeneratingImage || !aiImagePrompt.trim()}
                        className="px-3 py-1.5 bg-indigo-500 text-white rounded-lg text-xs font-bold uppercase tracking-widest disabled:opacity-50 flex items-center gap-2 flex-shrink-0"
                      >
                         {isGeneratingImage ? <Loader2 className="w-3 h-3 animate-spin"/> : 'Generate'}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between mt-6 pt-6 border-t border-gray-50 dark:border-[#1F2937] gap-4">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setShowImageInput(!showImageInput);
                  setShowLinkInput(false);
                  setShowTagsInput(false);
                  setShowAIGenerateInput(false);
                }}
                className={clsx(
                  "p-2.5 rounded-xl transition-all flex items-center gap-2",
                  showImageInput 
                    ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20" 
                    : "bg-gray-50 dark:bg-[#111827] text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                )}
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAIGenerateInput(!showAIGenerateInput);
                  setShowImageInput(false);
                  setShowLinkInput(false);
                  setShowTagsInput(false);
                }}
                className={clsx(
                  "p-2.5 rounded-xl transition-all flex items-center gap-2",
                  showAIGenerateInput 
                    ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20" 
                    : "bg-gray-50 dark:bg-[#111827] text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                )}
                title="Generate Image with AI"
              >
                <Wand2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLinkInput(!showLinkInput);
                  setShowImageInput(false);
                  setShowTagsInput(false);
                  setShowAIGenerateInput(false);
                }}
                className={clsx(
                  "p-2.5 rounded-xl transition-all flex items-center gap-2",
                  showLinkInput 
                    ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20" 
                    : "bg-gray-50 dark:bg-[#111827] text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                )}
              >
                <LinkIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTagsInput(!showTagsInput);
                  setShowImageInput(false);
                  setShowLinkInput(false);
                  setShowAIGenerateInput(false);
                }}
                className={clsx(
                  "p-2.5 rounded-xl transition-all flex items-center gap-2",
                  showTagsInput 
                    ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/20" 
                    : "bg-gray-50 dark:bg-[#111827] text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                )}
              >
                <Sparkles className="w-5 h-5" />
              </button>
              <div className="hidden sm:block w-px h-10 bg-gray-100 dark:bg-gray-800 mx-1"></div>
              <div className="flex flex-wrap gap-2 mt-2 sm:mt-0 w-full sm:w-auto">
                {(['question', 'note', 'internship', 'idea'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPostType(type)}
                    className={clsx(
                      "px-3 py-2 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-widest border transition-all flex items-center gap-1.5 flex-1 sm:flex-none justify-center whitespace-nowrap",
                      postType === type 
                        ? "bg-indigo-500 text-white border-transparent shadow-lg shadow-indigo-500/30" 
                        : "bg-gray-50 dark:bg-[#111827] text-gray-400 border-transparent hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                    )}
                  >
                    <div className={clsx("w-1.5 h-1.5 rounded-full hidden sm:block", postType === type ? "bg-white" : "bg-gray-400")}></div>
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleImproveWithAI}
              disabled={!content.trim() || isImproving}
              className="flex items-center justify-center gap-2 px-4 py-3 sm:py-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-all disabled:opacity-50 w-full sm:w-auto mt-2 sm:mt-0"
              id="improve-with-ai-button"
            >
              {isImproving ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <>
                  <Wand2 className="w-3 h-3" />
                  AI Refine
                </>
              )}
            </button>
          </div>
        </div>
        
        <button
          onClick={handleSubmit}
          disabled={!content.trim() || isPosting}
          className="w-full mt-6 py-4 sm:py-5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-[20px] sm:rounded-[24px] font-bold text-sm uppercase tracking-[0.2em] shadow-2xl shadow-indigo-600/20 hover:shadow-indigo-600/40 hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:translate-y-0"
          id="publish-post-button"
        >
          {isPosting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Publishing...
            </>
          ) : (
            <>
              Publish to Network
              <Send className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
        </div>
      </motion.div>
    </div>
  );
};

export default CreatePost;
