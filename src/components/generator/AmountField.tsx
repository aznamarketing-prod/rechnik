import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AmountField({ label, raw, error, onChange }: {
  label: string;
  raw: string;
  error: string | undefined;
  onChange: (raw: string) => void;
}) {
  const id = useId();
  return <div>
    <Label htmlFor={id}>{label}<span className="text-destructive"> *</span></Label>
    <Input id={id} type="text" inputMode="decimal" value={raw} onChange={(event) => onChange(event.target.value)}
      className="mt-1.5" aria-required aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
    {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs leading-relaxed text-destructive">{error}</p>}
  </div>;
}