// ── AI PROVIDER CONFIG ────────────────────────────────────
// Switch AI_PROVIDER to change model. Options:
//   'gemini-flash'  → Gemini 1.5 Flash    (~$0.0002/call, FREE 1500/day) ← recommended
//   'gemini-lite'   → Gemini 1.5 Flash 8B (~$0.0001/call, FREE 1500/day) ← cheapest
//   'openai-mini'   → GPT-4o-mini      (~$0.0005/call)
//   'openai'        → GPT-4o           (~$0.009/call)
//   'claude-sonnet' → Claude Sonnet    (~$0.017/call) ← best Indian fashion accuracy
//   'claude-opus'   → Claude Opus      (~$0.08/call)

const AI_PROVIDER = 'openai-mini'; // ← change this to switch

const GEMINI_KEY    = 'AIzaSyA4V928RMpLJA_LtVjdwkK0vMYTyKrQEzE';
const ANTHROPIC_KEY = 'YOUR_ANTHROPIC_KEY_HERE';
const OPENAI_KEY    = 'YOUR_OPENAI_KEY_HERE';

const SUPABASE_URL = 'https://bohujtyfypijphfcrlua.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvaHVqdHlmeXBpanBoZmNybHVhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwOTkwNzQsImV4cCI6MjA4OTY3NTA3NH0.lJyHZ-QW33Vt8k79KRg30Lhr9raYvugHrjptRSe79lY';

let lastAnalysis = null; // store last result for feedback logging

let clothingImageBase64 = null;
let profile = null;

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  profile = await loadProfile();
  if (!profile) {
    showSetup();
  } else {
    showMain();
    loadClothingFromPage();
  }

  document.getElementById('settingsBtn').addEventListener('click', showSetup);
  document.getElementById('saveProfileBtn').addEventListener('click', saveProfile);
  document.getElementById('analyseBtn').addEventListener('click', runAnalysis);
  document.getElementById('resetBtn').addEventListener('click', resetResult);
  document.getElementById('setupPhoto').addEventListener('change', handlePhotoUpload);
  document.getElementById('manualImg').addEventListener('change', handleManualUpload);
});

// ── PROFILE ───────────────────────────────────────────────
function loadProfile() {
  return new Promise(resolve => {
    chrome.storage.local.get(['styleMatchProfile'], result => {
      resolve(result.styleMatchProfile || null);
    });
  });
}

function saveProfile() {
  const height   = document.getElementById('setupHeight').value;
  const weight   = document.getElementById('setupWeight').value;
  const age      = document.getElementById('setupAge').value;
  const gender   = document.getElementById('setupGender').value;
  const style    = document.getElementById('setupStyle').value;
  const preview  = document.getElementById('setupPhotoPreview');
  const photo    = (preview && preview.src && preview.src.startsWith('data:')) ? preview.src : null;

  if (!height || !weight || !gender || !style) {
    alert('Please fill in all fields.');
    return;
  }

  if (!photo) {
    alert('Please upload your photo — we need it to detect your skin tone and body type automatically.');
    return;
  }

  const finalPhoto = photo;

  profile = { height, weight, age, gender, style, photo: finalPhoto };
  chrome.storage.local.set({ styleMatchProfile: profile }, () => {
    showMain();
    loadClothingFromPage();
  });
}

function handlePhotoUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const preview = document.getElementById('setupPhotoPreview');
    preview.src = ev.target.result;
    preview.style.display = 'block';
    preview.style.width = '100%';
    preview.style.maxHeight = '120px';
    preview.style.objectFit = 'cover';
    preview.style.borderRadius = '8px';
    const placeholder = document.querySelector('.photo-placeholder');
    if (placeholder) placeholder.style.display = 'none';
  };
  reader.readAsDataURL(file);
}

// ── SCREENS ───────────────────────────────────────────────
function showSetup() {
  document.getElementById('setupScreen').style.display = 'flex';
  document.getElementById('mainScreen').style.display = 'none';

  if (profile) {
    document.getElementById('setupHeight').value = profile.height || '';
    document.getElementById('setupWeight').value = profile.weight || '';
    document.getElementById('setupAge').value    = profile.age || '';
    document.getElementById('setupGender').value = profile.gender || '';
    document.getElementById('setupStyle').value  = profile.style || '';
    if (profile.photo) {
      document.getElementById('setupPhotoPreview').src = profile.photo;
      document.getElementById('setupPhotoPreview').style.display = 'block';
      document.querySelector('.photo-placeholder').style.display = 'none';
    }
  }
}

function showMain() {
  document.getElementById('setupScreen').style.display = 'none';
  document.getElementById('mainScreen').style.display = 'flex';

  if (profile) {
    document.getElementById('profileThumb').src = profile.photo;
    document.getElementById('profileDetails').textContent =
      `${profile.height}cm · ${profile.weight}kg · ${profile.style}`;
  }
}

// ── CLOTHING DETECTION ────────────────────────────────────
function loadClothingFromPage() {
  document.getElementById('clothingLoading').style.display = 'flex';
  document.getElementById('clothingImg').style.display = 'none';
  document.getElementById('noProduct').style.display = 'none';
  document.getElementById('analyseBtn').style.display = 'none';
  document.getElementById('resultSection').style.display = 'none';

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) { showNoProduct(); return; }

    chrome.tabs.sendMessage(tabs[0].id, { action: 'getProductImage' }, (response) => {
      document.getElementById('clothingLoading').style.display = 'none';

      if (chrome.runtime.lastError || !response || !response.imageUrl) {
        showNoProduct();
        return;
      }

      // Convert URL to base64
      fetchImageAsBase64(response.imageUrl).then(base64 => {
        if (!base64) { showNoProduct(); return; }
        clothingImageBase64 = base64;
        const img = document.getElementById('clothingImg');
        img.src = response.imageUrl;
        img.style.display = 'block';
        document.getElementById('analyseBtn').style.display = 'block';
      }).catch(() => showNoProduct());
    });
  });
}

function showNoProduct() {
  document.getElementById('clothingLoading').style.display = 'none';
  document.getElementById('noProduct').style.display = 'flex';
}

function manualUpload() {
  document.getElementById('manualImg').click();
}

function handleManualUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const base64full = ev.target.result;
    clothingImageBase64 = base64full.split(',')[1];
    const img = document.getElementById('clothingImg');
    img.src = base64full;
    img.style.display = 'block';
    document.getElementById('noProduct').style.display = 'none';
    document.getElementById('analyseBtn').style.display = 'block';
  };
  reader.readAsDataURL(file);
}

async function fetchImageAsBase64(url) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return null;
  }
}

// ── ANALYSIS ─────────────────────────────────────────────
async function runAnalysis() {
  const btn = document.getElementById('analyseBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Analysing...';

  try {
    const analysis = await analyseWithAI();
    const { total, scores } = computeScore(analysis);
    lastAnalysis = { analysis, scores, total };
    showResult(total, scores, analysis);
  } catch (err) {
    console.error('AI analysis failed:', err);
    // Partial fallback — score only what we can from profile data
    const fallback = {
      skinTone: null, undertone: null, bodyType: null,
      shoulderWidth: null, weightDistribution: null,
      legLength: null, torsoLength: null,
      clothingType: '', clothingColors: [],
      neckline: 'none', inseamStyle: 'none', hemLevel: 'none',
      clothingStyle: '', clothingOccasion: 'daily'
    };
    const { total, scores } = computeScore(fallback);
    showResult(total, scores, {
      summary: '⚠️ AI photo analysis unavailable — score based on profile data only.',
      tip: 'Check your API key or internet connection and try again.'
    }, true);
  }

  btn.disabled = false;
  btn.textContent = '✨ Get Match Score';
}

async function analyseWithAI() {
  const userPhotoBase64 = profile.photo.split(',')[1];

  const prompt = `You are an expert fashion stylist and image analyst with deep knowledge of body analysis, color theory, and Indian fashion. Analyse these two images carefully.

IMAGE 1 — Person's photo. Identify:
- skinTone: one of [very fair, fair, wheatish, medium brown, dusky, dark]
- undertone: one of [warm, cool, neutral]
- bodyType: for female use one of [hourglass, pear, apple, rectangle, inverted triangle, spoon, diamond]; for male use one of [athletic, rectangle, oval, triangle, trapezoid]
- shoulderWidth: one of [broad, narrow, average]
- weightDistribution: one of [top heavy, bottom heavy, balanced]
- legLength: one of [long, short, average]
- torsoLength: one of [long, short, average]

IMAGE 2 — Clothing item. Identify:
- clothingType: specific description e.g. "oversized crew neck tshirt"
- clothingColors: array of 2-3 dominant colors
- neckline: e.g. "crew neck", "v-neck", "boat neck", "off shoulder", "none" (for bottoms)
- inseamStyle: e.g. "cropped", "full length", "high waist", "low rise", "regular", "none" (for tops)
- hemLevel: e.g. "crop", "waist length", "hip length", "midi", "maxi", "none" (for bottoms)
- clothingStyle: one of [casual, formal, streetwear, ethnic, minimalist, bold, athleisure]
- clothingOccasion: one of [daily, work, party, festive, gym]
- patternScale: one of [small print, large print, solid, stripe, check, none]
- fabricWeight: one of [light, medium, heavy]

User profile: Height ${profile.height}cm, Weight ${profile.weight}kg, Gender ${profile.gender}, Style: ${profile.style}

Reply ONLY in this exact JSON — no extra text:
{
  "skinTone": "wheatish",
  "undertone": "warm",
  "bodyType": "rectangle",
  "shoulderWidth": "average",
  "weightDistribution": "balanced",
  "legLength": "average",
  "torsoLength": "average",
  "clothingType": "oversized crew neck tshirt",
  "clothingColors": ["white", "navy"],
  "neckline": "crew neck",
  "inseamStyle": "none",
  "hemLevel": "hip length",
  "clothingStyle": "casual",
  "clothingOccasion": "daily",
  "patternScale": "solid",
  "fabricWeight": "medium",
  "summary": "One sentence verdict on why this does or doesn't work",
  "tip": "One specific actionable styling tip"
}`;

  let text;

  if (AI_PROVIDER === 'gemini-flash' || AI_PROVIDER === 'gemini-lite') {
    const model = AI_PROVIDER === 'gemini-lite'
      ? 'gemini-2.0-flash-lite'
      : 'gemini-2.0-flash-lite';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inline_data: { mime_type: 'image/jpeg', data: userPhotoBase64 } },
              { inline_data: { mime_type: 'image/jpeg', data: clothingImageBase64 } },
              { text: prompt }
            ]
          }],
          generationConfig: { maxOutputTokens: 600, temperature: 0.1, responseMimeType: 'application/json' }
        })
      }
    );
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    const parts = data.candidates[0].content.parts;
    // Find part containing JSON (skip any thinking parts)
    const textPart = parts.find(p => p.text && (p.text.includes('{') || p.text.includes('skin')));
    text = textPart ? textPart.text : parts[parts.length - 1].text;
    console.log('Gemini text:', text.substring(0, 200));

  } else if (AI_PROVIDER === 'openai-mini' || AI_PROVIDER === 'openai') {
    const model = AI_PROVIDER === 'openai' ? 'gpt-4o' : 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_KEY}`
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        messages: [{
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${userPhotoBase64}`, detail: 'low' } },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${clothingImageBase64}`, detail: 'low' } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    text = data.choices[0].message.content;

  } else {
    const model = AI_PROVIDER === 'claude-opus' ? 'claude-opus-4-6' : 'claude-sonnet-4-6';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: userPhotoBase64 } },
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: clothingImageBase64 } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    text = data.content[0].text;
  }

  // Strip markdown code fences if present
  text = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const match = text.match(/\{[\s\S]*\}/);
  if (match) return JSON.parse(match[0]);
  throw new Error('Parse error');
}

// ── SCORING ───────────────────────────────────────────────
function computeScore(a) {
  const gender = (profile.gender || 'other').toLowerCase();
  const scores = {
    // Colour sub-scores (all hidden, averaged into colourMatch)
    skinTone:          getSkinScore(a.skinTone, a.clothingColors),
    undertone:         getUndertoneScore(a.undertone, a.clothingColors),
    contrastLevel:     getContrastScore(a.skinTone, a.clothingColors),
    patternVsSkin:     getPatternSkinScore(a.skinTone, a.patternScale),
    fabricSheen:       getFabricSheenScore(a.skinTone, a.fabricWeight),
    // Body sub-scores (all hidden, averaged into bodyFit)
    bodyFit:           getBodyScore(a.bodyType, a.clothingType, gender),
    shoulderNeckline:  getShoulderNeckScore(a.shoulderWidth, a.neckline, gender),
    weightDist:        getWeightDistScore(a.weightDistribution, a.clothingType, a.neckline, gender),
    legInseam:         getLegInseamScore(a.legLength, a.inseamStyle, gender),
    torsoHem:          getTorsoHemScore(a.torsoLength, a.hemLevel, gender),
    heightProportion:  getHeightScore(profile.height, a.clothingType, a.hemLevel),
    // Top-level
    styleMatch:        getStyleScore(profile.style, a.clothingStyle),
    occasion:          getOccasionScore(profile.style, a.clothingOccasion)
  };
  let total = Math.round(
    ((scores.skinTone + scores.undertone + scores.contrastLevel + scores.patternVsSkin + scores.fabricSheen) / 5) * 0.22 +
    ((scores.bodyFit + scores.shoulderNeckline + scores.weightDist + scores.legInseam + scores.torsoHem + scores.heightProportion) / 6) * 0.62 +
    scores.styleMatch * 0.10 +
    scores.occasion   * 0.06
  );

  // Color penalty: if overall colour match is bad, cap the total
  const colorAvg = (scores.skinTone + scores.undertone + scores.contrastLevel + scores.patternVsSkin + scores.fabricSheen) / 5;
  if (colorAvg < 45) total = Math.min(total, 52);
  else if (colorAvg < 55) total = Math.min(total, 62);

  return { total, scores };
}

function getSkinScore(skin, colors) {
  const map = {
    'very fair':     {
      good: ['pastel','lavender','baby pink','light blue','mint','peach','ivory','soft white','blush'],
      bad:  ['neon','bright orange','hot pink','electric','fluorescent']
    },
    'fair':          {
      good: ['pastel','white','light blue','lavender','peach','pink','rose','sky blue','lilac'],
      bad:  ['beige','nude','neon yellow']
    },
    'wheatish':      {
      good: ['white','cobalt','navy','rust','burnt orange','coral','teal','olive green','mustard','emerald'],
      bad:  ['beige','nude','khaki','camel','light brown','sand','tan','stone','oatmeal','ecru','cream','wheat','off-white','ivory','buff','linen','chino']
    },
    'medium brown':  {
      good: ['jewel','purple','emerald','cobalt','red','white','teal','magenta','royal blue','fuchsia'],
      bad:  ['brown','dark olive','muddy','muted tan']
    },
    'dusky':         {
      good: ['bright','white','yellow','orange','red','cobalt','fuchsia','lime','electric blue','gold'],
      bad:  ['dark brown','dark maroon','dark olive','muted','grey']
    },
    'dark':          {
      good: ['white','neon','bright yellow','bright orange','hot pink','cobalt','electric','gold','silver','pastel'],
      bad:  ['dark navy','dark brown','black','dark maroon','dark grey']
    }
  };

  if (!skin || typeof skin !== 'string' || !colors) return 75;
  const tone = skin.toLowerCase();
  const entry = map[tone] || map['wheatish'];
  let score = 60;
  colors.forEach(c => {
    const cl = c.toLowerCase();
    if (entry.good.some(g => cl.includes(g))) score += 12;
    if (entry.bad.some(b => cl.includes(b))) score -= 18;
  });
  return Math.min(100, Math.max(15, score));
}

function getUndertoneScore(undertone, colors) {
  if (!undertone || !colors) return 75;
  const u = undertone.toLowerCase();
  const warmColors = ['red','orange','yellow','brown','gold','rust','coral','peach','burnt','olive','tan','ivory','camel','warm'];
  const coolColors = ['blue','purple','pink','lilac','lavender','mint','teal','grey','silver','cool','icy','plum','violet','magenta'];
  let warmCount = 0, coolCount = 0;
  colors.forEach(c => {
    const cl = c.toLowerCase();
    if (warmColors.some(w => cl.includes(w))) warmCount++;
    if (coolColors.some(w => cl.includes(w))) coolCount++;
  });
  if (u === 'warm') return warmCount > coolCount ? 90 : coolCount > 0 ? 60 : 75;
  if (u === 'cool') return coolCount > warmCount ? 90 : warmCount > 0 ? 60 : 75;
  return 80; // neutral undertone — most colors work
}

function getContrastScore(skinTone, colors) {
  // High contrast skins (very fair / dark) need bold/contrasting colors
  // Medium skins (wheatish/medium brown) are versatile
  if (!skinTone || !colors || typeof skinTone !== 'string') return 75;
  const s = skinTone.toLowerCase();
  const boldColors = ['black','white','cobalt','red','royal blue','electric','neon','fuchsia','bright','gold','silver'];
  const mutedColors = ['pastel','beige','nude','soft','dusty','muted','grey','tan','light'];
  const hasBold = colors.some(c => boldColors.some(b => c.toLowerCase().includes(b)));
  const hasMuted = colors.some(c => mutedColors.some(m => c.toLowerCase().includes(m)));
  if (s === 'very fair' || s === 'dark') {
    // High contrast skin — bold colors score well, muted clash
    if (hasBold) return 90;
    if (hasMuted) return 50;
    return 72;
  }
  if (s === 'wheatish' || s === 'medium brown') {
    // Medium contrast — both work, but bold is better
    if (hasBold) return 85;
    return 78;
  }
  return 75;
}

function getPatternSkinScore(skinTone, patternScale) {
  // Large bold prints can overwhelm fair/very fair skin
  // Small prints suit all but especially fair tones
  // Dark skin can carry large prints well
  if (!skinTone || !patternScale || typeof skinTone !== 'string') return 75;
  const s = skinTone.toLowerCase();
  const p = patternScale.toLowerCase();
  if (p === 'solid') return 82; // solid always safe
  if (s === 'very fair' || s === 'fair') {
    if (p === 'large print') return 52;
    if (p === 'small print') return 88;
    if (p === 'stripe') return 80;
    return 72;
  }
  if (s === 'dark' || s === 'dusky') {
    if (p === 'large print') return 90; // dark skin carries bold prints
    if (p === 'small print') return 75;
    return 82;
  }
  // wheatish / medium brown — all patterns work moderately
  if (p === 'large print') return 72;
  if (p === 'small print') return 82;
  return 78;
}

function getFabricSheenScore(skinTone, fabricWeight) {
  // Shiny/metallic fabrics reflect more on darker skin (looks great)
  // Heavy fabrics can look bulky on petite/fair frames
  // Light fabrics suit all but especially warmer tones
  if (!skinTone || !fabricWeight || typeof skinTone !== 'string') return 75;
  const s = skinTone.toLowerCase();
  const f = fabricWeight.toLowerCase();
  if (s === 'dark' || s === 'dusky') {
    if (f === 'light') return 82;
    if (f === 'medium') return 85;
    if (f === 'heavy') return 72;
  }
  if (s === 'very fair' || s === 'fair') {
    if (f === 'light') return 88;
    if (f === 'medium') return 80;
    if (f === 'heavy') return 65;
  }
  // wheatish / medium brown
  if (f === 'light') return 85;
  if (f === 'medium') return 82;
  return 75;
}

function getShoulderNeckScore(shoulderWidth, neckline, gender) {
  if (!shoulderWidth || !neckline) return 75;
  const sw = shoulderWidth.toLowerCase();
  const nl = neckline.toLowerCase();
  const g = (gender || 'other').toLowerCase();
  if (nl === 'none') return 80;

  // For male: broad shoulders + v-neck is classic; crew neck neutral; boat neck looks off
  // For female: broad shoulders benefit from v-neck/scoop; boat neck/off shoulder widens further
  const broadAvoid = g === 'male'
    ? ['boat neck','wide crew','off shoulder','cold shoulder']
    : ['boat neck','off shoulder','square neck','cold shoulder','halter'];
  const broadGood = g === 'male'
    ? ['v-neck','deep v','henley','scoop']
    : ['v-neck','deep v','scoop','cowl','asymmetric','sweetheart'];
  const narrowGood = g === 'male'
    ? ['boat neck','wide crew','crew neck','square','structured shoulder']
    : ['boat neck','off shoulder','square neck','wide','bardot','cold shoulder'];

  if (sw === 'broad') {
    if (broadAvoid.some(k => nl.includes(k))) return 35;
    if (broadGood.some(k => nl.includes(k))) return 92;
    return 68;
  }
  if (sw === 'narrow') {
    if (narrowGood.some(k => nl.includes(k))) return 92;
    return 75;
  }
  return 78;
}

function getWeightDistScore(weightDist, clothingType, neckline, gender) {
  if (!weightDist) return 75;
  const wd = weightDist.toLowerCase();
  const ct = (clothingType || '').toLowerCase();
  const nl = (neckline || '').toLowerCase();
  const g = (gender || 'other').toLowerCase();

  if (wd === 'top heavy') {
    let score = 70;
    // Both genders: volumised bottoms balance top-heavy builds
    if (['wide leg','a-line','flared','bootcut','palazzo'].some(k => ct.includes(k))) score += 20;
    // Things that add more volume to top — worse for both genders
    if (['shoulder pad','puff sleeve','bardot','off shoulder','boat neck'].some(k => ct.includes(k) || nl.includes(k))) score -= 20;
    if (['v-neck','wrap'].some(k => ct.includes(k) || nl.includes(k))) score += 10;
    // Male-specific: structured jackets that taper at waist can help
    if (g === 'male' && ['blazer','structured jacket','tapered'].some(k => ct.includes(k))) score += 10;
    return Math.min(100, Math.max(20, score));
  }
  if (wd === 'bottom heavy') {
    let score = 70;
    if (['flared','wide leg','a-line','ruffled skirt'].some(k => ct.includes(k))) score -= 15;
    if (['straight','slim','tapered','fitted','skinny'].some(k => ct.includes(k))) score += 15;
    // Draw attention upward with pattern/bold top
    if (['stripe','graphic','bold','print'].some(k => ct.includes(k)) && ['top','shirt','blouse','jacket','tshirt','tee'].some(k => ct.includes(k))) score += 12;
    // Male: drop-crotch or extremely baggy trousers make it worse
    if (g === 'male' && ['drop crotch','baggy','loose'].some(k => ct.includes(k))) score -= 15;
    return Math.min(100, Math.max(25, score));
  }
  return 82;
}

function getLegInseamScore(legLength, inseamStyle, gender) {
  if (!legLength || !inseamStyle) return 75;
  const ll = legLength.toLowerCase();
  const ins = inseamStyle.toLowerCase();
  const g = (gender || 'other').toLowerCase();
  if (ins === 'none') return 80;

  if (ll === 'short') {
    // High waist elongates legs — works for all genders
    if (['high waist','ankle','cropped ankle'].some(k => ins.includes(k))) return 90;
    // Mini skirts are female-typical
    if (g === 'female' && ['mini','short'].some(k => ins.includes(k))) return 88;
    if (['full length','low rise','baggy'].some(k => ins.includes(k))) return 45;
    return 70;
  }
  if (ll === 'long') {
    if (['full length','wide leg','straight','flared'].some(k => ins.includes(k))) return 90;
    if (['cropped','ankle'].some(k => ins.includes(k))) return 65;
    if (g === 'female' && ins.includes('mini')) return 72; // tall women can pull off mini well
    return 78;
  }
  return 82;
}

function getTorsoHemScore(torsoLength, hemLevel) {
  if (!torsoLength || !hemLevel) return 75;
  const tl = torsoLength.toLowerCase();
  const hl = hemLevel.toLowerCase();
  if (hl === 'none') return 80; // bottoms, not relevant
  if (tl === 'short') {
    if (['crop','waist','bralette'].some(k => hl.includes(k))) return 45; // crop makes short torso look shorter
    if (['hip length','midi','long'].some(k => hl.includes(k))) return 88;
    return 72;
  }
  if (tl === 'long') {
    if (['crop','waist length'].some(k => hl.includes(k))) return 88; // crop works well for long torso
    if (['hip length','midi'].some(k => hl.includes(k))) return 75;
    return 70;
  }
  return 80; // average torso — most hem levels work
}

function getBodyScore(body, type, gender) {
  const g = (gender || 'other').toLowerCase();
  const map = {
    female: {
      hourglass:           { good: ['fitted','wrap','bodycon','tailored','belted','cinched','fit-and-flare','high waist'], avoid: ['boxy','oversized','shapeless','drop waist'] },
      pear:                { good: ['a-line','flared','bootcut','wide leg','off shoulder','peplum','structured top'], avoid: ['skinny','tight bottom','pencil','low rise','tapered'] },
      apple:               { good: ['empire','flowy','v-neck','wrap','loose','shift','long cardigan','straight leg'], avoid: ['crop','tight waist','bodycon','belted waist','high neck'] },
      rectangle:           { good: ['peplum','ruffles','belted','layered','a-line','pleated','full skirt','cropped jacket'], avoid: ['shapeless','shift'] },
      'inverted triangle': { good: ['wide leg','a-line','flared','bootcut','palazzo','wrap','halter','v-neck'], avoid: ['boat neck','off shoulder','shoulder pad','cap sleeve','strapless'] },
      spoon:               { good: ['a-line','wrap skirt','structured top','ruffled top','high waist','straight leg'], avoid: ['pencil','tight hip','tapered','thin strap'] },
      diamond:             { good: ['a-line','straight cut','v-neck','empire','structured shoulder','bootcut','flared'], avoid: ['belted waist','cropped','clingy','fitted waist'] }
    },
    male: {
      athletic:            { good: ['slim fit','tailored','straight leg','chino','fitted','crew neck','polo'], avoid: ['super skinny','double breasted','horizontal stripe','baggy'] },
      'inverted triangle': { good: ['slim fit','tailored','straight leg','chino','fitted','crew neck'], avoid: ['super skinny','double breasted','baggy'] },
      rectangle:           { good: ['layered','horizontal stripe','structured blazer','chunky knit','slim fit'], avoid: ['body hugging','vertical stripe','extremely oversized'] },
      oval:                { good: ['v-neck','straight leg','slim leg','dark solid','structured blazer','vertical stripe'], avoid: ['horizontal stripe','pleated trouser','tight','short jacket','clingy'] },
      apple:               { good: ['v-neck','straight leg','slim leg','dark solid','structured blazer','vertical stripe'], avoid: ['horizontal stripe','pleated trouser','tight','short jacket','clingy'] },
      triangle:            { good: ['structured shoulder','padded shoulder','blazer','layered','horizontal stripe top','v-neck','straight leg'], avoid: ['tapered','skinny','bold bottom','light color bottom'] },
      trapezoid:           { good: ['slim fit','straight fit','tailored','two-button suit','crew neck','henley','fitted'], avoid: ['extremely oversized','very tight'] }
    },
    other: {
      hourglass:           { good: ['fitted','tailored','wrap','belted'], avoid: ['boxy','shapeless'] },
      pear:                { good: ['a-line','flared','straight leg','wide leg'], avoid: ['pencil','skinny'] },
      apple:               { good: ['flowy','v-neck','empire','wrap'], avoid: ['crop','bodycon','tight waist'] },
      rectangle:           { good: ['layered','belted','a-line','peplum'], avoid: ['shapeless'] },
      'inverted triangle': { good: ['wide leg','a-line','flared','v-neck'], avoid: ['boat neck','shoulder pad'] },
      diamond:             { good: ['v-neck','straight cut','a-line','empire'], avoid: ['belted','clingy'] }
    }
  };
  if (!body || !type) return 75;
  const gMap = map[g] || map['other'];
  const b = body.toLowerCase();
  // Fuzzy key match: 'inverted' matches 'inverted triangle', 'athletic' matches 'athletic', etc.
  const key = Object.keys(gMap).find(k => b === k || b.includes(k) || k.includes(b)) || b;
  const entry = gMap[key] || { good: [], avoid: [] };
  const t = type.toLowerCase();
  let score = 65;
  if (entry.good.some(k => t.includes(k))) score += 25;
  if (entry.avoid.some(k => t.includes(k))) score -= 20;
  return Math.min(100, Math.max(20, score));
}

function getHeightScore(height, type, hemLevel) {
  if (!height) return 75;
  const h = parseInt(height);
  const t = (type || '').toLowerCase();
  const hl = (hemLevel || '').toLowerCase();
  let score = 75;
  if (h < 160) {
    if (['crop','mini','high waist','short','cropped'].some(k => t.includes(k) || hl.includes(k))) score += 15;
    if (['maxi','wide leg','oversized','long','palazzo'].some(k => t.includes(k) || hl.includes(k))) score -= 10;
  } else if (h > 173) {
    if (['maxi','wide leg','full length','midi'].some(k => t.includes(k) || hl.includes(k))) score += 12;
    if (['crop','mini'].some(k => t.includes(k) || hl.includes(k))) score -= 3;
  } else {
    score = 82;
  }
  return Math.min(100, Math.max(30, score));
}

function getStyleScore(userStyle, clothingStyle) {
  if (!userStyle || !clothingStyle) return 75;
  if (clothingStyle.toLowerCase().includes(userStyle.toLowerCase())) return 95;
  const compat = {
    casual: ['streetwear','minimalist','basic'],
    formal: ['minimalist','classic','office'],
    streetwear: ['casual','bold','urban'],
    ethnic: ['festive','traditional','fusion'],
    minimalist: ['formal','casual','classic'],
    bold: ['streetwear','party','vibrant']
  };
  const list = compat[userStyle] || [];
  if (list.some(c => clothingStyle.toLowerCase().includes(c))) return 78;
  return 52;
}

function getOccasionScore(userStyle, clothingOccasion) {
  if (!clothingOccasion) return 75;
  const occ = clothingOccasion.toLowerCase();
  // Style-to-occasion affinity
  const styleOcc = {
    casual:      ['daily','casual'],
    formal:      ['work','formal','office'],
    streetwear:  ['daily','casual','party'],
    ethnic:      ['festive','party'],
    minimalist:  ['daily','work'],
    bold:        ['party','festive'],
    athleisure:  ['gym','daily']
  };
  const affinity = styleOcc[userStyle] || [];
  if (affinity.some(a => occ.includes(a))) return 90;
  if (occ === 'daily') return 72; // daily is generally versatile
  return 55;
}

// ── FEEDBACK LOGGING ─────────────────────────────────────
async function logFeedback(feedbackValue) {
  if (!lastAnalysis) return;
  const { analysis, scores, total } = lastAnalysis;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/stylematch_feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      },
      body: JSON.stringify({
        skin_tone:        analysis.skinTone || null,
        undertone:        analysis.undertone || null,
        body_type:        analysis.bodyType || null,
        gender:           profile.gender || null,
        height:           parseInt(profile.height) || null,
        clothing_type:    analysis.clothingType || null,
        clothing_colors:  analysis.clothingColors || [],
        clothing_style:   analysis.clothingStyle || null,
        clothing_occasion:analysis.clothingOccasion || null,
        score_total:      total,
        score_breakdown:  scores,
        feedback:         feedbackValue,
        source:           'extension'
      })
    });
  } catch (e) {
    // Silent fail — never block the user for analytics
  }
}

// ── SHOW RESULT ───────────────────────────────────────────
function showResult(total, scores, analysis, partial = false) {
  document.getElementById('analyseBtn').style.display = 'none';
  document.getElementById('resultSection').style.display = 'flex';
  document.getElementById('resultSection').style.flexDirection = 'column';
  document.getElementById('resultSection').style.gap = '10px';

  // Animate circle
  const circumference = 264;
  const offset = circumference - (total / 100) * circumference;
  const circle = document.getElementById('progressCircle');
  const scoreText = document.getElementById('scoreText');

  // Color by score
  const color = total >= 80 ? '#34d399' : total >= 60 ? '#fbbf24' : '#f87171';
  scoreText.style.color = color;

  setTimeout(() => { circle.style.strokeDashoffset = offset; }, 100);

  // Animate number
  let cur = 0;
  const iv = setInterval(() => {
    cur += 2;
    if (cur >= total) { cur = total; clearInterval(iv); }
    scoreText.textContent = cur + '%';
  }, 25);

  // Verdict
  const verdict = document.getElementById('verdict');
  const verdictSub = document.getElementById('verdictSub');
  verdict.style.color = color;

  if (total >= 85) { verdict.textContent = '🔥 Excellent Match!'; }
  else if (total >= 70) { verdict.textContent = '✅ Good Match'; }
  else if (total >= 55) { verdict.textContent = '⚠️ Decent Match'; }
  else { verdict.textContent = '❌ Low Match'; }

  verdictSub.textContent = analysis.summary || '';

  const colourMatch = Math.round(
    (scores.skinTone + scores.undertone + scores.contrastLevel +
     scores.patternVsSkin + scores.fabricSheen) / 5
  );
  const bodyFitCombined = Math.round(
    (scores.bodyFit + scores.shoulderNeckline + scores.weightDist +
     scores.legInseam + scores.torsoHem + scores.heightProportion) / 6
  );

  const items = [
    { label: 'Colour Match', score: colourMatch },
    { label: 'Body Fit',     score: bodyFitCombined },
    { label: 'Style',        score: scores.styleMatch },
    { label: 'Occasion',     score: scores.occasion }
  ];

  document.getElementById('breakdown').innerHTML = items.map(item => `
    <div class="b-item">
      <div class="b-check"></div>
      <span class="b-label">${item.label}</span>
      <div class="b-bar"><div class="b-fill" style="width:${item.score}%"></div></div>
      <span class="b-score">${item.score}%</span>
    </div>
  `).join('');

  // Feedback buttons
  const existingFb = document.getElementById('feedbackRow');
  if (existingFb) existingFb.remove();
  if (!partial) {
    const fbRow = document.createElement('div');
    fbRow.id = 'feedbackRow';
    fbRow.style.cssText = 'display:flex;flex-direction:column;gap:6px;padding:4px 0;';
    fbRow.innerHTML = `
      <span style="font-size:0.7rem;color:#9ca3af;text-align:center;">Does this feel right?</span>
      <div class="feedback-row">
        <button class="fb-btn" data-val="too_low">📉 Too low</button>
        <button class="fb-btn" data-val="agree">✅ Spot on</button>
        <button class="fb-btn" data-val="too_high">📈 Too high</button>
      </div>
    `;
    document.getElementById('resultSection').appendChild(fbRow);
    fbRow.querySelectorAll('.fb-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        logFeedback(btn.dataset.val);
        fbRow.innerHTML = '<span style="font-size:0.72rem;color:#7c3aed;font-weight:600;text-align:center;display:block;">Thanks! Helps us improve ✓</span>';
      });
    });
  }

  // Partial score banner
  const existingBanner = document.getElementById('partialBanner');
  if (existingBanner) existingBanner.remove();
  if (partial) {
    const banner = document.createElement('div');
    banner.id = 'partialBanner';
    banner.style.cssText = 'background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:8px 12px;font-size:0.75rem;color:#92400e;line-height:1.4;';
    banner.textContent = '⚠️ AI unavailable — partial score from profile only. Add API key for full analysis.';
    document.getElementById('resultSection').prepend(banner);
  }

  // Tip
  if (analysis.tip) {
    document.getElementById('aiTip').style.display = 'flex';
    document.getElementById('tipText').textContent = analysis.tip;
  }
}

function resetResult() {
  clothingImageBase64 = null;
  document.getElementById('resultSection').style.display = 'none';
  document.getElementById('clothingImg').style.display = 'none';
  document.getElementById('analyseBtn').style.display = 'none';
  document.getElementById('clothingLoading').style.display = 'flex';
  loadClothingFromPage();
}
