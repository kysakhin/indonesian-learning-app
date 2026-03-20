import { useState } from 'react';
import type { CreateMcqOption } from '@repo/shared';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { generateTtsAudio } from '../../../lib/api';

interface McqFormProps {
  onSave: (options: Omit<CreateMcqOption, 'question_id'>[]) => Promise<void>;
  initialOptions?: Omit<CreateMcqOption, 'question_id'>[];
}

const emptyOption = (): Omit<CreateMcqOption, 'question_id'> => ({
  option_text: '',
  option_audio_url: null,
  is_correct: false,
  order_number: 0,
});

export function McqForm({ onSave, initialOptions }: McqFormProps) {
  const [options, setOptions] = useState<Omit<CreateMcqOption, 'question_id'>[]>(
    initialOptions ?? [
      { ...emptyOption(), order_number: 1, is_correct: true },
      { ...emptyOption(), order_number: 2 },
    ]
  );
  const [saving, setSaving] = useState(false);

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
    setSaving(true);
    try {
      const optionsWithAudio = await Promise.all(
        options.map(async (option) => {
          if (option.option_audio_url || !option.option_text.trim()) {
            return option;
          }

          const result = await generateTtsAudio({
            text: option.option_text,
            languageCode: 'id-ID',
            prefix: 'mcq-option',
          });

          return {
            ...option,
            option_audio_url: result.audioUrl,
          };
        })
      );

      setOptions(optionsWithAudio);
      await onSave(optionsWithAudio);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">MCQ Options</h3>

      {options.map((opt, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-600">Option {i + 1}</span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={opt.is_correct}
                  onChange={(e) => updateOption(i, { is_correct: e.target.checked })}
                  className="rounded"
                />
                Correct
              </label>
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeOption(i)}
                  className="text-gray-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <FormField label="Text">
            <Input
              value={opt.option_text}
              onChange={(e) => updateOption(i, { option_text: e.target.value })}
              placeholder="Option text"
              required
            />
          </FormField>
          <FormField label="Audio URL (optional)">
            <Input
              value={opt.option_audio_url ?? ''}
              onChange={(e) => updateOption(i, { option_audio_url: e.target.value || null })}
              placeholder="Auto-generated on save if left empty"
            />
          </FormField>
        </div>
      ))}

      {options.length < 6 && (
        <CreateBox label="Add Option" onClick={addOption} />
      )}

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving and generating audio...' : 'Save Question'}
        </Button>
      </div>
    </form>
  );
}
