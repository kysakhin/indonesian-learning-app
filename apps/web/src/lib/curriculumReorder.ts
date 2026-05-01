import type { LevelWithSections } from "./api";
import { reorderItems } from "./api";

/** True if user moved levels, sections within a level, or lessons within a section. */
export function curriculumOrderChanged(
  before: LevelWithSections[],
  after: LevelWithSections[],
): boolean {
  if (before.map((l) => l.id).join(",") !== after.map((l) => l.id).join(",")) {
    return true;
  }

  const beforeLevels = new Map(before.map((l) => [l.id, l]));
  for (const lvl of after) {
    const prev = beforeLevels.get(lvl.id);
    if (!prev) continue;

    if (
      prev.sections.map((s) => s.id).join(",") !==
      lvl.sections.map((s) => s.id).join(",")
    ) {
      return true;
    }

    const beforeSecs = new Map(prev.sections.map((s) => [s.id, s]));
    for (const sec of lvl.sections) {
      const psec = beforeSecs.get(sec.id);
      if (!psec) continue;
      if (
        psec.lessons.map((l) => l.id).join(",") !==
        sec.lessons.map((l) => l.id).join(",")
      ) {
        return true;
      }
    }
  }

  return false;
}

/** Levels can be reordered, or multiple sections/lessons somewhere in the tree. */
export function isCurriculumReorderable(
  curriculum: LevelWithSections[],
): boolean {
  if (curriculum.length > 1) return true;
  if (curriculum.length === 0) return false;
  const level = curriculum[0];
  if (level.sections.length > 1) return true;
  return level.sections.some((s) => s.lessons.length > 1);
}

export async function persistCurriculumOrder(
  before: LevelWithSections[],
  after: LevelWithSections[],
): Promise<void> {
  const beforeLevelIds = before.map((l) => l.id).join(",");
  const afterLevelIds = after.map((l) => l.id).join(",");
  if (beforeLevelIds !== afterLevelIds) {
    await reorderItems(
      "levels",
      after.map((l, i) => ({ id: l.id, order_number: i + 1 })),
    );
  }

  const beforeLevelMap = new Map(before.map((l) => [l.id, l]));
  for (const lvl of after) {
    const prev = beforeLevelMap.get(lvl.id);
    if (!prev) continue;
    if (
      prev.sections.map((s) => s.id).join(",") !==
      lvl.sections.map((s) => s.id).join(",")
    ) {
      await reorderItems(
        "sections",
        lvl.sections.map((s, i) => ({ id: s.id, order_number: i + 1 })),
      );
    }
  }

  const beforeSectionMap = new Map(
    before.flatMap((l) => l.sections.map((s) => [s.id, s] as const)),
  );

  for (const lvl of after) {
    for (const sec of lvl.sections) {
      const prev = beforeSectionMap.get(sec.id);
      if (!prev) continue;
      if (
        prev.lessons.map((l) => l.id).join(",") !==
        sec.lessons.map((l) => l.id).join(",")
      ) {
        await reorderItems(
          "lessons",
          sec.lessons.map((lesson, i) => ({
            id: lesson.id,
            order_number: i + 1,
          })),
        );
      }
    }
  }
}
