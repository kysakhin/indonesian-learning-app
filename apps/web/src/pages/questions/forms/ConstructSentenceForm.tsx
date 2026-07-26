import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { AudioModalButton } from '../../../components/AudioModalButton';

interface ConstructSentenceWord {
  word: string;
  correct_position: number;
  word_audio_url?: string | null;
}

interface ConstructSentenceData {
  word_bank: ConstructSentenceWord[];
}

interface ConstructSentenceFormProps {
  onSave: (data: ConstructSentenceData) => Promise<void>;
  initial?: ConstructSentenceData;
  onBack?: () => void;
}

export function ConstructSentenceForm({ onSave, initial, onBack }: ConstructSentenceFormProps) {
  const { t } = useTranslation();
  const [words, setWords] = useState<ConstructSentenceWord[]>(
    initial?.word_bank ?? [{ word: '', correct_position: 0 }]
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const addWord = () => {
    setWords((prev) => [...prev, { word: '', correct_position: prev.length }]);
  };

  const removeWord = (index: number) => {
    setWords((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((w, i) => ({ ...w, correct_position: i }))
    );
  };

  const updateWord = (index: number, patch: Partial<ConstructSentenceWord>) => {
    setWords((prev) => prev.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleaned = words
      .map((w) => ({ ...w, word: w.word.trim() }))
      .filter((w) => w.word.length > 0)
      .map((w, i) => ({ ...w, correct_position: i }));

    if (cleaned.length < 2) {
      setFormError(t('question.form.constructSentence.error.minWords'));
      return;
    }

    setSaving(true);
    try {
      await onSave({ word_bank: cleaned });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">
        {t('question.form.constructSentence.title')}
      </h3>
      <p className="text-xs text-gray-400">
        {t('question.form.constructSentence.description')}
      </p>
      {formError && <p className="text-sm text-red-600">{formError}</p>}

      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">{t('question.form.constructSentence.wordBank')}</h4>
        {words.map((w, i) => (
          <div key={i} className="flex items-center gap-2 mb-2 rounded-lg border border-gray-200 bg-gray-50 p-2">
            <span className="w-8 shrink-0 text-center text-sm text-gray-400">{i + 1}</span>
            <Input
              value={w.word}
              onChange={(e) => updateWord(i, { word: e.target.value })}
              placeholder={t('question.form.constructSentence.placeholder.word')}
            />
            <AudioModalButton
              audioUrl={w.word_audio_url ?? null}
              onAudioUrlChange={(url) => updateWord(i, { word_audio_url: url })}
              storageFolder="cms-voice/construct-word"
            />
            {words.length > 1 && (
              <button type="button" onClick={() => removeWord(i)} className="text-gray-400 hover:text-red-500 shrink-0" aria-label={t('question.form.constructSentence.removeWord')}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        <CreateBox label={t('question.form.constructSentence.addWord')} onClick={addWord} />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
        <Button type="submit" disabled={saving}>{saving ? t('question.form.constructSentence.saving') : t('question.form.constructSentence.saveQuestion')}</Button>
      </div>
    </form>
  );
}
