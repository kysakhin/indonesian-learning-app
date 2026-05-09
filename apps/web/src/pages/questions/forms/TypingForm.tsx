import { useState } from 'react';
import { Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';

interface TypingFormData {
  correct_indonesian: string;
  accepted_alternatives: string[];
}

interface TypingFormProps {
  onSave: (data: TypingFormData) => Promise<void>;
  initial?: TypingFormData;
  dictationText: string;
  onBack?: () => void;
}

export function TypingForm({ onSave, initial, dictationText, onBack }: TypingFormProps) {
  const [alternatives, setAlternatives] = useState<string[]>(initial?.accepted_alternatives ?? []);
  const [saving, setSaving] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);

  const addAlternative = () => setAlternatives((prev) => [...prev, '']);
  const removeAlternative = (i: number) => setAlternatives((prev) => prev.filter((_, idx) => idx !== i));
  const updateAlternative = (i: number, val: string) =>
    setAlternatives((prev) => prev.map((a, idx) => (idx === i ? val : a)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnswerError(null);

    const trimmed = dictationText.trim();
    if (!trimmed) {
      setAnswerError('Enter the Indonesian sentence in Question Text above.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        correct_indonesian: trimmed,
        accepted_alternatives: alternatives.map((a) => a.trim()).filter(Boolean),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">Typing</h3>
      <p className="text-xs text-gray-400">
        Students hear the Indonesian sentence from Question Text and type it back.
      </p>

      {answerError && <p className="text-sm text-red-600">{answerError}</p>}

      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">Accepted Alternatives</h4>
        <p className="text-xs text-gray-400 mb-3">Add more answers that should be accepted.</p>
        {alternatives.map((alt, i) => (
          <div key={i} className="flex items-center gap-2 mb-2">
            <Input
              value={alt}
              onChange={(e) => updateAlternative(i, e.target.value)}
              placeholder="Alternative answer"
            />
            <button type="button" onClick={() => removeAlternative(i)} className="text-gray-400 hover:text-red-500 shrink-0" aria-label="Remove alternative">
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
