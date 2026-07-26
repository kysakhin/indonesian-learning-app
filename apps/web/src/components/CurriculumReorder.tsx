import { useTranslation } from 'react-i18next';
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ReactNode } from "react";
import { GripVertical } from "lucide-react";
import type { LevelWithSections } from "../lib/api";

type SortableKind = "level" | "section" | "lesson";

function sortableId(kind: SortableKind, id: number): string {
  return `${kind}-${id}`;
}

function parseSortableId(
  id: string | number,
): { kind: SortableKind; numericId: number } | null {
  const m = String(id).match(/^(level|section|lesson)-(\d+)$/);
  if (!m) return null;
  return { kind: m[1] as SortableKind, numericId: Number(m[2]) };
}

interface CurriculumReorderProps {
  value: LevelWithSections[];
  onChange: (next: LevelWithSections[]) => void;
}

export function CurriculumReorder({ value, onChange }: CurriculumReorderProps) {
  const { t } = useTranslation();
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const a = parseSortableId(active.id);
    const o = parseSortableId(over.id);
    if (!a || !o || a.kind !== o.kind) return;

    if (a.kind === "level") {
      const oldIndex = value.findIndex((l) => l.id === a.numericId);
      const newIndex = value.findIndex((l) => l.id === o.numericId);
      if (oldIndex < 0 || newIndex < 0) return;
      onChange(arrayMove(value, oldIndex, newIndex));
      return;
    }

    if (a.kind === "section") {
      const levelIdx = value.findIndex((l) =>
        l.sections.some((s) => s.id === a.numericId),
      );
      const overLevelIdx = value.findIndex((l) =>
        l.sections.some((s) => s.id === o.numericId),
      );
      if (levelIdx < 0 || levelIdx !== overLevelIdx) return;

      const level = value[levelIdx];
      const oldIndex = level.sections.findIndex((s) => s.id === a.numericId);
      const newIndex = level.sections.findIndex((s) => s.id === o.numericId);
      if (oldIndex < 0 || newIndex < 0) return;

      const newSections = arrayMove(level.sections, oldIndex, newIndex);
      const next = [...value];
      next[levelIdx] = { ...level, sections: newSections };
      onChange(next);
      return;
    }

    if (a.kind === "lesson") {
      for (let li = 0; li < value.length; li++) {
        const level = value[li];
        for (let si = 0; si < level.sections.length; si++) {
          const section = level.sections[si];
          const hasA = section.lessons.some((l) => l.id === a.numericId);
          const hasO = section.lessons.some((l) => l.id === o.numericId);
          if (!hasA || !hasO) continue;

          const oldIndex = section.lessons.findIndex(
            (l) => l.id === a.numericId,
          );
          const newIndex = section.lessons.findIndex(
            (l) => l.id === o.numericId,
          );
          if (oldIndex < 0 || newIndex < 0) return;

          const newLessons = arrayMove(section.lessons, oldIndex, newIndex);
          const newSections = [...level.sections];
          newSections[si] = { ...section, lessons: newLessons };
          const next = [...value];
          next[li] = { ...level, sections: newSections };
          onChange(next);
          return;
        }
      }
    }
  };

  const levelIds = value.map((l) => sortableId("level", l.id));

  return (
    <div className="px-3 space-y-3">
      <p className="text-sm text-gray-600">
        {t('components.curriculumReorder.instructions')}
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={levelIds} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {value.map((level) => (
              <SortableLevelBlock
                key={level.id}
                level={level}
                sectionIds={level.sections.map((s) =>
                  sortableId("section", s.id),
                )}
              >
                <SortableContext
                  items={level.sections.map((s) => sortableId("section", s.id))}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="mt-2 space-y-3 border-l border-gray-200 pl-3">
                    {level.sections.map((section) => (
                      <SortableSectionBlock
                        key={section.id}
                        section={section}
                        lessonIds={section.lessons.map((l) =>
                          sortableId("lesson", l.id),
                        )}
                      >
                        <SortableContext
                          items={section.lessons.map((l) =>
                            sortableId("lesson", l.id),
                          )}
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="mt-1.5 space-y-1 divide-y divide-gray-100 rounded-md border border-gray-100 bg-gray-50/60">
                            {section.lessons.map((lesson) => (
                              <SortableLessonRow
                                key={lesson.id}
                                id={sortableId("lesson", lesson.id)}
                                title={lesson.name}
                              />
                            ))}
                          </div>
                        </SortableContext>
                      </SortableSectionBlock>
                    ))}
                  </div>
                </SortableContext>
              </SortableLevelBlock>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableLevelBlock({
  level,
  children,
  sectionIds,
}: {
  level: LevelWithSections;
  children: ReactNode;
  sectionIds: string[];
}) {
  const { t } = useTranslation();
  const id = sortableId("level", level.id);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-lg border border-gray-200 bg-white p-3"
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 shrink-0 cursor-grab touch-none rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:cursor-grabbing"
          aria-label={t('components.curriculumReorder.dragLevel')}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
            {t('components.curriculumReorder.level', { number: level.order_number })}
          </div>
          <div className="font-semibold text-gray-900 wrap-break-word">
            {level.name}
          </div>
        </div>
      </div>

      {sectionIds.length === 0 ? (
        <p className="mt-3 pl-9 text-sm text-gray-500">{t('components.curriculumReorder.noSections')}</p>
      ) : (
        children
      )}
    </div>
  );
}

function SortableSectionBlock({
  section,
  children,
  lessonIds,
}: {
  section: LevelWithSections["sections"][number];
  children: ReactNode;
  lessonIds: string[];
}) {
  const { t } = useTranslation();
  const id = sortableId("section", section.id);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 shrink-0 cursor-grab touch-none rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:cursor-grabbing"
          aria-label={t('components.curriculumReorder.dragSection')}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
            {t('components.curriculumReorder.section', { number: section.order_number })}
          </div>
          <div className="text-sm font-medium text-gray-800 wrap-break-word">
            {section.name}
          </div>
        </div>
      </div>

      {lessonIds.length === 0 ? (
        <p className="mt-2 pl-7 text-xs text-gray-500">{t('components.curriculumReorder.noLessons')}</p>
      ) : (
        children
      )}
    </div>
  );
}

function SortableLessonRow({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 bg-white px-2 py-2 first:rounded-t-md last:rounded-b-md"
    >
      <button
        type="button"
        className="shrink-0 cursor-grab touch-none rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:cursor-grabbing"
        aria-label={t('components.curriculumReorder.dragLesson')}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="min-w-0 flex-1 text-sm text-gray-800 wrap-break-word">
        {title}
      </span>
    </div>
  );
}
