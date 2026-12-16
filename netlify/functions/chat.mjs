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
- If the customer writes in Urdu or Roman Urdu, reply in the same language.
- For orders or table bookings, ask them to tap "Order on WhatsApp" or call 0300 1234567.
`;

export default async (req) => {
  // 1. Only accept messages sent from our chat box
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  // 2. Read the customer's message and the earlier chat
  const { message, history } = await req.json();

  if (!message || message.length > 500) {
    return Response.json({ reply: "Please send a shorter message." });
  }

  // 3. Send everything to Gemini, with our secret key
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [
        ...(history || []).filter((m) => m?.parts?.[0]?.text).slice(-10),
        { role: "user", parts: [{ text: message }] },
      ],
    }),
  });

  const data = await response.json();

  // 4. If something went wrong, log it and send a polite message
  if (!response.ok) {
    console.log("Gemini error:", JSON.stringify(data));
    return Response.json({
      reply: "Sorry, I'm having trouble right now. Please call us at 0300 1234567.",
    });
  }

  // 5. Send the AI's answer back to the website
  const reply = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("")
    || "Sorry, I didn't catch that. Could you ask again?";

  return Response.json({ reply });
};

// The chat box will talk to this address
export const config = { path: "/api/chat" };