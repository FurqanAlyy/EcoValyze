import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';

import { getHeatmap } from '@/api/heatmap';
import { PageLayout } from '@/components/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { SelectField } from '@/components/SelectField';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useLiveData } from '@/hooks/useLiveData';
import { heatmapDays, type Heatmap } from '@/types/heatmap';
import type { LahoreArea } from '@/types/pickup';
import { categoryLabels, categoryOptions } from '@/utils/categories';

import styles from './HeatmapPage.module.css';
import { createScale, LahoreMap } from './LahoreMap';

const periods = heatmapDays.map((days) => ({ value: String(days), label: `Last ${days} days` }));
const everyCategory = { value: '', label: 'All categories' };

export function HeatmapPage() {
  const [params, setParams] = useSearchParams();
  // Unknown values can come from an old link. They are left out.
  const days = heatmapDays.find((item) => String(item) === params.get('days')) ?? 30;
  const category = categoryOptions.find(({ value }) => value === params.get('category'))?.value;
  const { lastResult, loading, refreshing, reload } = useLiveData(
    useCallback(() => getHeatmap({ days, category }), [days, category]),
  );
  useReloadOnReturn(reload);
  const change = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  return (
    <PageLayout>
      <PageHeader
        title="Heatmap"
        description={`${category ? categoryLabels[category] : 'All devices'} submitted, last ${days} days, by pickup area`}
      />
      <div className={styles.filters}>
        <div className={styles.filter}>
          <SelectField
            label="Date"
            value={String(days)}
            options={periods}
            onChange={(value) => change('days', value)}
          />
        </div>
        <div className={styles.filter}>
          <SelectField
            label="Category"
            value={category ?? ''}
            options={[everyCategory, ...categoryOptions]}
            onChange={(value) => change('category', value)}
          />
        </div>
      </div>
      {!lastResult ? (
        <LoadingState label="Loading the map" />
      ) : lastResult.ok ? (
        <div aria-busy={(loading && !refreshing) || undefined} className={styles.content}>
          <Areas heatmap={lastResult.data} />
        </div>
      ) : (
        <ErrorState onRetry={reload} />
      )}
    </PageLayout>
  );
}

/** The map and the table show the same answer, and the same selected area. */
function Areas({ heatmap }: { heatmap: Heatmap }) {
  const { areas, hidden, smallest } = heatmap;
  const [chosen, setChosen] = useState<LahoreArea>();
  const selected = chosen ?? areas[0]?.area;
  const scale = createScale(areas.map(({ count }) => count), smallest);
  const total = areas.reduce((sum, { count }) => sum + count, 0);
  return (
    <div className={styles.columns}>
      <LahoreMap heatmap={heatmap} scale={scale} selected={selected} onSelect={setChosen} />
      <section className={styles.section}>
        <h2 className={styles.title}>Areas by devices</h2>
        {areas.length > 0 ? (
          <SimpleTable
            label="Areas by devices"
            rowHeight={44}
            columns={[
              { header: 'Rank', width: '13%' },
              { header: 'Area', width: '45%' },
              { header: 'Devices', width: '20%', align: 'right' },
              { header: 'Share shown', width: '22%', align: 'right' },
            ]}
            rows={areas.map(({ area, count }, index) => [
              String(index + 1),
              <button
                key="area"
                type="button"
                aria-pressed={area === selected}
                onClick={() => setChosen(area)}
                className={styles.area}
              >
                <span
                  aria-hidden="true"
                  className={styles.shade}
                  style={{ background: scale.getColor(count) }}
                />
                {area}
              </button>,
              <strong key="count" className={styles.count}>
                {count}
              </strong>,
              `${Math.round((count / total) * 100)}%`,
            ])}
          />
        ) : (
          <p className={styles.quiet}>
            No area has {smallest} or more devices. Choose a longer date range or all categories.
          </p>
        )}
        <div>
          <h3 className={styles.strong}>Hidden for privacy</h3>
          <p>{describeHidden(hidden.length, smallest)}</p>
        </div>
        <p className={styles.quiet}>
          A device is counted once, in the area of its pickup. Submissions without a pickup have no
          area yet, so they are not here.
        </p>
      </section>
    </div>
  );
}

function describeHidden(count: number, smallest: number): string {
  if (count === 0) return 'No area is hidden.';
  return count === 1
    ? `1 area has fewer than ${smallest} devices. It is striped on the map and left out of the table.`
    : `${count} areas have fewer than ${smallest} devices. They are striped on the map and left out of the table.`;
}
