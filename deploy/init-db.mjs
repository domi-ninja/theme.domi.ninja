const baseUrl = process.env.TURSO_CONNECTION_URL;
if (!baseUrl) {
  console.error("TURSO_CONNECTION_URL is not set");
  process.exit(1);
}

const endpoint = `${baseUrl.replace(/\/+$/, "")}/v2/pipeline`;
const headers = { "Content-Type": "application/json" };
if (process.env.TURSO_AUTH_TOKEN && process.env.TURSO_AUTH_TOKEN !== "local") {
  headers.Authorization = `Bearer ${process.env.TURSO_AUTH_TOKEN}`;
}

const statements = [
  `CREATE TABLE IF NOT EXISTS shadcn_themes_user (
    id text(255) PRIMARY KEY NOT NULL,
    name text(255) DEFAULT '' NOT NULL,
    email text(255) NOT NULL,
    emailVerified integer,
    image text(255),
    created_at numeric DEFAULT (CURRENT_TIMESTAMP)
  )`,
  `CREATE TABLE IF NOT EXISTS shadcn_themes_account (
    userId text NOT NULL REFERENCES shadcn_themes_user(id) ON DELETE CASCADE,
    type text NOT NULL,
    provider text NOT NULL,
    providerAccountId text NOT NULL,
    refresh_token text,
    access_token text,
    expires_at integer,
    token_type text,
    scope text,
    id_token text,
    session_state text,
    PRIMARY KEY (provider, providerAccountId)
  )`,
  `CREATE TABLE IF NOT EXISTS shadcn_themes_session (
    sessionToken text PRIMARY KEY NOT NULL,
    userId text NOT NULL REFERENCES shadcn_themes_user(id) ON DELETE CASCADE,
    expires integer NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS shadcn_themes_themes (
    id text(255) PRIMARY KEY NOT NULL,
    name text(255) DEFAULT '' NOT NULL,
    config text NOT NULL,
    created_at numeric DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
    userId text(255) NOT NULL,
    isPublic integer DEFAULT 1 NOT NULL,
    stars_count integer DEFAULT 0 NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS themes_name_idx ON shadcn_themes_themes (name)`,
  `CREATE INDEX IF NOT EXISTS themes_userId_idx ON shadcn_themes_themes (userId)`,
  `CREATE INDEX IF NOT EXISTS themes_isPublic_idx ON shadcn_themes_themes (isPublic)`,
  `CREATE INDEX IF NOT EXISTS themes_userId_isPublic_createdAt_idx ON shadcn_themes_themes (userId, isPublic, created_at)`,
  `CREATE TABLE IF NOT EXISTS shadcn_themes_stars (
    userId text(255) NOT NULL,
    themeId text(255) NOT NULL,
    PRIMARY KEY (themeId, userId)
  )`,
  `CREATE INDEX IF NOT EXISTS stars_themeId_idx ON shadcn_themes_stars (themeId)`,
  `CREATE INDEX IF NOT EXISTS stars_userId_idx ON shadcn_themes_stars (userId)`,
  `CREATE TABLE IF NOT EXISTS shadcn_themes_vscodeThemes (
    id text(255) PRIMARY KEY NOT NULL,
    themeId text(255) NOT NULL,
    metadata text NOT NULL,
    installs integer NOT NULL
  )`,
];

const body = JSON.stringify({
  requests: [
    ...statements.map((sql) => ({ type: "execute", stmt: { sql } })),
    { type: "close" },
  ],
});

for (let attempt = 1; attempt <= 20; attempt++) {
  try {
    const res = await fetch(endpoint, { method: "POST", headers, body });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    const failed = (data.results ?? []).find((r) => r.type === "error");
    if (failed) {
      throw new Error(JSON.stringify(failed.error));
    }
    console.log("Database schema initialized:", baseUrl);
    process.exit(0);
  } catch (err) {
    if (attempt === 20) {
      console.error("Failed to initialize database schema:", err);
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}
