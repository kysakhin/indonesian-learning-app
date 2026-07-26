import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from './FormField';

export interface ReorderItem {
  id: number;
  title: string;
  subtitle?: string;
  badge?: { label: string; color: string };
}

interface ReorderListProps {
  items: ReorderItem[];
  onSave: (ordered: { id: number; order_number: number }[]) => Promise<void>;
  onCancel: () => void;
}

export function ReorderList({ items: initialItems, onSave, onCancel }: ReorderListProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState(initialItems);
  const [saving, setSaving] = useState(false);

  const move = (index: number, direction: 'up' | 'down') => {
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= items.length) return;
    const next = [...items];
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
    setItems(next);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(items.map((item, i) => ({ id: item.id, order_number: i + 1 })));
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = initialItems.some((item, i) => item.id !== items[i].id);

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
      <p className="mb-3 text-sm font-medium text-blue-700">
        {items.length > 1 ? t('components.reorderList.instructions') : t('components.reorderList.notEnough')}
      </p>

      <div className="space-y-2">
        {items.map((item, i) => (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-sm font-bold text-blue-600">
              {i + 1}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-col justify-center gap-2">
                <span className="truncate font-medium text-gray-800">{item.title}</span>
                {item.badge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-medium w-fit"
                    style={{ backgroundColor: item.badge.color + '20', color: item.badge.color }}
                  >
                    {item.badge.label}
                  </span>
                )}
              </div>
              {item.subtitle && (
                <p className="mt-0.5 truncate text-xs text-gray-500">{item.subtitle}</p>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-0.5">
              <button
                onClick={() => move(i, 'up')}
                disabled={i === 0}
                className="rounded p-1 text-gray-500 hover:bg-blue-100 hover:text-blue-600 disabled:opacity-25 disabled:cursor-not-allowed"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                onClick={() => move(i, 'down')}
                disabled={i === items.length - 1}
                className="rounded p-1 text-gray-500 hover:bg-blue-100 hover:text-blue-600 disabled:opacity-25 disabled:cursor-not-allowed"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" type="button" onClick={onCancel}>
          {t('components.reorderList.cancel')}
        </Button>
        <Button type="button" onClick={handleSave} disabled={saving || !hasChanges}>
          {saving ? t('components.reorderList.saving') : t('components.reorderList.saveOrder')}
        </Button>
      </div>
    </div>
  );
}
