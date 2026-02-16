import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav className="flex items-center gap-1 text-sm text-gray-500">
      {crumbs.map((crumb, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
          {crumb.to ? (
            <Link to={crumb.to} className="hover:text-blue-600 transition">
              {crumb.label}
            </Link>
          ) : (
            <span className="font-medium text-gray-800">{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
