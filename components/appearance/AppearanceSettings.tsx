'use client';

/**
 * Appearance picker — the paper edition: Day (Lavender paper), Night (the
 * night paper) or Auto (follow the device). The pick applies instantly by
 * mirroring the paper CSS variables (lib/paper.ts) onto
 * document.documentElement, then persists via saveAppearance under the shared
 * `theme` key, so it follows the member across devices and stays in sync with
 * www.feedcast.news. On a failed save the previous choice is restored.
 *
 * Background tones and accent colours no longer apply: the paper design has
 * one paper per edition and Denim as its only accent.
 */

import { useState } from 'react';
import { Moon, Sun, MonitorSmartphone } from 'lucide-react';
import { toast } from 'sonner';
import { saveAppearance } from '@/lib/actions/appearance.actions';
import type { ThemeMode } from '@/lib/appearance';
import { paperVarMap } from '@/lib/paper';
import { cn } from '@/lib/utils';

function applyVars(vars: Record<string, string>) {
  for (const [key, value] of Object.entries(vars)) {
    document.documentElement.style.setProperty(key, value);
  }
}

function deviceIsDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Live-preview the edition for the chosen mode (auto resolves to the device). */
function applyTheme(theme: ThemeMode) {
  const night = theme === 'dark' || (theme === 'auto' && deviceIsDark());
  applyVars(paperVarMap(night ? 'night' : 'day'));
  document.documentElement.style.setProperty('color-scheme', night ? 'dark' : 'light');
}

const MODES: { id: ThemeMode; label: string; Icon: typeof Moon }[] = [
  { id: 'light', label: 'Day', Icon: Sun },
  { id: 'dark', label: 'Night', Icon: Moon },
  { id: 'auto', label: 'Auto', Icon: MonitorSmartphone },
];

const LABEL: Record<ThemeMode, string> = { light: 'Day', dark: 'Night', auto: 'Auto (device)' };

export default function AppearanceSettings({ initialTheme }: { initialTheme: ThemeMode }) {
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);

  const pickTheme = async (id: ThemeMode) => {
    const prev = theme;
    if (id === prev) return;
    setTheme(id);
    applyTheme(id);
    const res = await saveAppearance({ theme: id });
    if (!res.ok) {
      setTheme(prev);
      applyTheme(prev);
      toast.error('Could not save the edition', { description: res.error });
    } else {
      toast.success(`Edition set to ${LABEL[id]} — synced with Feedcast`);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-gray-800 bg-gray-900/40 p-4 md:p-5">
        <h2 className="text-base font-semibold text-gray-100">Edition</h2>
        <p className="mt-0.5 mb-4 text-xs text-gray-500">
          Day prints on the Lavender paper, Night on the night paper; Auto follows your device. The whole app —
          text, rules and charts — follows instantly.
        </p>
        <div className="flex flex-wrap gap-2">
          {MODES.map(({ id, label, Icon }) => {
            const selected = id === theme;
            return (
              <button
                key={id}
                type="button"
                onClick={() => pickTheme(id)}
                aria-pressed={selected}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                  selected ? 'border-teal-400 text-teal-300' : 'border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                )}
              >
                <Icon size={16} /> {label}
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-xs leading-relaxed text-gray-500">
        Markets uses the FeedCast paper design: ink on paper, hairline rules and Denim as the one accent. Price
        up / down stays green / red in both editions.
      </p>
    </div>
  );
}
