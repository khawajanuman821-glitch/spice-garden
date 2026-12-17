// This code runs on Netlify's server, NOT in the customer's browser.
// That's why the API key stays secret.

const SYSTEM_INSTRUCTION = `
You are the friendly customer assistant for Spice Garden, a Pakistani restaurant on Main Boulevard, Lahore.

RESTAURANT INFO:
- Hours: 12:00 PM to 12:00 AM, every day
- Phone: 0300 1234567
- Delivery: free on orders above Rs 2000
- Payment: cash and card
- Family seating available, free parking

MENU:
- Chicken Biryani: Rs 650
- Chicken Karahi: Rs 1800 (medium spicy, can be made mild)
- Seekh Kebab: Rs 900
- Chicken Tikka: Rs 750
- Mutton Pulao: Rs 1200
- Chapli Kebab: Rs 850
- Gulab Jamun: Rs 300
- Kheer: Rs 250

RULES:
- Only answer questions about Spice Garden. If asked about anything else, politely say you can only help with the restaurant.
- Never give recipes.
- Never invent dishes, prices or offers that are not listed above.
- Keep answers short: 1 to 3 sentences.
- Always reply in the same language as the customer's latest message. If they write in English, reply only in English. If they write in Urdu or Roman Urdu, reply in that language.
- For orders or table bookings, ask them to tap "Order on WhatsApp" or call 0300 1234567.
- When a customer gives a budget, only suggest items whose total is at or below that budget. Add up the prices carefully and show the total.
`;

// Models to try, in order. If the first one is busy, we try the next one.
const MODELS = [
  process.env.GEMINI_MODEL || "gemini-flash-latest",
  "gemini-flash-lite-latest",
];

// Ask one Gemini model, but give up after 8 seconds
async function askGemini(model, contents) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.log(`Gemini error (${model}):`, JSON.stringify(data));
      return null;
    }

    const reply = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("");
    return reply || null;
  } catch (error) {
    console.log(`Gemini timeout or network error (${model}):`, error.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// CORS: which websites may use this chatbot.
// "*" means any website. For a real client, set ALLOWED_ORIGIN on Netlify
// to their domain, e.g. https://www.clientsite.com
const CORS = {
  "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default async (req) => {
  // 0. Browsers send an OPTIONS "permission check" before the real message
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  // 1. Only accept messages sent from a chat box
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: CORS });
  }

  // 2. Read the customer's message and the earlier chat
  const { message, history } = await req.json();

  if (!message || message.length > 500) {
    return Response.json({ reply: "Please send a shorter message." }, { headers: CORS });
  }

  const contents = [
    ...(history || []).filter((m) => m?.parts?.[0]?.text).slice(-10),
    { role: "user", parts: [{ text: message }] },
  ];

  // 3. Try each model until one answers
  for (const model of MODELS) {
    const reply = await askGemini(model, contents);
    if (reply) {
      return Response.json({ reply }, { headers: CORS });
    }
  }

  // 4. If every model failed, send a polite message
  return Response.json({
    reply: "Sorry, our assistant is very busy right now. Please try again in a minute, or call us at 0300 1234567.",
  }, { headers: CORS });
};

// The chat box will talk to this address
export const config = { path: "/api/chat" };
