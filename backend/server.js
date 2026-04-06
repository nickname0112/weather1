import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('CORS origin is not allowed.'));
    },
  }),
);

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/recommend-clothing', async (req, res) => {
  try {
    const { prompt } = req.body ?? {};
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      return;
    }

    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'A prompt string is required.' });
      return;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: {
            parts: [
              {
                text: 'You are a helpful weather stylist. Give a short and practical clothing recommendation in Korean within 2 to 3 sentences.',
              },
            ],
          },
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      const message = data?.error?.message || 'Gemini API request failed.';
      throw new Error(message);
    }

    const recommendation = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    res.json({
      recommendation: recommendation || '오늘 날씨에 맞는 옷차림 추천을 준비하지 못했습니다.',
    });
  } catch (error) {
    console.error('Failed to create clothing recommendation:', error);
    res.status(500).json({
      error: '옷차림 추천을 가져오지 못했습니다.',
    });
  }
});

app.listen(port, () => {
  console.log(`Backend server is running on port ${port}`);
});
