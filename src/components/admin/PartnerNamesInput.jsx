import { useState } from "react";
import { X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// A partnership's partners — up to 4 names (yulo_backend config/storeSettings.config.js,
// settings.partnerNames). Shown only when the legal entity type is Partnership. Empty rows stay
// while typing; `onChange` gets only the filled-in names.
export const MAX_PARTNERS = 4;

export default function PartnerNamesInput({ value, onChange, error }) {
  const [rows, setRows] = useState(() => (value?.length ? value : [""]));
  const update = (next) => {
    setRows(next);
    onChange(next.map((n) => n.trim()).filter(Boolean));
  };
  return (
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor="partner-name-0">Partner Names (up to {MAX_PARTNERS})</Label>
      {rows.map((name, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            id={`partner-name-${i}`}
            value={name}
            maxLength={120}
            placeholder={`Partner ${i + 1} full name`}
            aria-label={`Partner ${i + 1} name`}
            onChange={(e) => update(rows.map((r, j) => (j === i ? e.target.value : r)))}
          />
          {rows.length > 1 ? (
            <button
              type="button"
              onClick={() => update(rows.filter((_, j) => j !== i))}
              className="rounded-md p-2 text-muted-foreground hover:bg-gray-100"
              aria-label={`Remove partner ${i + 1}`}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ))}
      {rows.length < MAX_PARTNERS ? (
        <button type="button" onClick={() => update([...rows, ""])} className="text-sm font-semibold text-brand-orange hover:underline">
          + Add partner
        </button>
      ) : null}
      {error ? <p className="text-xs text-brand-maroon">{error}</p> : null}
    </div>
  );
}
