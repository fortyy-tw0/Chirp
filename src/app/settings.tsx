import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { shortDate } from '../core/dates';
import { CURRENCIES } from '../core/money';
import { eraseAll, exportBackup, readBackup, restoreBackup, toCsv } from '../db/backup';
import { Repo } from '../db/repo';
import { authenticate, canLock, useApp, useQuery, useSubmit } from '../state/app';
import { canAutoBackup, deleteAutoBackups, listAutoBackups, pickText, readAutoBackup, shareText } from '../state/files';
import { Async, Button, Card, Confirm, Field, Icon, Row, Screen, Section, Segmented, Select, Sheet, T, Toggle } from '../ui/kit';
import { useTheme } from '../ui/theme';

export default function Settings() {
  const { db, repo, today, prefs, setPref, toast, reload } = useApp();
  const t = useTheme();
  const { submit, busy, errors } = useSubmit();
  const q = useQuery(async (r) => ({ user: await r.user(), rates: await r.rates(), files: await listAutoBackups() }));
  const [lockable, setLockable] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [rate, setRate] = useState<{ code: string; value: string } | null>(null);
  const [pending, setPending] = useState<{ text: string; when: string } | null>(null);
  const [erase, setErase] = useState(false);
  const [word, setWord] = useState('');
  useEffect(() => { canLock().then(setLockable, () => setLockable(false)); }, []);
  const prepare = (get: () => Promise<string | null>) => submit(async () => { const text = await get(); return text ? { text, when: readBackup(text).exportedAt.slice(0, 10) } : null; }, (p) => { if (p) setPending(p); });
  const restore = () => submit(async () => { await restoreBackup(db!, pending!.text); await (await Repo.open(db!))!.setPref('onboarded', '1'); }, () => { toast({ message: 'Backup restored' }); void reload(); router.replace('/'); });
  return (
    <Screen back title="Settings">
      <Async q={q}>{(d) => (
        <>
          {prefs.sample === '1' && <Card style={{ gap: 10, backgroundColor: t.primarySoft }}><T v="heading">You are exploring sample data</T><T tone="ink2">Ready for the real thing? Erase the samples and set up your own accounts.</T><Button title="Start fresh" onPress={() => setErase(true)} /></Card>}
          <Section title="You"><Card pad={false}><Row first chevron title={d.user.displayName} subtitle="Name shown on Home" left={<Icon name="person-outline" />} onPress={() => setName(d.user.displayName)} /><Row title={CURRENCIES.find((c) => c.code === d.user.baseCurrency)!.name} subtitle="Main currency. It is fixed so past reports stay accurate." left={<Icon name="cash-outline" />} /></Card></Section>
          <Section title="Look and feel">
            <Card pad={false}><Row first chevron title="Mascot" subtitle="Hats, glasses and backgrounds" left={<Icon name="happy-outline" />} onPress={() => router.push('/mascot')} /></Card>
            <Card style={{ gap: 16 }}>
              <View style={{ gap: 6 }}><T v="label" tone="ink2">Theme</T><Segmented label="Theme" value={(prefs.theme ?? 'system') as 'system'} onChange={(v) => void setPref('theme', v)} options={[{ value: 'system', label: 'System' }, { value: 'light' as 'system', label: 'Light' }, { value: 'dark' as 'system', label: 'Dark' }]} /></View>
              <View style={{ gap: 6 }}><T v="label" tone="ink2">Week starts on</T><Segmented label="Week starts on" value={prefs.weekStart === '0' ? '0' : '1'} onChange={(v) => void setPref('weekStart', v)} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} /></View>
              <View style={{ gap: 6 }}><T v="label" tone="ink2">Warn me when a budget reaches</T><Segmented label="Budget warning" value={prefs.alertAt ?? '80'} onChange={(v) => void setPref('alertAt', v)} options={['70', '80', '90'].map((v) => ({ value: v, label: `${v}%` }))} /></View>
            </Card>
          </Section>
          <Section title="Privacy">
            <Card style={{ gap: 16 }}>
              <Toggle label="Hide amounts" hint="Covers balances until you show them again." value={prefs.hide === '1'} onChange={(v) => void setPref('hide', v ? '1' : '0')} />
              <Toggle label="Lock Chirp" hint={lockable ? 'Uses your face, fingerprint or phone passcode.' : 'Needs the phone app, with a screen lock set up on the phone.'} disabled={!lockable} value={prefs.lock === '1'} onChange={async (v) => { if (await authenticate(v ? 'Turn on the lock' : 'Turn off the lock')) await setPref('lock', v ? '1' : '0'); }} />
            </Card>
          </Section>
          <Section title="Exchange rates">
            <Card pad={false}>
              {Object.entries(d.rates).map(([code, r], i) => <Row key={code} first={i === 0} chevron title={`1 ${code} = ${r.rate} ${repo.base}`} subtitle={`Set ${shortDate(r.updatedAt.slice(0, 10))}`} onPress={() => setRate({ code, value: r.rate })} />)}
              {!Object.keys(d.rates).length && <Row first title="No other currencies yet" subtitle="Add an account in another currency to set a rate." />}
            </Card>
            <T v="small" tone="ink3">A new rate changes today’s account totals. Entries keep the rate they were saved with.</T>
          </Section>
          <Section title="Your data">
            <Card pad={false}>
              <Row first chevron title="Categories" left={<Icon name="pricetags-outline" />} onPress={() => router.push('/categories')} />
              <Row chevron title="Save a full backup" subtitle="One file with everything. It is not encrypted, so keep it somewhere safe." left={<Icon name="cloud-download-outline" />} onPress={busy ? undefined : () => submit(async () => shareText(`chirp-backup-${today}.json`, 'application/json', await exportBackup(db!)), () => toast({ message: 'Backup ready' }))} />
              <Row chevron title="Restore from a file" left={<Icon name="refresh-outline" />} onPress={() => prepare(pickText)} />
              <Row chevron title="Export all entries as CSV" subtitle="Opens in any spreadsheet app" left={<Icon name="document-text-outline" />} onPress={busy ? undefined : () => submit(async () => shareText(`chirp-entries-${today}.csv`, 'text/csv', toCsv(await repo.transactions(), repo.base)), () => toast({ message: 'Export ready' }))} />
            </Card>
            {canAutoBackup ? d.files.length > 0 && <Card pad={false}>{d.files.map((f, i) => <Row key={f} first={i === 0} chevron title={`Automatic copy, ${shortDate(f)}`} subtitle={i === 0 ? 'Kept on this phone for 7 days of use' : undefined} onPress={() => prepare(() => readAutoBackup(f))} />)}</Card> : <T v="small" tone="ink3">The phone app also keeps a daily copy. In a browser, save backups yourself, because clearing site data erases Chirp too.</T>}
          </Section>
          <Section title="Start over"><Button kind="danger" title="Erase everything" onPress={() => setErase(true)} /></Section>
          <T v="small" tone="ink3" center>Chirp {Constants.expoConfig?.version}. No account, no ads, no tracking.</T>
        </>
      )}</Async>
      <Sheet open={name !== null} onClose={() => setName(null)} title="Your name"><Field label="Name" value={name ?? ''} onChangeText={setName} maxLength={40} error={errors.name} /><Button title="Save" busy={busy} onPress={() => submit(() => repo.renameUser(name!), () => setName(null))} /></Sheet>
      <Sheet open={!!rate} onClose={() => setRate(null)} title="Exchange rate"><Field label={`1 ${rate?.code} in ${repo?.base}`} value={rate?.value ?? ''} onChangeText={(value) => setRate((r) => r && { ...r, value })} inputMode="decimal" error={errors.rate} /><Button title="Save rate" busy={busy} onPress={() => submit(() => repo.setRate(rate!.code, rate!.value), () => { setRate(null); toast({ message: 'Rate saved' }); })} /></Sheet>
      <Confirm open={!!pending} onClose={() => setPending(null)} title="Replace what is here?" message={`This backup is from ${pending ? shortDate(pending.when) : ''}. It replaces everything in Chirp now. Save a backup first if you are unsure.`} action="Replace my data" onConfirm={restore} />
      <Sheet open={erase} onClose={() => { setErase(false); setWord(''); }} title="Erase everything?">
        <T tone="ink2">This removes every account, entry, budget and automatic copy from this device. It cannot be undone.</T>
        <Field label="Type ERASE to confirm" value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} />
        <Button kind="danger" title="Erase everything" disabled={word.trim().toUpperCase() !== 'ERASE'} busy={busy} onPress={() => submit(async () => { await eraseAll(db!); await deleteAutoBackups(); }, () => { setErase(false); setWord(''); void reload(); })} />
      </Sheet>
    </Screen>
  );
}
