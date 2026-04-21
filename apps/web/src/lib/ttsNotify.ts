/** One-shot notice when automatic speech was expected but did not return audio. */
export function notifyTtsIfNoAudio(row: {
  audioUrl: string | null | undefined;
  errorMessage: string | null | undefined;
  intro?: string;
}): void {
  if (row.audioUrl || !row.errorMessage) return;
  const intro = row.intro ?? 'Computer speech was not created.';
  window.alert(`${intro}\n\n${row.errorMessage}`);
}
