import { useCallback, useRef, useState } from 'react';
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
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedMimeRef = useRef<string>('');
  const recordedBlobRef = useRef<Blob | null>(null);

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

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not support microphone recording from this page.');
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
        setError('Recording stopped because of a device error.');
        setPhase('idle');
        cleanupStream();
      };

      recorder.onstop = () => {
        cleanupStream();
        const blob = new Blob(chunksRef.current, { type: recordedMimeRef.current || undefined });
        if (blob.size === 0) {
          setError('No audio was captured. Try again and speak after pressing Start.');
          setPhase('idle');
          return;
        }
        recordedBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPhase('recorded');
      };

      recorder.start();
      setPhase('recording');
    } catch (e) {
      cleanupStream();
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone access was blocked. Allow the microphone for this site in your browser settings.');
      } else if (name === 'NotFoundError') {
        setError('No microphone was found on this device.');
      } else {
        setError('Could not start recording. Check the microphone and try again.');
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

  const handlePreview = () => {
    const url = previewUrl;
    if (!url) return;
    const el = new Audio(url);
    el.play().catch(() => {
      setError('Preview could not be played in this browser.');
    });
  };

  const handleUseRecording = async () => {
    const raw = recordedBlobRef.current;
    if (!raw) {
      setError('Nothing to upload yet. Record first, then stop.');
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
            ? 'Upload failed. Check that you are signed in and that the audio bucket allows uploads for your project.'
            : e.message
          : 'Upload failed.';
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
        <h2 className="text-lg font-semibold text-gray-800">Record voice</h2>
        <p className="mt-1 text-sm text-gray-600">
          Press Start, speak clearly, then Stop. Preview the clip, then save it if it sounds right.
        </p>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {phase === 'idle' || phase === 'recorded' ? (
            <Button type="button" variant="secondary" onClick={handleStart}>
              Start
            </Button>
          ) : null}
          {phase === 'recording' ? (
            <Button type="button" variant="danger" onClick={handleStop}>
              Stop
            </Button>
          ) : null}
          {phase === 'recorded' || phase === 'uploading' ? (
            <>
              <Button type="button" variant="secondary" onClick={handlePreview} disabled={phase === 'uploading'}>
                Preview
              </Button>
              <Button type="button" onClick={handleUseRecording} disabled={phase === 'uploading'}>
                {phase === 'uploading' ? 'Uploading…' : 'Use this recording'}
              </Button>
            </>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-gray-100 pt-4">
          <Button type="button" variant="secondary" onClick={handleDismiss} disabled={phase === 'uploading'}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
