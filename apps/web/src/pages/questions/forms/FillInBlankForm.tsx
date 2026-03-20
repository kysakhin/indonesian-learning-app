import { useState } from 'react';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { generateTtsAudio } from '../../../lib/api';

interface FillInBlankFormData {
  sentence_template: string;
  correct_answer: string;
  accepted_alternatives: string[];
  correct_answer_audio_url: string | null;
}

interface FillInBlankFormProps {
  onSave: (data: FillInBlankFormData) => Promise<void>;
  initial?: FillInBlankFormData;
}

export function FillInBlankForm({ onSave, initial }: FillInBlankFormProps) {
  const [sentenceTemplate, setSentenceTemplate] = useState(initial?.sentence_template ?? '');
  const [correctAnswer, setCorrectAnswer] = useState(initial?.correct_answer ?? '');
  const [correctAnswerAudioUrl, setCorrectAnswerAudioUrl] = useState(initial?.correct_answer_audio_url ?? '');
  const [alternatives, setAlternatives] = useState<string[]>(initial?.accepted_alternatives ?? []);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const addAlternative = () => setAlternatives((prev) => [...prev, '']);
  const removeAlternative = (index: number) => {
    setAlternatives((prev) => prev.filter((_, i) => i !== index));
  };
  const updateAlternative = (index: number, value: string) => {
    setAlternatives((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        sentence_template: sentenceTemplate,
        correct_answer: correctAnswer,
        accepted_alternatives: alternatives.map((a) => a.trim()).filter(Boolean),
        correct_answer_audio_url: correctAnswerAudioUrl || null,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAudio = async () => {
    const text = correctAnswer.trim();
    if (!text) return;

    setGenerating(true);
    try {
      const result = await generateTtsAudio({
        text,
        languageCode: 'id-ID',
        prefix: 'fill-blank-answer',
      });
      setCorrectAnswerAudioUrl(result.audioUrl);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">Fill In Blank</h3>
      <p className="text-xs text-gray-400">
        Use ___ in the sentence where the missing word should appear.
      </p>

      <FormField label="Sentence Template">
        <Input
          value={sentenceTemplate}
          onChange={(e) => setSentenceTemplate(e.target.value)}
          placeholder="Saya ___ nasi goreng"
          required
        />
      </FormField>

      <FormField label="Correct Answer">
        <Input
          value={correctAnswer}
          onChange={(e) => setCorrectAnswer(e.target.value)}
          placeholder="makan"
          required
        />
      </FormField>

      <FormField label="Correct Answer Audio URL (optional)">
        <div className="flex gap-2">
          <Input
            value={correctAnswerAudioUrl}
            onChange={(e) => setCorrectAnswerAudioUrl(e.target.value)}
            placeholder="https://..."
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleGenerateAudio}
            disabled={generating || !correctAnswer.trim()}
          >
            {generating ? 'Generating...' : 'Generate TTS'}
          </Button>
        </div>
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

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Question'}</Button>
      </div>
    </form>
  );
}
