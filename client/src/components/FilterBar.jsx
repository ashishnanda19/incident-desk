import DebouncedInput from './DebouncedInput';
import {
  SEVERITIES,
  SEVERITY_LABELS,
  SORT_OPTIONS,
  STATUSES,
  STATUS_LABELS,
} from '../lib/constants';

export default function FilterBar({ filters, onChange, onClear }) {
  const hasFilters = ['q', 'status', 'severity', 'service', 'assignee'].some((key) => filters[key]);

  return (
    <div className="filter-bar">
      <div className="filter-search">
        <label htmlFor="search" className="visually-hidden">
          Search incidents
        </label>
        <DebouncedInput
          id="search"
          type="search"
          value={filters.q}
          onChange={(q) => onChange({ q })}
          placeholder="Search title, description or service"
          maxLength={100}
        />
      </div>

      <div className="filter-controls">
        <label>
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(event) => onChange({ status: event.target.value })}
          >
            <option value="">All</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Severity</span>
          <select
            value={filters.severity}
            onChange={(event) => onChange({ severity: event.target.value })}
          >
            <option value="">All</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity} - {SEVERITY_LABELS[severity]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Service</span>
          <DebouncedInput
            value={filters.service}
            onChange={(service) => onChange({ service })}
            placeholder="e.g. payments-api"
            maxLength={60}
          />
        </label>
        <label>
          <span>Assignee</span>
          <DebouncedInput
            value={filters.assignee}
            onChange={(assignee) => onChange({ assignee })}
            placeholder="Any"
            maxLength={60}
          />
        </label>
        <label>
          <span>Sort</span>
          <select value={filters.sort} onChange={(event) => onChange({ sort: event.target.value })}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <button type="button" className="button button-ghost" onClick={onClear}>
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
