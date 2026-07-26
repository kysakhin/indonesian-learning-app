import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { hasFillInBlankBlank } from './fillInBlankText';

interface FillInBlankFormData {
  correct_answer: string;
  accepted_alternatives: string[];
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
  const { t } = useTranslation();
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
        onBlankSentenceError?.(t('question.form.fillInBlank.error.sentenceBlank'));
        return;
      }
      if (!hasFillInBlankBlank(blankSentence)) {
        onBlankSentenceError?.(t('question.form.fillInBlank.error.useBlank'));
        return;
      }
      onBlankSentenceError?.(null);
    }

    const trimmedAnswer = correctAnswer.trim();
    if (!trimmedAnswer) {
      setAnswerError(t('question.form.fillInBlank.error.answerRequired'));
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

      <FormField label={t('question.form.fillInBlank.correctAnswer')} required error={answerError ?? undefined}>
        <Input
          value={correctAnswer}
          onChange={(e) => {
            setCorrectAnswer(e.target.value);
            if (answerError) setAnswerError(null);
          }}
          placeholder={t('question.form.fillInBlank.placeholder.correctAnswer')}
        />
      </FormField>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
        <h4 className="text-sm font-medium text-gray-700 mb-1">{t('question.form.fillInBlank.alternatives')}</h4>

        {alternatives.length === 0 && (
          <p className="mb-2 text-xs text-gray-400">{t('question.form.fillInBlank.noAlternatives')}</p>
        )}

        {alternatives.map((alt, i) => (
          <div key={i} className="mb-2 flex items-center gap-2">
            <span className="w-8 shrink-0 text-center text-sm text-gray-400">{i + 1}</span>
            <Input
              value={alt}
              onChange={(e) => updateAlternative(i, e.target.value)}
              placeholder={t('question.form.fillInBlank.placeholder.alternative')}
            />
            <button
              type="button"
              onClick={() => removeAlternative(i)}
              className="shrink-0 text-gray-400 hover:text-red-500"
              aria-label={t('question.form.fillInBlank.removeAlternative')}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        <CreateBox label={t('question.form.fillInBlank.addAlternative')} onClick={addAlternative} />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
        <Button type="submit" disabled={saving}>{saving ? t('question.form.fillInBlank.saving') : t('question.form.fillInBlank.saveQuestion')}</Button>
      </div>
    </form>
  );
}
