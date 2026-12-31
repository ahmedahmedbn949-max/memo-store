import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

// Public (non-secret) Firebase project identifiers used as safe fallback in serverless bundles
// where firebase-applet-config.json may not sit at the expected relative path.
const DEFAULT_PROJECT_ID = 'daring-enigma-n4cnq';
const DEFAULT_DATABASE_ID = 'ai-studio-0b5fe912-ccf6-4701-96a5-35ad35d630f1';

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const envDatabaseId = (process.env.FIRESTORE_DATABASE_ID || process.env.VITE_FIRESTORE_DATABASE_ID || '').trim();

  if (envProjectId) {
    return {
      projectId: envProjectId,
      firestoreDatabaseId: envDatabaseId || DEFAULT_DATABASE_ID,
    };
  }

  let currentDir = process.cwd();
  try {
    currentDir = path.dirname(fileURLToPath(import.meta.url));
  } catch {
    // Ignore if import.meta.url cannot be converted in a bundled runtime
  }

  const candidatePaths = [
    path.resolve(currentDir, '..', 'firebase-applet-config.json'),
    path.resolve(currentDir, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
  ];

  for (const candidate of candidatePaths) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as Partial<FirebaseAppletConfig>;
      if (parsed && typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return {
          projectId: parsed.projectId.trim(),
          firestoreDatabaseId:
            typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
              ? parsed.firestoreDatabaseId.trim()
              : DEFAULT_DATABASE_ID,
        };
      }
    } catch {
      // Try next candidate path; never crash server cold start on unreadable config file
    }
  }

  return {
    projectId: DEFAULT_PROJECT_ID,
    firestoreDatabaseId: envDatabaseId || DEFAULT_DATABASE_ID,
  };
}

const resolved = loadFirebaseAppletConfig();

export const FIREBASE_PROJECT_ID = resolved.projectId;
export const FIRESTORE_DATABASE_ID = resolved.firestoreDatabaseId || '(default)';
export const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
