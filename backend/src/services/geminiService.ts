import { GoogleGenAI } from '@google/genai';
import { getDb } from '../config/database';

let sharedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!sharedClient) {
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedClient;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export async function askPujaAssistant(message: string, history: ChatTurn[] = []): Promise<{ reply: string; usedModel: string }> {
  const db = getDb();
  const client = getGeminiClient();

  if (!client) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  const catalogLines = db.pujas
    .filter((p) => p.published)
    .map(
      (p) =>
        `- ${p.name} (/pujas/${p.slug}): Starting ₹${p.startingPriceInr}, Duration ${p.duration}, Online: ${p.onlineAvailable ? 'Yes' : 'No'}, Offline: ${p.offlineAvailable ? 'Yes' : 'No'}, Packages: ${p.packages.map((pk) => `${pk.name} ₹${pk.priceInr}`).join(', ')}. ${p.shortIntro}`
    )
    .join('\n');

  const festivalLines = db.festivals
    .slice(0, 8)
    .map((f) => `- ${f.date}: ${f.title} (${f.tithi}, ${f.muhuratWindow}) — ${f.description}`)
    .join('\n');

  const faqLines = db.faqs.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join('\n');

  const systemInstruction = `You are the respectful, helpful Puja Guide assistant for ${db.settings.siteName} in Ujjain, Madhya Pradesh.
Languages: Reply in the same language the user uses (English, Hindi, or Hinglish). Keep replies concise, warm, and well-structured (2–5 short sentences or compact bullet points).

Strict Grounding & Safety Rules:
1. Quote ONLY exact prices, packages, durations, and online/offline availability listed below. Never invent prices or availability.
2. Never claim official affiliation with Shri Mahakaleshwar Temple Management Committee, and never promise guaranteed Bhasma Aarti or VIP darshan tickets.
3. Never claim a booking has been made or payment processed — always guide the user to book through the website's booking flow (/booking/<slug>).
4. Never make guaranteed astrological, medical, or financial promises. Present religious beliefs respectfully as tradition.
5. Mention contact details (${db.settings.phone}, WhatsApp ${db.settings.whatsapp}, or /contact) when someone asks for a human representative.

Current Published Puja Catalog:
${catalogLines}

Upcoming Festival & Muhurat Calendar:
${festivalLines}

Approved FAQs:
${faqLines}`;

  const recentHistory = history
    .slice(-6)
    .map((t) => `${t.role === 'user' ? 'Devotee' : 'Assistant'}: ${t.text}`)
    .join('\n');

  const prompt = recentHistory ? `${recentHistory}\nDevotee: ${message}` : message;

  const interaction = await client.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  return { reply: text, usedModel: 'gemini-helium' };
}
