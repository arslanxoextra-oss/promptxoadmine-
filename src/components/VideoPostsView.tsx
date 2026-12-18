import { FormEvent, useState } from 'react';
import { Film } from 'lucide-react';
import { VideoPostInput } from '../types/content';
import { MediaInput } from './MediaInput';

interface VideoPostsViewProps {
  categories: string[];
  onCreate: (input: VideoPostInput) => Promise<void>;
}

const TOOL_SUGGESTIONS = [
  {
    id: 'flow',
    label: 'Google Flow',
    toolname: 'Try in Flow',
    toollink: 'https://flow.google.com/',
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    toolname: 'Try in ChatGPT',
    toollink: 'https://chatgpt.com/app',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    toolname: 'Try in Gemini',
    toollink: 'https://gemini.google.com/app',
  },
] as const;

const INITIAL_FORM: VideoPostInput = {
  title: '',
  thumbnail: '',
  category: '',
  description: '',
  has2bean: false,
  step1title: 'Step 1 : Video Prompt',
  step1description: 'Click the Generate button to generate prompt.',
  step1prompt: '',
  step1toolname: 'Try in Flow',
  step1toollink: 'https://flow.google.com/',
  step2title: '',
  step2description: '',
  step2prompt: '',
  step2toolname: 'Try in Flow',
  step2toollink: 'https://flow.google.com/',
};

export function VideoPostsView({ categories, onCreate }: VideoPostsViewProps) {
  const [form, setForm] = useState<VideoPostInput>(() => ({
    ...INITIAL_FORM,
    category: categories[0] ?? 'Faceless',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setFormError(null);
    setForm({
      ...INITIAL_FORM,
      category: categories[0] ?? 'Faceless',
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreate(form);
      resetForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to publish Video Post.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Add Video Post
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Fill in the details below and publish directly to PromptXo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, has2bean: false }))}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              !form.has2bean
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            1 Step
          </button>
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, has2bean: true }))}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              form.has2bean
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            2 Steps
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left column: core metadata & thumbnail */}
        <div className="space-y-4">
          <div>
            <label htmlFor="vp-title" className="block text-sm font-medium text-slate-300 mb-1.5">
              Title <span className="text-red-400">*</span>
            </label>
            <input
              id="vp-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. 3D Pixar Character Talking Intro"
              className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="vp-category" className="block text-sm font-medium text-slate-300 mb-1.5">
              Category <span className="text-red-400">*</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: cat }))}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    form.category === cat
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              id="vp-category"
              type="text"
              required
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Select above or enter custom category"
              className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <MediaInput
            id="vp-thumb"
            label="Thumbnail Image"
            value={form.thumbnail}
            onChange={(val) => setForm((f) => ({ ...f, thumbnail: val }))}
            aspectRatio="16:9"
            storageFolder="post"
            required
            helperText="Upload an image (auto-compressed <100 KB) or paste a 16:9 URL."
          />
        </div>

        {/* Right column: Step 1 & conditional Step 2 */}
        <div className="space-y-5">
          <div className="border border-slate-800 bg-slate-950/50 rounded-lg p-4 space-y-3.5">
            <h3 className="text-sm font-semibold text-slate-100">
              Step 1 Configuration
            </h3>

            <div>
              <label htmlFor="vp-s1-title" className="block text-xs font-medium text-slate-300 mb-1">
                Step 1 Title <span className="text-red-400">*</span>
              </label>
              <input
                id="vp-s1-title"
                type="text"
                required
                value={form.step1title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, step1title: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="vp-s1-desc" className="block text-xs font-medium text-slate-300 mb-1">
                Step 1 Subtitle
              </label>
              <input
                id="vp-s1-desc"
                type="text"
                value={form.step1description ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, step1description: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="vp-s1-prompt" className="block text-xs font-medium text-slate-300 mb-1">
                Step 1 Prompt <span className="text-red-400">*</span>
              </label>
              <textarea
                id="vp-s1-prompt"
                rows={4}
                required
                value={form.step1prompt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, step1prompt: e.target.value }))
                }
                placeholder="Enter the video prompt here..."
                className="w-full px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="vp-s1-tool" className="block text-xs font-medium text-slate-300 mb-1">
                  Tool Label
                </label>
                <input
                  id="vp-s1-tool"
                  type="text"
                  value={form.step1toolname}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, step1toolname: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label htmlFor="vp-s1-link" className="block text-xs font-medium text-slate-300 mb-1">
                  Tool Link
                </label>
                <input
                  id="vp-s1-link"
                  type="url"
                  value={form.step1toollink}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, step1toollink: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs text-slate-400 mb-1.5">
                Suggested Tools (editable above)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TOOL_SUGGESTIONS.map((tool) => {
                  const active = form.step1toollink === tool.toollink;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          step1toolname: tool.toolname,
                          step1toollink: tool.toollink,
                        }))
                      }
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                      }`}
                    >
                      {tool.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {form.has2bean && (
            <div className="border border-slate-800 bg-slate-950/50 rounded-lg p-4 space-y-3.5">
              <h3 className="text-sm font-semibold text-slate-100">
                Step 2 Configuration
              </h3>

              <div>
                <label htmlFor="vp-s2-title" className="block text-xs font-medium text-slate-300 mb-1">
                  Step 2 Title <span className="text-red-400">*</span>
                </label>
                <input
                  id="vp-s2-title"
                  type="text"
                  required={form.has2bean}
                  value={form.step2title ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, step2title: e.target.value }))
                  }
                  placeholder="e.g. Animate Character Video"
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="vp-s2-desc" className="block text-xs font-medium text-slate-300 mb-1">
                  Step 2 Subtitle
                </label>
                <input
                  id="vp-s2-desc"
                  type="text"
                  value={form.step2description ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, step2description: e.target.value }))
                  }
                  placeholder="Optional short instruction"
                  className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label htmlFor="vp-s2-prompt" className="block text-xs font-medium text-slate-300 mb-1">
                  Step 2 Prompt <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="vp-s2-prompt"
                  rows={4}
                  required={form.has2bean}
                  value={form.step2prompt ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, step2prompt: e.target.value }))
                  }
                  placeholder="Enter the exact prompt text for Step 2..."
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vp-s2-tool" className="block text-xs font-medium text-slate-300 mb-1">
                    Tool Label
                  </label>
                  <input
                    id="vp-s2-tool"
                    type="text"
                    value={form.step2toolname ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, step2toolname: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="vp-s2-link" className="block text-xs font-medium text-slate-300 mb-1">
                    Tool Link
                  </label>
                  <input
                    id="vp-s2-link"
                    type="url"
                    value={form.step2toollink ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, step2toollink: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs text-slate-400 mb-1.5">
                  Suggested Tools (editable above)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TOOL_SUGGESTIONS.map((tool) => {
                    const active = form.step2toollink === tool.toollink;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            step2toolname: tool.toolname,
                            step2toollink: tool.toollink,
                          }))
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        {tool.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {formError && (
        <p role="alert" className="text-sm text-red-400 font-medium">
          {formError}
        </p>
      )}

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={resetForm}
          disabled={submitting}
          className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
        >
          {submitting ? 'Publishing...' : 'Publish Video Post'}
        </button>
      </div>
    </form>
  );
}
