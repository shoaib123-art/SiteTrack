"use client";

import * as React from "react";
import { useDropzone } from "react-dropzone";
import { Camera, MapPin, Plus, X, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { WorkspaceBOQItem, WorkspacePhoto } from "@/lib/workspace-store";
import { hapticTap } from "@/lib/ui-feedback";

interface FloatingCameraDrawerProps {
  photos: WorkspacePhoto[];
  boqItems: WorkspaceBOQItem[];
  photoTagBoqId: string;
  onChangeTagBoqId: (id: string) => void;
  photoStage: "BEFORE" | "DURING" | "AFTER";
  onChangeStage: (stage: "BEFORE" | "DURING" | "AFTER") => void;
  onDropPhotos: (files: File[]) => Promise<void>;
  onRemovePhoto: (id: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FloatingCameraDrawer({
  photos,
  boqItems,
  photoTagBoqId,
  onChangeTagBoqId,
  photoStage,
  onChangeStage,
  onDropPhotos,
  onRemovePhoto,
  open,
  onOpenChange,
}: FloatingCameraDrawerProps) {
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const activeTagItem = boqItems.find((b) => b.id === photoTagBoqId);

  const { getRootProps, getInputProps } = useDropzone({
    onDrop: onDropPhotos,
    accept: { "image/*": [] },
  });

  const handleQuickCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      hapticTap(15);
      await onDropPhotos(files);
    }
    e.target.value = "";
  };

  return (
    <>
      {/* Hidden native rear-camera capture input for 1-tap snap */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        onChange={handleQuickCapture}
        className="hidden"
      />

      {/* Floating Camera Action Button visible on every step */}
      <div className="fixed bottom-36 right-4 z-30 flex items-center gap-2 md:bottom-24 md:right-8">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenChange(true);
          }}
          className="flex h-14 items-center gap-2 rounded-full bg-orange-600 px-4 text-sm font-bold text-white shadow-lg shadow-orange-600/30 transition-transform active:scale-95 hover:bg-orange-700"
          aria-label="Take site photo"
        >
          <Camera className="h-5 w-5" />
          <span>Photo{photos.length > 0 ? ` (${photos.length})` : ""}</span>
        </button>
      </div>

      {/* Photo Series Modal */}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-orange-600" />
              Site Camera · Series Mode ({photos.length})
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 p-5">
            <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3 text-xs">
              <p className="font-semibold text-orange-900">
                Auto-tagged to:{" "}
                {activeTagItem
                  ? `${activeTagItem.itemNo} · ${activeTagItem.description}`
                  : "General Site Work"}
              </p>
              <p className="mt-0.5 text-slate-600">
                Stage: <strong>{photoStage}</strong> · Compressed under 800 KB with GPS &amp; timestamp
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Work Activity Tag"
                value={photoTagBoqId}
                onChange={(e) => onChangeTagBoqId(e.target.value)}
                options={[
                  { value: "", label: "General Site Work" },
                  ...boqItems.map((b) => ({
                    value: b.id,
                    label: `${b.itemNo} · ${b.description}`,
                  })),
                ]}
              />
              <div>
                <p className="mb-1.5 text-sm font-medium text-gray-700">Stage</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["BEFORE", "DURING", "AFTER"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        onChangeStage(st);
                      }}
                      className={`min-h-[44px] rounded-lg text-xs font-semibold ${
                        photoStage === st
                          ? "bg-orange-600 text-white"
                          : "border border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 1-tap Camera Shoot + Series dropzone */}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                className="min-h-[52px] text-base"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-5 w-5" />
                Snap Photo (Series)
              </Button>
              <div
                {...getRootProps()}
                className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-orange-300 bg-orange-50/40 px-4 text-sm font-semibold text-orange-700 hover:bg-orange-50"
              >
                <input {...getInputProps()} />
                <Images className="h-4 w-4" />
                Pick Multiple from Gallery
              </div>
            </div>

            {photos.length > 0 && (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {p.url && (
                        <img
                          src={p.url}
                          alt={p.name}
                          className="h-11 w-11 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {p.workItemLabel}
                        </p>
                        <p className="flex items-center gap-1 text-slate-500">
                          <MapPin className="h-3 w-3 text-orange-600" />
                          {p.gps} · {p.takenAt}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="default">{p.stage}</Badge>
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(p.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove photo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Plus className="h-4 w-4" />
                Add Another
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done ({photos.length})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
