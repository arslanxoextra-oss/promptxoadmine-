import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  LogOut,
  PlusSquare,
  X,
} from 'lucide-react';
import { testFirestoreConnection } from './lib/firebase';
import {
  createImagePost,
  createVideoPost,
  fetchCategorySuggestions,
} from './lib/firestoreService';
import {
  CategorySuggestions,
  ContentTab,
  DEFAULT_HOME_CATEGORIES,
  DEFAULT_IMAGE_CATEGORIES,
  FIREBASE_PROJECT_ID,
  ImagePostInput,
  VideoPostInput,
} from './types/content';
import { AuthGate, AuthSession } from './components/AuthGate';
import { VideoPostsView } from './components/VideoPostsView';
import { ImagePostsView } from './components/ImagePostsView';

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTab, setActiveTab] = useState<ContentTab>('imagepost');

  const [categories, setCategories] = useState<CategorySuggestions>({
    homeCategories: [...DEFAULT_HOME_CATEGORIES],
    imageCategories: [...DEFAULT_IMAGE_CATEGORIES],
  });

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, kind, text });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4500);
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    void fetch('/api/auth/verify', {
      headers: { Authorization: `Bearer ${session.token}` },
    }).then((res) => {
      if (!cancelled && !res.ok) {
        setSession(null);
      }
    });

    void fetchCategorySuggestions().then((loaded) => {
      if (!cancelled) {
        setCategories(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const handleCreateVideo = async (input: VideoPostInput) => {
    await createVideoPost(input);
    showToast('success', 'Video post published to PromptXo.');
  };

  const handleCreateImage = async (input: ImagePostInput) => {
    await createImagePost(input);
    showToast('success', 'Image post published to PromptXo.');
  };

  const handleSignOut = () => {
    setSession(null);
  };

  if (!session) {
    return <AuthGate onAuthenticated={setSession} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar Navigation (Add Post Only: Add Image Post & Add Video Post) */}
      <aside className="w-full lg:w-64 bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div className="p-5 space-y-6">
          <div>
            <div className="text-lg font-bold text-white tracking-tight whitespace-nowrap">
              PromptXo Admin
            </div>
            <div className="text-xs font-mono text-slate-400 mt-0.5 truncate">
              {FIREBASE_PROJECT_ID}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <PlusSquare className="w-3.5 h-3.5" />
              <span>Add Post</span>
            </div>

            <nav aria-label="Add post options" className="flex lg:flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('imagepost')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'imagepost'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span>Add Image Post</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('Post')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'Post'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Film className="w-4 h-4 shrink-0" />
                <span>Add Video Post</span>
              </button>
            </nav>
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-100 truncate">
              {session.username}
            </div>
            <div className="text-xs text-slate-400 truncate">
              Contributor session
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area: Add Post Only */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white tracking-tight">
              Add Post
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Choose a post type below to publish new content to PromptXo.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('imagepost')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'imagepost'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>Add Image Post</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('Post')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'Post'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>Add Video Post</span>
            </button>
          </div>
        </div>

        {activeTab === 'imagepost' ? (
          <ImagePostsView
            categories={categories.imageCategories}
            onCreate={handleCreateImage}
          />
        ) : (
          <VideoPostsView
            categories={categories.homeCategories}
            onCreate={handleCreateVideo}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg ${
            toast.kind === 'error'
              ? 'bg-red-950 border-red-800 text-red-100'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}
        >
          {toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
          )}
          <span className="text-sm font-medium">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 text-slate-400 hover:text-slate-100 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
