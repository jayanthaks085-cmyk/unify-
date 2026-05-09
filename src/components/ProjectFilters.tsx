import React from 'react';
import { Search, Filter, X } from 'lucide-react';

interface ProjectFiltersProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedTech: string;
  setSelectedTech: (tech: string) => void;
}

export default function ProjectFilters({ 
  searchQuery, 
  setSearchQuery, 
  selectedTech, 
  setSelectedTech 
}: ProjectFiltersProps) {
  const techOptions = ['All', 'AI', 'Web', 'Mobile', 'Java', 'Python', 'React', 'Firebase', 'Design'];

  return (
    <div className="flex flex-col md:flex-row gap-6 mb-12 relative z-10">
      <div className="flex-1 relative group">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-indigo-400 transition-colors" />
        <input 
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search projects by title..."
          className="w-full bg-[#111827] border border-[#1F2937] rounded-2xl py-5 pl-14 pr-6 text-white text-base font-medium focus:outline-none focus:border-indigo-500/50 focus:ring-4 focus:ring-indigo-500/10 transition-all placeholder:text-slate-600"
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="absolute right-5 top-1/2 -translate-y-1/2 p-1 bg-[#0F172A] rounded-lg text-slate-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
        <div className="flex items-center gap-2 px-4 py-2 bg-[#111827] rounded-xl border border-[#1F2937] text-[10px] font-bold text-slate-500 uppercase tracking-widest shrink-0">
          <Filter className="w-3 h-3 text-indigo-400" />
          Stack
        </div>
        {techOptions.map(tech => (
          <button
            key={tech}
            onClick={() => setSelectedTech(tech)}
            className={`px-6 py-4 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all shrink-0 border ${
              selectedTech === tech 
                ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' 
                : 'bg-[#111827] text-slate-500 border-[#1F2937] hover:border-indigo-500/20 hover:text-slate-300'
            }`}
          >
            {tech}
          </button>
        ))}
      </div>
    </div>
  );
}
