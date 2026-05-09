import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, X, Send, Sparkles, Bolt, Loader2, User, Bot, Minimize2, Maximize2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useAuth } from '../context/AuthContext';

interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  model?: string;
}

const ChatBot: React.FC = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'model',
      text: "Hi there! I'm your Unify AI assistant. How can I help you with your studies or projects today?",
      timestamp: new Date(),
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [useFlash, setUseFlash] = useState(true); // Default to Flash for low latency
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
    }
  }, [messages, isOpen, isMinimized]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      text: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
     const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY as string });
      const modelName = 'gemini-3-flash-preview';
      
      const configObj: any = {
          systemInstruction: "You are a helpful, professional, and encouraging AI assistant for Unify, a collaborative student network. Your goal is to help students with academic questions, project ideas, and networking advice. Keep your responses concise and well-formatted using Markdown.",
      };
      
      if (!useFlash) {
         configObj.tools = [{ googleSearch: {} }];
      }

      const response: GenerateContentResponse = await ai.models.generateContent({
        model: modelName,
        contents: messages.concat(userMessage).map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
        })),
        config: configObj
      });

      const modelResponse: Message = {
        role: 'model',
        text: response.text || "I'm sorry, I couldn't generate a response. Please try again.",
        timestamp: new Date(),
        model: modelName
      };

      setMessages(prev => [...prev, modelResponse]);
    } catch (error) {
      console.error("ChatBot Error:", error);
      setMessages(prev => [...prev, {
        role: 'model',
        text: "Oops! Something went wrong. Please check your connection and try again.",
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!user) return null;

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <motion.button
          drag
          dragConstraints={{ left: -window.innerWidth + 80, right: 0, top: 0, bottom: window.innerHeight - 160 }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsOpen(true)}
          className="fixed top-24 right-6 w-16 h-16 bg-gradient-to-r from-violet-800 to-indigo-500 text-white rounded-full shadow-2xl shadow-violet-800/40 flex items-center justify-center z-[60] group hover:shadow-indigo-500/60 cursor-grab active:cursor-grabbing"
        >
          <MessageSquare className="w-8 h-8" />
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-violet-800 rounded-full border-2 border-white dark:border-[#020617]"></div>
        </motion.button>
      )}

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            drag
            dragConstraints={{ left: -window.innerWidth + 450, right: 0, top: 0, bottom: window.innerHeight - 650 }}
            initial={{ opacity: 0, y: 100, scale: 0.9, transformOrigin: 'top right' }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              height: isMinimized ? '80px' : '600px',
              width: isMinimized ? '300px' : '400px'
            }}
            exit={{ opacity: 0, y: 100, scale: 0.9 }}
            className="fixed top-24 right-6 bg-ivory-light dark:bg-[#111827] rounded-[2.5rem] shadow-2xl border border-purple-100/50 dark:border-[#1F2937] z-[70] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="chat-header p-6 bg-gradient-to-r from-violet-800 to-indigo-500 text-white flex items-center justify-between shrink-0 cursor-move">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-md border border-white/20">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-sm tracking-tight">Unify AI</h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-violet-300 animate-pulse"></div>
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">Online</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
                </button>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Model Selector */}
                <div className="px-6 py-3 bg-slate-100/50 dark:bg-[#0F172A] border-b border-purple-100/50 dark:border-[#1F2937] flex items-center justify-between shrink-0" id="model-mode-selector">
                  <span className="text-[10px] font-bold text-text-secondary-light dark:text-gray-400 uppercase tracking-widest">Model Mode</span>
                  <div className="flex bg-white dark:bg-[#020617] p-1 rounded-xl border border-purple-100/50 dark:border-[#1F2937]">
                    <button
                      onClick={() => setUseFlash(true)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all ${
                        useFlash 
                          ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg shadow-purple-500/20' 
                          : 'text-text-secondary-light dark:text-gray-500 hover:text-purple-600 dark:hover:text-purple-400'
                      }`}
                    >
                      <Bolt className="w-3 h-3" />
                      Flash
                    </button>
                    <button
                      onClick={() => setUseFlash(false)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-all ${
                        !useFlash 
                          ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg shadow-purple-500/20' 
                          : 'text-text-secondary-light dark:text-gray-500 hover:text-purple-600 dark:hover:text-purple-400'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      Search
                    </button>
                  </div>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
                  {messages.map((msg, idx) => (
                    <div 
                      key={idx} 
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center shadow-sm ${
                          msg.role === 'user' 
                            ? 'bg-violet-100 dark:bg-violet-800/20 text-violet-800 dark:text-violet-400' 
                            : 'bg-slate-100 dark:bg-[#0F172A] text-violet-800 dark:text-violet-400'
                        }`}>
                          {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                        </div>
                        <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-gradient-to-r from-violet-800 to-indigo-500 text-white shadow-lg shadow-violet-800/20 rounded-tr-none'
                            : 'bg-white dark:bg-[#0F172A] text-text-primary-light dark:text-text-dark border border-violet-100/50 dark:border-[#1F2937] rounded-tl-none'
                        }`}>
                          <div className="markdown-body prose prose-sm dark:prose-invert max-w-none">
                            <ReactMarkdown>{msg.text}</ReactMarkdown>
                          </div>
                          <div className={`text-[9px] mt-2 font-bold uppercase tracking-widest opacity-50 ${msg.role === 'user' ? 'text-violet-100' : 'text-text-secondary-light'}`}>
                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {msg.model && ` • ${msg.model.includes('lite') ? 'Flash' : 'Search'}`}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#1F2937] flex items-center justify-center animate-pulse">
                          <Bot className="w-4 h-4 text-purple-400" />
                        </div>
                        <div className="p-4 bg-white dark:bg-[#1F2937] rounded-2xl rounded-tl-none border border-purple-100/50 dark:border-[#1F2937] flex items-center gap-2">
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                          <div className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce"></div>
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-6 bg-white dark:bg-[#0F172A] border-t border-purple-100/50 dark:border-[#1F2937] shrink-0" id="chat-input-area">
                  <div className="relative">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyPress}
                      placeholder="Ask anything..."
                      className="w-full bg-slate-100/50 dark:bg-[#020617] border-none rounded-2xl py-4 pl-5 pr-14 text-sm focus:ring-2 focus:ring-purple-500/20 resize-none h-14 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-600 dark:text-white"
                    />
                    <button
                      onClick={handleSend}
                      disabled={!input.trim() || isLoading}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl shadow-lg shadow-purple-500/20 hover:scale-110 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[9px] text-center mt-3 text-text-secondary-light dark:text-gray-500 font-bold uppercase tracking-widest">
                    AI can make mistakes. Check important info.
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatBot;
