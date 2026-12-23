import React from 'react';
import { BrainCircuit, RotateCcw, Database, LogOut, LogIn, Moon, Sun } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getAvatarUrl } from '../utils/avatarUtils';

interface HeaderProps {
  queueStats: any;
  onReset: () => void;
  onOpenAuth: () => void;
}

const Header: React.FC<HeaderProps> = ({ queueStats, onReset, onOpenAuth }) => {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isStudySetPage = location.pathname.startsWith('/set/');

  return (
    <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 transition-colors duration-300">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div 
          className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" 
          onClick={onReset}
        >
          {/* <div className="bg-indigo-600 p-1.5 rounded-lg shadow-sm shadow-indigo-200 dark:shadow-none"> */}
          <div>
            {/* <BrainCircuit className="w-6 h-6 text-white" /> */}
            <img src="/images/brain-cube.png" alt="BrainDeck logo" width="50" height="50" className="rounded-lg" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-800 dark:text-slate-100">BrainDeck AI</span>
        </div>
        
        <div className="flex items-center gap-4">
           {/* Redis/Queue Indicator */}
           {queueStats && (
             <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                <Database className="w-3 h-3" />
                <span>Q: {queueStats.active} act / {queueStats.waiting} wait</span>
             </div>
           )}
           
           {/* Theme Toggle */}
           <button
             onClick={toggleTheme}
             className="p-2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
           >
             {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
           </button>

           {isStudySetPage && (
             <button 
               onClick={onReset}
               className="hidden sm:flex text-sm font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors items-center gap-1"
             >
               <RotateCcw className="w-4 h-4" /> New Topic
             </button>
           )}

           {isAuthenticated ? (
             <div className="flex items-center gap-3 pl-3 border-l border-slate-200 dark:border-slate-700">
               <div className="flex items-center gap-3">
                 <img 
                   src={getAvatarUrl(user?.email || user?.name || 'user')} 
                   alt="Profile" 
                   className="w-8 h-8 rounded-full border border-indigo-200 dark:border-indigo-800 shadow-sm object-cover bg-indigo-50 dark:bg-indigo-900"
                 />
                 <div className="text-right hidden sm:block">
                   <p className="text-xs font-bold text-slate-900 dark:text-slate-200">{user?.name || 'User'}</p>
                   <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Free Plan</p>
                 </div>
               </div>
               
               <button 
                 onClick={handleLogout}
                 className="p-2 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-colors ml-1"
                 title="Logout"
               >
                 <LogOut className="w-5 h-5" />
               </button>
             </div>
           ) : (
             <button
               onClick={onOpenAuth}
               className="flex items-center gap-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 rounded-full transition-all shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 active:scale-95"
             >
               <LogIn className="w-4 h-4" /> Sign In
             </button>
           )}
        </div>
      </div>
    </header>
  );
};

export default Header;