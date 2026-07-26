import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { ImageUploader } from '../../../components/ImageUploader';
import { Trash2 } from 'lucide-react';
import type { ImageCropData } from '@repo/shared';
import { AudioModalButton } from '../../../components/AudioModalButton';

interface Pair {
  dutch_word: string;
  indonesian_word: string;
  pair_number: number;
  indonesian_image_url?: string | null;
  image_crop_data?: ImageCropData | null;
  indonesian_audio_url?: string | null;
}

interface MatchPairsFormProps {
  onSave: (pairs: Pair[]) => Promise<void>;
  initial?: Pair[];
  onBack?: () => void;
}

const emptyPair = (n: number): Pair => ({
  dutch_word: '',
  indonesian_word: '',
  pair_number: n,
  indonesian_image_url: null,
  image_crop_data: null,
  indonesian_audio_url: null,
});

export function MatchPairsForm({ onSave, initial, onBack }: MatchPairsFormProps) {
  const { t } = useTranslation();
  const [pairs, setPairs] = useState<Pair[]>(
    initial ?? Array.from({ length: 5 }, (_, i) => emptyPair(i + 1))
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const updatePair = (index: number, patch: Partial<Pair>) => {
    setPairs((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const addPair = () => {
    setPairs((prev) => [...prev, emptyPair(prev.length + 1)]);
  };

  const removePair = (index: number) => {
    setPairs((prev) =>
      prev.filter((_, i) => i !== index).map((p, i) => ({ ...p, pair_number: i + 1 }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const complete = pairs
      .map((p) => ({
        ...p,
        dutch_word: p.dutch_word.trim(),
        indonesian_word: p.indonesian_word.trim(),
      }))
      .filter((p) => p.dutch_word.length > 0 && p.indonesian_word.length > 0);

    if (complete.length < 2) {
      setFormError(t('question.form.matchPairs.error.minPairs'));
      return;
    }

    setSaving(true);
    try {
      await onSave(complete);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">{t('question.form.matchPairs.title')}</h3>
      <p className="text-xs text-gray-400">
        {t('question.form.matchPairs.description')}
      </p>
      {formError && <p className="text-sm text-red-600">{formError}</p>}

      {pairs.map((pair, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-600">{t('question.form.matchPairs.pair', { number: i + 1 })}</span>
            {pairs.length > 2 && (
              <button type="button" onClick={() => removePair(i)} className="text-gray-400 hover:text-red-500">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-[1fr_1fr_auto] gap-3 items-start">
            <FormField label={t('question.form.matchPairs.dutchWord')}>
              <Input
                value={pair.dutch_word}
                onChange={(e) => updatePair(i, { dutch_word: e.target.value })}
              />
            </FormField>
            <FormField label={t('question.form.matchPairs.indonesianWord')}>
              <Input
                value={pair.indonesian_word}
                onChange={(e) => updatePair(i, { indonesian_word: e.target.value })}
              />
            </FormField>
            <div className="pt-7">
              <AudioModalButton
                audioUrl={pair.indonesian_audio_url ?? null}
                onAudioUrlChange={(url) => updatePair(i, { indonesian_audio_url: url })}
                storageFolder="cms-voice/match-pair-indo"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-sm font-medium text-gray-700">{t('question.form.matchPairs.indonesianImage')}</label>
            <ImageUploader
              imageUrl={pair.indonesian_image_url ?? null}
              cropData={pair.image_crop_data ?? null}
              onImageChange={(url, crop) =>
                updatePair(i, { indonesian_image_url: url, image_crop_data: crop })
              }
              storagePath="match-pairs"
            />
          </div>
        </div>
      ))}

      {pairs.length < 10 && <CreateBox label={t('question.form.matchPairs.addPair')} onClick={addPair} />}

      <div className="flex justify-end gap-3 pt-2">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
        <Button type="submit" disabled={saving}>{saving ? t('question.form.matchPairs.saving') : t('question.form.matchPairs.saveQuestion')}</Button>
      </div>
    </form>
  );
}
