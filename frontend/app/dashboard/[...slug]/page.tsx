import { notFound } from 'next/navigation';
import DashboardPageWrapper from '../page';

type PageProps = {
  params: {
    slug?: string[];
  };
};

export default function DashboardCatchAllPage({ params }: PageProps) {
  const slug = params?.slug ?? [];
  const first = slug[0];
  const allowed = new Set(['people', 'groups', 'profile']);

  // Must be exactly one segment
  if (slug.length !== 1) {
    notFound();
  }

  // Unknown slug -> 404 scoped to dashboard
  if (!allowed.has(first)) {
    notFound();
  }

  // Valid slugs reuse the same dashboard UI (state/URL handled in hooks)
  return <DashboardPageWrapper />;
}
