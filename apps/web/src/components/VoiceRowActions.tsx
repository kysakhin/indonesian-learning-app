import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './FormField';
import { RecordVoiceModal } from './RecordVoiceModal';

interface VoiceRowActionsProps {
  audioUrl: string | null;
  onAudioUrlChange: (url: string | null) => void;
  storageFolder: string;
}

export function VoiceRowActions({ audioUrl, onAudioUrlChange, storageFolder }: VoiceRowActionsProps) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [recordModalKey, setRecordModalKey] = useState(0);

  return (
    <div className="flex flex-col gap-1 min-w-0 sm:flex-row sm:items-center sm:gap-2">
      {audioUrl ? (
        <audio controls src={audioUrl} className="h-8 max-w-[min(100%,10rem)]" preload="metadata" />
      ) : null}
      <div className="flex flex-wrap gap-1">
        <Button
          type="button"
          variant="secondary"
          className="!px-2 !py-1 text-xs"
          onClick={() => {
            setRecordModalKey((k) => k + 1);
            setModalOpen(true);
          }}
        >
          {t('components.voiceRowActions.recordVoice')}
        </Button>
        {audioUrl ? (
          <Button type="button" variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => onAudioUrlChange(null)}>
            {t('components.voiceRowActions.clear')}
          </Button>
        ) : null}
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
    </div>
  );
}
