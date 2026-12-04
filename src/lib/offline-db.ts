import Dexie, { type Table } from "dexie";

export interface OfflineDPRRecord {
  id?: number;
  clientSyncId: string;
  siteId: string;
  date: string;
  payload: Record<string, unknown>;
  status: "PENDING" | "SYNCED" | "CONFLICT" | "ERROR";
  errorMessage?: string;
  createdAt: string;
  syncedAt?: string;
}

export interface OfflineAttendanceRecord {
  id?: number;
  clientSyncId: string;
  siteId: string;
  action: "check-in" | "check-out";
  latitude: number;
  longitude: number;
  accuracy: number;
  offlineTimestamp: string;
  status: "PENDING" | "SYNCED" | "ERROR";
  errorMessage?: string;
}

export interface OfflineProgressRecord {
  id?: number;
  clientSyncId: string;
  projectId: string;
  payload: Record<string, unknown>;
  status: "PENDING" | "SYNCED" | "ERROR";
  createdAt: string;
}

export interface ActiveDraftRecord {
  key: string;
  data: Record<string, unknown>;
  updatedAt: string;
}

class SiteTrackOfflineDB extends Dexie {
  dprs!: Table<OfflineDPRRecord, number>;
  attendances!: Table<OfflineAttendanceRecord, number>;
  progressEntries!: Table<OfflineProgressRecord, number>;
  activeDrafts!: Table<ActiveDraftRecord, string>;

  constructor() {
    super("sitetrack-offline");
    this.version(1).stores({
      dprs: "++id, clientSyncId, siteId, date, status, createdAt",
      attendances: "++id, clientSyncId, siteId, action, status, offlineTimestamp",
      progressEntries: "++id, clientSyncId, projectId, status, createdAt",
    });
    this.version(2).stores({
      dprs: "++id, clientSyncId, siteId, date, status, createdAt",
      attendances: "++id, clientSyncId, siteId, action, status, offlineTimestamp",
      progressEntries: "++id, clientSyncId, projectId, status, createdAt",
      activeDrafts: "key, updatedAt",
    });
  }
}

export const offlineDb = typeof window !== "undefined" ? new SiteTrackOfflineDB() : null;

export async function saveActiveDprDraft(
  data: Record<string, unknown>
): Promise<void> {
  if (!offlineDb) return;
  try {
    await offlineDb.activeDrafts.put({
      key: "current",
      data,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Ignore storage edge errors silently
  }
}

export async function loadActiveDprDraft(): Promise<Record<string, unknown> | null> {
  if (!offlineDb) return null;
  try {
    const rec = await offlineDb.activeDrafts.get("current");
    return rec?.data || null;
  } catch {
    return null;
  }
}

export async function clearActiveDprDraft(): Promise<void> {
  if (!offlineDb) return;
  try {
    await offlineDb.activeDrafts.delete("current");
  } catch {
    // Ignore
  }
}

export async function queueOfflineDPR(
  siteId: string,
  date: string,
  payload: Record<string, unknown>
): Promise<string> {
  const clientSyncId = crypto.randomUUID();
  if (!offlineDb) return clientSyncId;

  await offlineDb.dprs.add({
    clientSyncId,
    siteId,
    date,
    payload: { ...payload, clientSyncId },
    status: "PENDING",
    createdAt: new Date().toISOString(),
  });
  return clientSyncId;
}

export async function queueOfflineAttendance(
  record: Omit<OfflineAttendanceRecord, "id" | "clientSyncId" | "status">
): Promise<string> {
  const clientSyncId = crypto.randomUUID();
  if (!offlineDb) return clientSyncId;

  await offlineDb.attendances.add({
    ...record,
    clientSyncId,
    status: "PENDING",
  });
  return clientSyncId;
}

export async function getPendingSyncCount(): Promise<number> {
  if (!offlineDb) return 0;
  const [dprCount, attCount, progCount] = await Promise.all([
    offlineDb.dprs.where("status").equals("PENDING").count(),
    offlineDb.attendances.where("status").equals("PENDING").count(),
    offlineDb.progressEntries.where("status").equals("PENDING").count(),
  ]);
  return dprCount + attCount + progCount;
}

export async function syncAllPending(): Promise<{
  synced: number;
  conflicts: number;
  errors: number;
}> {
  if (!offlineDb || !navigator.onLine) {
    return { synced: 0, conflicts: 0, errors: 0 };
  }

  let synced = 0;
  let conflicts = 0;
  let errors = 0;

  const pendingAtts = await offlineDb.attendances
    .where("status")
    .equals("PENDING")
    .toArray();

  for (const att of pendingAtts) {
    try {
      const endpoint =
        att.action === "check-in"
          ? "/api/attendance/check-in"
          : "/api/attendance/check-out";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: att.siteId,
          latitude: att.latitude,
          longitude: att.longitude,
          accuracy: att.accuracy,
          offlineTimestamp: att.offlineTimestamp,
        }),
      });
      if (res.ok || res.status === 409) {
        await offlineDb.attendances.update(att.id!, { status: "SYNCED" });
        synced++;
      } else {
        const err = await res.json().catch(() => ({}));
        await offlineDb.attendances.update(att.id!, {
          status: "ERROR",
          errorMessage: err.error || "Sync failed",
        });
        errors++;
      }
    } catch {
      errors++;
    }
  }

  const pendingDprs = await offlineDb.dprs
    .where("status")
    .equals("PENDING")
    .toArray();

  for (const dpr of pendingDprs) {
    try {
      const res = await fetch(`/api/sites/${dpr.siteId}/dprs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dpr.payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        if (json.conflict) {
          await offlineDb.dprs.update(dpr.id!, {
            status: "CONFLICT",
            errorMessage: "Server has a different version for this site and date",
          });
          conflicts++;
        } else {
          await offlineDb.dprs.update(dpr.id!, {
            status: "SYNCED",
            syncedAt: new Date().toISOString(),
          });
          synced++;
        }
      } else {
        await offlineDb.dprs.update(dpr.id!, {
          status: "ERROR",
          errorMessage: json.error || "Sync failed",
        });
        errors++;
      }
    } catch {
      errors++;
    }
  }

  return { synced, conflicts, errors };
}

/**
 * Client-side photo compression (target < 800 KB per D2).
 */
export async function compressPhotoFile(
  file: File,
  maxBytes: number = 800 * 1024
): Promise<Blob> {
  if (file.size <= maxBytes) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        "image/jpeg",
        0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
