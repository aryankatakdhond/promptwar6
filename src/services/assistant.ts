import { buildRuleBasedReply, type GuidanceContext } from './guidance'

export type AssistantContext = GuidanceContext

export type AssistantReply = { text: string; mode: 'ai' | 'guide' }

export async function getAssistantReply(question: string, context: AssistantContext): Promise<AssistantReply> {
  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, context }),
      signal: AbortSignal.timeout(18000),
    })
    if (response.ok) {
      const result: unknown = await response.json()
      if (typeof result === 'object' && result !== null && 'answer' in result && typeof result.answer === 'string') {
        return { text: result.answer, mode: 'mode' in result && result.mode === 'ai' ? 'ai' : 'guide' }
      }
    }
  } catch {
    // Keep a useful deterministic guide available when the optional AI service is offline.
  }
  return { text: buildRuleBasedReply(question, context), mode: 'guide' }
}
