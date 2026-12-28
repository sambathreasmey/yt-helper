"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Download, Eye, EyeOff, RefreshCw, Send, ShieldCheck } from "@/components/icons";
import { BottomSheet } from "@/components/bottom-sheet";
import { SheetTabs } from "@/components/sheet-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  downloadDatabaseBackupFile,
  getDatabaseBackupTables,
  restoreDatabaseBackupFile,
  sendDatabaseBackupToTelegram,
  verifyDatabaseBackupFile,
  type BackupFormat,
  type BackupRestoreResult,
  type BackupVerifyReport,
} from "@/services/dashboard-api";

export const DB_BACKUP_TABLES_QUERY_KEY = ["admin-db-backup-tables"] as const;
const LAST_BACKUP_STORAGE_KEY = "admin.last_db_backup";

type BackupTab = "backup" | "restore";

interface LastBackupRecord {
  at: string;
  filename: string;
  tableCount: number;
  totalRows: number;
  sizeBytes: number;
  encrypted: boolean;
  channel: "download" | "telegram";
}

const FORMAT_OPTIONS: Array<{ id: BackupFormat; label: string; hint: string }> = [
  {
    id: "zip.enc",
    label: "Encrypted ZIP",
    hint: "AES-256-GCM encrypted ZIP (SQL + JSON + SHA-256). Best & safest for personal Telegram.",
  },
  {
    id: "zip",
    label: "Plain ZIP",
    hint: "Unencrypted ZIP (full_restore.sql + per-table JSON + SHA-256 manifest).",
  },
  {
    id: "sql.gz",
    label: "SQL (.sql.gz)",
    hint: "Compressed consistent MySQL dump for direct 1-command CLI restore.",
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function readLastBackup(): LastBackupRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastBackupRecord>;
    if (!parsed || typeof parsed.at !== "string" || typeof parsed.filename !== "string") return null;
    return {
      at: parsed.at,
      filename: parsed.filename,
      tableCount: Number(parsed.tableCount) || 0,
      totalRows: Number(parsed.totalRows) || 0,
      sizeBytes: Number(parsed.sizeBytes) || 0,
      encrypted: Boolean(parsed.encrypted),
      channel: parsed.channel === "telegram" ? "telegram" : "download",
    };
  } catch {
    return null;
  }
}

function saveLastBackup(record: LastBackupRecord) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function useDatabaseInventoryQuery(enabled = true) {
  return useQuery({
    queryKey: DB_BACKUP_TABLES_QUERY_KEY,
    queryFn: async () => {
      const res = await getDatabaseBackupTables();
      if (!res.ok || !res.data) {
        throw new Error(res.message || "Unable to load database tables");
      }
      return res.data;
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

function DatabaseBackupBody({ onSaved }: { onSaved: (message: string) => void }) {
  const queryClient = useQueryClient();
  const inventoryQuery = useDatabaseInventoryQuery(true);
  const inventory = inventoryQuery.data;

  const [tab, setTab] = useState<BackupTab>("backup");
  const [format, setFormat] = useState<BackupFormat>("zip.enc");
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [selectAll, setSelectAll] = useState(true);
  const [selectedSet, setSelectedSet] = useState<string[]>([]);
  const [chatId, setChatId] = useState("");
  const [lastBackup, setLastBackup] = useState<LastBackupRecord | null>(() => readLastBackup());

  // Restore tab state
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState("");
  const [verifyReport, setVerifyReport] = useState<BackupVerifyReport | null>(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [safetyBackupFirst, setSafetyBackupFirst] = useState(true);
  const [restoreResult, setRestoreResult] = useState<BackupRestoreResult | null>(null);

  useEffect(() => {
    if (inventory && selectedSet.length === 0) {
      setSelectedSet(inventory.tables.map((t) => t.name));
    }
  }, [inventory, selectedSet.length]);

  const targetTables = useMemo(() => {
    if (selectAll || !inventory) return undefined;
    return selectedSet;
  }, [inventory, selectAll, selectedSet]);

  const selectedCount = selectAll ? (inventory?.table_count ?? 0) : selectedSet.length;
  const serverKeyReady = Boolean(inventory?.encryption_key_configured);
  const needsPassphrase = format === "zip.enc" && !serverKeyReady && passphrase.trim().length < 8;

  const downloadMutation = useMutation({
    mutationFn: async () => {
      const res = await downloadDatabaseBackupFile(format, targetTables, passphrase);
      if (!res.ok || !res.data) {
        throw new Error(res.message || "Unable to download backup");
      }
      return res.data;
    },
    onSuccess: (meta) => {
      const record: LastBackupRecord = {
        at: new Date().toISOString(),
        filename: meta.filename,
        tableCount: meta.tableCount || selectedCount,
        totalRows: meta.totalRows,
        sizeBytes: meta.sizeBytes,
        encrypted: meta.encrypted,
        channel: "download",
      };
      saveLastBackup(record);
      setLastBackup(record);
      onSaved(`Downloaded ${meta.filename} (${formatBytes(meta.sizeBytes)})`);
    },
  });

  const telegramMutation = useMutation({
    mutationFn: async () => {
      const res = await sendDatabaseBackupToTelegram({
        format,
        tables: targetTables,
        chat_id: chatId.trim() || undefined,
        passphrase: passphrase.trim() || undefined,
      });
      if (!res.ok || !res.data) {
        throw new Error(res.message || "Unable to send backup to Telegram");
      }
      return res.data;
    },
    onSuccess: (meta) => {
      const record: LastBackupRecord = {
        at: meta.exported_at_utc,
        filename: meta.filename,
        tableCount: meta.table_count,
        totalRows: meta.total_rows,
        sizeBytes: meta.size_bytes,
        encrypted: meta.encrypted,
        channel: "telegram",
      };
      saveLastBackup(record);
      setLastBackup(record);
      onSaved(
        `${meta.encrypted ? "Encrypted backup" : "Backup"} sent to Telegram (${meta.table_count} tables · ${formatBytes(meta.size_bytes)})`,
      );
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      if (!restoreFile) throw new Error("Choose a backup file first");
      const res = await verifyDatabaseBackupFile(restoreFile, restorePassphrase);
      if (!res.ok || !res.data) {
        throw new Error(res.message || "Backup verification failed");
      }
      return res.data;
    },
    onSuccess: (report) => {
      setVerifyReport(report);
      setRestoreResult(null);
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async () => {
      if (!restoreFile) throw new Error("Choose a backup file first");
      const res = await restoreDatabaseBackupFile({
        file: restoreFile,
        passphrase: restorePassphrase,
        confirm: restoreConfirmText.trim(),
        safetyBackupTelegram: safetyBackupFirst,
        safetyChatId: chatId.trim() || undefined,
      });
      if (!res.ok || !res.data) {
        throw new Error(res.message || "Database restore failed");
      }
      return res.data;
    },
    onSuccess: async (result) => {
      setRestoreResult(result);
      setRestoreConfirmText("");
      await queryClient.invalidateQueries({ queryKey: DB_BACKUP_TABLES_QUERY_KEY });
      onSaved(
        result.verified_exact_match
          ? `Restored & verified ${result.tables_verified.length} tables with 100% row match.`
          : `Restored (${result.statements_executed} statements executed). Review table counts.`,
      );
    },
  });

  const busy =
    downloadMutation.isPending
    || telegramMutation.isPending
    || verifyMutation.isPending
    || restoreMutation.isPending;
  const activeFormat = FORMAT_OPTIONS.find((item) => item.id === format) ?? FORMAT_OPTIONS[0];

  const toggleTable = (name: string) => {
    setSelectAll(false);
    setSelectedSet((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  return (
    <div className="space-y-3.5">
      <SheetTabs
        onChange={setTab}
        tabs={[
          { id: "backup", label: "Create Backup" },
          { id: "restore", label: "Verify & Restore" },
        ]}
        value={tab}
      />

      {tab === "backup" ? (
        <div className="space-y-3.5">
          {/* Live DB summary strip */}
          <div className="admin-backup-summary">
            <div>
              <span>Database</span>
              <strong>{inventory?.database ?? "Loading…"}</strong>
            </div>
            <div>
              <span>Tables</span>
              <strong className="tabular-nums">{inventory ? inventory.table_count : "—"}</strong>
            </div>
            <div>
              <span>Est. Rows</span>
              <strong className="tabular-nums">{inventory ? inventory.total_rows.toLocaleString() : "—"}</strong>
            </div>
            <div>
              <span>Storage</span>
              <strong className="tabular-nums">{inventory ? formatBytes(inventory.total_size_bytes) : "—"}</strong>
            </div>
          </div>

          {lastBackup && (
            <div className="admin-backup-receipt">
              <Check aria-hidden="true" size={14} />
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-xs">
                  {lastBackup.encrypted ? "🔒 " : ""}
                  {lastBackup.filename}
                </strong>
                <small className="text-[11px] text-muted">
                  Last {lastBackup.channel === "telegram" ? "personal Telegram" : "local"} backup ·{" "}
                  {new Date(lastBackup.at).toLocaleString()} · {lastBackup.tableCount} tables ·{" "}
                  {formatBytes(lastBackup.sizeBytes)}
                </small>
              </div>
            </div>
          )}

          {/* Format selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-muted">Backup format</span>
            <div className="admin-backup-formats" role="radiogroup" aria-label="Backup format">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  aria-checked={format === opt.id}
                  className="admin-backup-format-btn"
                  data-active={format === opt.id ? "true" : "false"}
                  key={opt.id}
                  onClick={() => setFormat(opt.id)}
                  role="radio"
                  type="button"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted">{activeFormat.hint}</p>
          </div>

          {/* Encryption passphrase for .zip.enc */}
          {format === "zip.enc" && (
            <div className="space-y-1">
              <span className="block text-xs font-semibold text-muted">
                AES-256-GCM encryption passphrase{" "}
                {serverKeyReady ? "(optional — server key configured)" : "(min 8 characters, required)"}
              </span>
              <div className="relative flex items-center">
                <Input
                  autoComplete="new-password"
                  className="pr-10"
                  onChange={(event) => setPassphrase(event.target.value)}
                  placeholder={serverKeyReady ? "Leave blank to use server key or override" : "Enter strong backup passphrase"}
                  type={showPassphrase ? "text" : "password"}
                  value={passphrase}
                />
                <button
                  aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
                  className="absolute right-2.5 text-muted hover:text-foreground"
                  onClick={() => setShowPassphrase((v) => !v)}
                  type="button"
                >
                  {showPassphrase ? <EyeOff aria-hidden="true" size={16} /> : <Eye aria-hidden="true" size={16} />}
                </button>
              </div>
              <p className="text-[11px] text-muted">
                Save this passphrase safely — encrypted <code>.zip.enc</code> files cannot be opened without it.
              </p>
            </div>
          )}

          {/* Table scope selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted">
                Consistent snapshot tables ({selectedCount}/{inventory?.table_count ?? 0})
              </span>
              <div className="flex items-center gap-2">
                <button
                  className="text-xs font-semibold text-accent underline-offset-2 hover:underline"
                  onClick={() => {
                    setSelectAll(true);
                    if (inventory) setSelectedSet(inventory.tables.map((t) => t.name));
                  }}
                  type="button"
                >
                  All tables
                </button>
                <button
                  aria-label="Refresh table inventory"
                  className="admin-backup-refresh"
                  disabled={inventoryQuery.isFetching}
                  onClick={() => void inventoryQuery.refetch()}
                  type="button"
                >
                  <RefreshCw aria-hidden="true" className={inventoryQuery.isFetching ? "animate-spin" : undefined} size={13} />
                </button>
              </div>
            </div>

            <div className="admin-backup-table-list">
              {inventoryQuery.isPending ? (
                <p className="p-3 text-center text-xs text-muted">Scanning MySQL tables…</p>
              ) : (inventory?.tables ?? []).length === 0 ? (
                <p className="p-3 text-center text-xs text-muted">No tables found in active database.</p>
              ) : (
                (inventory?.tables ?? []).map((tbl) => {
                  const checked = selectAll || selectedSet.includes(tbl.name);
                  return (
                    <label className="admin-backup-table-row" key={tbl.name}>
                      <input
                        checked={checked}
                        onChange={() => toggleTable(tbl.name)}
                        type="checkbox"
                      />
                      <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold">{tbl.name}</span>
                      <span className="tabular-nums text-[11px] text-muted">{tbl.rows.toLocaleString()} rows</span>
                      <span className="w-16 text-right tabular-nums text-[11px] text-muted">{formatBytes(tbl.size_bytes)}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Personal Telegram target chat ID */}
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">Personal Telegram chat ID (optional — defaults to Admin)</span>
            <Input
              inputMode="numeric"
              onChange={(event) => setChatId(event.target.value)}
              placeholder="Leave blank to send directly to your Admin Telegram"
              value={chatId}
            />
          </label>

          {(downloadMutation.error || telegramMutation.error || inventoryQuery.error) && (
            <p className="status-error rounded-xl px-3 py-2 text-xs" role="alert">
              {(downloadMutation.error || telegramMutation.error || inventoryQuery.error) instanceof Error
                ? (downloadMutation.error || telegramMutation.error || inventoryQuery.error)?.message
                : "Backup action failed"}
            </p>
          )}

          {/* Primary actions */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              disabled={busy || selectedCount === 0 || needsPassphrase}
              onClick={() => {
                downloadMutation.reset();
                telegramMutation.mutate();
              }}
              type="button"
              variant="primary"
            >
              <Send aria-hidden="true" size={15} />
              <span>{telegramMutation.isPending ? "Encrypting & Sending…" : "Send to Personal Telegram"}</span>
            </Button>
            <Button
              disabled={busy || selectedCount === 0 || needsPassphrase}
              onClick={() => {
                telegramMutation.reset();
                downloadMutation.mutate();
              }}
              type="button"
            >
              <Download aria-hidden="true" size={16} />
              <span>{downloadMutation.isPending ? "Generating…" : "Download File"}</span>
            </Button>
          </div>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={13} />
            <span>
              Runs inside a <code>REPEATABLE READ</code> consistent snapshot (zero mid-backup drift), preserves
              <code>utf8mb4</code> Khmer/Chinese text, timezone, microseconds &amp; views, and sends to Telegram with
              <code>protect_content=true</code>.
            </span>
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="admin-backup-warning">
            <AlertTriangle aria-hidden="true" size={15} />
            <p className="text-xs leading-relaxed">
              Always click <strong>Verify Backup Integrity</strong> first to check AES-256-GCM decryption &amp;
              SHA-256 checksums before applying data back to MySQL.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">Backup file (.zip.enc, .zip, .sql.gz, or .sql)</span>
            <input
              accept=".enc,.zip,.gz,.sql"
              className="admin-backup-file-input"
              onChange={(event) => {
                const chosen = event.target.files?.[0] ?? null;
                setRestoreFile(chosen);
                setVerifyReport(null);
                setRestoreResult(null);
                verifyMutation.reset();
                restoreMutation.reset();
              }}
              type="file"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              Decryption passphrase (required for <code>.zip.enc</code> unless server key is set)
            </span>
            <Input
              autoComplete="off"
              onChange={(event) => setRestorePassphrase(event.target.value)}
              placeholder="Enter passphrase used when creating backup"
              type="password"
              value={restorePassphrase}
            />
          </label>

          <Button
            className="w-full"
            disabled={busy || !restoreFile}
            onClick={() => {
              restoreMutation.reset();
              verifyMutation.mutate();
            }}
            type="button"
          >
            <ShieldCheck aria-hidden="true" size={16} />
            <span>{verifyMutation.isPending ? "Checking SHA-256 & Decryption…" : "1. Verify Backup Integrity (Safe Dry-Run)"}</span>
          </Button>

          {verifyReport && (
            <div className="admin-backup-verify-card">
              <div className="flex items-center justify-between gap-2">
                <strong className="flex items-center gap-1.5 text-xs text-emerald-400">
                  <Check aria-hidden="true" size={14} />
                  Backup Verified — Ready to Apply
                </strong>
                <span className="text-[11px] text-muted">
                  {verifyReport.encrypted ? "🔒 AES-256-GCM" : "Plain"} ·{" "}
                  {verifyReport.checksums_verified ? "SHA-256 OK" : "SQL Valid"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted tabular-nums">
                DB: <b>{verifyReport.database || "SQL Dump"}</b> ·{" "}
                {verifyReport.table_count ?? "?"} tables ·{" "}
                {verifyReport.total_rows !== null ? `${verifyReport.total_rows.toLocaleString()} rows` : `${verifyReport.statement_count} statements`}
              </p>
              {verifyReport.tables.length > 0 && (
                <div className="admin-backup-table-list mt-2">
                  {verifyReport.tables.map((t) => (
                    <div className="admin-backup-table-row" key={t.name}>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">{t.name}</span>
                      <span className="tabular-nums text-[11px] text-muted">{t.rows.toLocaleString()} rows</span>
                    </div>
                  ))}
                </div>
              )}

              <label className="admin-global-toggle mt-3">
                <input
                  checked={safetyBackupFirst}
                  onChange={(event) => setSafetyBackupFirst(event.target.checked)}
                  type="checkbox"
                />
                <span>Send automatic safety backup to my personal Telegram before restoring</span>
              </label>

              <label className="mt-2.5 block space-y-1">
                <span className="text-xs font-semibold text-muted">
                  Type <code>RESTORE</code> to confirm overwriting current tables
                </span>
                <Input
                  autoComplete="off"
                  onChange={(event) => setRestoreConfirmText(event.target.value)}
                  placeholder="Type RESTORE"
                  value={restoreConfirmText}
                />
              </label>

              <Button
                className="mt-2.5 w-full"
                disabled={busy || restoreConfirmText.trim().toUpperCase() !== "RESTORE"}
                onClick={() => restoreMutation.mutate()}
                type="button"
                variant="primary"
              >
                <span>{restoreMutation.isPending ? "Restoring & Verifying Row Counts…" : "2. Apply Backup & Verify Row Counts"}</span>
              </Button>
            </div>
          )}

          {restoreResult && (
            <div className="admin-backup-receipt">
              <Check aria-hidden="true" size={15} />
              <div className="min-w-0 flex-1">
                <strong className="block text-xs">
                  {restoreResult.verified_exact_match
                    ? "Restore Complete — 100% Exact Row Match Verified"
                    : "Restore Finished — Check Row Counts Below"}
                </strong>
                <small className="text-[11px] text-muted tabular-nums">
                  {restoreResult.statements_executed} SQL statements applied ·{" "}
                  {restoreResult.tables_verified.length} tables audited
                </small>
              </div>
            </div>
          )}

          {(verifyMutation.error || restoreMutation.error) && (
            <p className="status-error rounded-xl px-3 py-2 text-xs" role="alert">
              {(verifyMutation.error || restoreMutation.error) instanceof Error
                ? (verifyMutation.error || restoreMutation.error)?.message
                : "Verification or restore failed"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function DatabaseBackupSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  return (
    <BottomSheet
      description="Encrypted consistent snapshots + verified apply-back restore"
      icon={<Download size={18} />}
      onClose={onClose}
      open={open}
      title="Database Backup & Restore"
    >
      {open && <DatabaseBackupBody onSaved={onSaved} />}
    </BottomSheet>
  );
}
