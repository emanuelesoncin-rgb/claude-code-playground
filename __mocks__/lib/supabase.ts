/**
 * Mock central del cliente Supabase.
 * Expone helpers para configurar respuestas en cada test:
 *
 *   mockSupabaseFrom({ data: [...], error: null })
 *   mockSupabaseAuth({ session: mockSession })
 *   resetSupabaseMocks()
 */

// ── Valores por defecto ───────────────────────────────────────────────────────

export const DEFAULT_SESSION = {
  access_token:  "test-access-token",
  refresh_token: "test-refresh-token",
  user: {
    id:    "user-uuid-1",
    email: "test@segurosmart.app",
    app_metadata:  {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2024-01-01T00:00:00Z",
  },
  expires_in:  3600,
  expires_at:  9999999999,
  token_type:  "bearer",
};

// ── Estado mutable por los helpers ────────────────────────────────────────────

let _fromResult:  { data: any; error: any } = { data: null, error: null };
let _functionResult: { data: any; error: any } = { data: null, error: null };
let _session:     any = null;
let _authError:   any = null;
let _authListener: ((event: string, session: any) => void) | null = null;

// ── Helpers de test ───────────────────────────────────────────────────────────

export function mockSupabaseFrom(result: { data?: any; error?: any } = {}) {
  _fromResult = { data: result.data ?? null, error: result.error ?? null };
}

export function mockSupabaseAuth(opts: { session?: any; error?: any } = {}) {
  _session    = opts.session ?? null;
  _authError  = opts.error   ?? null;
}

export function mockSupabaseFunction(result: { data?: any; error?: any } = {}) {
  _functionResult = { data: result.data ?? null, error: result.error ?? null };
}

export function triggerAuthChange(event: string, session: any) {
  _authListener?.(event, session);
}

export function resetSupabaseMocks() {
  _fromResult     = { data: null, error: null };
  _functionResult = { data: null, error: null };
  _session        = null;
  _authError      = null;
  _authListener   = null;
}

// ── Chainable query builder ───────────────────────────────────────────────────

function makeQueryBuilder(result: { data: any; error: any }) {
  const terminal = () => Promise.resolve(result);
  const chain: any = {
    select:   () => chain,
    insert:   () => chain,
    update:   () => chain,
    upsert:   () => chain,
    delete:   () => chain,
    eq:       () => chain,
    neq:      () => chain,
    lte:      () => chain,
    gte:      () => chain,
    lt:       () => chain,
    gt:       () => chain,
    in:       () => chain,
    order:    () => chain,
    limit:    () => chain,
    range:    () => chain,
    filter:   () => chain,
    returns:  () => chain,
    single:   () => Promise.resolve({ data: Array.isArray(result.data) ? result.data[0] ?? null : result.data, error: result.error }),
    maybeSingle: () => Promise.resolve({ data: Array.isArray(result.data) ? result.data[0] ?? null : result.data, error: result.error }),
    then: (resolve: any) => terminal().then(resolve),
  };
  return chain;
}

// ── Mock del cliente supabase ─────────────────────────────────────────────────

export const supabase = {
  from: jest.fn((_table: string) => makeQueryBuilder(_fromResult)),

  auth: {
    getSession: jest.fn(() =>
      Promise.resolve({ data: { session: _session }, error: _authError })
    ),
    getUser: jest.fn(() =>
      Promise.resolve({ data: { user: _session?.user ?? null }, error: _authError })
    ),
    signInWithPassword: jest.fn(({ email, password }: any) => {
      if (_authError) return Promise.resolve({ data: { session: null, user: null }, error: _authError });
      const session = { ...(DEFAULT_SESSION), user: { ...DEFAULT_SESSION.user, email } };
      return Promise.resolve({ data: { session, user: session.user }, error: null });
    }),
    signUp: jest.fn(() => {
      if (_authError) return Promise.resolve({ data: { session: null, user: null }, error: _authError });
      return Promise.resolve({ data: { session: DEFAULT_SESSION, user: DEFAULT_SESSION.user }, error: null });
    }),
    signOut: jest.fn(() => Promise.resolve({ error: null })),
    resetPasswordForEmail: jest.fn(() =>
      Promise.resolve({ data: {}, error: _authError })
    ),
    updateUser: jest.fn(() =>
      Promise.resolve({ data: { user: DEFAULT_SESSION.user }, error: _authError })
    ),
    resend: jest.fn(() => Promise.resolve({ data: {}, error: _authError })),
    onAuthStateChange: jest.fn((cb: any) => {
      _authListener = cb;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
  },

  storage: {
    from: jest.fn((_bucket: string) => ({
      upload:          jest.fn(() => Promise.resolve({ data: { path: "test/path.pdf" }, error: null })),
      remove:          jest.fn(() => Promise.resolve({ data: [], error: null })),
      createSignedUrl: jest.fn(() => Promise.resolve({ data: { signedUrl: "https://signed.url/test.pdf" }, error: null })),
      download:        jest.fn(() => Promise.resolve({ data: new Blob(["pdf"], { type: "application/pdf" }), error: null })),
    })),
  },

  functions: {
    invoke: jest.fn((_name: string, _opts?: any) => Promise.resolve(_functionResult)),
  },
};
