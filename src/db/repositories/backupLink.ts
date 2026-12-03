import type { BackupLink } from '@/domain/backupLink';
import type { Db } from '../db';
import { BACKUP_LINK_KEY, deleteMeta, getMeta, setMeta } from '../maintenance';

/**
 * The copy in GitHub the data of this phone comes from (domain/backupLink). It lives in app_meta:
 * it is of the phone, not of the data, so it is not in the copies and restoring one keeps it.
 */
export async function getBackupLink(db: Db): Promise<BackupLink> {
  const sha = await getMeta(db, BACKUP_LINK_KEY);
  const row = await db.getFirstAsync<{ uploaded: number | null; has_data: number }>(
    `SELECT (SELECT last_backup_at IS NOT NULL FROM settings WHERE id = 1) AS uploaded,
            (EXISTS (SELECT 1 FROM routine) OR EXISTS (SELECT 1 FROM workout_session)
             OR EXISTS (SELECT 1 FROM cardio_session) OR EXISTS (SELECT 1 FROM weight_log)) AS has_data`,
  );
  return { sha, uploadedBefore: row?.uploaded === 1, hasData: row?.has_data === 1 };
}

/** `sha` of the copy just uploaded or restored; null when the data comes from none (a new phone). */
export const setBackupLink = (db: Db, sha: string | null) => setMeta(db, BACKUP_LINK_KEY, sha ?? '');

/**
 * The fingerprint (domain/sync) of the data as it was in that copy (1.5.6): when the data no longer
 * matches it, the phone has changes of its own to upload. null before the first copy with 1.5.6.
 */
export const getSyncedFingerprint = (db: Db) => getMeta(db, 'backup-fingerprint');
export const setSyncedFingerprint = (db: Db, fingerprint: string) => setMeta(db, 'backup-fingerprint', fingerprint);

/**
 * The fingerprint of a copy on its way up (1.6.2), kept until GitHub answers. iOS may suspend the app
 * in the middle (the copy goes up as the app is left): the copy is in GitHub but the phone never
 * heard its sha, and this is how it knows that copy as its own the next time (domain/sync, isOwnCopy).
 */
export const getPendingFingerprint = (db: Db) => getMeta(db, 'backup-pending');
export const setPendingFingerprint = (db: Db, fingerprint: string) => setMeta(db, 'backup-pending', fingerprint);
export const clearPendingFingerprint = (db: Db) => deleteMeta(db, 'backup-pending');

/**
 * The copy of another phone the user said «Ahora no» to: it is not offered again (1.5.6). Under a
 * new key since 1.6.2: what 1.6.1 kept in 'backup-declined' on an iPhone may be the phone's own
 * copy, which has to be looked at once more to be known as such.
 */
const DECLINED_KEY = 'backup-declined-2';
export const getDeclinedCopy = (db: Db) => getMeta(db, DECLINED_KEY);
export const setDeclinedCopy = (db: Db, sha: string) => setMeta(db, DECLINED_KEY, sha);
