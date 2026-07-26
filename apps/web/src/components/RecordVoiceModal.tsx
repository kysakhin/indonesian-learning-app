import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './FormField';
import { uploadQuestionAudio } from '../lib/api';
import { createMediaRecorder, recordingBlobToWavBlob } from '../lib/recordAudio';

type Phase = 'idle' | 'recording' | 'recorded' | 'uploading';

interface RecordVoiceModalProps {
  open: boolean;
  onClose: () => void;
  /** Folder path inside the question-audio bucket, e.g. `cms-voice/fill-blank`. */
  storageFolder: string;
  onComplete: (publicUrl: string) => void;
}

function revokeUrl(url: string | null) {
  if (url) URL.revokeObjectURL(url);
}

export function RecordVoiceModal({ open, onClose, storageFolder, onComplete }: RecordVoiceModalProps) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedMimeRef = useRef<string>('');
  const recordedBlobRef = useRef<Blob | null>(null);
  const recordingStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = window.setInterval(() => {
      const started = recordingStartedAtRef.current;
      if (started === null) return;
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  const formattedDuration = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(
    elapsedSec % 60,
  ).padStart(2, '0')}`;

  const cleanupStream = useCallback(() => {
    const s = streamRef.current;
    if (s) {
      for (const t of s.getTracks()) t.stop();
    }
    streamRef.current = null;
    recorderRef.current = null;
  }, []);

  const fullReset = useCallback(() => {
    cleanupStream();
    chunksRef.current = [];
    recordedBlobRef.current = null;
    recordedMimeRef.current = '';
    recordingStartedAtRef.current = null;
    setElapsedSec(0);
    setPhase('idle');
    setError(null);
    setPreviewUrl((prev) => {
      revokeUrl(prev);
      return null;
    });
  }, [cleanupStream]);

  const handleStart = async () => {
    setError(null);
    setPreviewUrl((prev) => {
      revokeUrl(prev);
      return null;
    });
    recordedBlobRef.current = null;
    chunksRef.current = [];
    recordingStartedAtRef.current = null;
    setElapsedSec(0);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('components.recordVoice.error.noGetUserMedia'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { recorder } = createMediaRecorder(stream);
      recorderRef.current = recorder;
      recordedMimeRef.current = recorder.mimeType || 'audio/webm';

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onerror = () => {
        setError(t('components.recordVoice.error.deviceError'));
        setPhase('idle');
        cleanupStream();
      };

      recorder.onstop = () => {
        cleanupStream();
        recordingStartedAtRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recordedMimeRef.current || undefined });
        if (blob.size === 0) {
          setError(t('components.recordVoice.error.noAudio'));
          setPhase('idle');
          return;
        }
        recordedBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPhase('recorded');
      };

      recorder.start();
      recordingStartedAtRef.current = Date.now();
      setElapsedSec(0);
      setPhase('recording');
    } catch (e) {
      cleanupStream();
      recordingStartedAtRef.current = null;
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError(t('components.recordVoice.error.permissionDenied'));
      } else if (name === 'NotFoundError') {
        setError(t('components.recordVoice.error.noMicrophone'));
      } else {
        setError(t('components.recordVoice.error.couldNotStart'));
      }
      setPhase('idle');
    }
  };

  const handleStop = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.stop();
    }
  };

  const handleUseRecording = async () => {
    const raw = recordedBlobRef.current;
    if (!raw) {
      setError(t('components.recordVoice.error.nothingToUpload'));
      return;
    }
    setError(null);
    setPhase('uploading');
    try {
      const wav = await recordingBlobToWavBlob(raw);
      const url = await uploadQuestionAudio(wav, storageFolder, 'wav', 'audio/wav');
      onComplete(url);
      fullReset();
    } catch (e) {
      console.error(e);
      const msg =
        e instanceof Error
          ? e.message.includes('storage')
            ? t('components.recordVoice.error.uploadFailedStorage')
            : e.message
          : t('components.recordVoice.error.uploadFailed');
      setError(msg);
      setPhase('recorded');
    }
  };

  if (!open) return null;

  const handleDismiss = () => {
    if (phase === 'uploading') return;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
    cleanupStream();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 shadow-lg">
        <h2 className="text-lg font-semibold text-gray-800">{t('components.recordVoice.title')}</h2>
        <p className="mt-1 text-sm text-gray-600">
          {t('components.recordVoice.instructions')}
        </p>


        {phase === 'recording' ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-red-700">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
              {t('components.recordVoice.recordingNow')}
            </div>
            <span className="rounded bg-white px-2 py-0.5 text-sm font-semibold text-red-700 tabular-nums">
              {formattedDuration}
            </span>
          </div>
        ) : null}

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {previewUrl && (phase === 'recorded' || phase === 'uploading') ? (
          <div className="mt-3 rounded-lg border border-gray-200 bg-white p-3">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('components.recordVoice.recordedAudio')}
            </label>
            <audio controls src={previewUrl} className="w-full" />
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {phase === 'idle' || phase === 'recorded' ? (
            <Button type="button" onClick={handleStart}>
              {phase === 'recorded' ? t('components.recordVoice.recordAgain') : t('components.recordVoice.startRecording')}
            </Button>
          ) : null}
          {phase === 'recording' ? (
            <Button type="button" variant="danger" onClick={handleStop}>
              {t('components.recordVoice.stopRecording')}
            </Button>
          ) : null}
          {phase === 'recorded' || phase === 'uploading' ? (
            <>
              <Button type="button" onClick={handleUseRecording} disabled={phase === 'uploading'}>
                {phase === 'uploading' ? t('components.recordVoice.uploading') : t('components.recordVoice.useRecording')}
              </Button>
            </>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-gray-100 pt-4">
          <Button type="button" variant="secondary" onClick={handleDismiss} disabled={phase === 'uploading'}>
            {t('components.recordVoice.cancel')}
          </Button>
        </div>
      </div>
    </div>
  );
}
