import { useState } from 'react';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { generateTtsAudio } from '../../../lib/api';

interface TypingFormData {
  dutch_text: string | null;
  dutch_audio_url: string | null;
  correct_indonesian: string;
  correct_indonesian_audio_url: string | null;
  accepted_alternatives: string[];
}

interface TypingFormProps {
  onSave: (data: TypingFormData) => Promise<void>;
  initial?: TypingFormData;
}

export function TypingForm({ onSave, initial }: TypingFormProps) {
  const [dutchText, setDutchText] = useState(initial?.dutch_text ?? '');
  const [dutchAudio, setDutchAudio] = useState(initial?.dutch_audio_url ?? '');
  const [correctIndo, setCorrectIndo] = useState(initial?.correct_indonesian ?? '');
  const [correctIndoAudio, setCorrectIndoAudio] = useState(initial?.correct_indonesian_audio_url ?? '');
  const [alternatives, setAlternatives] = useState<string[]>(initial?.accepted_alternatives ?? []);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const addAlternative = () => setAlternatives((prev) => [...prev, '']);
  const removeAlternative = (i: number) => setAlternatives((prev) => prev.filter((_, idx) => idx !== i));
  const updateAlternative = (i: number, val: string) =>
    setAlternatives((prev) => prev.map((a, idx) => (idx === i ? val : a)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        dutch_text: dutchText.trim().length > 0 ? dutchText : null,
        dutch_audio_url: dutchAudio || null,
        correct_indonesian: correctIndo,
        correct_indonesian_audio_url: correctIndoAudio || null,
        accepted_alternatives: alternatives.map((a) => a.trim()).filter(Boolean),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAudio = async () => {
    const text = correctIndo.trim();
    if (!text) return;

    setGenerating(true);
    try {
      const result = await generateTtsAudio({
        text,
        languageCode: 'id-ID',
        prefix: 'typing-answer',
      });
      setCorrectIndoAudio(result.audioUrl);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">Typing</h3>

      <FormField label="Dutch Text (optional)">
        <Input value={dutchText} onChange={(e) => setDutchText(e.target.value)} placeholder="Dutch text prompt" />
      </FormField>
      <FormField label="Dutch Audio URL (optional)">
        <Input value={dutchAudio} onChange={(e) => setDutchAudio(e.target.value)} placeholder="https://..." />
      </FormField>
      <FormField label="Correct Indonesian Translation">
        <Input value={correctIndo} onChange={(e) => setCorrectIndo(e.target.value)} placeholder="Correct answer" required />
      </FormField>
      <FormField label="Correct Indonesian Audio URL (optional)">
        <div className="flex gap-2">
          <Input value={correctIndoAudio} onChange={(e) => setCorrectIndoAudio(e.target.value)} placeholder="https://..." />
          <Button
            type="button"
            variant="secondary"
            onClick={handleGenerateAudio}
            disabled={generating || !correctIndo.trim()}
          >
            {generating ? 'Generating...' : 'Generate TTS'}
          </Button>
        </div>
      </FormField>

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

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Question'}</Button>
      </div>
    </form>
  );
}
