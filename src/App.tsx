
import { useCallback, useEffect, useRef, useState } from 'react';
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

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Toast notification
  const showToast = useCallback(
    (kind: 'success' | 'error', text: string) => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }

      const id = Date.now();

      setToast({ id, kind, text });

      toastTimer.current = setTimeout(() => {
        setToast((current) =>
          current?.id === id ? null : current
        );

        toastTimer.current = null;
      }, 4500);
    },
    []
  );

  // Clear toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
    };
  }, []);

  // Firebase connection test
  useEffect(() => {
    let cancelled = false;

    const checkConnection = async () => {
      try {
        await testFirestoreConnection();
      } catch (error) {
        console.error('Firestore connection failed:', error);
      }
    };

    void checkConnection();

    return () => {
      cancelled = true;
    };
  }, []);

  // Authentication verification and category loading
  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    const loadAppData = async () => {
      try {
        const response = await fetch('/api/auth/verify', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${session.token}`,
          },
        });

        if (cancelled) return;

        if (!response.ok) {
          setSession(null);
          return;
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Authentication verification failed:', error);

          showToast(
            'error',
            'Unable to verify session. Please check your connection.'
          );
        }

        return;
      }

      try {
        const loaded = await fetchCategorySuggestions();

        if (!cancelled) {
          setCategories(loaded);
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Category loading failed:', error);

          showToast('error', 'Unable to load categories.');
        }
      }
    };

    void loadAppData();

    return () => {
      cancelled = true;
    };
  }, [session, showToast]);

  // Create video post
  const handleCreateVideo = async (input: VideoPostInput) => {
    try {
      await createVideoPost(input);

      showToast('success', 'Video post published to PromptXo.');
    } catch (error) {
      console.error('Video post creation failed:', error);

      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to publish video post.'
      );

      throw error;
    }
  };

  // Create image post
  const handleCreateImage = async (input: ImagePostInput) => {
    try {
      await createImagePost(input);

      showToast('success', 'Image post published to PromptXo.');
    } catch (error) {
      console.error('Image post creation failed:', error);

      showToast(
        'error',
        error instanceof Error
          ? error.message
          : 'Failed to publish image post.'
      );

      throw error;
    }
  };

  // Sign out
  const handleSignOut = () => {
    setSession(null);
    setToast(null);
  };

  // Authentication screen
  if (!session) {
    return <AuthGate onAuthenticated={setSession} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">

      {/* Sidebar Navigation */}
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

            <nav
              aria-label="Add post options"
              className="flex lg:flex-col gap-1.5"
            >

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

        {/* User Session */}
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

      {/* Main Content */}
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

        {/* Post Views */}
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
          aria-live="polite"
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

          <span className="text-sm font-medium">
            {toast.text}
          </span>

          <button
            type="button"
            onClick={() => {
              if (toastTimer.current) {
                clearTimeout(toastTimer.current);
                toastTimer.current = null;
              }

              setToast(null);
            }}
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
