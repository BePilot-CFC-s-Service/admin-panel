import { createInitialDemoDb } from './demoData';

const DEMO_DB_STORAGE_KEY = 'bepilot_admin_demo_db_v1';

function loadDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback para estado inicial
  }
  const fresh = createInitialDemoDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignora erro de quota
  }
}

export function resetDemoDb() {
  const fresh = createInitialDemoDb();
  saveDb(fresh);
  return fresh;
}

function createQueryBuilder(table) {
  const state = {
    action: 'select',
    options: {},
    filters: [],
    orderCol: null,
    orderAsc: true,
    limitCount: null,
    payload: null,
    singleMode: null, // 'single' | 'maybeSingle'
  };

  const execute = async () => {
    const db = loadDb();
    const rows = Array.isArray(db[table]) ? [...db[table]] : [];

    const matches = (row) =>
      state.filters.every(([col, val]) => String(row[col]) === String(val));

    if (state.action === 'update') {
      const updated = rows.map((r) => (matches(r) ? { ...r, ...state.payload } : r));
      db[table] = updated;
      saveDb(db);
      return { data: updated.filter(matches), error: null };
    }

    if (state.action === 'delete') {
      const remaining = rows.filter((r) => !matches(r));
      db[table] = remaining;
      saveDb(db);
      return { data: null, error: null };
    }

    let result = rows.filter(matches);

    if (state.orderCol) {
      const col = state.orderCol;
      const asc = state.orderAsc;
      result.sort((a, b) => {
        const va = a[col] ?? '';
        const vb = b[col] ?? '';
        if (va < vb) return asc ? -1 : 1;
        if (va > vb) return asc ? 1 : -1;
        return 0;
      });
    }

    const totalCount = result.length;

    if (state.limitCount != null) {
      result = result.slice(0, state.limitCount);
    }

    if (state.options?.head) {
      return { data: null, count: totalCount, error: null };
    }

    if (state.singleMode === 'single') {
      if (result.length === 0) {
        return { data: null, error: { message: 'Registro não encontrado no modo demo.' } };
      }
      return { data: result[0], error: null };
    }

    if (state.singleMode === 'maybeSingle') {
      return { data: result[0] ?? null, error: null };
    }

    return { data: result, count: totalCount, error: null };
  };

  const builder = {
    select(_cols, options = {}) {
      state.action = 'select';
      state.options = options;
      return builder;
    },
    update(payload) {
      state.action = 'update';
      state.payload = payload;
      return builder;
    },
    delete() {
      state.action = 'delete';
      return builder;
    },
    eq(col, val) {
      state.filters.push([col, val]);
      return builder;
    },
    order(col, { ascending = true } = {}) {
      state.orderCol = col;
      state.orderAsc = ascending;
      return builder;
    },
    limit(n) {
      state.limitCount = n;
      return builder;
    },
    single() {
      state.singleMode = 'single';
      return execute();
    },
    maybeSingle() {
      state.singleMode = 'maybeSingle';
      return execute();
    },
    then(resolve, reject) {
      return execute().then(resolve, reject);
    },
  };

  return builder;
}

export const demoSupabaseClient = {
  from(table) {
    return createQueryBuilder(table);
  },
  storage: {
    from() {
      return {
        async createSignedUrl(path) {
          return { data: { signedUrl: path }, error: null };
        },
        getPublicUrl(path) {
          return { data: { publicUrl: path } };
        },
      };
    },
  },
};
