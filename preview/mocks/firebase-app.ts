export type FirebaseApp = { name: string };

export function initializeApp(_config?: unknown, name = '[DEFAULT]'): FirebaseApp {
  return { name };
}

export function getApps(): FirebaseApp[] {
  return [];
}
