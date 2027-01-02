import { useState } from 'react';

import { fillLot, setLotDay, startAuction, type DemoWarehouse } from '@/api/dev/demoWarehouse';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { categoryLabels } from '@/utils/categories';

import styles from './DemoDataPage.module.css';

/** Each button changes the chosen lot. Only lots without a seal can be chosen. */
export function WarehouseTools({ lots, forAuction }: DemoWarehouse) {
  const [chosen, setChosen] = useState<string>();
  const lot = lots.find((item) => item.lot === chosen) ?? lots[0];
  const tools: [string, (name: string) => Promise<void>][] = [
    ['Fill to 49 devices', (name) => fillLot(name, 49)],
    ['Fill to 50 devices', (name) => fillLot(name, 50)],
    ['Move to day 29', (name) => setLotDay(name, 29)],
    ['Move to day 30', (name) => setLotDay(name, 30)],
  ];
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Warehouse</h2>
      {lot ? (
        <div className={styles.item}>
          <SelectField
            label="Lot without a seal"
            value={lot.lot}
            options={lots.map(({ lot: name, category, count }) => ({
              value: name,
              label: `${name}, ${categoryLabels[category]}, ${count} devices`,
            }))}
            onChange={setChosen}
          />
          <div className={styles.row}>
            {tools.map(([label, run]) => (
              <Button
                key={label}
                variant="secondary"
                size="small"
                onClick={() => void run(lot.lot)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <p>Every lot is sealed.</p>
      )}
      <div className={styles.row}>
        <Button
          variant="secondary"
          size="small"
          disabled={!forAuction}
          onClick={() => {
            if (forAuction) void startAuction(forAuction);
          }}
        >
          {forAuction ? `Start an auction, ${forAuction}` : 'Start an auction'}
        </Button>
      </div>
    </section>
  );
}
