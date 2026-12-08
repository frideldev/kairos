import { useId } from 'react';
import { Thermometer } from 'lucide-react';
import type { ThermometerWindowSummary } from '../../utils/entrepreneurship-thermometer';

const ZONE_LABELS: Record<NonNullable<ThermometerWindowSummary['zone']>, string> = {
  fria: 'Fría',
  tibia: 'Tibia',
  caliente: 'Caliente',
  meraki: 'Meraki'
};

const ZONE_STYLES: Record<NonNullable<ThermometerWindowSummary['zone']>, string> = {
  fria: 'bg-blue-100 text-blue-900',
  tibia: 'bg-yellow-100 text-yellow-900',
  caliente: 'bg-orange-100 text-orange-900',
  meraki: 'bg-pink-100 text-pink-900'
};

export default function EntrepreneurshipThermometerCard({
  summary,
  compact = false
}: {
  summary: ThermometerWindowSummary;
  compact?: boolean;
}) {
  const titleId = useId();
  const zone = summary.zone;
  return (
    <section
      className={`rounded-xl border border-orange-200 bg-orange-50 text-orange-950 ${compact ? 'p-3' : 'p-5'}`}
      aria-labelledby={titleId}
    >
      <div className="flex items-center gap-2">
        <Thermometer className="h-5 w-5 shrink-0 text-orange-600" aria-hidden="true" />
        <h2 id={titleId} className="font-semibold">
          Termómetro emprendedor
        </h2>
      </div>
      <div className="mt-2" role="status" aria-live="polite">
        {!summary.calibrated ? (
          <p className="text-sm">
            Calibrando Termómetro ({summary.evaluatedDays}/3 días con XP registrado)…
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <strong className={compact ? 'text-lg' : 'text-2xl'}>
              {summary.weighted_xp?.toFixed(2) ?? '0.00'} XP ponderados
            </strong>
            {zone && (
              <span className={`rounded-full px-3 py-1 text-sm font-semibold ${ZONE_STYLES[zone]}`}>
                Zona {ZONE_LABELS[zone]}
              </span>
            )}
          </div>
        )}
        {summary.calibrated && !summary.zone_thresholds_configured && (
          <p className="mt-2 text-xs">
            Los cortes de zona aún no están configurados por Admin.
          </p>
        )}
      </div>
      {!compact && (
        <p className="mt-2 text-xs text-orange-900/80">
          Suma ponderada del XP registrado en los últimos 7 días.
        </p>
      )}
    </section>
  );
}
