import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, getDocs, limit } from 'firebase/firestore';
import { Project } from '../types';
import { useAuth } from '../context/AuthContext';
import { Plus, Sparkles, Loader2, Briefcase } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CreateProjectModal from '../components/CreateProjectModal';
import ProjectCard from '../components/ProjectCard';
import ProjectDetails from '../components/ProjectDetails';
import ProjectFilters from '../components/ProjectFilters';

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [filteredProjects, setFilteredProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTech, setSelectedTech] = useState('All');

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'projects'), 
      orderBy('createdAt', 'desc'), 
      limit(50)
    );

    const fetchProjects = async () => {
      try {
        const snapshot = await getDocs(q);
        const projectsData = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        } as Project));
        setProjects(projectsData);
      } catch (error) {
        console.error("Error fetching projects:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, [user]);

  useEffect(() => {
    let filtered = projects;

    if (searchQuery) {
      filtered = filtered.filter(p => 
        p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedTech !== 'All') {
      filtered = filtered.filter(p => 
        p.techStack?.some(tech => tech.toLowerCase().includes(selectedTech.toLowerCase()))
      );
    }

    setFilteredProjects(filtered);
  }, [searchQuery, selectedTech, projects]);

  return (
    <div className="max-w-6xl mx-auto pb-10 px-4 md:px-8" id="projects-page">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8 mb-10 relative">
        <div className="relative z-10 space-y-4">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 w-fit shadow-sm"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Collaborate</span>
          </motion.div>
          <div>
            <h1 className="text-4xl md:text-6xl font-bold text-slate-900 dark:text-white mb-2 tracking-tight leading-[1]">
              Explore <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">Project Hub</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 max-w-xl text-base leading-relaxed font-medium">
              Join student projects or find partners to build something great together.
            </p>
          </div>
        </div>
        <motion.button 
          whileHover={{ scale: 1.05, y: -2 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowCreateModal(true)}
          className="group relative px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-xl overflow-hidden transition-all"
          id="launch-project-btn"
        >
          <div className="relative z-10 flex items-center gap-3">
            <Plus className="w-5 h-5" />
            New Project
          </div>
        </motion.button>
      </div>

      <div className="mb-10">
        <ProjectFilters 
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedTech={selectedTech}
          setSelectedTech={setSelectedTech}
        />
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Loading projects...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredProjects.map((project, index) => (
              <ProjectCard 
                key={project.id} 
                project={project} 
                onViewDetails={setSelectedProject}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {!loading && filteredProjects.length === 0 && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-32 card-premium bg-[#111827] relative overflow-hidden group border border-[#1F2937] rounded-[3rem]"
          id="empty-projects-state"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          <div className="w-24 h-24 bg-[#0F172A] rounded-[3rem] flex items-center justify-center mx-auto mb-8 shadow-inner relative z-10 border border-[#1F2937]">
            <Sparkles className="w-12 h-12 text-indigo-900/50" />
          </div>
          <h3 className="text-2xl font-display font-bold text-white mb-3 relative z-10">
            {searchQuery || selectedTech !== 'All' ? 'No matches found' : 'No projects yet'}
          </h3>
          <p className="text-slate-400 max-w-xs mx-auto text-base leading-relaxed font-medium relative z-10">
            {searchQuery || selectedTech !== 'All' 
              ? `We couldn't find any projects matching your criteria.` 
              : 'Be the first to launch a project and build your dream team! 🚀'}
          </p>
          <button 
            onClick={() => {
              if (searchQuery || selectedTech !== 'All') {
                setSearchQuery('');
                setSelectedTech('All');
              } else {
                setShowCreateModal(true);
              }
            }}
            className="mt-8 btn-premium btn-primary inline-flex items-center gap-2 relative z-10"
          >
            {searchQuery || selectedTech !== 'All' ? 'Clear Filters' : 'Launch First Project'}
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {showCreateModal && (
          <CreateProjectModal onClose={() => setShowCreateModal(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedProject && (
          <ProjectDetails 
            project={selectedProject} 
            onClose={() => setSelectedProject(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
