import { useRef, useState } from 'react';
import { Download, Trash, Upload } from 'lucide-react';
import { useProgress } from '@/storage/progress-context';
import { backupFileName } from '@/storage/backup';
import { DEFAULT_MASTERY, type Settings } from '@/engine/types';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

export default function SettingsPage() {
  const { snapshot, updateSettings, exportBackup, importBackup, reset } = useProgress();
  const s = snapshot.settings;
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = (patch: Partial<Settings>) => void updateSettings({ ...s, ...patch });
  const saveMastery = (patch: Partial<Settings['mastery']>) => void updateSettings({ ...s, mastery: { ...s.mastery, ...patch } });

  const onExport = async () => {
    const b = await exportBackup();
    const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg({ kind: 'ok', text: `Exported ${b.ratings.length} ratings, ${b.cards.length} review cards and ${b.topics.length} topic records.` });
  };

  const onImport = async (file: File) => {
    try {
      const json = JSON.parse(await file.text()) as unknown;
      await importBackup(json);
      setMsg({ kind: 'ok', text: `Restored progress from ${file.name}.` });
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Settings & backup</h1>

      <Card className="space-y-4">
        <CardTitle>Daily goal</CardTitle>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-44 text-muted">XP per day</span>
          <input type="number" min={20} max={2000} step={10} value={s.dailyGoal} onChange={(e) => save({ dailyGoal: Math.max(20, Number(e.target.value) || 150) })} className="w-28 rounded-lg border border-line bg-panel px-3 py-1.5" aria-label="Daily XP goal" />
        </label>
        <p className="text-xs text-faint">XP: easy 10, medium 20, hard 30, scaled by your rating (100% / 75% / 50% / 25%). Mixed sets earn 1.25×, Daily Review 1.5×. A finished lesson is worth 15.</p>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Mastery thresholds</CardTitle>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-44 text-muted">Points to master</span>
          <input type="number" min={1} max={10} step={0.5} value={s.mastery.minScore} onChange={(e) => saveMastery({ minScore: Math.max(1, Number(e.target.value) || DEFAULT_MASTERY.minScore) })} className="w-28 rounded-lg border border-line bg-panel px-3 py-1.5" aria-label="Points to master" />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-44 text-muted">“With hints” is worth</span>
          <input type="number" min={0} max={1} step={0.25} value={s.mastery.hintWeight} onChange={(e) => saveMastery({ hintWeight: Math.min(1, Math.max(0, Number(e.target.value))) })} className="w-28 rounded-lg border border-line bg-panel px-3 py-1.5" aria-label="Hint weight" />
        </label>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="w-44 text-muted">Clean “Got it” required at</span>
          {([1, 2, 3] as const).map((d) => (
            <label key={d} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={s.mastery.requireCleanAt.includes(d)}
                onChange={(e) => saveMastery({ requireCleanAt: e.target.checked ? [...s.mastery.requireCleanAt, d].sort() : s.mastery.requireCleanAt.filter((x) => x !== d) })}
              />
              {['', 'easy', 'medium', 'hard'][d]}
            </label>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="w-44 text-muted">Suggest a prerequisite after</span>
          <input type="number" min={1} max={10} value={s.mastery.remediationMisses} onChange={(e) => saveMastery({ remediationMisses: Math.max(1, Number(e.target.value) || 2) })} className="w-20 rounded-lg border border-line bg-panel px-3 py-1.5" aria-label="Misses before remediation" />
          <span className="text-muted">“Missed it” in the last</span>
          <input type="number" min={1} max={20} value={s.mastery.remediationWindow} onChange={(e) => saveMastery({ remediationWindow: Math.max(1, Number(e.target.value) || 4) })} className="w-20 rounded-lg border border-line bg-panel px-3 py-1.5" aria-label="Remediation window" />
          <span className="text-muted">ratings</span>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={s.freeRoam} onCheckedChange={(v) => save({ freeRoam: v })} aria-label="Unlock everything" />
          <span>Unlock everything (ignore prerequisites)</span>
        </label>
        <Button size="sm" variant="ghost" onClick={() => saveMastery(DEFAULT_MASTERY)}>
          Restore defaults
        </Button>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Backup</CardTitle>
        <p className="text-sm text-muted">Progress lives in this browser (IndexedDB) and works offline. Export a JSON backup to move it to another device or keep it safe.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void onExport()} data-testid="export-backup">
            <Download /> Export backup
          </Button>
          <Button onClick={() => fileRef.current?.click()} data-testid="import-backup">
            <Upload /> Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="import-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = '';
            }}
          />
          {confirmReset ? (
            <Button
              variant="danger"
              onClick={() => {
                void reset().then(() => setMsg({ kind: 'ok', text: 'All progress deleted.' }));
                setConfirmReset(false);
              }}
            >
              <Trash /> Really delete all progress?
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmReset(true)}>
              <Trash /> Reset progress
            </Button>
          )}
        </div>
        {msg && (
          <p className={msg.kind === 'ok' ? 'text-sm text-mint' : 'text-sm text-danger'} role="status" data-testid="backup-message">
            {msg.text}
          </p>
        )}
      </Card>
    </div>
  );
}
