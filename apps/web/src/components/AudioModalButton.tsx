import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { Button } from './FormField';
import { VoiceRowActions } from './VoiceRowActions';

interface AudioModalButtonProps {
  audioUrl: string | null;
  onAudioUrlChange: (url: string | null) => void;
  storageFolder: string;
  title?: string;
  description?: string;
}

export function AudioModalButton({
  audioUrl,
  onAudioUrlChange,
  storageFolder,
  title = 'Manage Audio',
  description = 'Listen to the current audio, record a new clip, or clear it.',
}: AudioModalButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`p-1.5 rounded-md transition ${
          audioUrl ? 'text-blue-600 bg-blue-50 hover:bg-blue-100' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
        }`}
        title="Manage Audio"
      >
        <Volume2 className="h-4 w-4" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-xl border border-gray-200 bg-white p-5 shadow-lg">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">{title}</h3>
            <p className="text-sm text-gray-500 mb-4">{description}</p>
            
            <div className="mb-6">
              <VoiceRowActions
                audioUrl={audioUrl}
                onAudioUrlChange={onAudioUrlChange}
                storageFolder={storageFolder}
              />
            </div>

            <div className="flex justify-end border-t border-gray-100 pt-4">
              <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
