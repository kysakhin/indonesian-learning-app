import { useTranslation } from 'react-i18next';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import DOMPurify from 'dompurify';

interface RichTextEditorProps {
  content: string;
  onChange: (sanitizedHtml: string) => void;
  placeholder?: string;
}

const TOOLBAR_BTN =
  'rounded px-2 py-1 text-sm font-medium transition hover:bg-gray-200 disabled:opacity-40';
const TOOLBAR_BTN_ACTIVE = 'bg-gray-200 text-gray-900';
const TOOLBAR_BTN_INACTIVE = 'text-gray-600';

export function RichTextEditor({ content, onChange, placeholder }: RichTextEditorProps) {
  const { t } = useTranslation();
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      Underline,
      Placeholder.configure({ placeholder: placeholder ?? t('components.richTextEditor.placeholder') }),
    ],
    content,
    onUpdate({ editor }) {
      const raw = editor.getHTML();
      // Sanitise before propagating — prevents XSS if somehow unsanitised content enters
      const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
      onChange(clean);
    },
    editorProps: {
      attributes: {
        class: 'min-h-[180px] focus:outline-none text-sm text-gray-800 leading-relaxed',
      },
    },
  });

  if (!editor) return null;

  const btn = (active: boolean) =>
    `${TOOLBAR_BTN} ${active ? TOOLBAR_BTN_ACTIVE : TOOLBAR_BTN_INACTIVE}`;

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-gray-50 px-2 py-1.5">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btn(editor.isActive('bold'))}
          title={t('components.richTextEditor.bold')}
        >
          B
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`${btn(editor.isActive('italic'))} italic`}
          title={t('components.richTextEditor.italic')}
        >
          I
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`${btn(editor.isActive('underline'))} underline`}
          title={t('components.richTextEditor.underline')}
        >
          U
        </button>

        <div className="mx-1 h-4 w-px bg-gray-300" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={btn(editor.isActive('heading', { level: 1 }))}
          title={t('components.richTextEditor.heading1')}
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btn(editor.isActive('heading', { level: 2 }))}
          title={t('components.richTextEditor.heading2')}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btn(editor.isActive('heading', { level: 3 }))}
          title={t('components.richTextEditor.heading3')}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}
          className={btn(editor.isActive('heading', { level: 4 }))}
          title={t('components.richTextEditor.heading4')}
        >
          H4
        </button>

        <div className="mx-1 h-4 w-px bg-gray-300" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive('bulletList'))}
          title={t('components.richTextEditor.bulletList')}
        >
          • List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive('orderedList'))}
          title={t('components.richTextEditor.orderedList')}
        >
          1. List
        </button>

        <div className="mx-1 h-4 w-px bg-gray-300" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btn(editor.isActive('blockquote'))}
          title={t('components.richTextEditor.blockquote')}
        >
          ❝
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={btn(editor.isActive('code'))}
          title={t('components.richTextEditor.inlineCode')}
        >
          {'</>'}
        </button>

        <div className="mx-1 h-4 w-px bg-gray-300" />

        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={btn(false)}
          title={t('components.richTextEditor.undo')}
        >
          ↩
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className={btn(false)}
          title={t('components.richTextEditor.redo')}
        >
          ↪
        </button>
      </div>

      {/* Editor area */}
      <div className="px-3 py-2">
        <EditorContent editor={editor} />
      </div>

      <style>{`
        .tiptap h1 { font-size: 1.25rem; font-weight: 800; margin: 1rem 0 0.375rem; }
        .tiptap h2 { font-size: 1.125rem; font-weight: 700; margin: 0.75rem 0 0.25rem; }
        .tiptap h3 { font-size: 1rem; font-weight: 600; margin: 0.5rem 0 0.25rem; }
        .tiptap h4 { font-size: 0.925rem; font-weight: 600; margin: 0.5rem 0 0.25rem; }
        .tiptap ul { list-style-type: disc; padding-left: 1.25rem; margin: 0.25rem 0; }
        .tiptap ol { list-style-type: decimal; padding-left: 1.25rem; margin: 0.25rem 0; }
        .tiptap blockquote { border-left: 3px solid #d1d5db; padding-left: 0.75rem; color: #6b7280; margin: 0.5rem 0; }
        .tiptap code { background: #f3f4f6; border-radius: 3px; padding: 0.1em 0.3em; font-size: 0.85em; }
        .tiptap p.is-editor-empty:first-child::before { color: #9ca3af; content: attr(data-placeholder); float: left; height: 0; pointer-events: none; }
      `}</style>
    </div>
  );
}
