import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import FilterBar from '../components/FilterBar';
import IncidentTable from '../components/IncidentTable';
import Pagination from '../components/Pagination';
import { EmptyState, ErrorBanner, Loading } from '../components/Feedback';
import { PAGE_SIZE } from '../lib/constants';

const FILTER_KEYS = ['q', 'status', 'severity', 'service', 'assignee', 'sort'];

// Filters live in the URL, so a filtered view can be bookmarked, shared and navigated back to.
export default function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.toString();

  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? '']));
  filters.sort ||= 'newest';

  const load = useCallback(
    (signal) =>
      api.listIncidents(
        { ...Object.fromEntries(new URLSearchParams(query)), limit: PAGE_SIZE },
        signal,
      ),
    [query],
  );
  const { data, error, loading, reload } = useAsync(load);

  function updateParams(changes) {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      // Any filter change starts again from the first page.
      if (!('page' in changes)) next.delete('page');
      return next;
    });
  }

  const incidents = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Incidents</h1>
          <p className="muted">
            {meta ? `${meta.total} ${meta.total === 1 ? 'incident' : 'incidents'}` : 'Loading'}
          </p>
        </div>
        <Link to="/incidents/new" className="button button-primary">
          Report incident
        </Link>
      </div>

      <FilterBar filters={filters} onChange={updateParams} onClear={() => setSearchParams({})} />

      <ErrorBanner error={error} onRetry={reload} />

      {!data && loading && <Loading label="Loading incidents..." />}

      {data && incidents.length === 0 && (
        <EmptyState title="No incidents match these filters">
          <p className="muted">Try clearing the filters or searching for something else.</p>
        </EmptyState>
      )}

      {incidents.length > 0 && (
        <div className={loading ? 'is-refreshing' : undefined} aria-busy={loading}>
          <IncidentTable incidents={incidents} />
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
          />
        </div>
      )}
    </div>
  );
}
