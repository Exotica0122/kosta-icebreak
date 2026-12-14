export type Drawn = { bytes: Uint8Array; mime: string };

const STYLES = {
  photo:
    "A realistic candid lifestyle photograph of a fictional PERSON in everyday casual clothes, " +
    "wearing a simple masquerade eye mask that covers the upper face. One clear subject, centred, waist-up or full body, friendly and relaxed, " +
    "natural daylight or warm indoor light, shallow depth of field, a real ordinary place, bright cheerful colours. " +
    "Wholesome and fully clothed, everyday body, no glamour or beauty retouching, no costume, not a celebrity or any real person. " +
    "No text, no letters, no logos. Scene: ",
  cartoon:
    "A single die-cut sticker of a cute chibi cartoon person (big head, small body) in everyday clothes, isolated on a plain solid white background. " +
    "No scenery, no landscape, no sky, no frame, no background shapes: only the character and at most two small props, " +
    "surrounded by a thick white sticker border. Thick clean black outlines, flat pastel colours " +
    "(lemon yellow #ffe14d, sky blue #7cc6ff, tomato red #ff5a3c, pink blush), simple rounded shapes, " +
    "centred full body, wearing a small masquerade eye mask. " +
    "Stylised and wholesome, fully clothed, not photorealistic, not a real person. No text, no letters, no logos. Character: ",
};

// IMAGE_STYLE=cartoon on Convex switches back to illustrated stickers.
export const STYLE = process.env.IMAGE_STYLE === "cartoon" ? STYLES.cartoon : STYLES.photo;

const PERSON: Record<string, string> = {
  male: "young man in his twenties",
  female: "young woman in her twenties",
};

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function providerError(name: string, res: Response): Promise<string> {
  const body = await res.text();
  let detail = body.slice(0, 160);
  try {
    const j = JSON.parse(body) as { error?: { message?: string; code?: string; type?: string } };
    detail = j.error?.message ?? detail;
    if (j.error?.type === "insufficient_quota" || j.error?.code === "insufficient_quota") {
      return `${name} account has no credit left. Add credit in its billing settings, then Redo.`;
    }
  } catch {
    // not JSON
  }
  if (res.status === 429) return `${name} is busy (rate limit). Wait a moment, then Redo.`;
  if (res.status === 401) return `${name} rejected the API key. Check it in Convex env.`;
  if (res.status === 403) return `${name} refused: ${detail}`;
  return `${name} image error ${res.status}: ${detail}`;
}

async function openai(prompt: string, apiKey: string): Promise<Drawn> {
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.IMAGE_MODEL ?? "gpt-image-2.6-flare",
      prompt,
      size: "1024x1024",
      quality: "medium",
      output_format: "webp",
      output_compression: 80,
      n: 1,
    }),
  });
  if (!res.ok) throw new Error(await providerError("OpenAI", res));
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
  if (!res.ok) throw new Error(await providerError("Gemini", res));
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] } }[];
  };
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part?.inlineData) throw new Error("Gemini returned no image");
  return { bytes: fromBase64(part.inlineData.data), mime: part.inlineData.mimeType };
}

export async function draw(characterPrompt: string, gender?: string): Promise<Drawn> {
  const person = PERSON[gender ?? ""] ?? "young adult in their twenties";
  const style = STYLE.replace("PERSON", person).replace("cartoon person", `cartoon ${person.split(" ").slice(0, 2).join(" ")}`);
  const prompt = style + characterPrompt;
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
