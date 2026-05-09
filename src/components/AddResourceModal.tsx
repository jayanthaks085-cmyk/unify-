import React, { useState } from 'react';
import { X, Link as LinkIcon, Type, AlignLeft, Tag, Folder } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, serverTimestamp, storage } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useAuth } from '../context/AuthContext';

interface AddResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddResourceModal({ isOpen, onClose }: AddResourceModalProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Notes');
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = ['Notes', 'Video', 'Code', 'Other'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.size > 5 * 1024 * 1024) { // 5MB limit
        setError("File size must be less than 5MB");
        return;
      }
      setFile(selectedFile);
      if (selectedFile.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => setFilePreview(reader.result as string);
        reader.readAsDataURL(selectedFile);
      } else {
        setFilePreview(null);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('You must be logged in to add a resource.');
      return;
    }

    if (!title || !description || !file || !category) {
      setError('Please fill in all required fields and upload a file.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Upload file to storage
      const storageRef = ref(storage, `resources/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(storageRef);

      const tags = tagsInput
        .split(',')
        .map(tag => tag.trim().toLowerCase())
        .filter(tag => tag.length > 0);

      await addDoc(collection(db, 'resources'), {
        title,
        description,
        category,
        fileUrl: downloadUrl,
        fileType: file.type,
        tags,
        createdBy: user.uid,
        creatorName: user.displayName || 'Anonymous',
        creatorPhoto: user.photoURL || '',
        likes: [],
        bookmarks: [],
        createdAt: serverTimestamp()
      });

      setTitle('');
      setDescription('');
      setCategory('Notes');
      setFile(null);
      setFilePreview(null);
      setTagsInput('');
      onClose();
    } catch (err: any) {
      console.error('Error adding resource:', err);
      setError('Failed to add resource. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-white/5 backdrop-blur-2xl rounded-[3rem] w-full max-w-xl shadow-2xl border border-white/10 flex flex-col max-h-[90vh] my-auto"
        >
          <div className="flex justify-between items-center p-8 md:p-12 pb-6 border-b border-[#1F2937] shrink-0 relative z-10">
            <h2 className="text-3xl font-display font-bold text-white flex items-center gap-3">
              <LinkIcon className="w-8 h-8 text-indigo-500" />
              Add Resource
            </h2>
            <button 
              onClick={onClose} 
              className="p-3 bg-[#0F172A] rounded-xl text-slate-400 hover:text-white transition-colors border border-[#1F2937]"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="overflow-y-auto p-8 md:p-12 pt-6 relative z-10">
            <form onSubmit={handleSubmit} className="space-y-6" id="add-resource-form">
              {error && (
                <div className="p-4 bg-red-500/10 text-red-400 rounded-xl text-sm font-medium border border-red-500/20">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <Type className="w-3 h-3" /> Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Complete React Course 2026"
                  className="w-full bg-[#0F172A] border border-[#1F2937] rounded-2xl px-6 py-4 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent transition-all"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <Folder className="w-3 h-3" /> Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[#0F172A] border border-[#1F2937] rounded-2xl px-6 py-4 text-white focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent transition-all appearance-none"
                  required
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <AlignLeft className="w-3 h-3" /> File (Image or PDF)
                </label>
                <div className="flex items-center justify-center p-4 bg-[#0F172A] rounded-2xl border border-dashed border-[#1F2937] hover:border-indigo-500/50 transition-colors relative group/upload">
                  <input 
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                  />
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500 group-hover/upload:text-indigo-500 transition-colors">
                    <Folder className="w-4 h-4" />
                    {file ? file.name : 'Upload File (Max 5MB)'}
                  </div>
                </div>
                {file && (
                  <div className="mt-4 relative rounded-2xl overflow-hidden border border-[#1F2937] aspect-video shadow-lg flex items-center justify-center bg-[#0F172A]">
                    {filePreview ? (
                      <img 
                        src={filePreview} 
                        alt="Preview" 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="text-white text-sm font-bold">{file.name}</div>
                    )}
                    <button 
                      onClick={() => { setFile(null); setFilePreview(null); }}
                      className="absolute top-3 right-3 p-2 bg-black/50 text-white rounded-full hover:bg-red-500 transition-all shadow-xl"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <AlignLeft className="w-3 h-3" /> Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What makes this resource useful?"
                  rows={3}
                  className="w-full bg-[#0F172A] border border-[#1F2937] rounded-2xl px-6 py-4 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent transition-all resize-none"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] ml-2">
                  <Tag className="w-3 h-3" /> Tags (Optional)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g., react, tutorial, frontend (comma separated)"
                  className="w-full bg-[#0F172A] border border-[#1F2937] rounded-2xl px-6 py-4 text-white placeholder:text-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent transition-all"
                />
              </div>
            </form>
          </div>

          <div className="flex gap-4 p-8 md:p-12 pt-6 border-t border-white/5 shrink-0 bg-white/5 rounded-b-[3rem] z-20">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-6 py-4 text-sm font-bold text-slate-400 hover:text-white bg-[#0F172A] hover:bg-[#1F2937] rounded-2xl transition-colors disabled:opacity-50 flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-resource-form"
              disabled={loading || !title || !description || !file}
              className="px-6 py-4 text-sm font-bold text-white bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/25 flex-1"
            >
              {loading ? 'Adding...' : 'Add Resource'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
