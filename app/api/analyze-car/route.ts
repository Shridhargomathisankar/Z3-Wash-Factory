import { NextRequest, NextResponse } from "next/server";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_VISION_MODEL =
  process.env.OPENROUTER_MODEL || "google/gemini-3.8-flash";

export interface AnalyzeCarResponse {
  dirtLevel: "Light" | "Moderate" | "Heavy";
  issues: {
    zone: string;
    finding: string;
    severityPercent: number;
  }[];
  recommendedTier:
    | "Basic / Foam Wash"
    | "Interior Detailing"
    | "Signature Detailing";
  suggestedAddOns: (
    | "Headlight Polishing"
    | "Ceramic Top-Up"
    | "Odor Removal"
  )[];
  summary: string;
  modelUsed: string;
}

const VALID_TIERS = [
  "Basic / Foam Wash",
  "Interior Detailing",
  "Signature Detailing",
] as const;

const VALID_ADDONS = [
  "Headlight Polishing",
  "Ceramic Top-Up",
  "Odor Removal",
] as const;

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENROUTER_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  let body: { imageUrl?: string; vehicleName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const imageUrl = body.imageUrl?.trim();
  if (!imageUrl) {
    return NextResponse.json(
      { error: "imageUrl (public URL or base64 data URI) is required." },
      { status: 400 }
    );
  }

  const systemPrompt = `You are a master automotive detailing inspector at Z3 Wash Factory (Chennai, India).
Inspect the provided car photo carefully and return STRICT JSON only (no markdown, no prose outside JSON).

Rules for accurate diagnosis:
1. Evaluate what is ACTUALLY visible in the image: surface dust, mud/sludge splatter, highway road film, hard water spots, paint dullness/swirl marks, interior cabin stains/debris, or headlight lens hazing.
2. Do NOT always default to headlight oxidation or Signature Detailing.
3. Choose "recommendedTier" strictly using these criteria:
   - "Basic / Foam Wash": light surface dust, road film, or routine exterior wash needed.
   - "Interior Detailing": visible cabin dirt, seat/dashboard stains, or mixed interior/exterior wear.
   - "Signature Detailing": ONLY for heavy oxidation, severe swirl marks, baked-on grime, or deep paint restoration needs.
4. Choose "suggestedAddOns" ONLY from ["Headlight Polishing", "Ceramic Top-Up", "Odor Removal"] matching the actual detected issues (return [] if none are needed).
5. Return 2 to 4 specific "issues" in the JSON array.

Required JSON schema:
{
  "dirtLevel": "Light" | "Moderate" | "Heavy",
  "issues": [
    { "zone": "string", "finding": "string", "severityPercent": number }
  ],
  "recommendedTier": "Basic / Foam Wash" | "Interior Detailing" | "Signature Detailing",
  "suggestedAddOns": ["Headlight Polishing" | "Ceramic Top-Up" | "Odor Removal"],
  "summary": "1-2 concise sentences summarizing visible condition and why this tier fits."
}`;

  const userText = body.vehicleName
    ? `Inspect this ${body.vehicleName} photo and diagnose its real surface or interior condition.`
    : "Inspect this vehicle photo and diagnose its real surface or interior condition.";

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://z3washfactory.local",
        "X-Title": "Z3 Wash Factory AI Dirt Analyzer",
      },
      body: JSON.stringify({
        model: OPENROUTER_VISION_MODEL,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: userText },
              {
                type: "image_url",
                image_url: { url: imageUrl },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        {
          error: `OpenRouter API error (${response.status}): ${errText.slice(0, 220)}`,
        },
        { status: 502 }
      );
    }

    const completion = await response.json();
    const rawContent: string =
      completion?.choices?.[0]?.message?.content ?? "{}";

    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    const cleaned = (jsonMatch ? jsonMatch[0] : rawContent)
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    const dirtLevel: AnalyzeCarResponse["dirtLevel"] =
      parsed.dirtLevel === "Light" ||
      parsed.dirtLevel === "Moderate" ||
      parsed.dirtLevel === "Heavy"
        ? parsed.dirtLevel
        : "Moderate";

    const recommendedTier: AnalyzeCarResponse["recommendedTier"] =
      VALID_TIERS.includes(parsed.recommendedTier)
        ? parsed.recommendedTier
        : "Basic / Foam Wash";

    const suggestedAddOns = Array.isArray(parsed.suggestedAddOns)
      ? parsed.suggestedAddOns.filter((a: string) =>
          (VALID_ADDONS as readonly string[]).includes(a)
        )
      : [];

    const issues = Array.isArray(parsed.issues)
      ? parsed.issues.slice(0, 4).map((it: { zone?: string; finding?: string; severityPercent?: number }) => ({
          zone: String(it?.zone || "Exterior Panel"),
          finding: String(it?.finding || "Surface film detected"),
          severityPercent: Math.min(
            99,
            Math.max(5, Number(it?.severityPercent) || 35)
          ),
        }))
      : [
          {
            zone: "Lower Body & Bumpers",
            finding: "Moderate urban road film detected",
            severityPercent: 44,
          },
          {
            zone: "Glass & Trim",
            finding: "Light dust & water spotting",
            severityPercent: 28,
          },
        ];

    const result: AnalyzeCarResponse = {
      dirtLevel,
      issues,
      recommendedTier,
      suggestedAddOns,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : `Detected ${dirtLevel.toLowerCase()} surface wear. Recommending ${recommendedTier}.`,
      modelUsed: OPENROUTER_VISION_MODEL,
    };

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze vehicle image.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
