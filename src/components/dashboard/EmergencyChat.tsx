import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Bot, User, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { invokeFirebaseFunction } from '@/integrations/firebase/edgeFunctions';

type Message = { role: 'assistant' | 'user'; content: string };
type AssistantResponse = { reply?: string; error?: string };

const initialMessages: Message[] = [{
  role: 'assistant',
  content: 'I can share general safety guidance. I do not know your building exits or whether emergency services have been contacted. If you are in immediate danger, move to safety and contact your local emergency number now. Do not wait for this chat.',
}];

const unavailableMessage = 'The assistant is unavailable. If you can leave safely, follow the posted exit route and avoid lifts during a fire. Call your local emergency number from a safe place. In India, call 112. Do not wait for this chat.';

export function EmergencyChat() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const send = async () => {
    const content = input.trim();
    if (!content || isTyping) return;

    const userMessage: Message = { role: 'user', content };
    const conversation = [...messages.slice(-7), userMessage];
    setMessages(conversation);
    setInput('');
    setIsTyping(true);

    try {
      const { data, error } = await invokeFirebaseFunction<AssistantResponse>('firewatch-ai-assistant', {
        body: { messages: conversation },
      });
      if (error || !data?.reply?.trim()) throw error ?? new Error('Empty assistant response');
      setMessages((current) => [...current, { role: 'assistant', content: data.reply!.trim() }]);
    } catch {
      setMessages((current) => [...current, { role: 'assistant', content: unavailableMessage }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-4 border-b border-border">
        <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
          <Shield className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-tight">AI EMERGENCY ASSISTANT</h2>
          <p className="text-[10px] text-muted-foreground font-mono">GENERAL GUIDANCE · NO LIVE DISPATCH</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-4 py-2 text-xs text-muted-foreground">
        <span>General information only. Avoid sharing personal emergency details.</span>
        <Link to="/public" className="text-primary underline">Open public safety guide</Link>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence>
          {messages.map((message, index) => (
            <motion.div
              key={`${index}-${message.role}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-2.5 ${message.role === 'user' ? 'justify-end' : ''}`}
            >
              {message.role === 'assistant' && (
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
              <div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${message.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-secondary rounded-bl-sm'}`}>
                {message.content}
              </div>
              {message.role === 'user' && (
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-secondary flex items-center justify-center mt-0.5">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2.5">
            <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center">
              <Bot className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="bg-secondary rounded-xl px-4 py-3 rounded-bl-sm" role="status" aria-label="Assistant is responding">
              <div className="flex gap-1">
                {[0, 1, 2].map((item) => (
                  <motion.span
                    key={item}
                    className="w-2 h-2 rounded-full bg-muted-foreground"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1, repeat: Infinity, delay: item * 0.2 }}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-4 border-t border-border">
        <div className="flex gap-2">
          <input
            aria-label="Ask for general safety guidance"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && !event.shiftKey && (event.preventDefault(), void send())}
            placeholder="Ask for general safety guidance..."
            disabled={isTyping}
            maxLength={1200}
            className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          <button
            onClick={() => void send()}
            disabled={!input.trim() || isTyping}
            aria-label="Send message"
            className="px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-30 transition-opacity"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{input.length}/1200 characters</span>
          <button disabled={isTyping || messages.length === 1} onClick={() => { setMessages(initialMessages); setInput(''); }}
            className="underline disabled:opacity-50">Clear conversation</button>
        </div>
        <div className="flex gap-2 mt-2 overflow-x-auto">
          {['First aid for burns', 'How to stay calm', 'What should I do if I see smoke?'].map((question) => (
            <button
              key={question}
              onClick={() => setInput(question)}
              disabled={isTyping}
              className="px-2.5 py-1 text-[10px] bg-secondary border border-border rounded-full text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}



