import { NextRequest, NextResponse } from "next/server";
import {
  IntakeRequestSchema,
  buildIntakeSystemPrompt,
  parseAndValidateIntakeJson,
} from "@/lib/intake-schema";
import { checkDbLlmSpendBudget, recordDbLlmSpend } from "@/lib/db";
import {
  canSpendLlmBudget,
  checkRateLimit,
  extractClientIp,
  getDailySpendCapUsd,
  recordLlmSpend,
} from "@/lib/rate-limit";

export const runtime = "nodejs";

// Worst-case cost reservation per intake call on Gemini Flash-Lite (~2.5k in + 1.5k out)
const MAX_CALL_RESERVE_USD = 0.01;
const GEMINI_INTAKE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
] as const;

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);

  // 1. Per-IP rate limit: 10 intake calls per 15 minutes
  const rate = checkRateLimit(`intake:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error: `Rate limit reached. Try again in ${rate.retryAfterSeconds}s or edit the workload form directly below.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  // 2. Validate input payload & length limit
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { fallbackToManual: true, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsedInput = IntakeRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error:
          parsedInput.error.issues[0]?.message ??
          "Please check your workload description length.",
      },
      { status: 400 }
    );
  }

  // 3. Respect explicit AI disable toggle or missing server key
  if (
    process.env.DISABLE_AI_INTAKE === "true" ||
    !process.env.GEMINI_API_KEY
  ) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error:
          "AI intake is currently unavailable. Please enter your workload directly in the manual builder below.",
      },
      { status: 503 }
    );
  }

  // 4. Hard $5/day global spend cap (in-memory + persistent Postgres check)
  const capUsd = getDailySpendCapUsd();
  const budget = canSpendLlmBudget(MAX_CALL_RESERVE_USD);
  let dbAllowed = true;
  try {
    const dbBudget = await checkDbLlmSpendBudget(MAX_CALL_RESERVE_USD, capUsd);
    dbAllowed = dbBudget.allowed;
  } catch {
    // Fall back to in-memory spend cap if DB check is momentarily unavailable
  }

  if (!budget.allowed || !dbAllowed) {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error: `Daily AI intake budget ($${budget.capUsd.toFixed(
          2
        )}/day cap) has been reached. Please use the manual workload builder below—all cost math runs locally.`,
      },
      { status: 429 }
    );
  }

  // 5. Call Gemini REST API with strict timeout + model fallback on transient 429/503
  const apiKey = process.env.GEMINI_API_KEY;
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: buildIntakeSystemPrompt() }],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: parsedInput.data.description }],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 1200,
      responseMimeType: "application/json",
    },
  });

  try {
    let res: Response | null = null;
    for (const modelName of GEMINI_INTAKE_MODELS) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8_000),
        body: requestBody,
      });
      if (res.ok) break;
      if (res.status !== 503 && res.status !== 429 && res.status !== 404) break;
    }

    if (!res || !res.ok) {
      const errBody = res ? await res.text().catch(() => "") : "";
      console.error("Gemini intake upstream error:", res?.status, errBody.slice(0, 300));
      return NextResponse.json(
        {
          fallbackToManual: true,
          upstreamStatus: res?.status ?? 0,
          error:
            "AI parser returned an upstream error. Falling back to the manual workload builder.",
        },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const promptTokens = payload.usageMetadata?.promptTokenCount ?? 1200;
    const outputTokens = payload.usageMetadata?.candidatesTokenCount ?? 400;
    // Conservative cost accounting ($0.30/1M in, $2.50/1M out)
    const callCost =
      (promptTokens / 1_000_000) * 0.3 + (outputTokens / 1_000_000) * 2.5;
    const recordedCost = Math.max(callCost, 0.001);
    recordLlmSpend(recordedCost);
    try {
      await recordDbLlmSpend(recordedCost);
    } catch {
      // Non-fatal if DB spend persistence fails transiently
    }

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          fallbackToManual: true,
          error:
            "AI parser returned an empty response. Falling back to manual form.",
        },
        { status: 502 }
      );
    }

    const validated = parseAndValidateIntakeJson(rawText);
    return NextResponse.json({
      fallbackToManual: false,
      data: validated,
    });
  } catch {
    return NextResponse.json(
      {
        fallbackToManual: true,
        error:
          "AI parser timed out or returned invalid structured data. Please review or edit fields manually below.",
      },
      { status: 502 }
    );
  }
}
