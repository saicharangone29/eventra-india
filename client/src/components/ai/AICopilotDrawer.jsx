import React, { useState, useEffect } from 'react';
import { Bot, Send, Sparkles, X, Cpu } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { NeonButton } from '../ui/GlassUI.jsx';

function buildRoleWelcome(role, name) {
  const first = name ? ` ${name.split(' ')[0]}` : '';
  if (role === 'super_admin') {
    return {
      text: `Hello${first}. This Admin Assistant is scoped to your Super Admin session. Ask about platform metrics, pending verifications, or event moderation.`,
      suggestions: ['Summarize active platform events', 'Partner verification steps', 'How event refunds are handled']
    };
  }
  if (role === 'organizer') {
    return {
      text: `Hello${first}. Your Organizer Assistant can help you design event blueprints, set up live stage polls, dispatch attendee lists, or review vendor bids.`,
      suggestions: ['Plan a 1-day conference blueprint', 'How do live stage polls work?', 'Compare vendor RFP quotes']
    };
  }
  if (role === 'vendor') {
    return {
      text: `Hello${first}. Your Vendor Assistant can help with open organizer RFPs, competitive proposals, milestone proof uploads, and contract payouts.`,
      suggestions: ['How do competitive RFP bids work?', 'Allowed file formats for proof uploads', 'Track contract payout status']
    };
  }
  return {
    text: `Hello${first}. Ask me to discover upcoming events, check pass prices, manage up to 4 seats per show, or view your QR passes.`,
    suggestions: ['Find live & upcoming shows', 'How do ticket refunds work?', 'Explore events in Bengaluru']
  };
}

export function AICopilotDrawer({ open, onClose }) {
  const { user } = useAuth();
  const role = user?.role || 'guest';
  const sessionKey = user?._id || 'guest';

  const [messages, setMessages] = useState(() => {
    const w = buildRoleWelcome(role, user?.name);
    return [{ role: 'assistant', text: w.text, suggestions: w.suggestions }];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [engineName, setEngineName] = useState('Gemini Live AI');

  useEffect(() => {
    const w = buildRoleWelcome(role, user?.name);
    setMessages([{ role: 'assistant', text: w.text, suggestions: w.suggestions }]);
    setInput('');
  }, [sessionKey, role, user?.name]);

  useEffect(() => {
    if (!open) return;
    apiRequest('/ai/status')
      .then((res) => {
        if (res?.provider) setEngineName(res.provider);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const historyPayload = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: 'user', text }]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const data = await apiRequest('/ai/copilot', {
        method: 'POST',
        body: { message: text, history: historyPayload }
      });
      if (data.engine) setEngineName(data.engine);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: data.reply, suggestions: data.suggestions || [] }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Unable to process request: ${err.message}`, suggestions: [] }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const scopeBadge =
    role === 'guest' ? 'GUEST SESSION' : `${role.replace('_', ' ').toUpperCase()} SESSION`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#141413]/35 dark:bg-black/60" onClick={onClose}>
      <div
        className="w-full sm:max-w-md p-2 sm:p-4 flex h-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-white border border-[#E4E4E7] shadow-xl w-full rounded-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E4E7] flex items-center justify-between bg-[#FAF9F6]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#065F46] flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#18181B] text-base flex items-center gap-1.5">
                Eventra Assistant <Sparkles className="w-3.5 h-3.5 text-[#065F46]" />
              </h3>
              <p className="text-[11px] text-[#71717A] flex items-center gap-1.5 font-mono">
                <Cpu className="w-3 h-3" /> {engineName} • {scopeBadge}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-white border border-[#E4E4E7] text-[#71717A] hover:text-[#18181B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[#065F46] text-white'
                    : 'bg-[#FAF9F6] border border-[#E4E4E7] text-[#18181B]'
                }`}
              >
                {m.text}
              </div>
              {m.suggestions?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {m.suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => sendMessage(s)}
                      className="text-xs px-3 py-1.5 rounded-full bg-white hover:bg-[#ECFDF5] border border-[#E4E4E7] hover:border-[#065F46] text-[#18181B] transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-[#71717A] px-2 font-mono">Thinking...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-[#E4E4E7] flex gap-2 bg-[#FAF9F6]"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Eventra Assistant..."
            className="glass-input min-w-0 flex-1 rounded-xl px-4 py-2.5 text-sm"
          />
          <NeonButton type="submit" variant="cyan" size="md" disabled={loading}>
            <Send className="w-4 h-4" />
          </NeonButton>
        </form>
        </div>
      </div>
    </div>
  );
}
