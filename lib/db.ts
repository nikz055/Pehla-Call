import { mkdirSync } from "node:fs";
import { createClient, type Client } from "@libsql/client";

/** Turso when hosted, a local file otherwise. Both speak the same SQL. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    workspace TEXT NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    jd TEXT NOT NULL,
    requirements TEXT NOT NULL,
    brief_version INTEGER NOT NULL DEFAULT 1,
    slots INTEGER NOT NULL DEFAULT 5,
    posting TEXT,
    published_at INTEGER,
    is_sample INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS roles_by_workspace ON roles (workspace, created_at)`,
  `CREATE TABLE IF NOT EXISTS candidates (
    id TEXT PRIMARY KEY,
    role_id TEXT NOT NULL REFERENCES roles (id),
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    file_name TEXT NOT NULL,
    source TEXT NOT NULL,
    text TEXT NOT NULL,
    text_hash TEXT NOT NULL,
    screened_version INTEGER,
    claimed_at INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    headline TEXT NOT NULL DEFAULT '',
    findings TEXT NOT NULL DEFAULT '[]',
    call_brief TEXT,
    decision TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE (role_id, text_hash)
  )`,
  `CREATE TABLE IF NOT EXISTS usage (
    who TEXT NOT NULL,
    day TEXT NOT NULL,
    calls INTEGER NOT NULL,
    PRIMARY KEY (who, day)
  )`,
];

let ready: Promise<Client> | null = null;

export function db(): Promise<Client> {
  ready ??= open().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

async function open(): Promise<Client> {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) mkdirSync("data", { recursive: true });
  const client = createClient(
    url ? { url, authToken: process.env.TURSO_AUTH_TOKEN } : { url: "file:data/pehla-call.db" },
  );
  await client.batch(SCHEMA, "write");
  return client;
}
