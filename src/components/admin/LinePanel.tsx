"use client";
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";
import type { AdminEntry } from "@/lib/api-types";
import { MAX_NAME_LENGTH, validateName } from "@/lib/queue/validation";
import { btnDanger, btnPrimary, JoinTime, Panel } from "./ui";

type Props = {
  line: AdminEntry[];
  now: number;
  onAdd: (name: string) => Promise<boolean>;
  onRemove: (e: AdminEntry) => void;
  /** Called after a drop with the new order already computed (for optimistic UI). */
  onMove: (id: string, toIndex: number, newLine: AdminEntry[]) => void;
};

// F5.1–F5.4
export default function LinePanel({ line, now, onAdd, onRemove, onMove }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = line.findIndex((e) => e.id === active.id);
    const to = line.findIndex((e) => e.id === over.id);
    if (from < 0 || to < 0) return;
    onMove(String(active.id), to, arrayMove(line, from, to));
  }

  return (
    <Panel title="Line" badge={line.length}>
      <AddName onAdd={onAdd} />
      {line.length === 0 ? (
        <p className="p-4 text-sm text-ink-muted">No one in line.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={line.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            <ol className="divide-y divide-ink/10">
              {line.map((e, i) => (
                <Row key={e.id} entry={e} position={i + 1} now={now} onRemove={onRemove} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </Panel>
  );
}

function Row({ entry, position, now, onRemove }: { entry: AdminEntry; position: number; now: number; onRemove: (e: AdminEntry) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 bg-surface-raised px-3 py-3 ${isDragging ? "relative z-10 shadow-lg ring-2 ring-brand" : ""}`}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${entry.name}`}
        className="cursor-grab touch-none rounded px-1.5 py-2 text-xl leading-none text-ink-muted hover:bg-ink/5 active:cursor-grabbing"
      >
        ⠿
      </button>
      <span className="w-7 text-right font-mono text-sm font-semibold text-ink-muted">{position}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {entry.name}
          {entry.adminAdded && (
            <span className="ml-2 rounded bg-ink/10 px-1.5 py-0.5 align-middle text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Added by admin
            </span>
          )}
        </p>
        <JoinTime ms={entry.joinTime} now={now} />
      </div>
      <button className={btnDanger} onClick={() => onRemove(entry)}>Remove</button>
    </li>
  );
}

function AddName({ onAdd }: { onAdd: (name: string) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validateName(name);
    if (!v.ok) {
      setError(v.error.replace("your name", "a name"));
      return;
    }
    setSubmitting(true);
    const ok = await onAdd(v.value);
    setSubmitting(false);
    if (ok) setName("");
  }

  return (
    <form onSubmit={submit} noValidate className="border-b border-ink/10 p-3">
      <div className="flex gap-2">
        <input
          aria-label="Name to add"
          placeholder="Add a name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          className={`min-w-0 flex-1 rounded-lg border bg-surface-raised px-3 py-2 outline-none placeholder:text-ink-muted/80 focus:ring-2 focus:ring-brand ${error ? "border-danger" : "border-ink/20"}`}
        />
        <button disabled={submitting} className={btnPrimary}>Add</button>
      </div>
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </form>
  );
}
