-- Locabey Editor: the websites of our clients, the accounts that can edit their menu, and the changes waiting to be
-- published. The published menu itself lives in the repository of each website (content/carte.json).
-- Dates are in milliseconds.

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT,
  -- NULL until the account is activated.
  password_hash TEXT,
  -- 1: us, with access to every site.
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

-- Tokens are stored as HMAC(SESSION_SECRET, token), never in clear.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- One-time links to choose a password: activation, or forgotten password. One per account at most.
CREATE TABLE access_links (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX access_links_user ON access_links (user_id);

-- Fixed-window counters (sign-in, photos, publications).
CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE sites (
  id INTEGER PRIMARY KEY,
  -- Address of its menu in the app: /carte/<slug>.
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  -- Origin of the public website ("https://www.maison-l.fr").
  public_url TEXT NOT NULL,
  -- "owner/name" on GitHub. NULL: the site is only listed, its menu cannot be edited yet.
  repo TEXT,
  -- The branch Cloudflare puts online.
  branch TEXT NOT NULL DEFAULT 'main',
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

-- Who can edit the menu of which site.
CREATE TABLE site_members (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  site_id INTEGER NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, site_id)
);
CREATE INDEX site_members_site ON site_members (site_id);

CREATE TABLE menu_drafts (
  site_id INTEGER PRIMARY KEY REFERENCES sites (id) ON DELETE CASCADE,
  -- The published menu the draft starts from: its commit, the git id of the file and its content (JSON).
  base_commit TEXT NOT NULL,
  base_blob TEXT NOT NULL,
  base TEXT NOT NULL,
  -- The menu with the changes not online yet (JSON). Same as `base` when there are none.
  content TEXT NOT NULL,
  -- Goes up with every save, so that two saves at the same moment cannot erase each other.
  revision INTEGER NOT NULL DEFAULT 1,
  -- Number of texts of `base` waiting for a translation.
  untranslated INTEGER NOT NULL DEFAULT 0,
  -- Last comparison with GitHub.
  checked_at INTEGER NOT NULL
);

-- Photos added to the draft, until the publication moves them to the repository. Base64 JPEG, as GitHub takes them.
CREATE TABLE menu_photos (
  id TEXT PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
  small TEXT NOT NULL,
  large TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX menu_photos_site ON menu_photos (site_id, created_at);

CREATE TABLE publications (
  -- Also written in public/carte-photos/version.json: the website serving this number means it is online.
  id INTEGER PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('menu', 'translations', 'test')),
  -- Known here only: the commits, often public, carry no name.
  user_id INTEGER REFERENCES users (id) ON DELETE SET NULL,
  -- Commit of the publication, and the one just before it (to go back to). NULL until GitHub has accepted it.
  commit_sha TEXT,
  parent_sha TEXT,
  -- JSON array of sentences, in French.
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'building' CHECK (status IN ('building', 'live', 'failed')),
  -- When failed: 'github' (refused), 'build' (failed), 'no_build' (never started), 'not_live' (built, not visible).
  error TEXT,
  -- Page of the build on Cloudflare.
  details_url TEXT,
  created_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX publications_site ON publications (site_id, id);

-- Our own GitHub App (one row), created from the admin and installed on the repositories of the websites.
CREATE TABLE github_app (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  app_id INTEGER NOT NULL,
  slug TEXT NOT NULL,
  -- AES-GCM encrypted with ENCRYPTION_KEY.
  private_key_enc TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
