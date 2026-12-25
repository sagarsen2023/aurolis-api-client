import { useAtom } from "jotai";
import { itemDraftsAtom, type ItemDrafts } from "@/context/collections-context";
import { stableStringify } from "@/lib/workspace-format";

const isSame = (a: unknown, b: unknown) =>
  stableStringify(a) === stableStringify(b);

function fieldsUnlike<T extends object>(fields: Partial<T>, other: T) {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([field, value]) => !isSame(value, other[field as keyof T]),
    ),
  );
}

function withFields(drafts: ItemDrafts, id: string, fields: object) {
  const next = { ...drafts };
  if (Object.keys(fields).length > 0) next[id] = fields;
  else delete next[id];
  return next;
}

export function useItemForm<T extends object>(id: string, saved: T) {
  const [drafts, setDrafts] = useAtom(itemDraftsAtom);
  const edited = (drafts[id] ?? {}) as Partial<T>;
  const form: T = { ...saved, ...edited };
  const isDirty = !isSame(form, saved);

  const setForm = (next: T) =>
    setDrafts((current) => withFields(current, id, fieldsUnlike(next, saved)));

  const markSaved = (submitted: T) =>
    setDrafts((current) =>
      withFields(
        current,
        id,
        fieldsUnlike((current[id] ?? {}) as Partial<T>, submitted),
      ),
    );

  const reset = () => setDrafts((current) => withFields(current, id, {}));

  return { form, setForm, isDirty, reset, markSaved };
}
