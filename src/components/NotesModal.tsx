import React, { useState } from "react";
import { Send, Trash2, X } from "lucide-react";
import type { TranslationPack } from "../i18n";
import type { NoteItem } from "../types";

interface NotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: TranslationPack;
  notes: NoteItem[];
  onAddNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onSendToChat: (text: string) => void;
}

export const NotesModal: React.FC<NotesModalProps> = ({
  isOpen,
  onClose,
  t,
  notes,
  onAddNote,
  onDeleteNote,
  onSendToChat,
}) => {
  const [draft, setDraft] = useState("");

  if (!isOpen) return null;

  const n = t.notesLabels;

  const handleSave = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAddNote(clean);
    setDraft("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[460px] max-h-[88dvh] flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold">{t.notes}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 custom-scroll">
          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={n.placeholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none resize-none"
          />
          <button
            type="button"
            onClick={handleSave}
            className="w-full h-10 rounded-xl bg-[var(--text-primary)] text-[var(--bg-app)] text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            {n.save}
          </button>

          {notes.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
              {n.empty}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {notes.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="text-sm whitespace-pre-wrap break-words">{item.text}</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSendToChat(item.text);
                      }}
                      className="h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 text-xs font-medium"
                    >
                      <Send className="w-3 h-3" />
                      <span>{n.sendToChat}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(item.id)}
                      className="h-8 px-3 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] inline-flex items-center gap-1.5 text-xs font-medium"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t.deleteBtn}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
