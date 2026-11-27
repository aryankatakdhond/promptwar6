import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { buildRuleBasedReply } from '../src/services/guidance'

const app = express()
const port = Number(process.env.PORT ?? 3001)
const contextSchema = z.object({
  location: z.string().min(1).max(100),
  aqi: z.number().finite().min(0).max(1000).nullable(),
  category: z.string().max(80).nullable(),
  pm25: z.number().finite().min(0).max(100000).nullable(),
  pm10: z.number().finite().min(0).max(100000).nullable(),
  nitrogenDioxide: z.number().finite().min(0).max(100000).nullable(),
  sulphurDioxide: z.number().finite().min(0).max(100000).nullable(),
  ozone: z.number().finite().min(0).max(100000).nullable(),
  carbonMonoxide: z.number().finite().min(0).max(100000).nullable(),
  timestamp: z.string().max(80).nullable(),
  household: z.object({
    children: z.boolean(),
    olderAdults: z.boolean(),
    sensitive: z.boolean(),
  }).strict(),
  preferences: z.object({
    lifestyle: z.enum(['mostly-indoors', 'mixed', 'mostly-outdoors']),
    activities: z.array(z.enum(['commute', 'school-pickup', 'outdoor-exercise', 'local-errands'])).max(4),
    preferredTransport: z.enum(['public-transit', 'walk-cycle', 'carpool', 'combine-errands', 'flexible']),
    priorities: z.array(z.enum(['health', 'emissions', 'flexibility'])).max(3),
  }).strict().optional(),
}).strict()

const inputSchema = z.object({
  question: z.string().trim().min(1).max(500),
  context: contextSchema,
}).strict()

const outputSchema = z.object({
  answer: z.string().min(1).max(1600),
}).strict()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: process.env.APP_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '12kb' }))

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.post('/api/assistant', rateLimit({
  windowMs: 60_000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many assistant requests. Please wait a moment and try again.' },
}), async (request, response) => {
  const parsed = inputSchema.safeParse(request.body)
  if (!parsed.success) {
    response.status(400).json({ error: 'Please send a valid question and supported air-quality context.' })
    return
  }

  const { question, context } = parsed.data
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    response.json({ answer: buildRuleBasedReply(question, context), mode: 'guide' })
    return
  }

  try {
    const result = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
        instructions: 'You are BreatheWise Assistant, a careful environmental information guide. Answer in plain language and under 140 words. Use only the supplied data; never invent measurements, dates, locations, or claims of medical safety. State when data is missing. Do not diagnose or prescribe. Distinguish forecast values from station observations. Give practical low-emission or indoor-air suggestions where relevant, and advise following local public-health guidance.',
        input: JSON.stringify({ question, context }),
        text: {
          format: {
            type: 'json_schema',
            name: 'breathewise_answer',
            strict: true,
            schema: {
              type: 'object',
              properties: { answer: { type: 'string' } },
              required: ['answer'],
              additionalProperties: false,
            },
          },
        },
        max_output_tokens: 300,
      }),
      signal: AbortSignal.timeout(15000),
    })

    if (!result.ok) {
      console.error(`Assistant provider returned HTTP ${result.status}.`)
      response.status(502).json({ error: 'The AI assistant is temporarily unavailable. Please try again.' })
      return
    }

    const body: unknown = await result.json()
    const text = extractResponseText(body)
    if (!text) {
      response.status(502).json({ error: 'The AI assistant returned an empty answer. Please retry.' })
      return
    }
    let decoded: unknown
    try {
      decoded = JSON.parse(text)
    } catch {
      response.status(502).json({ error: 'The AI assistant returned an invalid answer. Please retry.' })
      return
    }
    const answer = outputSchema.safeParse(decoded)
    if (!answer.success) {
      response.status(502).json({ error: 'The AI assistant returned an invalid answer. Please retry.' })
      return
    }
    response.json({ answer: answer.data.answer, mode: 'ai' })
  } catch (error) {
    console.error('Assistant request failed:', error instanceof Error ? error.message : 'Unknown provider error')
    response.status(502).json({ error: 'The AI assistant could not complete this request. Please try again.' })
  }
})

app.use((_request, response) => {
  response.status(404).json({ error: 'Not found.' })
})

app.listen(port, () => {
  console.log(`BreatheWise API listening on http://localhost:${port}`)
})

function extractResponseText(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('output' in body) || !Array.isArray(body.output)) return null
  for (const item of body.output) {
    if (typeof item !== 'object' || item === null || !('content' in item) || !Array.isArray(item.content)) continue
    for (const part of item.content) {
      if (typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string') return part.text
    }
  }
  return null
}

