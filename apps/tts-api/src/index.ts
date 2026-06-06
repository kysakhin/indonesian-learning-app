import app, { ENV, DEFAULT_LANGUAGE_CODE, DEFAULT_SPEAKING_RATE } from './app.js';

const PORT = Number(process.env.PORT ?? 8787);

app.listen(PORT, () => {
  console.log(
    `TTS API listening on http://localhost:${PORT} (ENV=${ENV}, voice=${DEFAULT_LANGUAGE_CODE}-Chirp3-HD-Aoede, speaking rate=${DEFAULT_SPEAKING_RATE})`
  );
});

