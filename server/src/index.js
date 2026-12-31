import 'dotenv/config';
import { createApp } from './app.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8790);

const app = createApp({ host, port });

app.listen(port, host, () => {
  console.log(`MyAIHub bridge listening on http://${host}:${port}`);
  console.log(
    `LiteRT-LM target: ${process.env.LITERT_BASE_URL || 'http://127.0.0.1:9379'} (${process.env.LITERT_MODEL || 'gemma4-12b'})`
  );
  console.log(
    `Gemini Interactions API: ${process.env.GEMINI_API_KEY?.trim() ? 'configured' : 'not configured (mock fallback active)'}`
  );
});
