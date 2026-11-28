import React, { useRef, useState } from "react";
import { LogOut, Pencil, Plus, X } from "lucide-react";
import type { TranslationPack } from "../i18n";
import type { UserAccount } from "../types";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: TranslationPack;
  account: UserAccount | null;
  savedAccounts: UserAccount[];
  onSelectAccount: (acc: UserAccount) => void;
  onSignOut: () => void;
  onToast: (msg: string) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  t,
  account,
  savedAccounts,
  onSelectAccount,
  onSignOut,
  onToast,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [showBackupInput, setShowBackupInput] = useState(false);
  const [backupEmail, setBackupEmail] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const a = t.accountLabels;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !account) return;
    const reader = new FileReader();
    reader.onload = () => {
      onSelectAccount({ ...account, photoUrl: String(reader.result || "") });
    };
    reader.readAsDataURL(f);
    e.target.value = "";
  };

  const handleSaveProfile = () => {
    const name = nameInput.trim();
    const email = emailInput.trim();
    if (!name && !email) {
      onToast(a.enterNameOrEmail);
      return;
    }
    onSelectAccount({
      name: name || email.split("@")[0],
      email,
      photoUrl: "",
    });
    setNameInput("");
    setEmailInput("");
    setShowAddForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setShowAddForm(false);
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[430px] rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold">{a.title}</h2>
          <button
            type="button"
            onClick={() => {
              setShowAddForm(false);
              onClose();
            }}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {account && !showAddForm ? (
            <>
              <div className="rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
                <div className="p-4 flex items-center gap-3.5">
                  <div className="relative w-12 h-12 shrink-0">
                    <div className="w-12 h-12 rounded-full bg-amber-800 text-white font-semibold text-lg flex items-center justify-center overflow-hidden">
                      {account.photoUrl ? (
                        <img
                          src={account.photoUrl}
                          alt={account.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (account.name || account.email || "A").charAt(0).toUpperCase()
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      title={a.editPhoto}
                      className="absolute -right-0.5 -bottom-0.5 w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{account.name}</div>
                    {account.email && (
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {account.email}
                      </div>
                    )}
                  </div>
                </div>

                {savedAccounts
                  .filter((other) => other.email !== account.email)
                  .map((other, idx) => (
                    <button
                      key={`${other.email}-${idx}`}
                      type="button"
                      onClick={() => onSelectAccount(other)}
                      className="w-full px-4 py-3 border-t border-[var(--border-subtle)] flex items-center gap-3 text-sm hover:bg-[var(--bg-hover)] text-left"
                    >
                      <span className="w-7 h-7 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-xs font-semibold">
                        {(other.name || other.email || "U").charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate">{other.name || other.email}</span>
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="w-full px-4 py-3 border-t border-[var(--border-subtle)] flex items-center gap-3 text-sm font-medium hover:bg-[var(--bg-hover)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{a.addAccount}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full px-4 py-3 border-t border-[var(--border-subtle)] flex items-center gap-3 text-sm font-medium hover:bg-[var(--bg-hover)]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{a.logout}</span>
                </button>
              </div>

              {!account.backupEmail && (
                <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5">
                  <div className="text-sm font-semibold">{a.backupTitle}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{a.backupDesc}</div>
                  {showBackupInput ? (
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={backupEmail}
                        onChange={(e) => setBackupEmail(e.target.value)}
                        placeholder="backup@gmail.com"
                        className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (backupEmail.trim()) {
                            onSelectAccount({ ...account, backupEmail: backupEmail.trim() });
                            setShowBackupInput(false);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-[var(--text-primary)] text-[var(--bg-app)] text-xs font-semibold"
                      >
                        {a.saveBackup}
                      </button>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowBackupInput(true)}
                        className="px-4 py-2 rounded-full bg-[var(--accent)] text-[#062e6f] text-xs font-semibold"
                      >
                        {a.backupBtn}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {a.nameLabel}
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Abdulaziz Khabibullaev"
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  {a.emailLabel}
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="w-full h-11 rounded-xl bg-[var(--text-primary)] text-[var(--bg-app)] text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                {a.signInBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
