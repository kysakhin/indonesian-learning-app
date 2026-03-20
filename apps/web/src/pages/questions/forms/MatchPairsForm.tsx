import { useState } from 'react';
import { FormField, Input, Button } from '../../../components/FormField';
import { CreateBox } from '../../../components/CreateBox';
import { Trash2 } from 'lucide-react';
import { generateTtsAudio } from '../../../lib/api';

interface Pair {
  dutch_word: string;
  dutch_audio_url: string | null;
  indonesian_word: string;
  indonesian_audio_url: string | null;
  pair_number: number;
}

interface MatchPairsFormProps {
  onSave: (pairs: Pair[]) => Promise<void>;
  initial?: Pair[];
}

const emptyPair = (n: number): Pair => ({
  dutch_word: '',
  dutch_audio_url: null,
  indonesian_word: '',
  indonesian_audio_url: null,
  pair_number: n,
});

export function MatchPairsForm({ onSave, initial }: MatchPairsFormProps) {
  const [pairs, setPairs] = useState<Pair[]>(
    initial ?? Array.from({ length: 5 }, (_, i) => emptyPair(i + 1))
  );
  const [saving, setSaving] = useState(false);
  const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);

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
    setSaving(true);
    try {
      await onSave(pairs);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateIndonesianAudio = async (index: number) => {
    const text = pairs[index]?.indonesian_word.trim();
    if (!text) return;

    setGeneratingIndex(index);
    try {
      const result = await generateTtsAudio({
        text,
        languageCode: 'id-ID',
        prefix: 'match-pair-indo',
      });
      updatePair(index, { indonesian_audio_url: result.audioUrl });
    } finally {
      setGeneratingIndex(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wider">Match Pairs</h3>
      <p className="text-xs text-gray-400">Define Dutch ↔ Indonesian word pairs for matching.</p>

      {pairs.map((pair, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-gray-600">Pair {i + 1}</span>
            {pairs.length > 2 && (
              <button type="button" onClick={() => removePair(i)} className="text-gray-400 hover:text-red-500">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Dutch Word">
              <Input
                value={pair.dutch_word}
                onChange={(e) => updatePair(i, { dutch_word: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Indonesian Word">
              <Input
                value={pair.indonesian_word}
                onChange={(e) => updatePair(i, { indonesian_word: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Dutch Audio URL">
              <Input
                value={pair.dutch_audio_url ?? ''}
                onChange={(e) => updatePair(i, { dutch_audio_url: e.target.value || null })}
                placeholder="https://..."
              />
            </FormField>
            <FormField label="Indonesian Audio URL">
              <div className="flex gap-2">
                <Input
                  value={pair.indonesian_audio_url ?? ''}
                  onChange={(e) => updatePair(i, { indonesian_audio_url: e.target.value || null })}
                  placeholder="https://..."
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleGenerateIndonesianAudio(i)}
                  disabled={generatingIndex === i || !pair.indonesian_word.trim()}
                >
                  {generatingIndex === i ? 'Generating...' : 'Generate TTS'}
                </Button>
              </div>
            </FormField>
          </div>
        </div>
      ))}

      {pairs.length < 10 && <CreateBox label="Add Pair" onClick={addPair} />}

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Question'}</Button>
      </div>
    </form>
  );
}
