const axios = require('axios');
const env = require('../config/env');

const client = axios.create({ baseURL: env.mlServiceUrl, timeout: 5000 });

// Keyword fallback used ONLY if the ML service is unreachable, so a demo
// never hard-fails just because the Python service isn't running. This is
// deliberately simple and clearly inferior to the real model — it exists
// for resilience, not as the "real" classifier (be ready to say this in viva).
const FALLBACK_KEYWORDS = {
  pothole: ['pothole', 'road', 'crack', 'asphalt', 'street damage'],
  garbage: ['garbage', 'trash', 'waste', 'litter', 'dump'],
  water_leakage: ['water', 'leak', 'pipe', 'sewage', 'drain'],
  streetlight: ['streetlight', 'street light', 'lamp', 'light pole', 'dark'],
};

function fallbackClassify(text) {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(FALLBACK_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) {
      return { category, confidence: 0.5, source: 'fallback' };
    }
  }
  return { category: 'other', confidence: 0.3, source: 'fallback' };
}

function fallbackSeverity() {
  return { severity: 'medium', severityScore: 0.5, source: 'fallback' };
}

async function classify(text) {
  try {
    const { data } = await client.post('/classify', { text });
    return { ...data, source: 'model' };
  } catch (err) {
    return fallbackClassify(text);
  }
}

async function predictSeverity(text, category) {
  try {
    const { data } = await client.post('/severity', { text, category });
    return { ...data, source: 'model' };
  } catch (err) {
    return fallbackSeverity();
  }
}

// corpus: array of { id, text } for nearby complaints already in the same
// category/radius/time-window (the Node backend does that geospatial
// filtering — the ML service stays stateless and just compares text).
async function checkDuplicates(text, corpus) {
  if (!corpus.length) return { matches: [] };
  try {
    const { data } = await client.post('/duplicate-check', { text, corpus });
    return data;
  } catch (err) {
    return { matches: [] }; // fail open: worst case, a duplicate isn't flagged
  }
}

module.exports = { classify, predictSeverity, checkDuplicates };
