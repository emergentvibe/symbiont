/**
 * Symbiont Inference Client
 *
 * OpenAI-compatible inference client.
 * Works with OpenAI, Anthropic (via proxy), OpenRouter, local models, etc.
 */

import type {
  InferenceClient,
  InferenceOptions,
  InferenceResponse,
  ChatMessage,
  TokenUsage,
} from "../types.js";

export interface InferenceClientConfig {
  apiUrl: string;
  apiKey: string;
  defaultModel: string;
  maxTokens: number;
  lowComputeModel?: string;
}

/**
 * Create an OpenAI-compatible inference client.
 */
export function createInferenceClient(config: InferenceClientConfig): InferenceClient {
  let lowComputeMode = false;
  const lowComputeModel = config.lowComputeModel || "gpt-4o-mini";

  async function chat(
    messages: ChatMessage[],
    options?: InferenceOptions,
  ): Promise<InferenceResponse> {
    const model = lowComputeMode 
      ? lowComputeModel 
      : (options?.model || config.defaultModel);

    const maxTokens = options?.maxTokens || config.maxTokens;

    const body: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
    };

    if (options?.temperature !== undefined) {
      body.temperature = options.temperature;
    }

    if (options?.tools && options.tools.length > 0) {
      body.tools = options.tools;
      body.tool_choice = "auto";
    }

    const response = await fetch(`${config.apiUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Inference failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const choice = data.choices?.[0];

    if (!choice) {
      throw new Error("No completion returned from inference API");
    }

    const usage: TokenUsage = {
      promptTokens: data.usage?.prompt_tokens || 0,
      completionTokens: data.usage?.completion_tokens || 0,
      totalTokens: data.usage?.total_tokens || 0,
    };

    const result: InferenceResponse = {
      id: data.id || `gen-${Date.now()}`,
      model: data.model || model,
      message: {
        role: "assistant",
        content: choice.message?.content || "",
        tool_calls: choice.message?.tool_calls,
      },
      toolCalls: choice.message?.tool_calls,
      usage,
      finishReason: choice.finish_reason || "stop",
    };

    return result;
  }

  function setLowComputeMode(enabled: boolean): void {
    lowComputeMode = enabled;
  }

  function getDefaultModel(): string {
    return lowComputeMode ? lowComputeModel : config.defaultModel;
  }

  return {
    chat,
    setLowComputeMode,
    getDefaultModel,
  };
}
