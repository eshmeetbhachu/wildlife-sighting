import { useState, type ReactNode } from 'react';
import { SightingGrid } from '../sightings/SightingGrid';
import { LifeList } from './LifeList';

type Tab = 'sightings' | 'life-list';

// the lower half of a profile page: their sightings, or their life list
export function ProfileTabs({ username, empty }: { username: string; empty: ReactNode }) {
  const [tab, setTab] = useState<Tab>('sightings');

  return (
    <section className="space-y-4">
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'sightings', label: 'Sightings' },
          { value: 'life-list', label: 'Life list' },
        ]}
      />

      {tab === 'sightings' ? (
        <SightingGrid username={username} empty={empty} />
      ) : (
        <LifeList username={username} />
      )}
    </section>
  );
}

type TabsProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
};

export function Tabs<T extends string>({ value, onChange, options }: TabsProps<T>) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-line">
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
            value === option.value
              ? 'border-accent text-accent'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
