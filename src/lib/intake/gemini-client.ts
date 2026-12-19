import { MODELS, QUALITY_REQUIREMENTS, TASK_TYPES } from "@/data/models";
import { MAX_WORKLOAD_LINES } from "@/lib/workload-schema";
import {
  INFERABLE_WORKLOAD_FIELDS,
  type GeminiGenerationRequest,
  type GeminiGenerationResponse,
  type GeminiIntakeClient,
} from "./types";

const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

const GEMINI_WORKLOAD_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lines"],
  properties: {
    lines: {
      type: "array",
      minItems: 1,
      maxItems: MAX_WORKLOAD_LINES,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "label",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "deferrableShare",
          "inferredFields",
        ],
        properties: {
          label: { type: "string", maxLength: 80 },
          modelId: { type: "string", enum: MODELS.map((m) => m.id) },
          requestsPerMonth: { type: "integer", minimum: 1, maximum: 1_000_000_000 },
          avgInputTokens: { type: "integer", minimum: 1, maximum: 2_000_000 },
          avgOutputTokens: { type: "integer", minimum: 1, maximum: 1_000_000 },
          taskType: { type: "string", enum: [...TASK_TYPES] },
          qualityRequirement: { type: "string", enum: [...QUALITY_REQUIREMENTS] },
          repeatedPrefixShare: { type: "number", minimum: 0, maximum: 100 },
          deferrableShare: { type: "number", minimum: 0, maximum: 100 },
          inferredFields: {
            type: "array",
            items: { type: "string", enum: [...INFERABLE_WORKLOAD_FIELDS] },
            maxItems: INFERABLE_WORKLOAD_FIELDS.length,
          },
        },
      },
    },
  },
} as const;

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
}

export function createGeminiIntakeClient(apiKey: string): GeminiIntakeClient {
  return {
    async generateWorkloadJson(
      req: GeminiGenerationRequest,
    ): Promise<GeminiGenerationResponse> {
      const endpoint = `${GEMINI_API_BASE}/${req.model}:generateContent`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(req.timeoutMs),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: req.systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: req.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: req.maxOutputTokens,
            responseMimeType: "application/json",
            responseJsonSchema: GEMINI_WORKLOAD_JSON_SCHEMA,
            thinkingConfig: {
              thinkingBudget: 0,
            },
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini API HTTP ${res.status}`);
      }

      const payload = (await res.json()) as GeminiGenerateContentResponse;
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof rawText !== "string" || rawText.trim().length === 0) {
        throw new Error("Gemini API returned empty content");
      }

      const promptTokens = payload.usageMetadata?.promptTokenCount;
      const candidateTokens = payload.usageMetadata?.candidatesTokenCount;

      return {
        rawText,
        usage:
          typeof promptTokens === "number" && typeof candidateTokens === "number"
            ? { promptTokens, candidateTokens }
            : undefined,
      };
    },
  };
}
