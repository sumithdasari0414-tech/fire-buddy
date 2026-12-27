import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Bot, User, Shield } from 'lucide-react';

type Message = { role: 'assistant' | 'user'; content: string };

const initialMessages: Message[] = [
  {
    role: 'assistant',
    content: `LOCAL SAFETY GUIDE — NOT CONNECTED

This is a local demonstration with general safety information. It is not an AI service, does not know your building layout or location, and does not contact emergency services or responders.

If you are in immediate danger, move to a safer place if you can and contact your local emergency service directly. Do not rely on this demo for emergency response.`,
  },
];

const responses: Record<string, string> = {
  exit: `I cannot see your building's floor plan or identify its exits.

If you need to leave:
• Follow the building's posted exit signs and instructions from emergency personnel.
• Do not use elevators during a fire.
• Do not enter a smoke-filled or otherwise unsafe route.
• Once outside, move away from the building and do not re-enter.
• Contact local emergency services from a safe place.

This guide cannot identify a specific exit for you.`,
  fire: `If there is a real fire:
• Leave the area promptly using a safe, clearly marked route.
• Do not attempt to fight the fire.
• Warn others only if you can do so without delaying your own safety.
• Once at a safe location, contact local emergency services.
• Do not re-enter the building.

This demo does not detect fires or notify responders.`,
  injury: `If someone is injured:
• First make sure the area is safe to approach.
• Get help from a trusted adult or nearby responsible person.
• Contact local emergency services for urgent or serious injuries.
• Follow instructions from qualified emergency or medical personnel.

This guide cannot assess an injury or replace professional care.`,
  calm: `Focus on the next safe step:
• Move away from immediate danger if you can.
• Contact someone nearby who can help.
• Call local emergency services if urgent help is needed.
• Follow instructions from emergency personnel.

This chat is a local demo. It cannot see your situation or contact help for you.`,
  default: `I can share general safety reminders, but I cannot assess a live emergency.

If you may be in danger, move to a safer place if possible and contact your local emergency service directly. Follow instructions from qualified emergency personnel.

I cannot provide building-specific exits, detect a fire, assess injuries, or send an SOS alert.`,
};

function getResponse(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('exit') || lower.includes('escape') || lower.includes('evacuate') || lower.includes('way out')) return responses.exit;
  if (lower.includes('injury') || lower.includes('injured') || lower.includes('burn') || lower.includes('first aid')) return responses.injury;
  if (lower.includes('fire') || lower.includes('smoke') || lower.includes('extinguish') || lower.includes('suppress')) return responses.fire;
  if (lower.includes('calm') || lower.includes('scared') || lower.includes('panic') || lower.includes('help') || lower.includes('afraid') || lower.includes('stress')) return responses.calm;
  return responses.default;
}

export function EmergencyChat() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const responseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      if (responseTimerRef.current !== null) window.clearTimeout(responseTimerRef.current);
    };
  }, []);

  const send = () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;

    const userMsg: Message = { role: 'user', content: trimmed };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    responseTimerRef.current = window.setTimeout(() => {
      setMessages(prev => [...prev, { role: 'assistant', content: getResponse(userMsg.content) }]);
      setIsTyping(false);
      responseTimerRef.current = null;
    }, 500);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-4 border-b border-border">
        <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
          <Shield className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-tight">LOCAL EMERGENCY GUIDANCE</h2>
          <p className="text-[10px] text-warning font-mono flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-warning" /> LOCAL DEMO • NOT CONNECTED
          </p>
        </div>
      </div>

      <div className="px-4 py-2 text-[11px] text-muted-foreground border-b border-border" role="note">
        Not an AI service. No live detection, location tracking, SOS delivery, or responder contact.
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite" aria-relevant="additions">
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'assistant' && (
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
              <div className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm'
                  : 'bg-secondary text-secondary-foreground rounded-bl-sm'
              }`}>
                {msg.content}
              </div>
              {msg.role === 'user' && (
                <div className="flex-shrink-0 w-7 h-7 rounded-full bg-info/20 flex items-center justify-center mt-0.5">
                  <User className="w-3.5 h-3.5 text-info" />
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
            <div className="bg-secondary rounded-xl px-4 py-3 rounded-bl-sm" aria-label="Preparing local guidance">
              <div className="flex gap-1">
                {[0, 1, 2].map(i => (
                  <motion.span
                    key={i}
                    className="w-2 h-2 rounded-full bg-muted-foreground"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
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
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            placeholder="Ask for general safety guidance..."
            aria-label="Ask for general safety guidance"
            className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={send}
            disabled={!input.trim() || isTyping}
            aria-label="Send message"
            className="px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-30 transition-opacity"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-2 mt-2 overflow-x-auto">
          {['How do I leave safely?', 'Someone is injured', 'There is a fire', 'I feel overwhelmed'].map(q => (
            <button
              key={q}
              onClick={() => setInput(q)}
              className="px-2.5 py-1 text-[10px] bg-secondary border border-border rounded-full text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
