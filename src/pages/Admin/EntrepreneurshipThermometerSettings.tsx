import { useEffect, useState } from 'react';
import { Save, Thermometer } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { entrepreneurshipThermometerService } from '../../services/entrepreneurship-thermometer.service';
import type { ThermometerZoneThresholds } from '../../utils/entrepreneurship-thermometer';

type ThresholdForm = Record<keyof ThermometerZoneThresholds, string>;

const EMPTY_FORM: ThresholdForm = {
  tibia_min_xp: '',
  caliente_min_xp: '',
  meraki_min_xp: ''
};

export default function EntrepreneurshipThermometerSettings() {
  const { userProfile } = useAuth();
  const [form, setForm] = useState<ThresholdForm>(EMPTY_FORM);
  const [isConfigured, setIsConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadConfiguration = async () => {
      try {
        setLoading(true);
        setError('');
        const thresholds = await entrepreneurshipThermometerService.getZoneConfiguration();
        if (!active) return;
        if (thresholds) {
          setForm({
            tibia_min_xp: String(thresholds.tibia_min_xp),
            caliente_min_xp: String(thresholds.caliente_min_xp),
            meraki_min_xp: String(thresholds.meraki_min_xp)
          });
          setIsConfigured(true);
        }
      } catch (loadError) {
        console.error('Error loading thermometer zone configuration:', loadError);
        if (active) {
          setError(loadError instanceof Error
            ? loadError.message
            : 'No se pudo cargar la configuración del Termómetro.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadConfiguration();
    return () => { active = false; };
  }, []);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setNotice('');
      const thresholds: ThermometerZoneThresholds = {
        tibia_min_xp: Number(form.tibia_min_xp),
        caliente_min_xp: Number(form.caliente_min_xp),
        meraki_min_xp: Number(form.meraki_min_xp)
      };
      await entrepreneurshipThermometerService.saveZoneConfiguration(
        thresholds,
        userProfile.id
      );
      setIsConfigured(true);
      setNotice('Cortes guardados. Los dashboards usarán esta configuración.');
    } catch (saveError) {
      console.error('Error saving thermometer zone configuration:', saveError);
      setError(saveError instanceof Error
        ? saveError.message
        : 'No se pudo guardar la configuración del Termómetro.');
    } finally {
      setSaving(false);
    }
  };

  const tibia = Number(form.tibia_min_xp);
  const caliente = Number(form.caliente_min_xp);
  const meraki = Number(form.meraki_min_xp);
  const rangeValid = Number.isSafeInteger(tibia) && tibia > 0 &&
    Number.isSafeInteger(caliente) && caliente > tibia &&
    Number.isSafeInteger(meraki) && meraki > caliente;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96" aria-busy="true">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
          <Thermometer className="h-8 w-8 text-orange-600" />
          Termómetro emprendedor
        </h1>
        <p className="mt-2 text-gray-600">
          Define los cortes de XP ponderado para las zonas visibles en cursos de Emprendimiento.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

      <section className="rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-orange-950">
        <p className="font-semibold">La cifra usa XP ponderado de los últimos 7 días.</p>
        <p className="mt-1">
          Se necesitan registros en al menos 3 días distintos. La puntuación conserva decimales;
          Fría empieza en 0 XP y Meraki queda abierta por encima de su corte.
        </p>
        {!isConfigured && (
          <p className="mt-2 font-medium">
            Aún no hay cortes guardados; los dashboards no mostrarán una zona hasta que se configure.
          </p>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-4">
        {([
          ['tibia_min_xp', 'Tibia desde (XP)', 'Mínimo para salir de Fría.'],
          ['caliente_min_xp', 'Caliente desde (XP)', 'Mínimo para salir de Tibia.'],
          ['meraki_min_xp', 'Meraki desde (XP)', 'Mínimo para entrar en Meraki.']
        ] as const).map(([key, label, description]) => (
          <label key={key} className="block rounded-lg border border-gray-200 bg-white p-4">
            <span className="block text-sm font-medium text-gray-800">{label}</span>
            <span className="mt-1 block text-xs text-gray-500">{description}</span>
            <input
              type="number"
              min={1}
              step={1}
              required
              value={form[key]}
              onChange={event => {
                setForm(previous => ({ ...previous, [key]: event.target.value }));
                setNotice('');
              }}
              className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
        ))}
        <p
          className={`text-sm ${rangeValid ? 'text-green-700' : 'text-red-700'}`}
          role={rangeValid ? 'status' : 'alert'}
        >
          {rangeValid
            ? `Fría: 0–<${tibia} XP · Tibia: ${tibia}–<${caliente} XP · Caliente: ${caliente}–<${meraki} XP · Meraki: ${meraki}+ XP`
            : 'Los cortes deben ser enteros positivos y aumentar estrictamente.'}
        </p>
        <div className="flex justify-end border-t border-gray-200 pt-4">
          <button
            type="submit"
            disabled={saving || !rangeValid}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Guardando…' : 'Guardar cortes'}
          </button>
        </div>
      </form>
    </div>
  );
}
