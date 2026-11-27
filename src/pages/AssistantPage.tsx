import type { FormEvent } from 'react'
import { ArrowRight, MapPin, Send, ShieldCheck, Sparkles, Wind } from 'lucide-react'
import type { LocationResult } from '../services/airQuality'
import PageHeading from '../components/PageHeading'

export type ChatMessage = { role: 'assistant' | 'user'; text: string; mode?: 'ai' | 'guide' }

export default function AssistantPage({ messages, question, onQuestionChange, onSubmit, onAsk, sending, location }: {
  messages: ChatMessage[]
  question: string
  onQuestionChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onAsk: (prompt: string) => void
  sending: boolean
  location: LocationResult
}) {
  const prompts = [
    "What's the air quality here?",
    'Is this a good time to go jogging?',
    'What does PM2.5 mean?',
    'Should I open my windows?',
    'How can I make my commute greener?',
  ]
  return (
    <>
      <PageHeading eyebrow="YOUR AIR, IN PLAIN LANGUAGE" title="Ask BreatheWise." description="A grounded guide for making sense of air-quality data and everyday choices." />
      <section className="chat-panel panel">
        <div className="chat-context"><span className="assistant-avatar"><Sparkles size={17} /></span><div><strong>BreatheWise Assistant</strong><small><MapPin size={12} /> Using available context for {location.name}</small></div><span className="context-tag">DATA-GROUNDED</span></div>
        <div className="chat-messages" aria-live="polite" aria-label="Conversation">
          {messages.map((message, index) => <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}><span className="message-avatar">{message.role === 'assistant' ? <Wind size={15} /> : 'A'}</span><div className="message-bubble"><p>{message.text}</p>{message.role === 'assistant' && <span className="message-mode">{message.mode === 'ai' ? 'AI response · grounded in current context' : 'BreatheWise guide · rule-based response'}</span>}</div></div>)}
          {sending && <div className="message-row assistant"><span className="message-avatar"><Wind size={15} /></span><div className="message-bubble typing"><span /><span /><span /></div></div>}
        </div>
        <div className="suggested-questions" aria-label="Suggested questions">
          <span>TRY ASKING</span>
          <div className="suggested-prompts">{prompts.map((prompt) => <button key={prompt} disabled={sending} onClick={() => onAsk(prompt)}>{prompt}<ArrowRight size={13} /></button>)}</div>
        </div>
        <form className="chat-form" onSubmit={onSubmit}><label className="sr-only" htmlFor="assistant-question">Ask BreatheWise a question</label><input id="assistant-question" value={question} onChange={(event) => onQuestionChange(event.target.value)} placeholder="Ask about your air or daily routine…" maxLength={500} /><button type="submit" className="send-button" disabled={!question.trim() || sending} aria-label="Send message"><Send size={17} /></button></form>
        <p className="chat-disclaimer"><ShieldCheck size={13} /> General environmental information only — not medical advice.</p>
      </section>
    </>
  )
}
