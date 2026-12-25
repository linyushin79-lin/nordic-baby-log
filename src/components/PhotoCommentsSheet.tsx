import React, { useEffect, useRef, useState } from 'react';
import { Check, Pencil, Send, Trash2, X } from 'lucide-react';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';
import { MemberRole, PhotoComment } from '../types/baby';
import { handleDriveImageError } from '../utils/imageCompress';
import { PhotoEntry } from '../utils/photoEntries';

interface PhotoCommentsSheetProps {
  open: boolean;
  entry: PhotoEntry | null;
  babyName: string;
  currentRole: MemberRole;
  currentMemberId: string;
  currentCaregiver: string;
  onClose: () => void;
  onAddComment: (logId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  onEditComment: (
    logId: string,
    commentId: string,
    text: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteComment: (
    logId: string,
    commentId: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

function formatCommentTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

export const PhotoCommentsSheet: React.FC<PhotoCommentsSheetProps> = ({
  open,
  entry,
  babyName,
  currentRole,
  currentMemberId,
  currentCaregiver,
  onClose,
  onAddComment,
  onEditComment,
  onDeleteComment,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEditId, setSavingEditId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const swipe = useSwipeToDismiss({
    open: open && Boolean(entry),
    onClose,
  });

  useEffect(() => {
    if (!open) {
      setDraft('');
      setErrorMsg(null);
      setEditingId(null);
      setEditDraft('');
      setConfirmDeleteId(null);
    }
  }, [open, entry?.id]);

  if (!open || !entry) return null;

  const comments = entry.comments || [];

  const canManageComment = (c: PhotoComment): boolean => {
    if (currentRole === 'admin') return true;
    if (currentMemberId && c.authorId && c.authorId === currentMemberId) return true;
    if ((!c.authorId || c.authorId === 'local') && c.author.trim() === currentCaregiver.trim()) {
      return true;
    }
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await onAddComment(entry.id, clean);
    setSubmitting(false);
    if (res.ok) {
      setDraft('');
      window.setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 40);
    } else {
      setErrorMsg(res.error || '留言送出失敗，請稍後再試');
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const clean = editDraft.trim();
    if (!clean || savingEditId) return;
    setSavingEditId(commentId);
    setErrorMsg(null);
    const res = await onEditComment(entry.id, commentId, clean);
    setSavingEditId(null);
    if (res.ok) {
      setEditingId(null);
      setEditDraft('');
    } else {
      setErrorMsg(res.error || '更新留言失敗');
    }
  };

  const handleConfirmDelete = async (commentId: string) => {
    if (deletingId) return;
    setDeletingId(commentId);
    setErrorMsg(null);
    const res = await onDeleteComment(entry.id, commentId);
    setDeletingId(null);
    if (res.ok) {
      setConfirmDeleteId(null);
    } else {
      setErrorMsg(res.error || '刪除留言失敗');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="照片留言板"
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      style={swipe.backdropStyle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[82vh] rounded-t-3xl bg-theme-card border-t border-theme-border shadow-2xl flex flex-col overflow-hidden"
        style={swipe.sheetStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Swipe Drag Handle + Sheet Header */}
        <div
          className="px-4 pt-2.5 pb-3 border-b border-theme-border shrink-0 touch-none"
          {...swipe.headerTouchHandlers}
        >
          <div className="w-10 h-1.5 rounded-full bg-theme-border mx-auto mb-2.5" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={entry.src}
                alt={entry.captionOrTitle}
                referrerPolicy="no-referrer"
                onError={handleDriveImageError}
                className="w-10 h-10 rounded-xl object-cover border border-theme-border shrink-0 bg-theme-bg"
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-theme-text truncate">
                  💬 照片留言（{comments.length}）
                </h2>
                <p className="text-[11px] text-theme-muted truncate font-num">
                  {entry.shortDate} {entry.timeHM} · {entry.customNote || entry.summary}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="關閉留言面板"
              className="w-9 h-9 rounded-full bg-theme-bg border border-theme-border text-theme-muted hover:text-theme-text flex items-center justify-center shrink-0 active:scale-95 transition-transform"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Comments List */}
        <div
          ref={swipe.scrollContainerRef}
          {...swipe.contentTouchHandlers}
          className="flex-1 overflow-y-auto px-4 py-3.5 space-y-2.5 min-h-[160px]"
        >
          {errorMsg && (
            <div className="rounded-xl bg-[#D68C7C]/15 border border-[#D68C7C]/35 px-3 py-2 text-xs text-[#A94C3A] dark:text-[#F0ABA0]">
              {errorMsg}
            </div>
          )}

          {comments.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <div className="text-2xl" aria-hidden="true">
                💬
              </div>
              <p className="text-xs font-semibold text-theme-text">
                還沒有人留言給{babyName}喔
              </p>
              <p className="text-[11px] text-theme-muted">
                爸媽、阿公阿嬤與所有親友都能在這裡留下暖心話語！
              </p>
            </div>
          ) : (
            comments.map((c) => {
              const manageable = canManageComment(c);
              const isEditingThis = editingId === c.id;
              const isConfirmingDelete = confirmDeleteId === c.id;

              return (
                <div
                  key={c.id}
                  className="rounded-2xl bg-theme-bg border border-theme-border px-3.5 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full bg-theme-accent/14 text-theme-accent-strong text-[11px] font-bold truncate">
                        {c.author}
                      </span>
                      <span className="text-[10.5px] font-num text-theme-muted whitespace-nowrap">
                        {formatCommentTime(c.createdAt)}
                      </span>
                      {c.updatedAt && (
                        <span className="text-[10px] text-theme-muted whitespace-nowrap">
                          (已編輯)
                        </span>
                      )}
                    </div>

                    {manageable && !isEditingThis && !isConfirmingDelete && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(c.id);
                            setEditDraft(c.text);
                            setConfirmDeleteId(null);
                          }}
                          aria-label="編輯留言"
                          className="w-7 h-7 rounded-lg text-theme-muted hover:text-theme-accent-strong hover:bg-theme-hover flex items-center justify-center transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          aria-label="刪除留言"
                          className="w-7 h-7 rounded-lg text-theme-muted hover:text-[#C45344] dark:hover:text-[#F09A8E] hover:bg-theme-hover flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditingThis ? (
                    <div className="space-y-2 pt-0.5">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        maxLength={300}
                        className="w-full min-h-[38px] px-3 rounded-xl bg-theme-card border border-theme-accent text-xs text-theme-text focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft('');
                          }}
                          className="min-h-[32px] px-3 rounded-lg bg-theme-card border border-theme-border text-[11px] font-semibold text-theme-muted"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          disabled={!editDraft.trim() || savingEditId === c.id}
                          onClick={() => void handleSaveEdit(c.id)}
                          className="min-h-[32px] px-3 rounded-lg bg-theme-accent text-white text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          <span>{savingEditId === c.id ? '儲存中...' : '儲存'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[13px] text-theme-text leading-relaxed whitespace-pre-wrap break-words">
                      {c.text}
                    </p>
                  )}

                  {isConfirmingDelete && (
                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-theme-border/60">
                      <span className="text-[11px] font-medium text-[#B85745] dark:text-[#F0A595]">
                        確定要刪除這則留言嗎？
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-theme-card border border-theme-border text-[11px] text-theme-muted"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === c.id}
                          onClick={() => void handleConfirmDelete(c.id)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#D68C7C] text-white text-[11px] font-bold disabled:opacity-50"
                        >
                          {deletingId === c.id ? '刪除中...' : '確認刪除'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={listEndRef} />
        </div>

        {/* Sticky Bottom Comment Composer (Accessible to ALL Roles including Viewer) */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 pb-safe border-t border-theme-border bg-theme-card shrink-0 space-y-1.5"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={300}
              placeholder={`以「${currentCaregiver}」身分留言給${babyName}...`}
              aria-label="輸入照片留言"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-theme-bg border border-theme-border focus:border-theme-accent text-xs text-theme-text placeholder:text-theme-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || submitting}
              aria-label="送出留言"
              className="min-h-[44px] px-4 rounded-xl bg-theme-accent text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? '送出中' : '送出'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
