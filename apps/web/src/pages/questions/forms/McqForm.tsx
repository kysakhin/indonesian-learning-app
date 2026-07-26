import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CreateMcqOption, ImageCropData } from '@repo/shared';
import { Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { ImageUploader } from '../../../components/ImageUploader';
import { Trash2 } from 'lucide-react';
import { tryGenerateTts } from '../../../lib/tts';
import { notifyTtsIfNoAudio } from '../../../lib/ttsNotify';
import { AudioModalButton } from '../../../components/AudioModalButton';

interface McqFormProps {
  onSave: (options: Omit<CreateMcqOption, 'question_id'>[]) => Promise<void>;
  initialOptions?: Omit<CreateMcqOption, 'question_id'>[];
  onBack?: () => void;
}

const emptyOption = (): Omit<CreateMcqOption, 'question_id'> => ({
  option_text: '',
  option_audio_url: null,
  option_image_url: null,
  image_crop_data: null,
  is_correct: false,
  order_number: 0,
});

const normalizedText = (value: string | null | undefined) => (value ?? '').trim();

export function McqForm({ onSave, initialOptions, onBack }: McqFormProps) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<Omit<CreateMcqOption, 'question_id'>[]>(
    initialOptions ?? [
      { ...emptyOption(), order_number: 1 },
      { ...emptyOption(), order_number: 2 },
    ]
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const updateOption = (index: number, patch: Partial<Omit<CreateMcqOption, 'question_id'>>) => {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  const addOption = () => {
    setOptions((prev) => [...prev, { ...emptyOption(), order_number: prev.length + 1 }]);
  };

  const removeOption = (index: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== index).map((o, i) => ({ ...o, order_number: i + 1 })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmed = options.map((o) => ({ ...o, option_text: o.option_text.trim() }));
    const filled = trimmed.filter((o) => o.option_text.length > 0);
    if (filled.length < 2) {
      setFormError(t('question.form.mcq.error.minOptions'));
      return;
    }
    if (!filled.some((o) => o.is_correct)) {
      setFormError(t('question.form.mcq.error.noCorrect'));
      return;
    }

    const normalized = filled.map((o, i) => {
      const initial = initialOptions?.[i];
      const optionTextChanged =
        initial !== undefined && normalizedText(initial.option_text) !== normalizedText(o.option_text);

      return {
        ...o,
        option_audio_url: optionTextChanged ? null : o.option_audio_url,
        order_number: i + 1,
      };
    });
    setSaving(true);
    try {
      let firstTtsError: string | null = null;
      const optionsWithAudio = await Promise.all(
        normalized.map(async (option) => {
          if (option.option_audio_url || !option.option_text) {
            return option;
          }

          const { audioUrl, errorMessage } = await tryGenerateTts({
            text: option.option_text,
            languageCode: 'id-ID',
            prefix: 'mcq-option',
          });

          if (!audioUrl && errorMessage && !firstTtsError) firstTtsError = errorMessage;

          return {
            ...option,
            option_audio_url: audioUrl,
          };
        })
      );

      setOptions(optionsWithAudio);
      await onSave(optionsWithAudio);

      const missingComputerSpeech = optionsWithAudio.some((o) => o.option_text.trim() && !o.option_audio_url);
      if (missingComputerSpeech) {
        notifyTtsIfNoAudio({
          audioUrl: null,
          errorMessage: firstTtsError ?? t('question.form.mcq.tts.missingAudio'),
          intro: t('question.form.mcq.tts.noAudio'),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <h3 className="text-sm font-semibold text-gray-700">{t('question.form.mcq.title')}</h3>
      {formError && <p className="text-sm text-red-600">{formError}</p>}

      <div className="space-y-2">
        {options.map((opt, i) => (
          <div
            key={i}
            className="flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5"
          >
            <span className="w-6 text-xs font-medium text-gray-500">{i + 1}.</span>
            <ImageUploader
              imageUrl={opt.option_image_url ?? null}
              cropData={(opt.image_crop_data as ImageCropData) ?? null}
              onImageChange={(url, crop) =>
                updateOption(i, { option_image_url: url, image_crop_data: crop })
              }
              storagePath="mcq-options"
              compact
            />
            <Input
              value={opt.option_text}
              onChange={(e) => updateOption(i, { option_text: e.target.value })}
              placeholder={t('question.form.mcq.option', { number: i + 1 })}
              className="h-8 flex-1 text-sm"
            />
            <label className="flex items-center gap-1.5 pr-1 text-xs text-gray-600 whitespace-nowrap">
              <input
                type="checkbox"
                checked={opt.is_correct}
                onChange={(e) => updateOption(i, { is_correct: e.target.checked })}
                className="h-3.5 w-3.5 rounded"
              />
              {t('question.form.mcq.correct')}
            </label>
            
            <AudioModalButton
              audioUrl={opt.option_audio_url}
              onAudioUrlChange={(url) => updateOption(i, { option_audio_url: url })}
              storageFolder="cms-voice/mcq-option"
            />

            {options.length > 2 && (
              <button
                type="button"
                onClick={() => removeOption(i)}
                className="p-1 text-gray-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {options.length < 6 && (
        <CreateBox label={t('question.form.mcq.addOption')} onClick={addOption} />
      )}

      <div className="flex justify-end gap-3 pt-1">
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? t('question.form.mcq.saveOptions') : t('question.form.mcq.saveQuestion')}
        </Button>
      </div>
    </form>
  );
}
