import { store } from '../seed';

type DocRef = { col: string; id: string };
type CollectionRef = { col: string };
type Constraint =
  | { type: 'where'; field: string; op: string; value: unknown }
  | { type: 'orderBy'; field: string; dir: string }
  | { type: 'limit'; n: number };

export function getFirestore(_app?: unknown, _dbId?: string) {
  return { __mock: true };
}

export function doc(_db: unknown, col: string, id: string): DocRef {
  return { col, id };
}

export function collection(_db: unknown, col: string): CollectionRef {
  return { col };
}

export function query(base: CollectionRef, ...constraints: Constraint[]) {
  return { base, constraints };
}

export function where(field: string, op: string, value: unknown): Constraint {
  return { type: 'where', field, op, value };
}

export function orderBy(field: string, dir: 'asc' | 'desc' = 'asc'): Constraint {
  return { type: 'orderBy', field, dir };
}

export function limit(n: number): Constraint {
  return { type: 'limit', n };
}

function snapshot(ref: DocRef) {
  const data = store.get(`${ref.col}/${ref.id}`);
  return {
    id: ref.id,
    exists: () => Boolean(data),
    data: () => (data ? { ...data } : undefined),
  };
}

export async function getDoc(ref: DocRef) {
  return snapshot(ref);
}

export async function getDocFromServer(ref: DocRef) {
  return snapshot(ref);
}

export async function getDocs(q: { base: CollectionRef; constraints: Constraint[] }) {
  const prefix = `${q.base.col}/`;
  let rows = [...store.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, value]) => ({ id: key.slice(prefix.length), data: { ...value } }));

  let max = Infinity;
  let order: { field: string; dir: string } | null = null;
  for (const constraint of q.constraints ?? []) {
    if (constraint.type === 'where') {
      rows = rows.filter((row) => {
        const value = row.data[constraint.field];
        if (constraint.op === '==') return value === constraint.value;
        if (constraint.op === '!=') return value !== constraint.value;
        return true;
      });
    } else if (constraint.type === 'orderBy') {
      order = { field: constraint.field, dir: constraint.dir };
    } else if (constraint.type === 'limit') {
      max = constraint.n;
    }
  }
  if (order) {
    const { field, dir } = order;
    rows.sort((a, b) => (a.data[field] > b.data[field] ? 1 : a.data[field] < b.data[field] ? -1 : 0) * (dir === 'desc' ? -1 : 1));
  }
  rows = rows.slice(0, max);

  return {
    docs: rows.map((row) => ({
      id: row.id,
      exists: () => true,
      data: () => row.data,
    })),
  };
}

export async function setDoc(ref: DocRef, data: Record<string, any>) {
  store.set(`${ref.col}/${ref.id}`, { ...data });
}

export async function updateDoc(ref: DocRef, data: Record<string, any>) {
  const key = `${ref.col}/${ref.id}`;
  const existing = store.get(key);
  if (!existing) throw new Error(`No document to update: ${key}`);
  store.set(key, { ...existing, ...data });
}

export async function deleteDoc(ref: DocRef) {
  store.delete(`${ref.col}/${ref.id}`);
}

export function writeBatch(_db: unknown) {
  const ops: Array<() => void> = [];
  return {
    set(ref: DocRef, data: Record<string, any>) {
      ops.push(() => store.set(`${ref.col}/${ref.id}`, { ...data }));
    },
    update(ref: DocRef, data: Record<string, any>) {
      ops.push(() => {
        const key = `${ref.col}/${ref.id}`;
        store.set(key, { ...(store.get(key) ?? {}), ...data });
      });
    },
    delete(ref: DocRef) {
      ops.push(() => store.delete(`${ref.col}/${ref.id}`));
    },
    async commit() {
      for (const op of ops) op();
    },
  };
}

export const serverTimestamp = () => new Date();
