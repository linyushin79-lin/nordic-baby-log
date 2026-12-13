import React, { useState } from 'react';
import { ArrowLeft, Check, Pencil, Plus, RotateCcw, Tag, Trash2, X } from 'lucide-react';
import { QUICK_TAG_CATEGORIES } from '../data/quickTagsDefaults';
import { QuickTagCategory } from '../types/baby';

interface CustomQuickTagsViewProps {
  initialCategory: QuickTagCategory;
  quickTags: Record<QuickTagCategory, string[]>;
  onUpdateCategoryTags: (category: QuickTagCategory, tags: string[]) => void;
  onResetCategoryTags: (category: QuickTagCategory) => void;
  onBack: () => void;
  onClose: () => void;
}

export const CustomQuickTagsView: React.FC<CustomQuickTagsViewProps> = ({
  initialCategory,
  quickTags,
  onUpdateCategoryTags,
  onResetCategoryTags,
  onBack,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<QuickTagCategory>(initialCategory);
  const [newTagInput, setNewTagInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const currentTags = quickTags[selectedCategory] || [];
  const currentMeta =
    QUICK_TAG_CATEGORIES.find((c) => c.key === selectedCategory) || QUICK_TAG_CATEGORIES[0];

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTagInput.trim();
    if (!clean) return;
    if (currentTags.includes(clean)) {
      setNewTagInput('');
      return;
    }
    onUpdateCategoryTags(selectedCategory, [...currentTags, clean]);
    setNewTagInput('');
  };

  const handleStartEdit = (index: number, value: string) => {
    setEditingIndex(index);
    setEditingDraft(value);
  };

  const handleConfirmEdit = () => {
    if (editingIndex === null) return;
    const clean = editingDraft.trim();
    if (!clean) {
      setEditingIndex(null);
      return;
    }
    const next = currentTags.map((t, idx) => (idx === editingIndex ? clean : t));
    onUpdateCategoryTags(selectedCategory, next);
    setEditingIndex(null);
    setEditingDraft('');
  };

  const handleDeleteTag = (index: number) => {
    const next = currentTags.filter((_, idx) => idx !== index);
    onUpdateCategoryTags(selectedCategory, next);
    if (editingIndex === index) {
      setEditingIndex(null);
    }
  };

  return (
    <>
      {/* Header with Back to Record Button */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-theme-border shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] px-2.5 rounded-xl bg-theme-card border border-theme-border text-xs font-semibold text-theme-text flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>返回紀錄</span>
        </button>

        <div className="flex items-center gap-1.5 text-sm font-bold text-theme-text truncate">
          <Tag className="w-4 h-4 text-theme-accent shrink-0" />
          <span className="truncate">自訂快捷選項管理</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="關閉面板"
          className="w-9 h-9 rounded-full flex items-center justify-center text-theme-muted shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Manager Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* Category Switcher */}
        <div className="rounded-2xl bg-theme-card border border-theme-border p-3.5 space-y-2">
          <label className="block text-xs font-bold text-theme-text">
            快捷按鈕類別
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value as QuickTagCategory);
              setEditingIndex(null);
              setNewTagInput('');
            }}
            className="w-full min-h-[44px] px-3 rounded-xl bg-theme-bg border border-theme-border text-sm font-semibold text-theme-text"
          >
            {QUICK_TAG_CATEGORIES.map((cat) => (
              <option key={cat.key} value={cat.key}>
                {cat.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-theme-muted">
            {currentMeta.hint} · 共 {currentTags.length} 個快捷字，修改會同步儲存。
          </p>
        </div>

        {/* Add New Tag Input */}
        <form onSubmit={handleAddTag} className="flex items-center gap-2">
          <input
            type="text"
            value={newTagInput}
            onChange={(e) => setNewTagInput(e.target.value)}
            placeholder="輸入習慣用的新快捷文字..."
            className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-theme-card border border-theme-border text-sm text-theme-text placeholder:text-[#9AA7A0] focus:outline-none focus:ring-2 focus:ring-theme-accent"
          />
          <button
            type="submit"
            disabled={!newTagInput.trim()}
            className="min-h-[46px] px-4 rounded-xl bg-theme-accent text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap active:scale-95 transition-transform disabled:opacity-45"
          >
            <Plus className="w-4 h-4" />
            <span>新增</span>
          </button>
        </form>

        {/* Editable List of Current Tags */}
        <div className="rounded-2xl bg-theme-card border border-theme-border divide-y divide-theme-border overflow-hidden">
          {currentTags.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-theme-muted">
              此類別目前沒有快捷標籤，請於上方輸入新增或恢復預設選項。
            </div>
          ) : (
            currentTags.map((tag, idx) => {
              const isEditing = editingIndex === idx;
              return (
                <div
                  key={`${selectedCategory}-${idx}-${tag}`}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 min-h-[52px]"
                >
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingDraft}
                        onChange={(e) => setEditingDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmEdit();
                          } else if (e.key === 'Escape') {
                            setEditingIndex(null);
                          }
                        }}
                        autoFocus
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-theme-bg border border-[#6B9080] text-sm text-theme-text"
                      />
                      <button
                        type="button"
                        onClick={handleConfirmEdit}
                        aria-label="儲存修改"
                        className="min-h-[38px] px-3 rounded-lg bg-[#6B9080] text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>儲存</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingIndex(null)}
                        aria-label="取消修改"
                        className="min-h-[38px] px-2.5 rounded-lg bg-theme-bg text-xs text-theme-muted"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm font-medium text-theme-text truncate">
                        {tag}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(idx, tag)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-theme-bg border border-theme-border text-xs font-medium text-theme-text flex items-center gap-1 whitespace-nowrap"
                        >
                          <Pencil className="w-3 h-3 text-[#6B9080]" />
                          <span>修改</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(idx)}
                          aria-label={`刪除 ${tag}`}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#D68C7C]/12 text-xs font-medium text-[#B85745] dark:text-[#F0A595] flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>刪除</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Reset Category Defaults */}
        <div className="pt-1 pb-safe">
          <button
            type="button"
            onClick={() => {
              onResetCategoryTags(selectedCategory);
              setEditingIndex(null);
            }}
            className="w-full min-h-[46px] rounded-2xl bg-theme-card border border-theme-border text-xs font-semibold text-theme-muted flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢復此類別預設選項</span>
          </button>
        </div>
      </div>
    </>
  );
};
