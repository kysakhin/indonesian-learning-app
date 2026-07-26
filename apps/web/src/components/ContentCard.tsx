import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  return (
    <div
      onClick={onClick}
      className={`group relative flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:shadow-md ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-600">
          {orderNumber}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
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
      </div>

      <div className="flex flex-col shrink-0 items-end gap-1 opacity-0 transition-opacity duration-200 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded px-2 py-0.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition"
          >
            {t('common.edit')}
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded px-2 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
          >
            {t('common.delete')}
          </button>
        )}
      </div>
    </div>
  );
}
