import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import type { Level, Section, Lesson } from "@repo/shared";
import {
  getCurriculum,
  type LevelWithSections,
  createLevel,
  updateLevel,
  deleteLevel,
  createSection,
  updateSection,
  deleteSection,
  createLesson,
  updateLesson,
  deleteLesson,
} from "../../lib/api";
import {
  curriculumOrderChanged,
  isCurriculumReorderable,
  persistCurriculumOrder,
} from "../../lib/curriculumReorder";
import { Modal } from "../../components/Modal";
import { FormField, Input, Button } from "../../components/FormField";
import { Breadcrumbs } from "../../components/Breadcrumbs";
import { CurriculumReorder } from "../../components/CurriculumReorder";
import {
  ChevronDown,
  ChevronRight,
  Edit2,
  Trash2,
  Plus,
  Play,
  Library,
  ArrowUpDown,
} from "lucide-react";

export function LevelsPage() {
  const navigate = useNavigate();
  const [curriculum, setCurriculum] = useState<LevelWithSections[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  // Accordion state
  const [expandedLevels, setExpandedLevels] = useState<Set<number>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Set<number>>(
    new Set(),
  );

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"level" | "section" | "lesson">(
    "level",
  );
  const [modal, setModal] = useState<{
    edit: Level | Section | Lesson | null;
    parentId?: number;
  }>({
    edit: null,
  });
  const [form, setForm] = useState({ name: "" });

  const [reordering, setReordering] = useState(false);
  const [reorderBaseline, setReorderBaseline] = useState<LevelWithSections[] | null>(
    null,
  );
  const [reorderDraft, setReorderDraft] = useState<LevelWithSections[] | null>(null);
  const [savingReorder, setSavingReorder] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCurriculum();
      setCurriculum(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("levels.error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleLevel = (levelId: number) => {
    const newSet = new Set(expandedLevels);
    if (newSet.has(levelId)) {
      newSet.delete(levelId);
    } else {
      newSet.add(levelId);
    }
    setExpandedLevels(newSet);
  };

  const toggleSection = (sectionId: number) => {
    const newSet = new Set(expandedSections);
    if (newSet.has(sectionId)) {
      newSet.delete(sectionId);
    } else {
      newSet.add(sectionId);
    }
    setExpandedSections(newSet);
  };

  const openCreateLevel = () => {
    setModalType("level");
    setModal({ edit: null });
    setForm({ name: "" });
    setModalOpen(true);
  };

  const openEditLevel = (level: Level) => {
    setModalType("level");
    setModal({ edit: level });
    setForm({ name: level.name });
    setModalOpen(true);
  };

  const openCreateSection = (levelId: number) => {
    setModalType("section");
    setModal({ edit: null, parentId: levelId });
    setForm({ name: "" });
    setModalOpen(true);
  };

  const openEditSection = (section: Section) => {
    setModalType("section");
    setModal({ edit: section, parentId: section.level_id });
    setForm({ name: section.name });
    setModalOpen(true);
  };

  const openCreateLesson = (sectionId: number) => {
    setModalType("lesson");
    setModal({ edit: null, parentId: sectionId });
    setForm({ name: "" });
    setModalOpen(true);
  };

  const openEditLesson = (lesson: Lesson, sectionId: number) => {
    setModalType("lesson");
    setModal({ edit: lesson, parentId: sectionId });
    setForm({ name: lesson.name });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (modalType === "level") {
        if (modal.edit) {
          await updateLevel((modal.edit as Level).id, { name: form.name });
        } else {
          const maxOrder = Math.max(
            0,
            ...curriculum.map((l) => l.order_number),
          );
          await createLevel({ name: form.name, order_number: maxOrder + 1 });
        }
      } else if (modalType === "section") {
        const parentId = modal.parentId!;
        if (modal.edit) {
          await updateSection((modal.edit as Section).id, { name: form.name });
        } else {
          const level = curriculum.find((l) => l.id === parentId);
          const maxOrder = Math.max(
            0,
            ...(level?.sections || []).map((s) => s.order_number),
          );
          await createSection({
            level_id: parentId,
            name: form.name,
            order_number: maxOrder + 1,
          });
        }
      } else if (modalType === "lesson") {
        const parentId = modal.parentId!;
        if (modal.edit) {
          await updateLesson((modal.edit as Lesson).id, { name: form.name });
        } else {
          const section = curriculum
            .flatMap((l) => l.sections)
            .find((s) => s.id === parentId);
          const maxOrder = Math.max(
            0,
            ...(section?.lessons || []).map((l) => l.order_number),
          );
          await createLesson({
            section_id: parentId,
            name: form.name,
            order_number: maxOrder + 1,
          });
        }
      }
      setModalOpen(false);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("levels.failedSave"));
    }
  };

  const handleDelete = async (
    type: "level" | "section" | "lesson",
    id: number,
  ) => {
    if (!confirm(t("common.confirmDelete", { item: type }))) return;
    try {
      if (type === "level") {
        await deleteLevel(id);
      } else if (type === "section") {
        await deleteSection(id);
      } else if (type === "lesson") {
        await deleteLesson(id);
      }
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("levels.failedDelete"));
    }
  };

  const modalTitle = {
    level: modal.edit ? t("levels.modalEditLevel") : t("levels.modalAddLevel"),
    section: modal.edit ? t("levels.modalEditSection") : t("levels.modalAddSection"),
    lesson: modal.edit ? t("levels.modalEditLesson") : t("levels.modalAddLesson"),
  }[modalType];

  const enterReorder = () => {
    const copy = structuredClone(curriculum) as LevelWithSections[];
    setReorderBaseline(copy);
    setReorderDraft(copy);
    setReordering(true);
  };

  const cancelReorder = () => {
    setReordering(false);
    setReorderBaseline(null);
    setReorderDraft(null);
  };

  const saveReorder = async () => {
    if (!reorderBaseline || !reorderDraft) return;
    setSavingReorder(true);
    setError(null);
    try {
      await persistCurriculumOrder(reorderBaseline, reorderDraft);
      await load();
      cancelReorder();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : t("levels.failedSaveOrder");
      setError(msg);
    } finally {
      setSavingReorder(false);
    }
  };

  const hasReorderChanges =
    reorderBaseline !== null &&
    reorderDraft !== null &&
    curriculumOrderChanged(reorderBaseline, reorderDraft);

  return (
    <div>
      <Breadcrumbs crumbs={[{ label: t("levels.title") }]} />
      <div className="mt-4 px-3 mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-800">{t("levels.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {!reordering ? (
            <>
              {isCurriculumReorderable(curriculum) && (
                <button
                  type="button"
                  onClick={enterReorder}
                  className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  <ArrowUpDown className="h-4 w-4" />
                  {t("common.reorder")}
                </button>
              )}
              <button
                type="button"
                onClick={openCreateLevel}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700 transition"
              >
                <Plus className="h-4 w-4" />
                {t("levels.addLevel")}
              </button>
            </>
          ) : (
            <>
              <Button variant="secondary" type="button" onClick={cancelReorder}>
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                onClick={() => void saveReorder()}
                disabled={savingReorder || !hasReorderChanges}
              >
                {savingReorder ? t("common.saving") : t("common.saveOrder")}
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-gray-500">
          {t("levels.loading")}
        </div>
      ) : curriculum.length === 0 ? (
        <div className="p-8 text-center text-gray-500">
          {t("levels.empty")}
        </div>
      ) : reordering && reorderDraft ? (
        <CurriculumReorder value={reorderDraft} onChange={setReorderDraft} />
      ) : (
        <div className="space-y-4">
          {curriculum.map((level) => (
            <LevelAccordion
              key={level.id}
              level={level}
              expanded={expandedLevels.has(level.id)}
              onToggle={() => toggleLevel(level.id)}
              onEdit={() => openEditLevel(level)}
              onDelete={() => handleDelete("level", level.id)}
              onAddSection={() => openCreateSection(level.id)}
              onViewWords={() =>
                navigate(`/vocabulary?scope=level&id=${level.id}`)
              }
              sections={level.sections}
              expandedSections={expandedSections}
              onToggleSection={(sectionId) => toggleSection(sectionId)}
              onEditSection={(section) => openEditSection(section)}
              onDeleteSection={(sectionId) =>
                handleDelete("section", sectionId)
              }
              onAddLesson={(sectionId) => openCreateLesson(sectionId)}
              onViewSectionWords={(sectionId) =>
                navigate(`/vocabulary?scope=section&id=${sectionId}`)
              }
              onEditLesson={(lesson, sectionId) =>
                openEditLesson(lesson, sectionId)
              }
              onDeleteLesson={(lessonId) => handleDelete("lesson", lessonId)}
              onPreviewLesson={(lessonId) =>
                navigate(`/lessons/${lessonId}/preview`)
              }
              onManageQuestions={(lessonId) => navigate(`/lessons/${lessonId}`)}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={modalTitle}
      >
        <form onSubmit={handleSubmit}>
          <FormField label={t("levels.nameLabel")}>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              autoFocus
            />
          </FormField>
          <div className="flex justify-end gap-2 mt-6">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setModalOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit">{modal.edit ? t("common.save") : t("common.create")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ─── Level Accordion ─────────────────────────────────────────────────────────

interface LevelAccordionProps {
  level: Level;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddSection: () => void;
  onViewWords: () => void;
  sections: (Section & { lessons: Lesson[] })[];
  expandedSections: Set<number>;
  onToggleSection: (sectionId: number) => void;
  onEditSection: (section: Section) => void;
  onDeleteSection: (sectionId: number) => void;
  onAddLesson: (sectionId: number) => void;
  onViewSectionWords: (sectionId: number) => void;
  onEditLesson: (lesson: Lesson, sectionId: number) => void;
  onDeleteLesson: (lessonId: number) => void;
  onPreviewLesson: (lessonId: number) => void;
  onManageQuestions: (lessonId: number) => void;
}

function LevelAccordion({
  level,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onAddSection,
  onViewWords,
  sections,
  expandedSections,
  onToggleSection,
  onEditSection,
  onDeleteSection,
  onAddLesson,
  onViewSectionWords,
  onEditLesson,
  onDeleteLesson,
  onPreviewLesson,
  onManageQuestions,
}: LevelAccordionProps) {
  const { t } = useTranslation();
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
      {/* Level Header */}
      <div className="flex items-center gap-3 p-4 hover:bg-gray-50 cursor-pointer group transition">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="p-1 hover:bg-gray-200 rounded transition"
        >
          {expanded ? (
            <ChevronDown className="h-5 w-5 text-gray-600" />
          ) : (
            <ChevronRight className="h-5 w-5 text-gray-600" />
          )}
        </button>

        <div className="flex-1" onClick={onToggle}>
          <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-0.5">
            {t("levels.levelLabel", { number: level.order_number })}
          </div>
          <h2 className="text-lg font-bold text-gray-800 wrap-break-word line-clamp-1">
            {level.name}
          </h2>
        </div>

        <div className="flex items-center pr-2 gap-1 sm:gap-2 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewWords();
            }}
            className="p-1.5 sm:px-3 sm:py-1.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition"
            title={t("levels.viewVocabulary")}
          >
            <span className="hidden sm:inline">{t("levels.vocabulary")}</span>
            <Library className="h-4 w-4 sm:hidden" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="p-2 text-gray-500 hover:text-yellow-600 hover:bg-yellow-50 rounded transition"
            title={t("levels.editLevel")}
          >
            <Edit2 className="h-4 w-4" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition"
            title={t("levels.deleteLevel")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Expanded Sections */}
      {expanded && (
        <div className="border-t border-gray-200 bg-gray-50 p-2 py-4 space-y-4">
          {sections.length === 0 ? (
            <div className="text-center py-6 text-gray-500">
              {t("levels.noSections")}
            </div>
          ) : (
            sections.map((section) => (
              <SectionAccordion
                key={section.id}
                section={section}
                expanded={expandedSections.has(section.id)}
                onToggle={() => onToggleSection(section.id)}
                onEdit={() => onEditSection(section)}
                onDelete={() => onDeleteSection(section.id)}
                onAddLesson={() => onAddLesson(section.id)}
                onViewWords={() => onViewSectionWords(section.id)}
                lessons={section.lessons}
                onEditLesson={(lesson) => onEditLesson(lesson, section.id)}
                onDeleteLesson={onDeleteLesson}
                onPreviewLesson={onPreviewLesson}
                onManageQuestions={onManageQuestions}
              />
            ))
          )}

          <button
            onClick={onAddSection}
            className="w-full py-3 px-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition text-sm font-medium flex items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" />
            {t("levels.addSection")}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Section Accordion ───────────────────────────────────────────────────────

interface SectionAccordionProps {
  section: Section;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddLesson: () => void;
  onViewWords: () => void;
  lessons: Lesson[];
  onEditLesson: (lesson: Lesson) => void;
  onDeleteLesson: (lessonId: number) => void;
  onPreviewLesson: (lessonId: number) => void;
  onManageQuestions: (lessonId: number) => void;
}

function SectionAccordion({
  section,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onAddLesson,
  onViewWords,
  lessons,
  onEditLesson,
  onDeleteLesson,
  onPreviewLesson,
  onManageQuestions,
}: SectionAccordionProps) {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl overflow-hidden border border-gray-200 bg-white mb-8">
      {/* Section Header */}
      <div className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer group transition">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="p-1 hover:bg-gray-200 rounded transition"
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-gray-600" />
          ) : (
            <ChevronRight className="h-4 w-4 text-gray-600" />
          )}
        </button>

        <div className="flex-1" onClick={onToggle}>
          <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">
            {t("levels.sectionLabel", { number: section.order_number })}
          </div>
          <h3 className="text-base font-bold text-gray-800 wrap-break-word">
            {section.name}
          </h3>
        </div>

        <div className="flex items-center pr-2 gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewWords();
            }}
            className="p-1.5 sm:px-2.5 sm:py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition"
            title={t("levels.viewVocabulary")}
          >
            <span className="hidden sm:inline">{t("levels.vocabulary")}</span>
            <Library className="h-3.5 w-3.5 sm:hidden" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="p-1.5 text-gray-500 hover:text-yellow-600 hover:bg-yellow-50 rounded transition"
            title={t("levels.editSection")}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition"
            title={t("levels.deleteSection")}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Lessons */}
      {expanded && (
        <div className="border-t border-gray-100 px-2.5 py-3 space-y-2.5">
          {lessons.length === 0 ? (
            <div className="text-center py-4 text-gray-500 text-sm">
              {t("levels.noLessons")}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-gray-100 divide-y divide-gray-100 bg-white">
              {lessons.map((lesson) => (
                <div
                  key={lesson.id}
                  onClick={() => onManageQuestions(lesson.id)}
                  className="px-3 py-2.5 hover:bg-gray-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between sm:justify-start gap-2 flex-1">
                    <div className="flex items-center gap-2 flex-1">
                      <div className="flex items-center justify-center text-sm font-bold shrink-0">
                        {lesson.order_number}
                      </div>
                      <h4 className="text-sm font-semibold text-gray-800 wrap-break-word line-clamp-2">
                        {lesson.name}
                      </h4>
                    </div>

                    {/* Mobile Action Actions for Edit / Delete */}
                    <div className="flex items-center gap-1 sm:hidden">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditLesson(lesson);
                        }}
                        className="p-1.5 text-gray-500 hover:text-yellow-600 hover:bg-yellow-50 rounded transition"
                        title={t("levels.editLesson")}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLesson(lesson.id);
                        }}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                        title={t("levels.deleteLesson")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end sm:pt-0 shrink-0 gap-2 w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onPreviewLesson(lesson.id);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded transition flex items-center justify-center sm:justify-start gap-1 flex-1 sm:flex-auto"
                        title={t("levels.previewLesson")}
                      >
                        <Play className="h-3.5 w-3.5" />
                        {t("common.preview")}
                      </button>
                    </div>

                    {/* Desktop Action Actions for Edit / Delete */}
                    <div className="hidden sm:flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditLesson(lesson);
                        }}
                        className="p-1.5 text-gray-500 hover:text-yellow-600 hover:bg-yellow-50 rounded transition"
                        title={t("levels.editLesson")}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLesson(lesson.id);
                        }}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                        title={t("levels.deleteLesson")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={onAddLesson}
            className="w-full py-2.5 px-3 border border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-blue-400 hover:bg-blue-50 transition text-sm font-medium flex items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" />
            {t("levels.addLesson")}
          </button>
        </div>
      )}
    </div>
  );
}
