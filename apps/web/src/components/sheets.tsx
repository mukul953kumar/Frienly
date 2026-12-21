"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { AppMode, DiscoveryFilters } from "@/types";

const GENDER_PREF_OPTIONS = [
  { value: "Women", label: "Women" },
  { value: "Men", label: "Men" },
  { value: "Everyone", label: "Everyone" },
];

const DISTANCE_OPTIONS = [2, 5, 10, 25, 50, 0];
const AGE_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: "18–25", min: 18, max: 25 },
  { label: "18–35", min: 18, max: 35 },
  { label: "25–45", min: 25, max: 45 },
  { label: "Any (18+)", min: 18, max: 99 },
];

export function FilterSheet({
  open,
  onClose,
  mode = "friend",
  filters,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  mode?: AppMode;
  filters: DiscoveryFilters;
  onApply: (next: DiscoveryFilters) => void;
}) {
  const [draft, setDraft] = useState<DiscoveryFilters>(filters);

  useEffect(() => {
    if (open) {
      setDraft(filters);
    }
  }, [open, filters]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-sheet-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#301B35]/40 backdrop-blur-xs sm:items-center"
    >
      <div className="pb-safe w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="filter-sheet-title" className="text-lg font-bold text-[#301B35]">
            Smart Match Filters
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBF5FA] text-[#301B35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#301B35]">
              <span>
                {mode === "dating"
                  ? "Dating Preference (Strict)"
                  : "Friends With (Strict)"}
              </span>
              <span className="text-[#D978C7]">
                {draft.interestedIn ?? "Everyone"}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {GENDER_PREF_OPTIONS.map((opt) => {
                const active = (draft.interestedIn ?? "Everyone") === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({ ...d, interestedIn: opt.value }))
                    }
                    className={`min-h-[38px] rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#D978C7] text-white shadow-xs"
                        : "border border-[#E8D7F0] bg-[#FBF5FA] text-[#301B35]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#301B35]">
              <span>Age Range (18+)</span>
              <span className="text-[#D978C7]">
                {draft.ageMin <= 18 && draft.ageMax >= 99
                  ? "Any (18+)"
                  : `${draft.ageMin} – ${draft.ageMax} yrs`}
              </span>
            </div>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {AGE_PRESETS.map((preset) => {
                const active =
                  draft.ageMin === preset.min && draft.ageMax === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        ageMin: preset.min,
                        ageMax: preset.max,
                      }))
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-[#D978C7] text-white"
                        : "border border-[#E8D7F0] bg-[#FBF5FA] text-[#301B35]"
                    }`}
                  >
                    {preset.label} yrs
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="filter-age-min"
                  className="text-[11px] font-medium text-[#6D5E70]"
                >
                  Min age ({draft.ageMin})
                </label>
                <input
                  id="filter-age-min"
                  aria-label="Minimum age"
                  type="range"
                  min={18}
                  max={55}
                  value={draft.ageMin}
                  onChange={(e) => {
                    const val = Math.max(18, Number(e.target.value));
                    setDraft((d) => ({
                      ...d,
                      ageMin: Math.min(val, d.ageMax),
                    }));
                  }}
                  className="mt-1 w-full accent-[#D978C7]"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-age-max"
                  className="text-[11px] font-medium text-[#6D5E70]"
                >
                  Max age ({draft.ageMax >= 99 ? "Any" : draft.ageMax})
                </label>
                <input
                  id="filter-age-max"
                  aria-label="Maximum age"
                  type="range"
                  min={18}
                  max={99}
                  value={draft.ageMax}
                  onChange={(e) => {
                    const val = Math.min(99, Number(e.target.value));
                    setDraft((d) => ({
                      ...d,
                      ageMax: Math.max(val, d.ageMin),
                    }));
                  }}
                  className="mt-1 w-full accent-[#D978C7]"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#301B35]">
              Approximate Radius
            </p>
            <div className="flex flex-wrap gap-2">
              {DISTANCE_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, maxDistanceKm: km }))}
                  className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    draft.maxDistanceKm === km
                      ? "bg-[#D978C7] text-white"
                      : "border border-[#E8D7F0] bg-[#FBF5FA] text-[#301B35]"
                  }`}
                >
                  {km === 0 ? "Any" : `${km} km`}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#E8D7F0] px-4 py-3">
            <span className="text-sm font-medium text-[#301B35]">
              Verified profiles only
            </span>
            <input
              type="checkbox"
              checked={draft.verifiedOnly}
              onChange={(e) =>
                setDraft((d) => ({ ...d, verifiedOnly: e.target.checked }))
              }
              className="h-4 w-4 accent-[#D978C7]"
            />
          </label>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => {
              const reset: DiscoveryFilters = {
                ageMin: 18,
                ageMax: 35,
                maxDistanceKm: 10,
                verifiedOnly: false,
                interestedIn: draft.interestedIn ?? "Everyone",
              };
              setDraft(reset);
              onApply(reset);
              onClose();
            }}
            className="min-h-[44px] flex-1 rounded-full border border-[#E8D7F0] py-3 text-sm font-semibold text-[#301B35]"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="min-h-[44px] flex-1 rounded-full bg-[#D978C7] py-3 text-sm font-semibold text-white"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}
