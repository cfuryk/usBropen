import { useState, useEffect, useRef } from 'react'
import { roundChatService } from '@/services/roundChatService'
import type { Timestamp } from 'firebase/firestore'
import type { RoundMessage } from '@/types'
import { Message, Messages, MessagesTitle } from 'konsta/react'
import { colorMainRed } from '@/components/layout/css'

interface Props {
  roundId: string
  uid: string
  displayName: string
  className?: string
  chatClearedAt?: Timestamp
}

function formatTime(msg: RoundMessage): string {
  if (!msg.createdAt) return ''
  const date = msg.createdAt.toDate()
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

const alertStyles: Record<string, string> = {
  positive: 'bg-green-500/20 text-green-200 border-green-500/30',
  negative: 'bg-red-500/20 text-red-200 border-red-500/30',
  leader: 'bg-amber-400/20 text-amber-200 border-amber-400/30',
  correction: 'bg-red-500/20 text-red-200 border-red-500/30',
}

export function RoundChat({ roundId, uid, displayName, className = '', chatClearedAt }: Props) {
  const [messages, setMessages] = useState<RoundMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return roundChatService.onMessagesSnapshot(roundId, (msgs) => {
      const filtered = chatClearedAt
        ? msgs.filter((m) => m.createdAt && m.createdAt.toMillis() > chatClearedAt.toMillis())
        : msgs
      setMessages(filtered)
    })
  }, [roundId])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  async function handleSend() {
    const text = input.trim()
    if (!text || sending) return
    setSending(true)
    setInput('')
    try {
      await roundChatService.sendMessage(roundId, uid, displayName, text)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className={`ios:bg-[#1c1c1e] rounded-xl overflow-hidden border ios:border-white/10 flex flex-col ${className}`}>
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center gap-2 shrink-0"
        style={{ backgroundColor: colorMainRed }}
      >
        <span className="text-sm font-semibold text-white">Trash Talk</span>
        {messages.length > 0 && (
          <span className="bg-white/30 text-white text-xs rounded-full px-1.5 py-0.5 font-semibold leading-none">
            {messages.length}
          </span>
        )}
      </div>

      {/* Message list */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto min-h-0">
        <Messages>
          {messages.length === 0 && (
            <MessagesTitle>No messages yet. Say something!</MessagesTitle>
          )}
          {messages.map((msg) => {
            if (msg.isAlert) {
              const style = alertStyles[msg.alertType ?? 'leader']
              return (
                <div key={msg.messageId} className="mb-3">
                  <MessagesTitle>
                    <span className={`inline-block px-3 py-1.5 text-xs text-center rounded-xl border ${style}`}>
                      {msg.text}
                    </span>
                  </MessagesTitle>
                </div>
              )
            }
            const isOwn = msg.uid === uid
            return (
              <Message
                key={msg.messageId}
                type={isOwn ? 'sent' : 'received'}
                text={msg.text}
                name={!isOwn ? msg.displayName : undefined}
                footer={formatTime(msg)}
              />
            )
          })}
        </Messages>
      </div>

      {/* Input bar */}
      <div className="h-px bg-white/20 shrink-0" />
      <div className="flex items-end gap-2 px-3 py-2 shrink-0">
        <textarea
          rows={1}
          value={input}
          placeholder="Type a message..."
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
          }}
          className="flex-1 resize-none rounded-2xl border ios:border-white/20 ios:bg-white/10 px-3 py-1.5 text-sm text-white placeholder:text-white/40 focus:outline-none leading-5 max-h-24 overflow-y-auto"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!input.trim() || sending}
          className="bg-primary disabled:opacity-40 text-white rounded-lg w-8 h-8 flex items-center justify-center transition-opacity shrink-0 mb-0.5"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  )
}
