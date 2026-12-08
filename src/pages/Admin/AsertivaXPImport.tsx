import { useState } from 'react';
import { Download, FileUp, ShieldCheck } from 'lucide-react';
import { isFirestoreEmulatorEnabled } from '../../config/firebase';
import { useAuth } from '../../hooks/useAuth';
import {
  analyzeAsertivaXPRows,
  AsertivaXPImportError,
  importAsertivaXPRows
} from '../../services/asertiva-xp-import.service';
import type { AsertivaXPImportResult } from '../../services/asertiva-xp-import.service';
import {
  ASERTIVA_XP_MAX_FILE_BYTES,
  ASERTIVA_XP_MAX_PER_EVENT,
  ASERTIVA_XP_MAX_ROWS,
  buildAsertivaXPReportCSV,
  markDuplicateAsertivaEventIds,
  parseAsertivaXPCSV,
  type AsertivaXPRow
} from '../../utils/asertiva-xp-import';

const PRODUCTION_CONFIRMATION = 'IMPORTAR EN ESTE ENTORNO';
const minimumCutoffDate = import.meta.env.VITE_ASERTIVA_XP_IMPORT_FROM?.trim() ||
  new Date().toISOString().slice(0, 10);

function downloadCSV(fileName: string, csv: string): void {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadTemplate(): void {
  const occurredAt = new Date().toISOString();
  downloadCSV(
    'plantilla-xp-asertiva.csv',
    [
      'event_id,student_id,course_id,xp,occurred_at,source,activity_id',
      `demo-event-001,demo-student,demo-course,25,${occurredAt},asertiva,ACT-001`
    ].join('\r\n')
  );
}

function outcomeLabel(outcome: AsertivaXPRow['outcome']): string {
  switch (outcome) {
    case 'pending': return 'Listo para importar';
    case 'imported': return 'Importado';
    case 'already_imported': return 'Ya importado';
    case 'rejected': return 'Rechazado';
    case 'unverified': return 'Sin confirmar';
  }
}

function rowClasses(outcome: AsertivaXPRow['outcome']): string {
  if (outcome === 'rejected') return 'bg-red-50 text-red-900';
  if (outcome === 'already_imported') return 'bg-amber-50 text-amber-900';
  if (outcome === 'unverified') return 'bg-orange-50 text-orange-900';
  if (outcome === 'imported') return 'bg-green-50 text-green-900';
  return '';
}

export default function AsertivaXPImport() {
  const { userProfile } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [cutoffDate, setCutoffDate] = useState(minimumCutoffDate);
  const [rows, setRows] = useState<AsertivaXPRow[]>([]);
  const [result, setResult] = useState<AsertivaXPImportResult | null>(null);
  const [batchId, setBatchId] = useState('');
  const [batchStatus, setBatchStatus] = useState('');
  const [importedAt, setImportedAt] = useState('');
  const [analysisReady, setAnalysisReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [productionConfirmation, setProductionConfirmation] = useState('');

  const canWriteInCurrentEnvironment = isFirestoreEmulatorEnabled ||
    productionConfirmation.trim() === PRODUCTION_CONFIRMATION;
  const pendingCount = rows.filter(row => row.outcome === 'pending').length;
  const importedCount = rows.filter(row => row.outcome === 'imported').length;
  const duplicateCount = rows.filter(row => row.outcome === 'already_imported').length;
  const rejectedCount = rows.filter(row => row.outcome === 'rejected').length;
  const unverifiedCount = rows.filter(row => row.outcome === 'unverified').length;
  const xpTotal = rows.reduce(
    (total, row) => total + (row.outcome === 'imported' ? row.xp ?? 0 : 0),
    0
  );

  const selectFile = (selected: File | null) => {
    setFile(selected);
    setRows([]);
    setResult(null);
    setBatchId('');
    setBatchStatus('');
    setImportedAt('');
    setAnalysisReady(false);
    setError('');
    setProductionConfirmation('');
  };

  const analyzeFile = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setAnalysisReady(false);
    setRows([]);
    setResult(null);
    setBatchId('');
    setBatchStatus('');
    setImportedAt('');
    try {
      if (file.size > ASERTIVA_XP_MAX_FILE_BYTES) {
        throw new Error(`El archivo supera el límite de ${ASERTIVA_XP_MAX_FILE_BYTES / 1024 / 1024} MB.`);
      }
      if (!cutoffDate) throw new Error('Seleccione la fecha UTC acordada desde la cual se aceptarán eventos.');
      const bytes = await file.arrayBuffer();
      let contents: string;
      try {
        contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new Error('El archivo no está codificado en UTF-8 válido.');
      }
      const parsed = markDuplicateAsertivaEventIds(parseAsertivaXPCSV(contents));
      if (parsed.length === 0) throw new Error('El CSV no contiene filas de eventos.');
      const analyzed = await analyzeAsertivaXPRows(
        parsed,
        cutoffDate,
        minimumCutoffDate
      );
      setRows(analyzed);
      setAnalysisReady(true);
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : 'No se pudo analizar el CSV.');
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }
    if (!canWriteInCurrentEnvironment) {
      setError(`Para continuar fuera del emulador, escriba exactamente "${PRODUCTION_CONFIRMATION}".`);
      return;
    }
    if (!isFirestoreEmulatorEnabled) setProductionConfirmation('');
    setBusy(true);
    setError('');
    try {
      const imported = await importAsertivaXPRows(
        rows,
        userProfile.id,
        file?.name ?? 'archivo.csv',
        cutoffDate,
        minimumCutoffDate
      );
      setResult(imported);
      setRows(imported.rows);
      setBatchId(imported.batchId);
      setBatchStatus(imported.status);
      setImportedAt(imported.createdAt.toDate().toISOString());
      setAnalysisReady(false);
    } catch (importError) {
      if (importError instanceof AsertivaXPImportError) {
        setRows(importError.rows);
        setBatchId(importError.batchId);
        setBatchStatus('interrupted');
        setImportedAt(importError.createdAt.toDate().toISOString());
        setAnalysisReady(false);
      }
      setError(importError instanceof Error ? importError.message : 'La importación no pudo completarse.');
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = () => {
    if (!batchId || rows.length === 0) return;
    const report = buildAsertivaXPReportCSV(rows, {
      batchId,
      actorId: userProfile?.id ?? '',
      importedAt,
      cutoffDate,
      status: batchStatus,
      rowCount: rows.length,
      importedCount,
      alreadyImportedCount: duplicateCount,
      rejectedCount,
      unverifiedCount,
      xpTotal
    });
    downloadCSV(`reporte-xp-asertiva-${batchId}.csv`, report);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Importar XP desde Asertiva</h1>
        <p className="mt-2 text-gray-600">
          Analice el archivo antes de acreditar. Los eventos válidos se aplican individualmente y pueden reintentarse con el mismo event_id.
        </p>
      </header>

      <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-950">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">
              Entorno actual: {isFirestoreEmulatorEnabled ? 'Emulador de Firestore' : 'Firebase configurado para esta aplicación'}
            </p>
            <p>
              Formato UTF-8, separado por comas; máximo {ASERTIVA_XP_MAX_FILE_BYTES / 1024 / 1024} MB,
              {' '}{ASERTIVA_XP_MAX_ROWS} filas y {ASERTIVA_XP_MAX_PER_EVENT.toLocaleString('es')} XP por evento.
              source debe ser <code>asertiva</code>. activity_id se conserva como identificador externo sin mapeo a un catálogo Kairos.
            </p>
            <p>
              occurred_at debe ser ISO 8601 UTC terminado en Z y no anterior al corte seleccionado (mínimo {minimumCutoffDate} UTC). Sin una fecha aprobada en VITE_ASERTIVA_XP_IMPORT_FROM, no se permiten eventos anteriores al día UTC actual. La hora de registro de Kairos se audita por separado.
            </p>
          </div>
        </div>
      </section>

      {!isFirestoreEmulatorEnabled && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-5">
          <p className="font-semibold text-amber-950">
            Esta aplicación no indica que esté conectada al emulador. No cargue datos reales o de prueba por accidente.
          </p>
          <label className="mt-3 block text-sm text-amber-950">
            Para habilitar la importación en este entorno, escriba: <strong>{PRODUCTION_CONFIRMATION}</strong>
            <input
              value={productionConfirmation}
              onChange={event => setProductionConfirmation(event.target.value)}
              className="mt-2 block w-full rounded-md border border-amber-400 bg-white px-3 py-2"
              autoComplete="off"
            />
          </label>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
          <label className="block text-sm font-medium text-gray-700">
            Archivo CSV (UTF-8)
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={event => selectFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full rounded-md border border-gray-300 p-2 text-sm"
            />
            {file && <span className="mt-1 block text-xs text-gray-500">{file.name} · {(file.size / 1024).toFixed(1)} KB</span>}
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Fecha de inicio (UTC)
            <input
              type="date"
              value={cutoffDate}
              min={minimumCutoffDate}
              disabled={busy}
              onChange={event => {
                setCutoffDate(event.target.value);
                setAnalysisReady(false);
                setRows([]);
                setResult(null);
                setBatchId('');
                setBatchStatus('');
                setImportedAt('');
                setProductionConfirmation('');
              }}
              className="mt-2 block w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!file || busy}
            onClick={() => void analyzeFile()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" />
            {busy ? 'Procesando…' : 'Analizar archivo'}
          </button>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-4 w-4" />
            Descargar CSV de ejemplo
          </button>
          <button
            type="button"
            disabled={!analysisReady || rows.length === 0 || busy || !canWriteInCurrentEnvironment}
            onClick={() => void runImport()}
            className="rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy
              ? 'Procesando…'
              : pendingCount > 0
                ? `Acreditar ${pendingCount} eventos`
                : 'Registrar resultado sin acreditar XP'}
          </button>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {result || batchId ? 'Resultado de importación' : 'Revisión previa'}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {rows.length} eventos · {importedCount} importados · {pendingCount} listos · {duplicateCount} ya importados · {rejectedCount} rechazados · {unverifiedCount} sin confirmar · {xpTotal} XP acreditados
              </p>
              {batchId && (
                <p className="mt-1 text-xs text-gray-500">
                  Lote {batchId} · {batchStatus} · Administrador {userProfile?.id} · {importedAt}
                </p>
              )}
            </div>
            {batchId && (
              <button
                type="button"
                onClick={downloadReport}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <Download className="h-4 w-4" />
                Descargar reporte
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                <tr>
                  <th className="px-3 py-2">Fila</th>
                  <th className="px-3 py-2">event_id</th>
                  <th className="px-3 py-2">Estudiante</th>
                  <th className="px-3 py-2">Curso</th>
                  <th className="px-3 py-2">XP</th>
                  <th className="px-3 py-2">Resultado</th>
                  <th className="px-3 py-2">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map(row => (
                  <tr key={`${row.rowNumber}-${row.eventId}`} className={rowClasses(row.outcome)}>
                    <td className="whitespace-nowrap px-3 py-2">{row.rowNumber}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{row.eventId}</td>
                    <td className="whitespace-nowrap px-3 py-2">{row.studentId}</td>
                    <td className="whitespace-nowrap px-3 py-2">{row.courseId}</td>
                    <td className="whitespace-nowrap px-3 py-2">{row.xpText}</td>
                    <td className="whitespace-nowrap px-3 py-2">{outcomeLabel(row.outcome)}</td>
                    <td className="min-w-64 px-3 py-2">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
