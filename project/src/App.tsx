import { useState, useEffect } from 'react';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import type { View } from '@/types';
import { useTheme } from '@/hooks/useTheme';
import { useProgress } from '@/hooks/useProgress';
import { Navbar } from '@/components/Navbar';
import { ChatWidget } from '@/components/ChatWidget';
import { Dashboard } from '@/views/Dashboard';
import { FlashcardsView } from '@/views/FlashcardsView';
import { QuizView } from '@/views/QuizView';
import { DictionaryView } from '@/views/DictionaryView';
import { useLanguage } from '@/languageContext';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { AuthDialog } from '@/components/AuthDialog';

function AppContent() {
  const { t } = useLanguage();
  const { configured, loading, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    progress,
    markCardStudied,
    recordQuizAnswer,
    markQuizCompleted,
    recordChatMessage,
    toggleFavorite,
    isFavorite,
    updateStreak,
  } = useProgress(user?.id);

  const [view, setView] = useState<View>('dashboard');
  const [chatOpen, setChatOpen] = useState(false);
  const [unlockToast, setUnlockToast] = useState<{ count: number; level: number } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset' | 'account'>('login');

  useEffect(() => {
    updateStreak();
  }, [updateStreak]);

  useEffect(() => {
    if (!progress.lastUnlock) return;
    setUnlockToast(progress.lastUnlock);
    const timeout = window.setTimeout(() => setUnlockToast(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [progress.lastUnlock]);

  const openAuth = (mode: 'login' | 'signup' | 'reset' | 'account') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleSetView = (v: View) => {
    if (v === 'chat') {
      if (configured && !user) openAuth('login');
      else setChatOpen(true);
    } else {
      setView(v);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f1e5] dark:bg-dark-950">
        <div className="w-10 h-10 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f1e5] dark:bg-dark-950 azulejo-pattern transition-colors duration-300">
      <Navbar
        currentView={view}
        setView={handleSetView}
        theme={theme}
        toggleTheme={toggleTheme}
        progress={progress}
        onOpenChat={() => handleSetView('chat')}
        onOpenAuth={openAuth}
      />

      {/* Main content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 min-h-screen">
        {configured && !user ? (
          <div className="max-w-xl mx-auto px-4 py-16">
            <div className="rounded-3xl border border-primary-100 dark:border-dark-700 bg-white/95 dark:bg-dark-900 p-8 text-center shadow-xl">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl gradient-bg flex items-center justify-center text-white">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="font-display text-2xl font-bold text-gray-900 dark:text-white">Sign in to continue</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                Your progress, favorites and AI chat are available only to your account.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
                <button onClick={() => openAuth('login')} className="px-5 py-3 rounded-xl gradient-bg text-white font-semibold">Sign in</button>
                <button onClick={() => openAuth('signup')} className="px-5 py-3 rounded-xl border border-primary-200 dark:border-dark-600 text-gray-700 dark:text-gray-300 font-semibold">Create account</button>
              </div>
            </div>
          </div>
        ) : view === 'dashboard' ? (
          <Dashboard progress={progress} setView={handleSetView} />
        ) : view === 'flashcards' ? (
          <FlashcardsView
            progress={progress}
            markCardStudied={markCardStudied}
            toggleFavorite={toggleFavorite}
            isFavorite={isFavorite}
            setView={() => setChatOpen(true)}
          />
        ) : view === 'quiz' ? (
          <QuizView
            progress={progress}
            recordQuizAnswer={recordQuizAnswer}
            markQuizCompleted={markQuizCompleted}
            markCardStudied={markCardStudied}
          />
        ) : (
          <DictionaryView
            progress={progress}
            toggleFavorite={toggleFavorite}
            isFavorite={isFavorite}
            setView={handleSetView}
          />
        )}
      </main>

      {/* Floating chat button */}
      {!chatOpen && (!configured || user) && (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 w-14 h-14 gradient-bg text-white rounded-full shadow-xl shadow-primary-500/30 flex items-center justify-center hover:scale-110 transition-transform animate-glow"
          aria-label={t('Open AI chat')}
        >
          <MessageCircle className="w-6 h-6" />
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-coral-500 rounded-full text-[10px] font-bold flex items-center justify-center animate-bounce-in">
            AI
          </span>
        </button>
      )}

      {/* Chat widget */}
      <ChatWidget
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        recordChatMessage={recordChatMessage}
      />

      {unlockToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white dark:bg-dark-900 border border-primary-200 dark:border-dark-600 shadow-xl p-4 flex items-center justify-between gap-4 animate-slide-up">
          <div>
            <p className="font-display font-bold text-sm text-gray-900 dark:text-white">
              {t('Vocabulary unlocked!')}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {unlockToast.count} {t('new words at level')} {unlockToast.level}
            </p>
          </div>
          <button
            onClick={() => { setUnlockToast(null); handleSetView('flashcards'); }}
            className="px-3 py-2 rounded-xl gradient-bg text-white text-xs font-semibold"
          >
            {t('Start Learning')}
          </button>
        </div>
      )}

      <AuthDialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        initialMode={authMode}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
