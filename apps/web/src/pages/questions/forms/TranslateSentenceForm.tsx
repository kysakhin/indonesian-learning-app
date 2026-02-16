import { useState } from 'react';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';

interface TranslateData {
  source_text: string;
  source_audio_url: string | null;
  correct_answer: string;
  word_bank: { word: string; correct_position: number }[];
}

interface TranslateSentenceFormProps {
  onSave: (data: TranslateData) => Promise<void>;
  initial?: TranslateData;
}

export function TranslateSentenceForm({ onSave, initial }: TranslateSentenceFormProps) {
  const [sourceText, setSourceText] = useState(initial?.source_text ?? '');
  const [sourceAudio, setSourceAudio] = useState(initial?.source_audio_url ?? '');
  const [correctAnswer, setCorrectAnswer] = useState(initial?.correct_answer ?? '');
  const [words, setWords] = useState<{ word: string; correct_position: number }[]>(
    initial?.word_bank ?? [{ word: '', correct_position: 1 }]
  );
  const [saving, setSaving] = useState(false);

  const addWord = () => {
    setWords((prev) => [...prev, { word: '', correct_position: prev.length + 1 }]);
  };

  const removeWord = (index: number) => {
    setWords((prev) =>
      prev.filter((_, i) => i !== index).map((w, i) => ({ ...w, correct_position: i + 1 }))
    );
  };

  const updateWord = (index: number, word: string) => {
    setWords((prev) => prev.map((w, i) => (i === index ? { ...w, word } : w)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        source_text: sourceText,
        source_audio_url: sourceAudio || null,
        correct_answer: correctAnswer,
        word_bank: words,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">
        Translate Sentence
      </h3>

      <FormField label="Source Text (Dutch)">
        <Input value={sourceText} onChange={(e) => setSourceText(e.target.value)} placeholder="Dutch sentence to translate" required />
      </FormField>
      <FormField label="Source Audio URL (optional)">
        <Input value={sourceAudio} onChange={(e) => setSourceAudio(e.target.value)} placeholder="https://..." />
      </FormField>
      <FormField label="Correct Answer (Indonesian)">
        <Input value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} placeholder="Correct Indonesian translation" required />
      </FormField>

      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">Word Bank</h4>
        <p className="text-xs text-gray-400 mb-3">
          Words shown to the learner. Position = correct order in the sentence.
        </p>
        {words.map((w, i) => (
          <div key={i} className="flex items-center gap-2 mb-2">
            <span className="w-8 shrink-0 text-center text-sm text-gray-400">{i + 1}</span>
            <Input
              value={w.word}
              onChange={(e) => updateWord(i, e.target.value)}
              placeholder="Word"
              required
            />
            {words.length > 1 && (
              <button type="button" onClick={() => removeWord(i)} className="text-gray-400 hover:text-red-500 shrink-0">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        <CreateBox label="Add Word" onClick={addWord} />
      </div>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Question'}</Button>
      </div>
    </form>
  );
}
