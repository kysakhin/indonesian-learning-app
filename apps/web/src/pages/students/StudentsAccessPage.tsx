import { useCallback, useEffect, useState } from 'react';
import { Users, Plus, Trash2, Save, ClipboardPaste } from 'lucide-react';
import type { AllowedEmail, AllowedEmailUpsert } from '@repo/shared';
import {
  listAllowedEmails,
  upsertAllowedEmail,
  deleteAllowedEmail,
} from '../../lib/api';

const PRIMARY = '#0D9488';

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromDateInputValue(v: string): string | null {
  if (!v.trim()) return null;
  let d: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    // If it's a pure date from the input, set time to 23:59:59 local
    d = new Date(`${v}T23:59:59`);
  } else {
    // Fallback for full datetime strings (e.g. from import)
    d = new Date(v);
    d.setHours(23, 59, 59, 999);
  }
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

type RowModel = AllowedEmail & { _clientId: string; _isNew?: boolean };

function makeNewRow(): RowModel {
  const now = new Date().toISOString();
  return {
    _clientId: `new-${crypto.randomUUID()}`,
    _isNew: true,
    email: '',
    student_name: null,
    added_at: now,
    added_by: null,
    access_starts_at: now,
    access_ends_at: null,
    is_trial: false,
    revoked_at: null,
  };
}

function serverRow(r: AllowedEmail): RowModel {
  return { ...r, _clientId: r.email };
}

export function StudentsAccessPage() {
  const [rows, setRows] = useState<RowModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAllowedEmails();
      setRows(list.map(serverRow));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const updateRow = (clientId: string, patch: Partial<RowModel>) => {
    setRows((prev) =>
      prev.map((r) => (r._clientId === clientId ? { ...r, ...patch } : r))
    );
  };

  const saveRow = async (r: RowModel) => {
    const email = r.email.trim().toLowerCase();
    if (!email) {
      setError('Email is required for each row.');
      return;
    }
    setSavingId(r._clientId);
    setError(null);
    try {
      const payload: AllowedEmailUpsert = {
        email,
        student_name: r.student_name || null,
        access_starts_at: r.access_starts_at,
        access_ends_at: r.access_ends_at,
        is_trial: r.is_trial,
        revoked_at: r.revoked_at,
      };
      const saved = await upsertAllowedEmail(payload);
      setRows((prev) =>
        prev.map((row) =>
          row._clientId === r._clientId ? { ...serverRow(saved), _isNew: false } : row
        )
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSavingId(null);
    }
  };

  const removeRow = async (r: RowModel) => {
    if (r._isNew) {
      setRows((prev) => prev.filter((x) => x._clientId !== r._clientId));
      return;
    }
    if (!window.confirm(`Remove access for ${r.email}?`)) return;
    setError(null);
    try {
      await deleteAllowedEmail(r.email);
      setRows((prev) => prev.filter((x) => x._clientId !== r._clientId));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Delete failed';
      if (msg.includes('violates foreign key') || msg.includes('23503')) {
        setError(
          'Cannot delete: a student already registered with this email. Clear "Revoked" instead or set an end date.'
        );
      } else {
        setError(msg);
      }
    }
  };

  const runImport = async () => {
    setImportResult(null);
    const lines = importText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) {
      setImportResult('Paste at least one line.');
      return;
    }
    let ok = 0;
    const errs: string[] = [];
    for (const line of lines) {
      const parts = line.split('\t').map((c) => c.trim());
      const email = (parts[0] || '').toLowerCase();
      if (!email || !email.includes('@')) {
        errs.push(`Skip invalid: ${line.slice(0, 40)}`);
        continue;
      }
      const student_name = parts[1] || null;
      const access_starts_at = parts[2]
        ? fromDateInputValue(parts[2]) || new Date().toISOString()
        : new Date().toISOString();
      const access_ends_at = parts[3] ? fromDateInputValue(parts[3]) : null;
      const is_trial = /^y|yes|1|true$/i.test(parts[4] || '');
      const revoked = /^y|yes|1|true$/i.test(parts[5] || '');
      try {
        await upsertAllowedEmail({
          email,
          student_name,
          access_starts_at,
          access_ends_at,
          is_trial,
          revoked_at: revoked ? new Date().toISOString() : null,
        });
        ok += 1;
      } catch (e: unknown) {
        errs.push(`${email}: ${e instanceof Error ? e.message : 'error'}`);
      }
    }
    setImportResult(`Imported ${ok}. ${errs.length ? errs.join('; ') : ''}`);
    await refresh();
  };

  if (loading) {
    return <p className="text-gray-500">Loading…</p>;
  }

  return (
    <div className="pb-8">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Users className="h-6 w-6" style={{ color: PRIMARY }} />
            <h1 className="text-2xl font-bold text-gray-900">App access</h1>
          </div>
          <p className="max-w-2xl text-sm text-gray-600">
            Who may use the mobile app. Leave <strong>Ends</strong> empty for no end date. Check{' '}
            <strong>Revoked</strong> to block access. 
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* <button
            type="button"
            onClick={() => {
              setImportOpen(true);
              setImportText('');
              setImportResult(null);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
          >
            <ClipboardPaste className="h-4 w-4" />
            Paste from spreadsheet
          </button> */}
          <button
            type="button"
            onClick={() => setRows((p) => [makeNewRow(), ...p])}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-white shadow-sm"
            style={{ backgroundColor: PRIMARY }}
          >
            <Plus className="h-4 w-4" />
            Add row
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="app-access-h-scroll rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-[720px] w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-2 py-2">Email</th>
              <th className="px-2 py-2">Name</th>
              <th className="px-2 py-2">Starts</th>
              <th className="px-2 py-2">Ends</th>
              <th className="px-2 py-2 text-center">Trial</th>
              <th className="px-2 py-2 text-center">Revoked</th>
              <th className="px-2 py-2 w-28" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._clientId} className="border-b border-gray-100 align-top hover:bg-gray-50/80">
                <td className="px-2 py-1.5">
                  <input
                    className="w-44 min-w-[10rem] rounded border border-gray-200 px-2 py-1 text-sm"
                    value={r.email}
                    onChange={(e) => updateRow(r._clientId, { email: e.target.value })}
                    placeholder="student@email.com"
                    disabled={!r._isNew}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    className="w-32 min-w-[7rem] rounded border border-gray-200 px-2 py-1 text-sm"
                    value={r.student_name ?? ''}
                    onChange={(e) =>
                      updateRow(r._clientId, { student_name: e.target.value || null })
                    }
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="date"
                    className="w-32 rounded border border-gray-200 px-1 py-1 text-xs"
                    value={toDateInputValue(r.access_starts_at)}
                    onChange={(e) => {
                      if (e.target.validity.badInput) return;
                      const iso = fromDateInputValue(e.target.value);
                      if (iso) updateRow(r._clientId, { access_starts_at: iso });
                    }}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="date"
                    className="w-32 rounded border border-gray-200 px-1 py-1 text-xs"
                    value={toDateInputValue(r.access_ends_at)}
                    onChange={(e) => {
                      if (e.target.validity.badInput) return;
                      const v = e.target.value;
                      updateRow(r._clientId, {
                        access_ends_at: v ? fromDateInputValue(v) : null,
                      });
                    }}
                  />
                </td>
                <td className="px-2 py-1.5 text-center align-middle">
                  <input
                    type="checkbox"
                    checked={r.is_trial}
                    onChange={(e) => updateRow(r._clientId, { is_trial: e.target.checked })}
                    className="h-4 w-4"
                  />
                </td>
                <td className="px-2 py-1.5 text-center align-middle">
                  <input
                    type="checkbox"
                    checked={!!r.revoked_at}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      updateRow(r._clientId, {
                        revoked_at: checked ? (r.revoked_at ?? new Date().toISOString()) : null,
                      });
                    }}
                    className="h-4 w-4"
                    title={r.revoked_at ? `Revoked at ${new Date(r.revoked_at).toLocaleString()}` : 'Not revoked'}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => void saveRow(r)}
                      disabled={savingId === r._clientId}
                      className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50 disabled:opacity-50"
                      title="Save row"
                    >
                      <Save className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeRow(r)}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      title="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <p className="mt-4 text-center text-sm text-gray-500">No students yet. Add a row or paste from a spreadsheet.</p>
      )}

      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">Paste from Excel</h2>
            <p className="mt-1 text-sm text-gray-600">
              One student per line, tab-separated: <strong>email</strong>, optional <strong>name</strong>,{' '}
              <strong>start</strong>, <strong>end</strong>, <strong>trial</strong> (y/n), <strong>revoked</strong> (y/n).
              Leave start empty to use &quot;now&quot;. For dates, use the same format as the table fields.
            </p>
            <textarea
              className="mt-3 h-40 w-full rounded-lg border border-gray-200 p-2 font-mono text-xs"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'anna@example.com\tAnna\t\t\t\nbob@example.com\tBob\t\t\ty\t'}
            />
            {importResult && (
              <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap">{importResult}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
                onClick={() => setImportOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="rounded-lg px-3 py-2 text-sm font-medium text-white"
                style={{ backgroundColor: PRIMARY }}
                onClick={() => void runImport()}
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
