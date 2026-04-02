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
      className={`group relative flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-blue-600">
        {orderNumber}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex-col items-center justify-center gap-2">
          <h3 className="truncate font-semibold text-gray-800">{title}</h3>
          {badge && (
            <span
              className="rounded-full px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: badge.color + '20', color: badge.color }}
            >
              {badge.label}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-0.5 truncate text-sm text-gray-500">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
