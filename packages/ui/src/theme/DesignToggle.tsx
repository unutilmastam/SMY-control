import { Layers, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { SegmentedControl } from '../components/SegmentedControl';
import { applyDesign, isDesignMode, readStoredDesign, storeDesign } from './design';

export interface DesignToggleProps {
  className?: string;
  size?: 'sm' | 'md';
  labels: { group: string; classic: string; soft: string };
}

/** S4: Sozlamalar → Dizayn: Klassik / Yumshoq. Tanlov shu qurilmada saqlanadi. */
export function DesignToggle({ className, size = 'sm', labels }: DesignToggleProps) {
  const [mode, setMode] = useState(readStoredDesign);
  return (
    <SegmentedControl
      className={className}
      aria-label={labels.group}
      value={mode}
      size={size}
      onValueChange={(v) => {
        if (!isDesignMode(v)) return;
        setMode(v);
        storeDesign(v);
        applyDesign(v);
      }}
      items={[
        { value: 'classic', label: labels.classic, icon: <Layers aria-hidden /> },
        { value: 'soft', label: labels.soft, icon: <Sparkles aria-hidden /> },
      ]}
    />
  );
}
