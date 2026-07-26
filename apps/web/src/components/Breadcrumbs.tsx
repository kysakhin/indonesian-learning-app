import { useEffect } from 'react';
import { useBreadcrumbs, type Crumb } from '../context/BreadcrumbContext';

export type { Crumb };

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const { setCrumbs } = useBreadcrumbs();

  useEffect(() => {
    setCrumbs(crumbs);
    return () => {
      setCrumbs([]);
    };
  }, [JSON.stringify(crumbs), setCrumbs]);

  return null;
}
