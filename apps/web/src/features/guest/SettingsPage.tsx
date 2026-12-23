import { Card, Segmented } from '../../components/ui';
import { playSound } from '../../services/sound';
import { useSettings } from '../../stores/settings';

export function SettingsPage() {
  const { theme, sound, setTheme, setSound } = useSettings();
  return (
    <div className="mx-auto grid max-w-xl gap-5">
      <h1 className="text-4xl">Ajustes</h1>
      <Card className="grid gap-6">
        <Segmented label="Apariencia" value={theme} onChange={setTheme} options={[{ value: 'system', label: 'Como el sistema' }, { value: 'light', label: 'Clara' }, { value: 'dark', label: 'Oscura' }]} />
        <Segmented label="Sonidos" value={sound ? 'si' : 'no'} onChange={(v) => { setSound(v === 'si'); playSound('found'); }} options={[{ value: 'no', label: 'Apagados' }, { value: 'si', label: 'Encendidos' }]} />
      </Card>
      <p className="px-2 text-muted">Las animaciones se reducen solas si tu dispositivo así lo pide.</p>
    </div>
  );
}
