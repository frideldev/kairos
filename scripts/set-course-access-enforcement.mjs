import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const PRODUCTION_PROJECT_ID = 'kairos-bcc81';

function parseArguments(args) {
  const options = { apply: false, confirmProduction: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === '--apply') {
      options.apply = true;
    } else if (argument === '--confirm-production') {
      options.confirmProduction = true;
    } else if (argument === '--help') {
      options.help = true;
    } else if (argument === '--project' || argument === '--enabled') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Falta el valor para ${argument}`);
      }
      if (argument === '--project') {
        options.projectId = value;
      } else if (value === 'true' || value === 'on') {
        options.enabled = true;
      } else if (value === 'false' || value === 'off') {
        options.enabled = false;
      } else {
        throw new Error('--enabled debe ser true/on o false/off.');
      }
      index += 1;
    } else {
      throw new Error(`Argumento no reconocido: ${argument}`);
    }
  }
  return options;
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(
      'Uso: node scripts/set-course-access-enforcement.mjs --project <id> --enabled <true|false> [--apply] [--confirm-production]'
    );
    console.log('Sin --apply solo muestra la configuración actual y el cambio propuesto.');
    return;
  }
  if (!options.projectId || options.enabled === undefined) {
    throw new Error('Se requieren --project y --enabled; revisa --help.');
  }
  if (options.projectId === PRODUCTION_PROJECT_ID && options.apply && !options.confirmProduction) {
    throw new Error('Para cambiar producción también se requiere --confirm-production.');
  }

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: options.projectId
  });
  const db = getFirestore(app);
  const settingsRef = db.doc('system_settings/course_access');
  const snapshot = await settingsRef.get();
  const current = snapshot.exists ? snapshot.get('enabled') === true : false;
  console.log(JSON.stringify({
    projectId: options.projectId,
    mode: options.apply ? 'apply' : 'dry-run',
    current,
    proposed: options.enabled
  }, null, 2));

  if (!options.apply) {
    return;
  }

  await settingsRef.set({
    enabled: options.enabled,
    updated_at: FieldValue.serverTimestamp()
  }, { merge: true });
  console.log(`Control de acceso por matrícula ${options.enabled ? 'activado' : 'desactivado'}.`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
