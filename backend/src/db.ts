import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient as createLibsqlClient } from '@libsql/client';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// --- Environment Hardening ---
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../.env');

// Try loading local .env, but don't fail if missing (expected in production/Docker)
dotenv.config();
dotenv.config({ path: envPath });

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Safely initialize Supabase only if credentials exist
export const supabase = (supabaseUrl && supabaseKey) 
  ? createSupabaseClient(supabaseUrl, supabaseKey)
  : null as any;

let db: any = null;
let tursoClient: any = null;

export async function initDB() {
  const tursoUrl = (process.env.TURSO_DATABASE_URL || '').replace(/\s/g, '');
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || '').replace(/\s/g, '');

  if (!tursoUrl || !tursoToken) {
    console.log('🏠 No Turso credentials found. Using local SQLite...');
    // DB path resolution: try __dirname first (dist/), then CWD, then parent of CWD
    const possiblePaths = [
      path.resolve(__dirname, 'marketbeacon.db'),         // <dist>/
      path.resolve(process.cwd(), 'marketbeacon.db'),      // <cwd>/
      path.resolve(process.cwd(), '..', 'marketbeacon.db'), // <cwd>/../ (deploy structure)
    ];
    let dbPath = 'file:marketbeacon.db'; // fallback
    for (const p of possiblePaths) {
      try {
        if (fs.existsSync(p)) { dbPath = `file:${p}`; break; }
      } catch {}
    }
    if (process.env.SQLITE_DATABASE_PATH) dbPath = `file:${path.resolve(process.env.SQLITE_DATABASE_PATH)}`;
    console.log(`📁 DB path: ${dbPath}`);
    tursoClient = createLibsqlClient({
      url: dbPath,
    });
  } else {
    console.log('☁️ Connecting to Turso Cloud Database...');
    tursoClient = createLibsqlClient({
      url: tursoUrl,
      authToken: tursoToken,
    });
  }

  // Create Tables (Compatible with both Turso and Local LibSQL)
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      mobile TEXT UNIQUE,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      tier TEXT DEFAULT 'free',
      subscription_expiry DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await tursoClient.execute(`
    ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1
  `).catch(() => {});
  await tursoClient.execute(`
    ALTER TABLE users ADD COLUMN twofa_secret TEXT
  `).catch(() => {});
  await tursoClient.execute(`
    ALTER TABLE users ADD COLUMN twofa_enabled INTEGER DEFAULT 0
  `).catch(() => {});
  await tursoClient.execute(`
    ALTER TABLE users ADD COLUMN pin_hash TEXT
  `).catch(() => {});
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS upgrade_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      requested_tier TEXT NOT NULL,
      billing_cycle TEXT DEFAULT 'monthly',
      transaction_id TEXT UNIQUE NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS razorpay_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      requested_tier TEXT NOT NULL,
      billing_cycle TEXT NOT NULL,
      amount_paise INTEGER NOT NULL,
      status TEXT DEFAULT 'created',
      payment_id TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      verified_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS stock_snapshots (
      symbol TEXT PRIMARY KEY,
      data JSON NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ensure new columns exist for existing databases
  const alterColumns = [
    'ALTER TABLE users ADD COLUMN role TEXT DEFAULT "user"',
    'ALTER TABLE users ADD COLUMN tier TEXT DEFAULT "free"',
    'ALTER TABLE users ADD COLUMN mobile TEXT UNIQUE',
    'ALTER TABLE users ADD COLUMN subscription_expiry DATETIME',
    'ALTER TABLE users ADD COLUMN subscription_start DATETIME',
    'ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1',
    'ALTER TABLE upgrade_requests ADD COLUMN billing_cycle TEXT DEFAULT "monthly"',
    'ALTER TABLE trades ADD COLUMN target_price REAL',
    'ALTER TABLE trades ADD COLUMN stop_loss REAL',
    'ALTER TABLE feedback ADD COLUMN reply_text TEXT',
    'ALTER TABLE feedback ADD COLUMN replied_at DATETIME',
    `CREATE TABLE IF NOT EXISTS vouchers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      tier TEXT DEFAULT "alpha",
      duration_days INTEGER DEFAULT 7,
      max_uses INTEGER DEFAULT 100,
      current_uses INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS voucher_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_id INTEGER,
      user_id INTEGER,
      redeemed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (voucher_id) REFERENCES vouchers (id),
      FOREIGN KEY (user_id) REFERENCES users (id),
      UNIQUE(voucher_id, user_id)
    )`
  ];

  for (const sql of alterColumns) {
    try {
      await tursoClient.execute(sql);
    } catch (e) {
      // Ignore errors if columns already exist
    }
  }

  // ── Robust column existence check for `mobile` and `subscription_start` ──
  // Some older databases may not have these columns. The ALTER TABLE
  // above silently fails if the column exists, but if the table was created
  // by an even older version without the column, we need to add it.
  try {
    const cols = await tursoClient.execute('PRAGMA table_info(users)');
    const columnNames = cols.rows.map((r: any) => r[1] as string);
    if (!columnNames.includes('mobile')) {
      try {
        await tursoClient.execute('ALTER TABLE users ADD COLUMN mobile TEXT');
        console.log('🔧 Added missing `mobile` column to users table');
      } catch (alterErr: any) {
        // Try without UNIQUE constraint if first attempt failed
        if (alterErr.message?.includes('UNIQUE')) {
          await tursoClient.execute('ALTER TABLE users ADD COLUMN mobile TEXT');
          console.log('🔧 Added missing `mobile` column (without UNIQUE) to users table');
        }
      }
    }
    if (!columnNames.includes('subscription_start')) {
      await tursoClient.execute('ALTER TABLE users ADD COLUMN subscription_start DATETIME');
      console.log('🔧 Added missing `subscription_start` column to users table');
    }
  } catch (e: any) {
    console.warn('⚠️ Could not verify/add columns:', e.message);
  }

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS watchlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      symbol TEXT NOT NULL,
      quantity INTEGER DEFAULT 0,
      buy_price REAL DEFAULT 0.0,
      added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, symbol),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      rating INTEGER,
      disposition TEXT,
      comment TEXT,
      reply_text TEXT,
      replied_at DATETIME,
      timestamp TEXT,
      url TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'system',
      unread BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS analyst_reviews (
      symbol TEXT PRIMARY KEY,
      reason_bucket TEXT DEFAULT 'unknown',
      reason_text TEXT,
      reason_still_active BOOLEAN DEFAULT 1,
      future_growth_prospect BOOLEAN DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      segment TEXT DEFAULT 'retail',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      tier_requested TEXT DEFAULT 'alpha',
      status TEXT DEFAULT 'pending',
      voucher_code TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS blog_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      meta_description TEXT,
      content TEXT NOT NULL,
      tag TEXT DEFAULT 'General',
      tag_color TEXT DEFAULT 'text-blue-400 bg-blue-400/10 border-blue-400/20',
      read_time TEXT DEFAULT '5 min read',
      date TEXT NOT NULL,
      key_takeaways TEXT DEFAULT '[]',
      related_slug TEXT,
      related_title TEXT,
      author_name TEXT DEFAULT 'Diwakar Singh',
      author_slug TEXT DEFAULT 'author-diwakar-singh',
      image_url TEXT DEFAULT '/og-preview.png',
      cluster TEXT DEFAULT 'General',
      canonical_target TEXT,
      published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  try {
    const blogCols = await tursoClient.execute('PRAGMA table_info(blog_posts)');
    const blogColNames = blogCols.rows.map((r: any) => r[1] as string);
    const blogMigrations: Array<[string, string]> = [
      ['author_name', "ALTER TABLE blog_posts ADD COLUMN author_name TEXT DEFAULT 'Diwakar Singh'"],
      ['author_slug', "ALTER TABLE blog_posts ADD COLUMN author_slug TEXT DEFAULT 'author-diwakar-singh'"],
      ['image_url', "ALTER TABLE blog_posts ADD COLUMN image_url TEXT DEFAULT '/og-preview.png'"],
      ['cluster', "ALTER TABLE blog_posts ADD COLUMN cluster TEXT DEFAULT 'General'"],
      ['updated_at', 'ALTER TABLE blog_posts ADD COLUMN updated_at DATETIME'],
      ['canonical_target', 'ALTER TABLE blog_posts ADD COLUMN canonical_target TEXT'],
    ];
    for (const [colName, sql] of blogMigrations) {
      if (!blogColNames.includes(colName)) {
        await tursoClient.execute(sql).catch(() => {});
      }
    }
  } catch (e: any) {
    console.warn('⚠️ Could not verify/migrate blog_posts columns:', e.message);
  }

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      symbol TEXT NOT NULL,
      status TEXT DEFAULT 'OPEN',
      entry_date TEXT NOT NULL,
      entry_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      target_price REAL,
      stop_loss REAL,
      level TEXT DEFAULT 'A',
      exit_date TEXT,
      exit_price REAL,
      strategy TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS portfolios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      total_capital REAL NOT NULL,
      stocks_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )
  `);

  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS telegram_notified_signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      strategy TEXT NOT NULL,
      tranche TEXT NOT NULL,
      notified_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(symbol, strategy, tranche)
    )
  `);

  // Growth Lab — async analysis runs (admin-only tool). Each run stores the
  // submitted symbol list, the per-stock GrowthMetrics results, and a status
  // ('running' | 'complete' | 'failed'). The full results_json is kept so the
  // admin can re-open any past run without re-scraping.
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS growth_lab_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbols_json TEXT NOT NULL,
      results_json TEXT,
      status TEXT DEFAULT 'running',
      total INTEGER DEFAULT 0,
      done INTEGER DEFAULT 0,
      pass_count INTEGER DEFAULT 0,
      watch_count INTEGER DEFAULT 0,
      reject_count INTEGER DEFAULT 0,
      error_message TEXT,
      quarter TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `);

  // Published quarterly lists — one row per published quarter. Each PUBLISHED
  // list is a snapshot of pass/watch symbols at that moment, kept for archive +
  // for tracking "names that consistently pass across quarters". The
  // individual GrowthMetrics per stock are stored in results_json.
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS growth_picks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quarter TEXT NOT NULL,
      label TEXT NOT NULL,
      results_json TEXT NOT NULL,
      pass_count INTEGER DEFAULT 0,
      watch_count INTEGER DEFAULT 0,
      reject_count INTEGER DEFAULT 0,
      published_by INTEGER,
      published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(quarter),
      FOREIGN KEY (published_by) REFERENCES users(id)
    )
  `);

  const withTimeout = async <T>(promise: Promise<T>, ms: number = 10000): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`DB query timed out after ${ms}ms`)), ms);
      promise.then(v => { clearTimeout(timer); resolve(v); }).catch(e => { clearTimeout(timer); reject(e); });
    });
  };

  db = {
    get: async (sql: string, params: any[] = []) => {
      const result: any = await withTimeout(tursoClient!.execute({ sql, args: params }), 10000);
      return result.rows[0] ? Object.fromEntries(result.columns.map((col: any, i: any) => [col, result.rows[0][i]])) : null;
    },
    all: async (sql: string, params: any[] = []) => {
      const result: any = await withTimeout(tursoClient!.execute({ sql, args: params }), 10000);
      return result.rows.map((row: any) => Object.fromEntries(result.columns.map((col: any, i: any) => [col, row[i]])));
    },
    run: async (sql: string, params: any[] = []) => {
      const result: any = await withTimeout(tursoClient!.execute({ sql, args: params }), 10000);
      return { lastID: Number(result.lastInsertRowid), changes: result.rowsAffected };
    },
    exec: async (sql: string) => {
      return await withTimeout(tursoClient!.execute(sql), 10000);
    },
    close: () => tursoClient?.close(),
    transaction: async (work: (tx: any) => Promise<any>) => {
      const connection = await tursoClient.transaction('write');
      const tx = {
        get: async (sql: string, args: any[] = []) => {
          const result = await connection.execute({ sql, args });
          return result.rows[0] ? Object.fromEntries(result.columns.map((col: string, i: number) => [col, result.rows[0][i]])) : null;
        },
        run: async (sql: string, args: any[] = []) => {
          const result = await connection.execute({ sql, args });
          return { lastID: Number(result.lastInsertRowid), changes: result.rowsAffected };
        },
      };
      try { const result = await work(tx); await connection.commit(); return result; }
      catch (error) { await connection.rollback(); throw error; }
      finally { connection.close(); }
    },
    batch: async (queries: any[]) => {
      return await withTimeout(tursoClient!.batch(queries), 15000);
    }
  };

  // ── Secondary indexes for production performance ──────────────────
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_user_id ON trades(user_id)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_entry_date ON trades(entry_date)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_portfolios_user_id ON portfolios(user_id)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_lab_runs_created_at ON growth_lab_runs(created_at)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_lab_runs_status ON growth_lab_runs(status)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_picks_quarter ON growth_picks(quarter)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON admin_audit_log(created_at)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_leads_leadpushdate ON leads(leadpushdate)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON payment_transactions(user_id)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_stock_snapshots_symbol ON stock_snapshots(symbol)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_blog_posts_cluster ON blog_posts(cluster)`).catch(() => {});
  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_blog_posts_canonical_target ON blog_posts(canonical_target)`).catch(() => {});
  console.log('✅ SQLite/Turso Integration Active!');

  // ── Admin Audit Log table ──────────────────────────────────────────────
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL,
      admin_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_user_id INTEGER,
      target_email TEXT,
      old_value TEXT,
      new_value TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (admin_id) REFERENCES users(id)
    )
  `).catch(() => {});

  // ── Payment transactions table ────────────────────────────────────────
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount REAL,
      currency TEXT DEFAULT 'INR',
      payment_method TEXT,
      transaction_ref TEXT,
      status TEXT DEFAULT 'pending',
      verified INTEGER DEFAULT 0,
      verified_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `).catch(() => {});

  // Seed the ALPHA7 voucher code — reduced to 500 max uses (was 10000)
  try {
    const existing = await db.get('SELECT id FROM vouchers WHERE code = ?', ['ALPHA7']);
    if (!existing) {
      await db.run(
        'INSERT INTO vouchers (code, tier, duration_days, max_uses, current_uses, is_active) VALUES (?, ?, ?, ?, 0, 1)',
        ['ALPHA7', 'alpha', 7, 500]
      );
      console.log('🎁 Seeded ALPHA7 voucher (7-day trial, max 500 uses).');
    } else {
      // Clamp existing ALPHA7 max_uses from 10000 to 500
      await db.run('UPDATE vouchers SET max_uses = MIN(max_uses, 500) WHERE code = ? AND max_uses > 500', ['ALPHA7']);
    }
  } catch (e: any) {
    console.error('Failed to seed ALPHA7 voucher:', e.message);
  }

  // ── Scan Jobs table for cron tracking ────────────────────────────────────
  await tursoClient.execute(`
    CREATE TABLE IF NOT EXISTS scan_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      total_symbols INTEGER DEFAULT 0,
      qualified INTEGER DEFAULT 0,
      failed INTEGER DEFAULT 0,
      skipped INTEGER DEFAULT 0,
      job_type TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(date, job_type)
    )
  `).catch(() => {});

  return db;
}

/**
 * Record or update a scan job entry for cron tracking
 */
export async function appendScanJobRecord(
  date: string,
  totalSymbols: number,
  qualified: number,
  failed: number,
  skipped: number,
  jobType: string
) {
  if (!db) throw new Error('Database not initialized. Call initDB() first.');
  await db.run(
    `INSERT INTO scan_jobs (date, total_symbols, qualified, failed, skipped, job_type)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(date, job_type) DO UPDATE SET
       total_symbols = excluded.total_symbols,
       qualified = excluded.qualified,
       failed = excluded.failed,
       skipped = excluded.skipped`,
    [date, totalSymbols, qualified, failed, skipped, jobType]
  );
}

export function getDB() {
  if (!db) throw new Error('Database not initialized. Call initDB() first.');
  return db;
}
