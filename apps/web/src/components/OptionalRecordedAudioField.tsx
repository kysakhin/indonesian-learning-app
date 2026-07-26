import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, Button } from './FormField';
import { RecordVoiceModal } from './RecordVoiceModal';

interface OptionalRecordedAudioFieldProps {
  label: string;
  hint?: string;
  audioUrl: string | null;
  onAudioUrlChange: (url: string | null) => void;
  storageFolder: string;
}

export function OptionalRecordedAudioField({
  label,
  hint,
  audioUrl,
  onAudioUrlChange,
  storageFolder,
}: OptionalRecordedAudioFieldProps) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [recordModalKey, setRecordModalKey] = useState(0);

  return (
    <FormField label={label}>
      {hint ? <p className="text-xs text-gray-500 mb-2">{hint}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {audioUrl ? (
          <audio controls src={audioUrl} className="h-9 max-w-full shrink-0" preload="metadata" />
        ) : (
          <p className="text-xs text-gray-500">
            {t('components.recordedAudio.noAudio')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setRecordModalKey((k) => k + 1);
              setModalOpen(true);
            }}
          >
            {t('components.recordedAudio.recordVoice')}
          </Button>
          {audioUrl ? (
            <Button type="button" variant="secondary" onClick={() => onAudioUrlChange(null)}>
              {t('components.recordedAudio.clearRecording')}
            </Button>
          ) : null}
        </div>
      </div>
      <RecordVoiceModal
        key={recordModalKey}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        storageFolder={storageFolder}
        onComplete={(url) => {
          onAudioUrlChange(url);
          setModalOpen(false);
        }}
      />
    </FormField>
  );
}
