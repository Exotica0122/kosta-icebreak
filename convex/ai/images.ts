export type Drawn = { bytes: Uint8Array; mime: string };

export const STYLE =
  "Cute chibi fantasy character as a die-cut sticker. Thick clean black outlines, flat pastel colours " +
  "(lemon yellow #ffe14d, sky blue #7cc6ff, tomato red #ff5a3c, pink blush), simple rounded shapes, " +
  "white sticker border, plain off-white background, centred full body, wearing a small masquerade eye mask. " +
  "No text, no letters, no logos, no realistic human features. Character: ";

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function openai(prompt: string, apiKey: string): Promise<Drawn> {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.IMAGE_MODEL ?? "gpt-image-1",
      prompt,
      size: "1024x1024",
      quality: "medium",
      output_format: "webp",
      output_compression: 80,
      n: 1,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI image error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image");
  return { bytes: fromBase64(b64), mime: "image/webp" };
}

async function gemini(prompt: string, apiKey: string): Promise<Drawn> {
  const model = process.env.IMAGE_MODEL ?? "gemini-2.5-flash-image";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) throw new Error(`Gemini image error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[];
  };
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData) throw new Error("Gemini returned no image");
  return { bytes: fromBase64(part.inlineData.data), mime: part.inlineData.mimeType };
}

export async function draw(characterPrompt: string): Promise<Drawn> {
  const prompt = STYLE + characterPrompt;
  const provider = process.env.IMAGE_PROVIDER ?? "openai";
  if (provider === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY isn't set on Convex yet.");
    return gemini(prompt, key);
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY isn't set on Convex yet.");
  return openai(prompt, key);
}
