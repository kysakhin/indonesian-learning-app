import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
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
      setAnswerError(t('question.form.typing.error.required'));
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
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">{t('question.form.typing.title')}</h3>
      <p className="text-xs text-gray-400">
        {t('question.form.typing.description')}
      </p>

      {answerError && <p className="text-sm text-red-600">{answerError}</p>}

      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">{t('question.form.typing.alternatives')}</h4>
        <p className="text-xs text-gray-400 mb-3">{t('question.form.typing.alternativesHint')}</p>
        {alternatives.map((alt, i) => (
          <div key={i} className="flex items-center gap-2 mb-2">
            <Input
              value={alt}
              onChange={(e) => updateAlternative(i, e.target.value)}
              placeholder={t('question.form.typing.placeholder.alternative')}
            />
            <button type="button" onClick={() => removeAlternative(i)} className="text-gray-400 hover:text-red-500 shrink-0" aria-label={t('question.form.typing.removeAlternative')}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <CreateBox label={t('question.form.typing.addAlternative')} onClick={addAlternative} />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
        <Button type="submit" disabled={saving}>{saving ? t('question.form.typing.saving') : t('question.form.typing.saveQuestion')}</Button>
      </div>
    </form>
  );
}
