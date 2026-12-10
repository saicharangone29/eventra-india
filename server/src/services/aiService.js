import { env } from '../config/env.js';

const POSITIVE_WORDS = [
  'amazing', 'awesome', 'brilliant', 'excellent', 'fantastic', 'great', 'helpful',
  'insightful', 'inspiring', 'love', 'loved', 'smooth', 'seamless', 'top', 'valuable',
  'well-organized', 'wonderful', 'phenomenal', 'impressive', 'clear', 'engaging'
];

const CONSTRUCTIVE_WORDS = [
  'audio', 'bad', 'boring', 'crowded', 'delay', 'delayed', 'difficult', 'expensive',
  'hard', 'issue', 'lag', 'late', 'long', 'missing', 'noise', 'noisy', 'poor',
  'problem', 'rushed', 'short', 'slow', 'unclear', 'wifi', 'crowding'
];

const THEME_KEYWORDS = {
  'Speakers & Content': ['speaker', 'keynote', 'talk', 'session', 'panel', 'workshop', 'content', 'demo'],
  'Networking & Community': ['network', 'networking', 'people', 'community', 'connect', 'match', 'meet'],
  'Venue & AV': ['venue', 'room', 'stage', 'audio', 'mic', 'screen', 'sound', 'wifi', 'stream', 'lighting'],
  'Schedule & Pacing': ['schedule', 'time', 'timing', 'break', 'track', 'agenda', 'late', 'pace'],
  'Value & Pricing': ['price', 'ticket', 'worth', 'value', 'vip', 'cost', 'expensive', 'free']
};

function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s+#.-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3-flash-preview'];

function stripJsonFences(raw = '') {
  return String(raw)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function getCleanGeminiKey() {
  return String(env.geminiApiKey || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

async function callExternalLLM(systemPrompt, userPromptOrHistory, expectJson = false) {
  const apiKey = getCleanGeminiKey();
  if (apiKey) {
    const contents = Array.isArray(userPromptOrHistory)
      ? userPromptOrHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.text || m.content || '') }]
        }))
      : [{ role: 'user', parts: [{ text: String(userPromptOrHistory || '') }] }];

    for (const model of GEMINI_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: expectJson ? 0.35 : 0.65,
            ...(expectJson ? { responseMimeType: 'application/json' } : {})
          }
        };
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            if (expectJson) {
              return JSON.parse(stripJsonFences(text));
            }
            return text.trim();
          }
        } else {
          const errText = await res.text().catch(() => '');
          console.warn(`[AI] ${model} failed (${res.status}): ${errText.slice(0, 220)}`);
        }
      } catch (err) {
        console.warn(`[AI] ${model} exception:`, err.message);
      }
    }
  }

  if (env.openaiApiKey) {
    try {
      const messages = Array.isArray(userPromptOrHistory)
        ? [
            { role: 'system', content: systemPrompt },
            ...userPromptOrHistory.map((m) => ({
              role: m.role === 'model' ? 'assistant' : m.role,
              content: String(m.text || m.content || '')
            }))
          ]
        : [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: String(userPromptOrHistory || '') }
          ];
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages,
          response_format: expectJson ? { type: 'json_object' } : undefined
        })
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) {
          return expectJson ? JSON.parse(stripJsonFences(text)) : text.trim();
        }
      }
    } catch (err) {
      console.warn('[AI] OpenAI exception:', err.message);
    }
  }

  return null;
}

export function getAIEngineStatus() {
  if (getCleanGeminiKey()) return { provider: 'Gemini 3.8 Flash Live', mode: 'live' };
  if (env.openaiApiKey) return { provider: 'OpenAI GPT-4o Mini Live', mode: 'live' };
  return { provider: 'Eventra Local Intelligence Engine', mode: 'local' };
}

export async function generateEventBlueprint({
  concept,
  category = 'AI & Tech',
  mode = 'hybrid',
  audience = 'Technology Leaders, Founders & Engineers',
  capacity = 400,
  budget = 650000
}) {
  const llmResult = await callExternalLLM(
    'You are Eventra AI Event Architect for Indian enterprise conferences and live shows. Return valid JSON only.',
    `Design a full event blueprint in INR for concept="${concept}", category="${category}", mode="${mode}", audience="${audience}", capacity=${capacity}, budget=${budget}. Return keys: title, tagline, description, tags (array), highlights (array), riskChecklist (array), promoCode ({code, discountPercent}), ticketTiers (array of {name, description, price, capacity, perks, color}), agenda (array of {title, speakerName, speakerRole, track, room, startTime, endTime, description, tags}), financialForecast ({estimatedRevenue, estimatedCost, projectedROI}).`,
    true
  );

  if (llmResult && llmResult.title && Array.isArray(llmResult.ticketTiers)) {
    return { ...llmResult, engine: getAIEngineStatus().provider };
  }

  const cleanConcept = (concept || 'India Innovation & Enterprise Summit').trim();
  const lowerConcept = cleanConcept.toLowerCase();

  // Smart NLP extraction from 1-prompt text (e.g. "2-day Tech & Design Summit in Mumbai for 500 attendees with Student and VIP passes")
  const cityMatch = lowerConcept.match(/\b(mumbai|bengaluru|bangalore|new delhi|delhi|hyderabad|pune|chennai|kolkata|ahmedabad)\b/);
  const resolvedCityRaw = cityMatch ? cityMatch[1] : 'Bengaluru';
  const cityVenueMap = {
    mumbai: { city: 'Mumbai', venueName: 'Jio World Convention Centre, BKC', address: 'G Block BKC, Bandra Kurla Complex, Mumbai 400098' },
    bengaluru: { city: 'Bengaluru', venueName: 'BIEC Convention Centre', address: '10th Mile, Tumkur Road, Bengaluru 562123' },
    bangalore: { city: 'Bengaluru', venueName: 'BIEC Convention Centre', address: '10th Mile, Tumkur Road, Bengaluru 562123' },
    'new delhi': { city: 'New Delhi', venueName: 'Bharat Mandapam, Pragati Maidan', address: 'Pragati Maidan, New Delhi 110001' },
    delhi: { city: 'New Delhi', venueName: 'Bharat Mandapam, Pragati Maidan', address: 'Pragati Maidan, New Delhi 110001' },
    hyderabad: { city: 'Hyderabad', venueName: 'HITEX Exhibition Centre', address: 'Izzat Nagar, Madhapur, Hyderabad 500084' },
    pune: { city: 'Pune', venueName: 'JW Marriott Convention Hall', address: 'Senapati Bapat Road, Pune 411053' },
    chennai: { city: 'Chennai', venueName: 'Chennai Trade Centre', address: 'Nandambakkam, Chennai 600089' }
  };
  const venueInfo = cityVenueMap[resolvedCityRaw] || {
    city: resolvedCityRaw.replace(/\b\w/g, (c) => c.toUpperCase()),
    venueName: `${resolvedCityRaw.replace(/\b\w/g, (c) => c.toUpperCase())} Convention Centre`,
    address: 'Central Business District, India'
  };

  const capMatch = lowerConcept.match(/(\d{2,5})\s*(attendees|guests|people|delegates|seats)/);
  const baseCap = Math.max(40, capMatch ? Number(capMatch[1]) : Number(capacity) || 400);
  const daysMatch = lowerConcept.match(/(\d+)\s*[- ]?day/);
  const durationDays = daysMatch ? Math.max(1, Math.min(5, Number(daysMatch[1]))) : 1;

  const resolvedCategory = lowerConcept.includes('design')
    ? 'Design & Creative'
    : lowerConcept.includes('music') || lowerConcept.includes('concert')
      ? 'Music & Culture'
      : lowerConcept.includes('health') || lowerConcept.includes('med')
        ? 'Health & Science'
        : lowerConcept.includes('startup') || lowerConcept.includes('founder') || lowerConcept.includes('vc')
          ? 'Startup & VC'
          : category;

  const hasStudentPass = lowerConcept.includes('student');
  const baseBudget = Math.max(50000, Number(budget) || baseCap * 1400);
  const unitBreakEven = Math.round(baseBudget / Math.max(1, baseCap * 0.7));
  const standardPrice = Math.max(999, Math.min(14999, Math.round(unitBreakEven * 1.45)));
  const earlyBirdPrice = hasStudentPass ? Math.max(399, Math.round(standardPrice * 0.45)) : Math.max(499, Math.round(standardPrice * 0.72));
  const vipPrice = Math.round(standardPrice * 2.25);

  const earlyCap = Math.round(baseCap * 0.25);
  const genCap = Math.round(baseCap * 0.55);
  const vipCap = Math.max(10, baseCap - earlyCap - genCap);

  const title = cleanConcept.length > 56
    ? `${cleanConcept.slice(0, 52).trim()} Edition`
    : cleanConcept.replace(/\bfor \d+.*$/i, '').trim() || 'India Innovation & Enterprise Summit 2026';

  const tagline = `${durationDays}-day premier gathering in ${venueInfo.city} for ${baseCap} delegates covering ${resolvedCategory}.`;
  const description = `${title} brings together ${audience.toLowerCase()} at ${venueInfo.venueName}, ${venueInfo.city}. Across ${durationDays} curated day${durationDays > 1 ? 's' : ''}, attendees experience keynote talks, technical deep dives, exhibitor showcases, and live interactive audience sessions.`;

  const ticketTiers = [
    {
      name: hasStudentPass ? 'Student & Emerging Builder Pass' : 'Early Bird Delegate',
      description: hasStudentPass
        ? 'Subsidized student & academic entry with full keynote and expo access.'
        : 'Limited launch allocation with full main-stage access.',
      price: earlyBirdPrice,
      capacity: earlyCap,
      perks: ['All Keynote Sessions', 'Expo Floor Access', 'Digital Certificate'],
      color: 'emerald'
    },
    {
      name: 'Standard Conference Pass',
      description: 'Complete access to all tracks, hands-on workshops, and partner pavilion.',
      price: standardPrice,
      capacity: genCap,
      perks: ['All Tracks & Workshops', 'Partner Pavilion & Lunch', 'Digital QR Pass', 'Live Polls & Q&A'],
      color: 'emerald'
    },
    {
      name: 'Executive VIP Pass',
      description: 'Reserved front-row seating, speaker dinner, and private executive lounge.',
      price: vipPrice,
      capacity: vipCap,
      perks: ['Executive Lounge & Dining', 'Speaker Roundtable', 'Priority QR Check-In', 'Front-Row Reserved Seating'],
      color: 'amber'
    }
  ];

  const agenda = [
    {
      title: `Opening Keynote: Scaling ${cleanConcept} in India`,
      speakerName: 'Dr. Vikramaditya Rao',
      speakerRole: 'Chief Technology Officer, BharatCloud',
      track: 'Main Stage',
      room: mode === 'virtual' ? 'Virtual Auditorium A' : 'Grand Convention Hall',
      startTime: '09:30',
      endTime: '10:30',
      description: `Strategic perspective on ${cleanConcept} adoption and growth across ${category}.`,
      tags: ['Keynote', 'Strategy', category]
    },
    {
      title: `Engineering Deep Dive: Production Systems in ${category}`,
      speakerName: 'Ananya Krishnan',
      speakerRole: 'VP of Engineering, FinStack India',
      track: 'Engineering Track',
      room: mode === 'virtual' ? 'Stream Room B' : 'Hall 2 Auditorium',
      startTime: '10:45',
      endTime: '11:45',
      description: 'Architecture walkthrough covering reliability, throughput, and operational governance.',
      tags: ['Engineering', 'Architecture', 'Case Study']
    },
    {
      title: 'Leadership Panel: Enterprise Adoption & Governance',
      speakerName: 'Priya Nair & Panel',
      speakerRole: 'Managing Partner, Malabar Ventures',
      track: 'Leadership Track',
      room: mode === 'virtual' ? 'Virtual Auditorium A' : 'Executive Forum',
      startTime: '13:00',
      endTime: '14:00',
      description: 'Insights from founders and enterprise executives scaling resilient teams.',
      tags: ['Leadership', 'Panel', 'Growth']
    },
    {
      title: `Applied Workshop: ${cleanConcept} Implementation`,
      speakerName: 'Siddharth Verma',
      speakerRole: 'Principal Solutions Architect',
      track: 'Engineering Track',
      room: mode === 'virtual' ? 'Breakout Pod 1' : 'Workshop Studio C',
      startTime: '14:15',
      endTime: '15:30',
      description: 'Practical implementation session with architecture templates and live Q&A.',
      tags: ['Workshop', 'Practical', 'AI']
    },
    {
      title: 'Curated Peer Networking & Closing Fireside',
      speakerName: 'Rohan Kulkarni',
      speakerRole: 'Program Director',
      track: 'Main Stage',
      room: mode === 'virtual' ? 'Networking Lounge' : 'Grand Atrium',
      startTime: '16:00',
      endTime: '17:30',
      description: 'Structured peer introductions and closing executive reflections.',
      tags: ['Networking', 'Fireside', 'Community']
    }
  ];

  const estimatedRevenue = Math.round(
    (earlyBirdPrice * earlyCap * 0.95) +
    (standardPrice * genCap * 0.85) +
    (vipPrice * vipCap * 0.8)
  );
  const projectedROI = Math.round(((estimatedRevenue - baseBudget) / baseBudget) * 100);

  const riskChecklist = [
    mode !== 'in-person' ? 'Redundant dual-CDN broadcast encoder and live captioning active' : 'Dedicated QR fast-track lanes with offline check-in cache',
    'Speaker presentation pre-check 24 hours ahead with dual-display backup',
    'Automated room capacity notifications at 85% occupancy threshold',
    'Accessible seating, medical desk coordination, and GST invoice compliance'
  ];

  const highlights = [
    `Projected ${projectedROI}% ROI across ${Math.round(baseCap * 0.86)} expected delegates`,
    'Three-tier INR pricing calibrated to regional market demand',
    'Conflict-free dual-track schedule with curated peer matching'
  ];

  return {
    title,
    tagline,
    description,
    category: resolvedCategory,
    durationDays,
    capacity: baseCap,
    venue: {
      name: venueInfo.venueName,
      city: venueInfo.city,
      country: 'India',
      address: venueInfo.address
    },
    tags: [resolvedCategory.split(' ')[0], venueInfo.city, mode, 'India', '2026'],
    highlights,
    riskChecklist,
    promoCode: { code: 'INDIA20', discountPercent: 20 },
    ticketTiers,
    agenda,
    financialForecast: {
      estimatedRevenue,
      estimatedCost: baseBudget,
      projectedROI
    },
    engine: getAIEngineStatus().provider
  };
}

export function analyzeDynamicPricing(event) {
  const tiers = event.ticketTiers || [];
  const totalCapacity = tiers.reduce((s, t) => s + t.capacity, 0) || 1;
  const totalSold = tiers.reduce((s, t) => s + t.sold, 0);
  const fillRate = totalSold / totalCapacity;
  const daysToEvent = Math.max(
    0,
    Math.ceil((new Date(event.startDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );

  let multiplier = 1.0;
  let strategy = 'Balanced Equilibrium';
  let rationale = 'Ticket velocity aligns steadily with capacity timeline.';

  if (fillRate >= 0.8) {
    multiplier = 1.22;
    strategy = 'High-Demand Surge';
    rationale = `Event is ${Math.round(fillRate * 100)}% sold. Raising remaining inventory by +22% maximizes yield without stalling sell-out.`;
  } else if (fillRate >= 0.55 && daysToEvent <= 21) {
    multiplier = 1.12;
    strategy = 'Pre-Event Acceleration';
    rationale = `Strong ${Math.round(fillRate * 100)}% fill with ${daysToEvent} days left supports a +12% late-stage tier uplift.`;
  } else if (fillRate < 0.3 && daysToEvent <= 14) {
    multiplier = 0.85;
    strategy = 'Flash Conversion Boost';
    rationale = `With ${daysToEvent} days remaining and ${Math.round(fillRate * 100)}% fill, a -15% flash incentive accelerates volume.`;
  } else if (fillRate < 0.2 && daysToEvent > 25) {
    multiplier = 0.92;
    strategy = 'Early Momentum Catalyst';
    rationale = 'Introduce targeted early-bird discount codes to ignite social proof and referral velocity.';
  }

  const tierRecommendations = tiers.map((tier) => {
    const tierFill = tier.capacity ? tier.sold / tier.capacity : 0;
    const tierMult = tierFill > 0.85 ? Math.max(multiplier, 1.2) : multiplier;
    const suggestedPrice = tier.price === 0 ? 0 : Math.max(15, Math.round(tier.price * tierMult));
    const remaining = Math.max(0, tier.capacity - tier.sold);
    const currentProjected = remaining * tier.price;
    const optimizedProjected = remaining * suggestedPrice;
    return {
      tierId: tier._id,
      name: tier.name,
      currentPrice: tier.price,
      suggestedPrice,
      fillPercent: Math.round(tierFill * 100),
      remaining,
      revenueDelta: optimizedProjected - currentProjected
    };
  });

  const currentRevenue = tiers.reduce((s, t) => s + t.sold * t.price, 0);
  const potentialUplift = tierRecommendations.reduce((s, t) => s + t.revenueDelta, 0);
  const predictedSellOutDays = fillRate > 0.05
    ? Math.max(1, Math.round(((1 - fillRate) / Math.max(0.02, fillRate)) * Math.max(3, 30 - daysToEvent)))
    : Math.max(14, daysToEvent);

  return {
    eventId: event._id,
    eventTitle: event.title,
    fillPercent: Math.round(fillRate * 100),
    daysToEvent,
    strategy,
    rationale,
    recommendedMultiplier: multiplier,
    currentRevenue,
    potentialUplift,
    predictedSellOutDays,
    demandScore: Math.min(99, Math.max(42, Math.round(55 + fillRate * 40 + (daysToEvent < 30 ? 8 : 0)))),
    tierRecommendations,
    engine: getAIEngineStatus().provider
  };
}

export function buildPersonalizedItinerary({ event, user }) {
  const userTokens = new Set([
    ...tokenize((user?.interests || []).join(' ')),
    ...tokenize((user?.skills || []).join(' ')),
    ...tokenize(user?.title || '')
  ]);

  const scored = (event.agenda || []).map((session) => {
    const sessionTokens = tokenize(
      `${session.title} ${session.description} ${session.track} ${(session.tags || []).join(' ')}`
    );
    const matchedKeywords = [...new Set(sessionTokens.filter((t) => userTokens.has(t)))];
    const baseScore = session.track === 'Main Stage' ? 68 : 58;
    const matchScore = Math.min(99, baseScore + matchedKeywords.length * 14);
    return {
      ...session.toObject?.() || session,
      matchScore,
      matchedKeywords: matchedKeywords.length ? matchedKeywords : [session.track]
    };
  });

  // Sort by startTime then matchScore, resolving direct time collisions
  scored.sort((a, b) => a.startTime.localeCompare(b.startTime) || b.matchScore - a.matchScore);

  const selected = [];
  const conflictsResolved = [];
  for (const item of scored) {
    const clash = selected.find((s) => !(item.endTime <= s.startTime || item.startTime >= s.endTime));
    if (!clash) {
      selected.push(item);
    } else if (item.matchScore > clash.matchScore) {
      const idx = selected.indexOf(clash);
      selected[idx] = item;
      conflictsResolved.push({ kept: item.title, skipped: clash.title, slot: `${item.startTime}-${item.endTime}` });
    } else {
      conflictsResolved.push({ kept: clash.title, skipped: item.title, slot: `${item.startTime}-${item.endTime}` });
    }
  }

  return {
    eventTitle: event.title,
    sessions: selected,
    conflictsResolved,
    engine: getAIEngineStatus().provider
  };
}

export function findNetworkingMatches({ currentUser, candidates }) {
  const myInterests = new Set((currentUser.interests || []).map((x) => x.toLowerCase()));
  const mySkills = new Set((currentUser.skills || []).map((x) => x.toLowerCase()));

  const matches = candidates
    .filter((c) => String(c._id) !== String(currentUser._id) && c.networkingOptIn !== false)
    .map((candidate) => {
      const theirInterests = (candidate.interests || []).map((x) => x.toLowerCase());
      const theirSkills = (candidate.skills || []).map((x) => x.toLowerCase());

      const sharedInterests = theirInterests.filter((i) => myInterests.has(i));
      const sharedSkills = theirSkills.filter((s) => mySkills.has(s));
      const complementarySkills = theirSkills.filter((s) => !mySkills.has(s)).slice(0, 2);

      const rawScore = 54 + sharedInterests.length * 15 + sharedSkills.length * 10 + (candidate.role === 'vendor' ? 6 : 4);
      const compatibility = Math.min(98, rawScore);

      const topic = sharedInterests[0] || sharedSkills[0] || candidate.title || 'event innovation';
      const icebreaker = `Hi ${candidate.name.split(' ')[0]}! Noticed we share an interest in ${topic}. Would love to swap notes on ${complementarySkills[0] || 'upcoming sessions'}!`;

      return {
        user: {
          _id: candidate._id,
          name: candidate.name,
          title: candidate.title || 'Community Member',
          organization: candidate.organization || 'Independent',
          role: candidate.role,
          interests: candidate.interests || [],
          skills: candidate.skills || []
        },
        compatibility,
        sharedTopics: [...new Set([...sharedInterests, ...sharedSkills])],
        complementarySkills,
        icebreaker
      };
    })
    .sort((a, b) => b.compatibility - a.compatibility)
    .slice(0, 8);

  return matches;
}

export function analyzeSentiment(text = '', rating = null) {
  const tokens = tokenize(text);
  let posHits = 0;
  let negHits = 0;

  for (const t of tokens) {
    if (POSITIVE_WORDS.includes(t)) posHits += 1;
    if (CONSTRUCTIVE_WORDS.includes(t)) negHits += 1;
  }

  let score = 0.65 + posHits * 0.1 - negHits * 0.15;
  if (typeof rating === 'number') {
    score = score * 0.45 + (rating / 5) * 0.55;
  }
  score = Math.max(0.1, Math.min(0.99, Number(score.toFixed(2))));

  let label = 'neutral';
  if (score >= 0.68) label = 'positive';
  else if (score < 0.48) label = 'constructive';

  const themes = [];
  const lower = text.toLowerCase();
  for (const [theme, kws] of Object.entries(THEME_KEYWORDS)) {
    if (kws.some((kw) => lower.includes(kw))) {
      themes.push(theme);
    }
  }
  if (!themes.length) themes.push('Overall Experience');

  return { label, score, themes };
}

export function naturalLanguageSearch({ query = '', events = [] }) {
  const q = query.toLowerCase().trim();
  const tokens = tokenize(q);

  const wantsVirtual = q.includes('virtual') || q.includes('online') || q.includes('remote');
  const wantsInPerson = q.includes('in-person') || q.includes('offline') || q.includes('venue');
  const wantsHybrid = q.includes('hybrid');
  const wantsFreeOrBudget = q.includes('free') || q.includes('cheap') || q.includes('budget') || q.includes('under');

  const ranked = events.map((ev) => {
    const haystack = `${ev.title} ${ev.tagline} ${ev.description} ${ev.category} ${ev.mode} ${ev.venue?.city || ''} ${(ev.tags || []).join(' ')}`.toLowerCase();
    let score = 10;
    const reasons = [];

    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 18;
        reasons.push(`Matches "${token}"`);
      }
    }
    if (wantsVirtual && (ev.mode === 'virtual' || ev.mode === 'hybrid')) {
      score += 22;
      reasons.push('Supports virtual attendance');
    }
    if (wantsInPerson && (ev.mode === 'in-person' || ev.mode === 'hybrid')) {
      score += 22;
      reasons.push('Offers in-person venue access');
    }
    if (wantsHybrid && ev.mode === 'hybrid') {
      score += 24;
      reasons.push('Hybrid format');
    }
    const minPrice = Math.min(...(ev.ticketTiers || []).map((t) => t.price), 999999);
    if (wantsFreeOrBudget && minPrice <= 1500) {
      score += 20;
      reasons.push(minPrice === 0 ? 'Complimentary entry' : `Accessible entry from ₹${minPrice.toLocaleString('en-IN')}`);
    }
    if (ev.featured) score += 5;

    return {
      event: ev,
      relevanceScore: Math.min(99, score),
      reasons: [...new Set(reasons)].slice(0, 3)
    };
  });

  return ranked
    .filter((r) => (tokens.length === 0 ? true : r.relevanceScore >= 25))
    .sort((a, b) => b.relevanceScore - a.relevanceScore);
}

export async function copilotChat({ message, history = [], user, contextSummary }) {
  const cleanHistory = Array.isArray(history)
    ? history
        .filter((h) => h && (h.text || h.content))
        .slice(-8)
        .map((h) => ({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          text: String(h.text || h.content)
        }))
    : [];

  const conversationTurns = [
    ...cleanHistory,
    { role: 'user', text: String(message || '').trim() }
  ];

  const roleLabel = user?.role || 'guest';
  const llmJson = await callExternalLLM(
    `You are the dedicated Eventra AI Assistant for ONE specific signed-in user session.
Active User Identity: ${user ? `${user.name} (role: ${roleLabel})` : 'Guest Visitor (unauthenticated)'}.
Scoped Context (INR, IST): ${JSON.stringify(contextSummary)}.
Strict Privacy & Role Rules:
1. Never mix sessions or disclose admin financials, KYC queues, or other users' tickets/contracts to Attendees, Guests, Organizers, or Vendors.
2. For Attendee or Guest: help ONLY with finding events, pass pricing (₹), max 4 seats per user, QR E-Tickets, receipts, live showtime polls, and refund tracking. Refuse admin/operator questions politely.
3. For Organizer: help with event creation, uploading event banners, 4-seat limits, live showtime polls, attendee logistics dispatch, ground staff rosters, and vendor RFP awards.
4. For Vendor: help with Open RFPs, submitting competitive proposals, uploading delivery proof, messaging organizers, and tracking payouts.
5. For Super Admin: help with platform operations, partner KYC approvals, and settlement monitoring.
6. Keep answers direct, factual, under 90 words, without mentioning internal database/compliance jargon unless asked.
7. Return ONLY valid JSON: { "reply": string, "suggestions": string[] (2-3 role-relevant follow-up prompts) }.`,
    conversationTurns,
    true
  );

  if (llmJson?.reply) {
    return {
      reply: llmJson.reply,
      suggestions: Array.isArray(llmJson.suggestions) && llmJson.suggestions.length
        ? llmJson.suggestions.slice(0, 3)
        : ['Show upcoming shows in India', 'How do refunds & tracking work?', 'Check live show status'],
      engine: getAIEngineStatus().provider
    };
  }

  const lower = (message || '').toLowerCase();
  const role = user?.role || 'guest';
  const isEventOperator = role === 'organizer' || role === 'super_admin';
  const topEvents = (contextSummary?.topEvents || []).slice(0, 3);
  const eventListText = topEvents.map((e) => `• ${e.title} (${e.category}, ${e.mode})`).join('\n');

  if (lower.includes('price') || lower.includes('revenue') || lower.includes('pricing')) {
    if (!isEventOperator) {
      return {
        reply: 'Browse any upcoming event card to view available ticket tiers (Early Bird, General, VIP), GST breakdown, and promo discounts. Select "Choose Seats" to reserve exact venue seating.',
        suggestions: ['Recommend upcoming events', 'How does peer matching work?', 'Explore events in Bengaluru'],
        engine: getAIEngineStatus().provider
      };
    }
    return {
      reply: `Across ${contextSummary?.totalEvents || 0} active events, events above 75% occupancy can apply a +12% to +22% dynamic adjustment on remaining Standard and VIP tiers. Open any event in Organizer Studio and select "Dynamic Pricing" to review projected INR uplift.`,
      suggestions: ['Generate an event blueprint', 'Check live event occupancy', 'Send attendee announcement'],
      engine: getAIEngineStatus().provider
    };
  }

  if (lower.includes('network') || lower.includes('match') || lower.includes('people')) {
    return {
      reply: `Peer Matching pairs delegates using shared skills (${(user?.skills || ['Engineering', 'Product']).join(', ')}) and professional interests. Visit the Networking section in your workspace to view compatibility scores and tailored conversation starters.`,
      suggestions: ['Update my skills & interests', 'Explore upcoming events', 'View my QR passes'],
      engine: getAIEngineStatus().provider
    };
  }

  if (lower.includes('create') || lower.includes('plan') || lower.includes('blueprint') || lower.includes('agenda')) {
    if (!isEventOperator) {
      return {
        reply: 'Event publishing and blueprint creation are restricted to verified Organizers approved by Platform Governance. As a member, you can browse upcoming events, book reserved seats, and build your personal schedule.',
        suggestions: ['Recommend upcoming events', 'How do I view my QR pass?', 'How does peer matching work?'],
        engine: getAIEngineStatus().provider
      };
    }
    return {
      reply: 'Open "AI Event Architect" inside your Organizer Dashboard to generate INR ticket tiers, multi-track schedules, promo codes, and operational checklists.',
      suggestions: ['Optimize ticket pricing', 'Recommend upcoming events', 'Review QR check-in flow'],
      engine: getAIEngineStatus().provider
    };
  }

  if (lower.includes('recommend') || lower.includes('event') || lower.includes('find') || lower.includes('show')) {
    return {
      reply: `Here are the top featured events currently open for registration:\n${eventListText || '• India AI & Cloud Summit 2026\n• Mumbai Philharmonic Live in Concert'}\n\nYou can filter by city, format, or build a conflict-free schedule from any event page.`,
      suggestions: ['Recommend upcoming events', 'How does peer matching work?', 'Explore events in Bengaluru'],
      engine: getAIEngineStatus().provider
    };
  }

  return {
    reply: `Welcome ${user?.name || 'to Eventra'}. Your ${role.replace('_', ' ')} session is connected to ${contextSummary?.totalEvents || 0} live events. How can I help you today?`,
    suggestions: isEventOperator
      ? ['Optimize ticket pricing', 'Generate an event blueprint', 'Review QR check-in flow']
      : ['Recommend upcoming events', 'How does peer matching work?', 'Find hybrid events in Bengaluru'],
    engine: getAIEngineStatus().provider
  };
}

export async function generateSuggestedPoll(event) {
  const llmPoll = await callExternalLLM(
    'Generate 1 engaging live audience poll for this Indian event. Return JSON {question, options: [string, string, string]}.',
    `Event: ${event.title}, Category: ${event.category}, City: ${event.venue?.city}.`,
    true
  );
  if (llmPoll?.question && Array.isArray(llmPoll.options) && llmPoll.options.length >= 2) {
    return { ...llmPoll, engine: getAIEngineStatus().provider };
  }

  const cat = (event.category || '').toLowerCase();
  if (cat.includes('music') || cat.includes('concert') || cat.includes('film')) {
    return {
      question: `Which encore performance should close tonight's ${event.title}?`,
      options: ['Classical Raga Fusion Finale', 'Unplugged Acoustic Ensemble', 'High-Energy Symphony Medley'],
      engine: getAIEngineStatus().provider
    };
  }
  if (cat.includes('design')) {
    return {
      question: `What is your primary focus at ${event.title} today?`,
      options: ['AI-Native Design Systems', 'Spatial & Exhibition Craft', 'Founder & Studio Leadership'],
      engine: getAIEngineStatus().provider
    };
  }
  return {
    question: `Which deep-dive topic should our Main Stage panel prioritize next at ${event.title}?`,
    options: [
      `Production Scale in ${event.category || 'India Tech'}`,
      'Live Architecture Q&A with Speakers',
      'Hands-on Tooling & Benchmarks'
    ],
    engine: getAIEngineStatus().provider
  };
}

export async function generateSowContractClauses({ title, scope, companyName, amount, eventTitle }) {
  const llmSow = await callExternalLLM(
    'Draft 5 concise Indian commercial SOW contract clauses. Return JSON {clauses: string[]}.',
    `Title: ${title}, Scope: ${scope}, Vendor: ${companyName}, Event: ${eventTitle}, Value: INR ${amount}.`,
    true
  );
  if (llmSow && Array.isArray(llmSow.clauses) && llmSow.clauses.length >= 3) {
    return { clauses: llmSow.clauses, engine: getAIEngineStatus().provider };
  }

  return {
    clauses: [
      `1. Scope of Delivery: ${companyName || 'Vendor'} shall deliver "${title}" for "${eventTitle || 'Event'}" strictly matching agreed specifications (${scope || 'venue installation & live readiness'}).`,
      `2. Escrow Milestone Funding: Organizer shall fund INR ${Number(amount || 0).toLocaleString('en-IN')} into Eventra Admin Treasury Escrow prior to mobilization.`,
      `3. Acceptance & Release: Upon completion and organizer sign-off, escrow funds are released to Vendor bank account net of applicable platform facilitation fee and Indian TDS/GST rules.`,
      `4. Safety & Venue Compliance: Vendor must adhere to venue fire safety, electrical load (15A/3-phase), and municipal licensing norms throughout load-in and strike.`,
      `5. Dispute & Jurisdiction: Any commercial dispute shall be governed by Indian Contract Act, 1872 with arbitration seated in India.`
    ],
    engine: getAIEngineStatus().provider
  };
}

export async function eventQAConcierge({ event, question }) {
  const llmAnswer = await callExternalLLM(
    `You are the concise Event Concierge for "${event.title}" in ${event.venue?.city}, India. Answer strictly using the event details provided.`,
    `Event details: Venue=${event.venue?.name}, ${event.venue?.address}. Date=${new Date(event.startDate).toLocaleString('en-IN')}. Tiers=${JSON.stringify((event.ticketTiers || []).map((t) => ({ name: t.name, price: t.price, left: t.capacity - t.sold })))}. Agenda=${JSON.stringify((event.agenda || []).map((a) => ({ title: a.title, time: a.startTime, speaker: a.speakerName })))}. Question: ${question}`,
    false
  );
  if (llmAnswer) return { answer: llmAnswer, engine: getAIEngineStatus().provider };

  const q = (question || '').toLowerCase();
  const tiers = event.ticketTiers || [];
  const minPrice = tiers.length ? Math.min(...tiers.map((t) => t.price)) : 0;

  if (q.includes('where') || q.includes('venue') || q.includes('location') || q.includes('address') || q.includes('city')) {
    return {
      answer: `${event.title} takes place at ${event.venue?.name || 'the venue'}, ${event.venue?.address || event.venue?.city}. Entry requires your signed QR Pass.`,
      engine: getAIEngineStatus().provider
    };
  }
  if (q.includes('price') || q.includes('cost') || q.includes('ticket') || q.includes('fee') || q.includes('pass')) {
    const tierSummary = tiers.map((t) => `${t.name} (₹${t.price.toLocaleString('en-IN')}, ${Math.max(0, t.capacity - t.sold)} left)`).join(' • ');
    return {
      answer: `Passes start from ₹${minPrice.toLocaleString('en-IN')} (+ 3% platform fee & 18% GST). Available tiers: ${tierSummary}.`,
      engine: getAIEngineStatus().provider
    };
  }
  if (q.includes('time') || q.includes('date') || q.includes('when') || q.includes('speaker') || q.includes('agenda')) {
    const first = event.agenda?.[0];
    return {
      answer: `Starts ${new Date(event.startDate).toLocaleString('en-IN')}. ${first ? `Opening session: "${first.title}" at ${first.startTime} by ${first.speakerName}.` : 'Full session agenda is listed below.'}`,
      engine: getAIEngineStatus().provider
    };
  }
  return {
    answer: `${event.title} (${event.mode}) is hosted at ${event.venue?.name}, ${event.venue?.city} on ${new Date(event.startDate).toLocaleDateString('en-IN')}. Click "Book Now" to reserve your tickets and download your QR E-Ticket & Tax Invoice PDF.`,
    engine: getAIEngineStatus().provider
  };
}
