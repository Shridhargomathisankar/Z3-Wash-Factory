import { NextRequest, NextResponse } from "next/server";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_VISION_MODEL =
  process.env.OPENROUTER_MODEL || "google/gemini-3.8-flash";

interface FaceCandidate {
  id: string;
  name: string;
  photoUrl: string;
}

export interface VerifyFaceResponse {
  matched: boolean;
  confidence: number;
  employeeName: string;
  matchedId: string | null;
  reason?: string;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENROUTER_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  let body: {
    snapshotDataUrl?: string;
    candidates?: FaceCandidate[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const snapshotDataUrl = body.snapshotDataUrl?.trim();
  if (!snapshotDataUrl) {
    return NextResponse.json(
      { error: "snapshotDataUrl is required." },
      { status: 400 }
    );
  }

  const candidates = Array.isArray(body.candidates)
    ? body.candidates
        .filter(
          (c) =>
            c &&
            typeof c.name === "string" &&
            typeof c.photoUrl === "string" &&
            c.photoUrl.trim().length > 0
        )
        .slice(0, 8)
    : [];

  if (candidates.length === 0) {
    return NextResponse.json<VerifyFaceResponse>({
      matched: false,
      confidence: 0,
      employeeName: "",
      matchedId: null,
      reason: "No registered employee face photos available.",
    });
  }

  const systemPrompt = `You are a strict biometric Face ID verification engine for Z3 Wash Factory staff attendance.
You will receive ONE live webcam capture first, followed by ${candidates.length} labeled registered employee reference photos.

Compare the live webcam person strictly against each reference photo (facial structure, eyes, nose, jawline, hairline, skin tone).
Rules:
1. Return "matched": true ONLY if the live webcam clearly shows a real human face that matches one specific registered employee photo with genuine visual certainty (confidence >= 70).
2. If the live capture does not show a real face, is obscured, or clearly shows a different person than all registered photos, return "matched": false, "confidence": 0 (or low score < 50), and "employeeName": "".
3. Return STRICT JSON only (no markdown fences, no extra text):
{
  "matched": boolean,
  "confidence": number,
  "employeeName": "Exact Name from candidate list or empty string"
}`;

  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: "IMAGE 1 (LIVE WEBCAM CAPTURE) — verify if this person matches any registered employee below:",
    },
    { type: "image_url", image_url: { url: snapshotDataUrl } },
  ];

  candidates.forEach((cand, idx) => {
    userContent.push({
      type: "text",
      text: `REFERENCE PHOTO #${idx + 1} — Registered Employee Name: "${cand.name}"`,
    });
    userContent.push({
      type: "image_url",
      image_url: { url: cand.photoUrl },
    });
  });

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://z3washfactory.local",
        "X-Title": "Z3 Wash Factory Face ID Verification",
      },
      body: JSON.stringify({
        model: OPENROUTER_VISION_MODEL,
        temperature: 0.1,
        max_tokens: 250,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        {
          error: `OpenRouter API error (${response.status}): ${errText.slice(0, 200)}`,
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

    const parsed = JSON.parse(cleaned) as {
      matched?: boolean;
      confidence?: number;
      employeeName?: string;
    };

    const confidence = Math.max(
      0,
      Math.min(100, Math.round(Number(parsed.confidence ?? 0)))
    );
    const rawName = (parsed.employeeName ?? "").trim().toLowerCase();

    const matchedCandidate = candidates.find(
      (c) =>
        c.name.toLowerCase() === rawName ||
        (rawName.length > 2 && c.name.toLowerCase().includes(rawName))
    );

    const isMatched =
      Boolean(parsed.matched) &&
      confidence >= 65 &&
      Boolean(matchedCandidate);

    return NextResponse.json<VerifyFaceResponse>({
      matched: isMatched,
      confidence: isMatched ? confidence : Math.min(confidence, 49),
      employeeName: isMatched && matchedCandidate ? matchedCandidate.name : "",
      matchedId: isMatched && matchedCandidate ? matchedCandidate.id : null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Face verification error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
