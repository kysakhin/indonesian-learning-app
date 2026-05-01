import { useState } from 'react';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';

interface FillInBlankFormData {
  correct_answer: string;
  accepted_alternatives: string[];
}

/** Sentence with `___`-style blanks replaced by the answer, for TTS (whole sentence, not just the word). */
export function buildFillInBlankTtsText(sentence: string, correctAnswer: string): string {
  const word = correctAnswer.trim();
  const text = sentence.trim();
  if (!text) return word;
  return text.replace(/_{2,}/g, word);
}

interface FillInBlankFormProps {
  onSave: (data: FillInBlankFormData) => Promise<void>;
  initial?: FillInBlankFormData;
  /** Question sentence with ___ for the blank; validated on save when provided. */
  blankSentence?: string;
  /** Surface sentence validation next to the sentence field in the parent. */
  onBlankSentenceError?: (message: string | null) => void;
  onBack?: () => void;
}

export function FillInBlankForm({ onSave, initial, blankSentence, onBlankSentenceError, onBack }: FillInBlankFormProps) {
  const [correctAnswer, setCorrectAnswer] = useState(initial?.correct_answer ?? '');
  const [alternatives, setAlternatives] = useState<string[]>(initial?.accepted_alternatives ?? []);
  const [saving, setSaving] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const addAlternative = () => setAlternatives((prev) => [...prev, '']);
  const removeAlternative = (index: number) => {
    setAlternatives((prev) => prev.filter((_, i) => i !== index));
  };
  const updateAlternative = (index: number, value: string) => {
    setAlternatives((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnswerError(null);

    if (blankSentence !== undefined) {
      if (!blankSentence.trim()) {
        onBlankSentenceError?.('Enter the sentence with ___ where the blank goes.');
        return;
      }
      onBlankSentenceError?.(null);
    }

    const trimmedAnswer = correctAnswer.trim();
    if (!trimmedAnswer) {
      setAnswerError('Correct answer is required.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        correct_answer: trimmedAnswer,
        accepted_alternatives: alternatives.map((a) => a.trim()).filter(Boolean),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">Fill In Blank</h3>
      <p className="text-xs text-gray-400">
        Put the sentence (with ___ for the blank) in <span className="font-medium text-gray-600">Question Text</span>{' '}
        above. On save, TTS uses the full sentence with the blank filled in.
      </p>

      <FormField label="Correct Answer" required error={answerError ?? undefined}>
        <Input
          value={correctAnswer}
          onChange={(e) => {
            setCorrectAnswer(e.target.value);
            if (answerError) setAnswerError(null);
          }}
          placeholder="makan"
        />
      </FormField>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
        <h4 className="text-sm font-medium text-gray-700 mb-1">Accepted Alternatives</h4>

        {alternatives.length === 0 && (
          <p className="mb-2 text-xs text-gray-400">No alternatives yet. Add one if needed.</p>
        )}

        {alternatives.map((alt, i) => (
          <div key={i} className="mb-2 flex items-center gap-2">
            <span className="w-8 shrink-0 text-center text-sm text-gray-400">{i + 1}</span>
            <Input
              value={alt}
              onChange={(e) => updateAlternative(i, e.target.value)}
              placeholder="Alternative answer"
            />
            <button
              type="button"
              onClick={() => removeAlternative(i)}
              className="shrink-0 text-gray-400 hover:text-red-500"
              aria-label="Remove alternative"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        <CreateBox label="Add Alternative" onClick={addAlternative} />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            Back
          </Button>
        )}
        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Question'}</Button>
      </div>
    </form>
  );
}
