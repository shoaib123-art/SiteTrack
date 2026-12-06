"use client";

import { useWorkspaceStore, type WorkspacePhoto } from "./workspace-store";
import { saveActiveDprDraft, loadActiveDprDraft, clearActiveDprDraft } from "./offline-db";

let syncInFlight: Promise<boolean> | null = null;

async function uploadDataUrlPhoto(photo: WorkspacePhoto): Promise<WorkspacePhoto> {
  if (!photo.url || !photo.url.startsWith("data:")) return photo;
  try {
    const res = await fetch(photo.url);
    const blob = await res.blob();
    const fd = new FormData();
    fd.append(
      "file",
      new File([blob], photo.name || "site-photo.jpg", {
        type: blob.type || "image/jpeg",
      })
    );
    fd.append("siteId", photo.siteId || "general");
    const up = await fetch("/api/upload", { method: "POST", body: fd });
    if (!up.ok) return photo;
    const json = await up.json();
    if (json.data?.storage === "supabase" && typeof json.data?.url === "string") {
      return { ...photo, url: json.data.url };
    }
  } catch {
    // Keep local compressed data URL if upload unavailable
  }
  return photo;
}

function hasAnyWorkspaceData(st: ReturnType<typeof useWorkspaceStore.getState>): boolean {
  return (
    st.projects.length > 0 ||
    st.sites.length > 0 ||
    st.boqItems.length > 0 ||
    st.staff.length > 0 ||
    st.dprs.length > 0 ||
    st.photos.length > 0 ||
    st.issues.length > 0 ||
    st.milestones.length > 0 ||
    st.attendances.length > 0 ||
    Boolean(st.dprDraft)
  );
}

export async function flushWorkspaceSync(): Promise<boolean> {
  if (typeof window === "undefined" || !navigator.onLine) return false;
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const state = useWorkspaceStore.getState();

      // Upgrade any inline data: photos in IndexedDB active draft to cloud URLs if possible
      const idbDraft = await loadActiveDprDraft();
      let draftToSync = idbDraft || state.dprDraft;
      if (draftToSync && Array.isArray((draftToSync as Record<string, unknown>).photos)) {
        const rawPhotos = (draftToSync as Record<string, unknown>)
          .photos as WorkspacePhoto[];
        const upgradedDraftPhotos = await Promise.all(rawPhotos.map(uploadDataUrlPhoto));
        draftToSync = {
          ...draftToSync,
          photos: upgradedDraftPhotos,
          photosCount: upgradedDraftPhotos.length,
        };
        if (upgradedDraftPhotos.some((p, i) => p.url !== rawPhotos[i]?.url)) {
          await saveActiveDprDraft(draftToSync);
        }
      }

      const upgradedPhotos = await Promise.all(state.photos.map(uploadDataUrlPhoto));
      const upgradedDprs = await Promise.all(
        state.dprs.map(async (dpr) => ({
          ...dpr,
          photos: await Promise.all((dpr.photos || []).map(uploadDataUrlPhoto)),
        }))
      );

      const snapshot = {
        projects: state.projects,
        sites: state.sites,
        boqItems: state.boqItems,
        staff: state.staff,
        dprs: upgradedDprs,
        photos: upgradedPhotos,
        attendances: state.attendances,
        milestones: state.milestones,
        issues: state.issues,
        activityLogs: state.activityLogs,
        lastSelectedSiteId: state.lastSelectedSiteId,
        dprDraft: draftToSync || null,
        updatedAt: state.localUpdatedAt || new Date().toISOString(),
      };

      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspace: snapshot }),
        keepalive: true,
      });

      if (!res.ok) return false;
      const json = await res.json();
      const updatedAt = json.data?.updatedAt || new Date().toISOString();
      useWorkspaceStore
        .getState()
        .markCloudSynced(updatedAt, json.data?.tenantId || state.ownerTenantId);
      return true;
    } catch {
      return false;
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

export async function hydrateWorkspaceForUser(
  tenantId: string,
  email: string
): Promise<void> {
  if (typeof window === "undefined" || !tenantId) return;
  try {
    const store = useWorkspaceStore.getState();
    const isDifferentAccount =
      Boolean(store.ownerTenantId) && store.ownerTenantId !== tenantId;

    if (isDifferentAccount) {
      store.clearWorkspaceForSwitch(tenantId, email);
      await clearActiveDprDraft();
    }

    const res = await fetch("/api/workspace", { cache: "no-store" });
    if (!res.ok) return;
    const json = await res.json();
    const cloudWorkspace = json.data?.workspace as Record<string, unknown> | null;
    const cloudUpdatedAt = String(json.data?.updatedAt || "");

    const freshLocal = useWorkspaceStore.getState();
    const localHas = hasAnyWorkspaceData(freshLocal);
    const idbDraft = await loadActiveDprDraft();

    const cloudHas = Boolean(
      cloudWorkspace &&
        ((Array.isArray(cloudWorkspace.projects) && cloudWorkspace.projects.length > 0) ||
          (Array.isArray(cloudWorkspace.sites) && cloudWorkspace.sites.length > 0) ||
          (Array.isArray(cloudWorkspace.dprs) && cloudWorkspace.dprs.length > 0) ||
          (Array.isArray(cloudWorkspace.photos) && cloudWorkspace.photos.length > 0) ||
          Boolean(cloudWorkspace.dprDraft))
    );

    const localIsNewer =
      !isDifferentAccount &&
      localHas &&
      (!cloudHas ||
        (Boolean(freshLocal.localUpdatedAt) &&
          Boolean(cloudUpdatedAt) &&
          freshLocal.localUpdatedAt > cloudUpdatedAt));

    if (localIsNewer) {
      useWorkspaceStore.setState({ ownerTenantId: tenantId, ownerEmail: email });
      await flushWorkspaceSync();
      return;
    }

    if (cloudWorkspace) {
      useWorkspaceStore.getState().hydrateFromCloud({
        tenantId,
        email,
        workspace: cloudWorkspace,
        updatedAt: cloudUpdatedAt,
      });

      const cloudDraft =
        cloudWorkspace.dprDraft && typeof cloudWorkspace.dprDraft === "object"
          ? (cloudWorkspace.dprDraft as Record<string, unknown>)
          : null;

      if (cloudDraft) {
        const localDraftTime = String(idbDraft?.updatedAt || "");
        const cloudDraftTime = String(cloudDraft.updatedAt || "");
        if (!idbDraft || isDifferentAccount || cloudDraftTime >= localDraftTime) {
          await saveActiveDprDraft(cloudDraft);
        }
      }
    } else {
      useWorkspaceStore.setState({ ownerTenantId: tenantId, ownerEmail: email });
      if (localHas || idbDraft) {
        await flushWorkspaceSync();
      }
    }
  } catch {
    // Offline fallback safely preserves local store
  }
}
