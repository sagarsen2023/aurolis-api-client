import { Lock, LockOpen, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { VariableInput } from "@/components/variable-input";
import { useVariableScopeContext } from "@/context/variable-scope-context";
import { usePromise } from "@/hooks/usePromise";
import { cn } from "@/lib/utils";
import { httpEngineService } from "@/services/http-engine.service";
import OptionSelect from "./option-select";
import type { KeyValue } from "@/types/workspace/request.type";

type Row = KeyValue & { secret?: boolean };

const CELL =
  "h-8 w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 font-mono text-[12.5px] text-foreground outline-none placeholder:text-dim hover:border-line focus-visible:border-ring focus-visible:bg-input/30";

const BOXED_CELL =
  "h-9 w-full min-w-0 rounded-[10px] border border-line-strong bg-surface-2 px-3 font-mono text-[12.5px] text-foreground outline-none placeholder:text-dim focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30";

const asContainer = (cell: string) =>
  cn(cell.replaceAll("focus-visible:", "focus-within:"), "leading-8");

function Cell({
  ariaLabel,
  className,
  placeholder,
  value,
  secret,
  variables,
  onChange,
}: Readonly<{
  ariaLabel: string;
  className: string;
  placeholder: string;
  value: string;
  secret?: boolean;
  variables: boolean;
  onChange: (value: string) => void;
}>) {
  if (variables && !secret) {
    return (
      <div role="cell" className="min-w-0">
        <VariableInput
          ariaLabel={ariaLabel}
          className={asContainer(className)}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
      </div>
    );
  }
  return (
    <Input
      role="cell"
      aria-label={ariaLabel}
      className={className}
      placeholder={placeholder}
      value={value}
      type={secret ? "password" : "text"}
      autoComplete="off"
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "file", label: "File" },
] as const;

const fileName = (path: string) => path.split(/[\\/]/).pop() || path;

function FileCell({
  ariaLabel,
  path,
  onChange,
}: Readonly<{
  ariaLabel: string;
  path: string;
  onChange: (path: string) => void;
}>) {
  const { loading, runPromise: choose } = usePromise({
    promise: () => httpEngineService.pickUpload(),
    onSuccess: (picked) => {
      if (picked) onChange(picked.path);
    },
  });
  return (
    <div role="cell" className="flex min-w-0 items-center gap-2 px-1">
      {path ? (
        <span
          title={path}
          className="flex min-w-0 items-center gap-1.5 font-mono text-[12.5px] text-foreground"
        >
          <Paperclip className="size-3.5 shrink-0 text-vio" aria-hidden />
          <span className="truncate">{fileName(path)}</span>
        </span>
      ) : null}
      <Button
        type="button"
        variant={path ? "ghost" : "outline"}
        size="xs"
        aria-label={ariaLabel}
        disabled={loading}
        className="shrink-0"
        onClick={() => void choose()}
      >
        {path ? "Change…" : "Choose file…"}
      </Button>
    </div>
  );
}

const EMPTY_ROW: Row = { key: "", value: "", enabled: true };

function isBlank(row: Row) {
  return !row.key && !row.value;
}

function withTrailingRow(rows: Row[]) {
  const last = rows.at(-1);
  return last && isBlank(last) ? rows : [...rows, EMPTY_ROW];
}

function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
  label,
  secrets = false,
  files = false,
  boxed = false,
}: Readonly<{
  rows: Row[];
  onChange: (rows: Row[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  label: string;
  secrets?: boolean;
  files?: boolean;
  boxed?: boolean;
}>) {
  const variables = useVariableScopeContext() !== null;
  const visible = withTrailingRow(rows);
  const columns = secrets
    ? "grid-cols-[28px_1fr_1.4fr_32px_32px]"
    : files
      ? "grid-cols-[28px_1fr_92px_1.4fr_32px]"
      : "grid-cols-[28px_1fr_1.4fr_32px]";
  const cell = boxed ? BOXED_CELL : CELL;

  const commit = (next: Row[]) => onChange(next.filter((row) => !isBlank(row)));

  const updateRow = (index: number, patch: Partial<Row>) => {
    const next = visible.map((row, position) =>
      position === index ? { ...row, ...patch } : row,
    );
    commit(next);
  };

  const removeRow = (index: number) =>
    commit(visible.filter((_, position) => position !== index));

  return (
    <div role="table" aria-label={label} className="flex flex-col">
      <div
        role="row"
        className={cn(
          "grid items-center gap-1 px-1 pb-1.5 text-[11.5px] font-medium text-dim",
          boxed ? "gap-2 text-[12.5px]" : "border-b border-line",
          columns,
        )}
      >
        <span role="columnheader">
          <span className="sr-only">Enabled</span>
        </span>
        <span role="columnheader" className={boxed ? "px-3" : "px-2"}>
          {keyPlaceholder}
        </span>
        {files ? (
          <span role="columnheader" className="px-2">
            Type
          </span>
        ) : null}
        <span role="columnheader" className={boxed ? "px-3" : "px-2"}>
          {valuePlaceholder}
        </span>
        {secrets ? (
          <span role="columnheader">
            <span className="sr-only">Secret</span>
          </span>
        ) : null}
        <span role="columnheader">
          <span className="sr-only">Remove</span>
        </span>
      </div>
      {visible.map((row, index) => {
        const placeholderRow = index === visible.length - 1 && isBlank(row);
        return (
          <div
            role="row"
            key={index}
            className={cn(
              "grid items-center gap-1 px-1 py-0.5",
              boxed ? "gap-2" : "border-b border-line/60",
              columns,
              !row.enabled && "opacity-55",
            )}
          >
            <span role="cell" className="grid place-items-center">
              {placeholderRow ? null : (
                <Checkbox
                  aria-label={`Enable ${row.key || "row"}`}
                  checked={row.enabled}
                  onCheckedChange={(checked) =>
                    updateRow(index, { enabled: checked === true })
                  }
                />
              )}
            </span>
            <Cell
              ariaLabel={`${keyPlaceholder} ${index + 1}`}
              className={cell}
              placeholder={keyPlaceholder}
              value={row.key}
              variables={variables}
              onChange={(key) => updateRow(index, { key })}
            />
            {files ? (
              <span role="cell" className="min-w-0">
                {placeholderRow ? null : (
                  <OptionSelect
                    ariaLabel={`Type of ${row.key || "field"}`}
                    value={row.type === "file" ? "file" : "text"}
                    options={FIELD_TYPES}
                    onChange={(type) =>
                      updateRow(index, {
                        type: type === "file" ? "file" : undefined,
                        value: "",
                      })
                    }
                  />
                )}
              </span>
            ) : null}
            {row.type === "file" ? (
              <FileCell
                ariaLabel={`File for ${row.key || "field"}`}
                path={row.value}
                onChange={(value) => updateRow(index, { value })}
              />
            ) : (
              <Cell
                ariaLabel={`${valuePlaceholder} ${index + 1}`}
                className={cell}
                placeholder={valuePlaceholder}
                value={row.value}
                secret={row.secret}
                variables={variables}
                onChange={(value) => updateRow(index, { value })}
              />
            )}
            {secrets ? (
              <span role="cell" className="grid place-items-center">
                {placeholderRow ? null : (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Secret ${row.key || "row"}`}
                    aria-pressed={row.secret === true}
                    title={
                      row.secret
                        ? "Secret: kept on this computer, never committed"
                        : "Mark as secret"
                    }
                    className={cn(row.secret && "text-vio")}
                    onClick={() => updateRow(index, { secret: !row.secret })}
                  >
                    {row.secret ? <Lock /> : <LockOpen />}
                  </Button>
                )}
              </span>
            ) : null}
            <span role="cell" className="grid place-items-center">
              {placeholderRow ? null : (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${row.key || "row"}`}
                  onClick={() => removeRow(index)}
                >
                  <Trash2 />
                </Button>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default KeyValueEditor;
