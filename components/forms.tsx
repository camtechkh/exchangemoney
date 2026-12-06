"use client";
import { useFormStatus } from "react-dom";
import { useT } from "./I18nProvider";
import { Trash2 } from "lucide-react";

export function SubmitButton({ children, className = "btn-primary", name, value }: { children?: React.ReactNode; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  const { t } = useT();
  return (
    <button className={className} disabled={pending} name={name} value={value}>
      {pending ? t.saving : children ?? t.save}
    </button>
  );
}

export function DeleteButton({ action, id, label, small = true }: { action: (fd: FormData) => void | Promise<void>; id: string | number; label?: string; small?: boolean }) {
  const { t } = useT();
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(t.confirmDelete)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className={`btn-danger ${small ? "btn-sm" : ""}`} title={t.delete}>
        <Trash2 size={14} /> {label ?? ""}
      </button>
    </form>
  );
}

/** ប៊ូតុងលុបនៅក្នុង form ធំ (មិនបង្កើត form ជាន់គ្នា) */
export function DeleteInFormButton({ action, id }: { action: (fd: FormData) => void | Promise<void>; id: string | number }) {
  const { t } = useT();
  return (
    <button
      formAction={action}
      name="id"
      value={String(id)}
      formNoValidate
      className="btn-danger btn-sm"
      title={t.delete}
      onClick={(e) => { if (!confirm(t.confirmDelete)) e.preventDefault(); }}
    >
      <Trash2 size={14} />
    </button>
  );
}
