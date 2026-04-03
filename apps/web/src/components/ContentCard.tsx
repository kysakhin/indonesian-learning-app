import { Pencil, Trash2 } from 'lucide-react';

interface ContentCardProps {
  title: string;
  subtitle?: string;
  orderNumber: number;
  badge?: { label: string; color: string };
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function ContentCard({
  title,
  subtitle,
  orderNumber,
  badge,
  onClick,
  onEdit,
  onDelete,
}: ContentCardProps) {
  return (
    <div
      onClick={onClick}
      className={`group relative flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:shadow-md ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-600">
        {orderNumber}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex-col items-start justify-center gap-2">
          <h3 className="truncate font-semibold text-gray-800">{title}</h3>
          {badge && (
            <span
              className="rounded-full px-1.5 py-0.5 text-xs font-medium"
              style={{ backgroundColor: badge.color + '20', color: badge.color }}
            >
              {badge.label}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-0.5 truncate text-sm text-gray-500">{subtitle}</p>}
      </div>
      {/* Collapse the action button area when not hovered so the title can use full width.
          This avoids a "fixed truncation spot" on narrow/mobile layouts. */}
      <div className="flex min-w-0 shrink-0 gap-0.5 overflow-hidden opacity-0 transition-[max-width,opacity] duration-200 max-w-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-hover:max-w-[84px]">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
