import { useState } from 'react';
import { Moon, Sun, Plus, Trash2, Download, Upload, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

import { useExportData, useImportData } from '../hooks/useQueries';
import {
  getCategories, setCategories, getSettings, setSettings, today,
} from '../lib/finance';
import { PageHeader, SectionCard } from '../components/shared';

interface SettingsProps {
  darkMode: boolean;
  onDarkModeChange: (val: boolean) => void;
}

export default function Settings({ darkMode, onDarkModeChange }: SettingsProps) {
  const exportData = useExportData();
  const importData = useImportData();

  const [categories, setCats] = useState(() => getCategories());
  const [newCat, setNewCat] = useState('');
  const settings = getSettings();
  const [savingsTarget, setSavingsTarget] = useState(String(settings.savingsRateTarget));
  const [ccAlert, setCcAlert] = useState(String(settings.ccUtilizationAlert));

  const handleAddCategory = () => {
    const trimmed = newCat.trim();
    if (!trimmed) return;
    if (categories.includes(trimmed)) { toast.error('Category already exists'); return; }
    const updated = [...categories, trimmed];
    setCats(updated);
    setCategories(updated);
    setNewCat('');
    toast.success('Category added');
  };

  const handleRemoveCategory = (cat: string) => {
    const updated = categories.filter((c) => c !== cat);
    setCats(updated);
    setCategories(updated);
  };

  const handleSaveSettings = () => {
    setSettings({
      ...settings,
      darkMode,
      savingsRateTarget: parseFloat(savingsTarget) || 20,
      ccUtilizationAlert: parseFloat(ccAlert) || 70,
    });
    toast.success('Settings saved');
  };

  const handleExport = async () => {
    try {
      const data = await exportData.mutateAsync();
      const fullBackup = {
        backendData: data,
        localData: {
          fo_transactions_extended: localStorage.getItem('fo_transactions_extended'),
          fo_credit_cards_extended: localStorage.getItem('fo_credit_cards_extended'),
          fo_people_extended: localStorage.getItem('fo_people_extended'),
          fo_reconciliations: localStorage.getItem('fo_reconciliations'),
          fo_transfers: localStorage.getItem('fo_transfers'),
          fo_investments_extended: localStorage.getItem('fo_investments_extended'),
          fo_goals_extended: localStorage.getItem('fo_goals_extended'),
          fo_categories: localStorage.getItem('fo_categories'),
          fo_settings: localStorage.getItem('fo_settings'),
        },
        exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `financeos_backup_${today()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Data exported successfully');
    } catch {
      toast.error('Export failed');
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const backup = JSON.parse(ev.target?.result as string);
        // Restore localStorage
        if (backup.localData) {
          Object.entries(backup.localData).forEach(([k, v]) => {
            if (v) localStorage.setItem(k, v as string);
          });
        }
        // Restore backend data
        if (backup.backendData) {
          await importData.mutateAsync(backup.backendData);
        }
        toast.success('Data imported successfully. Refresh to see changes.');
      } catch {
        toast.error('Import failed - invalid file format');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-5">
      <PageHeader title="Settings" description="Customize your FinanceOS experience" />

      {/* Appearance */}
      <SectionCard title="Appearance">
        <div className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {darkMode ? <Moon className="w-4 h-4 text-primary" /> : <Sun className="w-4 h-4 text-warning" />}
              <div>
                <p className="text-sm font-medium">Dark Mode</p>
                <p className="text-xs text-muted-foreground">Toggle between light and dark theme</p>
              </div>
            </div>
            <Switch checked={darkMode} onCheckedChange={onDarkModeChange} />
          </div>
        </div>
      </SectionCard>

      {/* Financial Preferences */}
      <SectionCard title="Financial Preferences">
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Savings Rate Target (%)</Label>
              <Input
                type="number"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(e.target.value)}
                placeholder="20"
              />
              <p className="text-xs text-muted-foreground">Alert when savings rate drops below this</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">CC Utilization Alert (%)</Label>
              <Input
                type="number"
                value={ccAlert}
                onChange={(e) => setCcAlert(e.target.value)}
                placeholder="70"
              />
              <p className="text-xs text-muted-foreground">Alert when CC utilization exceeds this</p>
            </div>
          </div>
          <Button onClick={handleSaveSettings} size="sm">Save Preferences</Button>
        </div>
      </SectionCard>

      {/* Categories */}
      <SectionCard title="Transaction Categories">
        <div className="p-5">
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Add new category..."
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              className="h-8 text-sm"
            />
            <Button size="sm" onClick={handleAddCategory} className="gap-1.5 flex-shrink-0">
              <Plus className="w-3.5 h-3.5" /> Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <div
                key={cat}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border text-xs"
              >
                <Tag className="w-3 h-3 text-muted-foreground" />
                <span>{cat}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCategory(cat)}
                  className="text-muted-foreground hover:text-destructive transition-colors ml-0.5"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      {/* Data Management */}
      <SectionCard title="Data Management">
        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium mb-1">Export Backup</p>
              <p className="text-xs text-muted-foreground mb-2">Download all your data as a JSON backup file</p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={exportData.isPending}
                className="gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                {exportData.isPending ? 'Exporting...' : 'Export JSON'}
              </Button>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium mb-1">Import Backup</p>
              <p className="text-xs text-muted-foreground mb-2">Restore data from a previously exported backup</p>
              <Label htmlFor="import-file">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-border bg-background hover:bg-muted cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Import JSON
                </div>
              </Label>
              <input
                id="import-file"
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImport}
              />
            </div>
          </div>
          <div className="pt-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Warning:</span> Importing will overwrite all existing data. Make sure to export a backup first.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* App Info */}
      <SectionCard title="About">
        <div className="p-5">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">App Name</span>
              <span className="font-medium">FinanceOS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Version</span>
              <span className="font-mono">v1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Platform</span>
              <span>Internet Computer (ICP)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Currency</span>
              <span>INR (Rs.)</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4 pt-4 border-t border-border text-center">
            Built with love using{' '}
            <a href="https://caffeine.ai" className="underline hover:text-foreground" target="_blank" rel="noopener noreferrer">
              caffeine.ai
            </a>
          </p>
        </div>
      </SectionCard>
    </div>
  );
}
