import { FormEvent, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { ImagePostInput } from '../types/content';
import { MediaInput } from './MediaInput';

interface ImagePostsViewProps {
  categories: string[];
  onCreate: (input: ImagePostInput) => Promise<void>;
}

const INITIAL_FORM: ImagePostInput = {
  imageprompt: '',
  thumbnail: '',
  category: '',
};

export function ImagePostsView({ categories, onCreate }: ImagePostsViewProps) {
  const [form, setForm] = useState<ImagePostInput>(() => ({
    ...INITIAL_FORM,
    category: categories[0] ?? 'Trending',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setFormError(null);
    setForm({
      ...INITIAL_FORM,
      category: categories[0] ?? 'Trending',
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
        err instanceof Error ? err.message : 'Failed to publish Image Post.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6 max-w-2xl"
    >
      <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
        <div className="w-9 h-9 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
          <ImageIcon className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-white">Add Image Post</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Upload an image, enter the prompt, and choose a category.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <MediaInput
          id="ip-thumb"
          label="Image Upload / URL"
          value={form.thumbnail}
          onChange={(val) => setForm((f) => ({ ...f, thumbnail: val }))}
          aspectRatio="4:5"
          storageFolder="imagepost"
          required
          helperText="Upload an image (auto-compressed <100 KB) or paste an image URL."
        />

        <div>
          <label htmlFor="ip-prompt" className="block text-sm font-medium text-slate-300 mb-1.5">
            Prompt <span className="text-red-400">*</span>
          </label>
          <textarea
            id="ip-prompt"
            rows={5}
            required
            value={form.imageprompt}
            onChange={(e) =>
              setForm((f) => ({ ...f, imageprompt: e.target.value }))
            }
            placeholder="Enter the prompt for this image..."
            className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="ip-category" className="block text-sm font-medium text-slate-300 mb-1.5">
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
            id="ip-category"
            type="text"
            required
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            placeholder="Select above or enter custom category"
            className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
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
          {submitting ? 'Publishing...' : 'Publish Image Post'}
        </button>
      </div>
    </form>
  );
}
