import { Injectable } from '@nestjs/common';

export interface AiSynthesisRequest {
  provider: 'deterministic_local' | 'openai' | 'gemini' | 'anthropic';
  modelName: string;
  apiKey?: string | null;
  systemPrompt: string;
  userPrompt: string;
  fallbackText: string;
}

export interface AiSynthesisResponse {
  text: string;
  providerUsed: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
}

@Injectable()
export class AiProviderAdapter {
  async synthesize(req: AiSynthesisRequest): Promise<AiSynthesisResponse> {
    const promptTokens = Math.ceil((req.systemPrompt.length + req.userPrompt.length) / 4);

    // Deterministic local engine is the safe default when no external provider key is configured.
    if (req.provider === 'deterministic_local' || !req.apiKey) {
      const completionTokens = Math.ceil(req.fallbackText.length / 4);
      return {
        text: req.fallbackText,
        providerUsed: 'deterministic_local',
        promptTokens,
        completionTokens,
        estimatedCostUsd: 0,
      };
    }

    // Optional external OpenAI-compatible provider call with timeout & safe fallback.
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      if (req.provider === 'openai') {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${req.apiKey}`,
          },
          body: JSON.stringify({
            model: req.modelName || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: req.systemPrompt },
              { role: 'user', content: req.userPrompt },
            ],
            temperature: 0.2,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const json: any = await res.json();
          const content = json?.choices?.[0]?.message?.content || req.fallbackText;
          const usage = json?.usage || {};
          return {
            text: content,
            providerUsed: 'openai',
            promptTokens: usage.prompt_tokens || promptTokens,
            completionTokens: usage.completion_tokens || Math.ceil(content.length / 4),
            estimatedCostUsd: Number((((usage.total_tokens || promptTokens) / 1_000_000) * 0.6).toFixed(6)),
          };
        }
      }
      clearTimeout(timeout);
    } catch {
      // Fall back cleanly to deterministic synthesis so ERP analytics stay available.
    }

    const completionTokens = Math.ceil(req.fallbackText.length / 4);
    return {
      text: req.fallbackText,
      providerUsed: 'deterministic_local',
      promptTokens,
      completionTokens,
      estimatedCostUsd: 0,
    };
  }
}
