import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, Link2, Download } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Modal, NeonButton, StatusBadge } from '../ui/GlassUI.jsx';
import { downloadSowContractPDF } from '../../utils/pdfGenerators.js';

export function VendorMessageDrawer({ open, task, onClose, onTaskUpdated }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    setMessages(task?.messages || []);
  }, [task]);

  useEffect(() => {
    if (!open || !task?._id || !socket) return;
    socket.emit('join:vendorTask', task._id);

    const onMessage = (payload) => {
      if (payload?.taskId === task._id && payload.message) {
        setMessages((prev) => {
          if (prev.some((m) => m._id && m._id === payload.message._id)) return prev;
          return [...prev, payload.message];
        });
      }
    };

    const onUpdated = (updatedTask) => {
      if (updatedTask?._id === task._id && onTaskUpdated) {
        onTaskUpdated(updatedTask);
      }
    };

    socket.on('vendor:message', onMessage);
    socket.on('vendor:updated', onUpdated);
    return () => {
      socket.emit('leave:vendorTask', task._id);
      socket.off('vendor:message', onMessage);
      socket.off('vendor:updated', onUpdated);
    };
  }, [open, task?._id, socket, onTaskUpdated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (!open || !task) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await apiRequest(`/vendors/tasks/${task._id}/messages`, {
        method: 'POST',
        body: { text: text.trim(), attachmentUrl: attachmentUrl.trim() }
      });
      if (res.message) {
        setMessages((prev) => (prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message]));
      }
      setText('');
      setAttachmentUrl('');
      if (onTaskUpdated && res.task) onTaskUpdated(res.task);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Organizer ↔ Vendor Communication Channel"
      subtitle={`${task.boothCode || 'CONTRACT'} • ${task.deliverableTitle}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="text-[#71717A]">Event:</span>{' '}
            <strong className="text-[#18181B]">{task.event?.title || 'Event'}</strong>
            <span className="mx-2 text-[#D4D4D8]">|</span>
            <span className="text-[#71717A]">Counterparty:</span>{' '}
            <strong className="text-[#065F46]">
              {user?.role === 'organizer'
                ? task.companyName || task.vendor?.name || 'Open RFP'
                : task.organizer?.organization || task.organizer?.name || 'Event Organizer'}
            </strong>
          </div>
          {task.sowClauses?.length > 0 && (
            <NeonButton size="sm" variant="glass" onClick={() => downloadSowContractPDF(task)}>
              <Download className="w-3.5 h-3.5" /> SOW PDF
            </NeonButton>
          )}
        </div>

        <div className="h-72 overflow-y-auto p-4 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#71717A] space-y-1.5">
              <MessageSquare className="w-6 h-6 text-[#065F46]" />
              <p>No messages yet. Start the coordination thread for deliverables, setup timings, or pricing.</p>
            </div>
          ) : (
            messages.map((m, idx) => {
              const isMine = String(m.sender) === String(user?._id);
              return (
                <div
                  key={m._id || idx}
                  className={`p-3 rounded-xl border text-xs space-y-1 max-w-[88%] ${
                    isMine
                      ? 'ml-auto bg-[#ECFDF5] border-[#A7F3D0]'
                      : 'mr-auto bg-white border-[#E4E4E7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-[#18181B]">{m.senderName}</span>
                    <StatusBadge color={m.senderRole === 'organizer' ? 'emerald' : 'amber'}>
                      {m.senderRole?.toUpperCase()}
                    </StatusBadge>
                  </div>
                  <p className="text-[#18181B] leading-relaxed">{m.text}</p>
                  {m.attachmentUrl && (
                    <a
                      href={m.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#065F46] hover:underline pt-1"
                    >
                      <Link2 className="w-3 h-3" /> {m.attachmentUrl}
                    </a>
                  )}
                  <p className="text-[10px] font-mono text-[#71717A]">
                    {m.createdAt ? new Date(m.createdAt).toLocaleString('en-IN') : 'Just now'}
                  </p>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="space-y-2.5">
          <textarea
            required
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write message to organizer/vendor (deliverable specs, stage load-in time, quote terms)..."
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Link2 className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-3" />
              <input
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="Optional CAD / quote / deliverable proof URL (https://...)"
                className="glass-input w-full rounded-xl pl-8 pr-3 py-2 text-xs font-mono"
              />
            </div>
            <NeonButton type="submit" variant="emerald" size="md" disabled={sending}>
              <Send className="w-3.5 h-3.5" /> {sending ? 'Sending...' : 'Send Message'}
            </NeonButton>
          </div>
        </form>
      </div>
    </Modal>
  );
}
