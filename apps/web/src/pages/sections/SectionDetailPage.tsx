import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { Level, Section, Lesson, CreateLesson } from '@repo/shared';
import { getLevel, getSection, getLessons, createLesson, updateLesson, deleteLesson, reorderItems } from '../../lib/api';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Modal } from '../../components/Modal';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { ArrowUpDown } from 'lucide-react';

export function SectionDetailPage() {
  const { id: levelIdStr, sectionId: sectionIdStr } = useParams<{ id: string; sectionId: string }>();
  const navigate = useNavigate();
  const levelId = Number(levelIdStr);
  const sectionId = Number(sectionIdStr);

  const [level, setLevel] = useState<Level | null>(null);
  const [section, setSection] = useState<Section | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [form, setForm] = useState({ name: '' });
  const [reordering, setReordering] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [l, s, ls] = await Promise.all([
        getLevel(levelId),
        getSection(sectionId),
        getLessons(sectionId),
      ]);
      setLevel(l);
      setSection(s);
      setLessons(ls);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [sectionId]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '' });
    setModalOpen(true);
  };

  const openEdit = (lesson: Lesson) => {
    setEditing(lesson);
    setForm({ name: lesson.name });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await updateLesson(editing.id, form);
    } else {
      const data: CreateLesson = { ...form, section_id: sectionId, order_number: lessons.length + 1 };
      await createLesson(data);
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (lessonId: number) => {
    if (!confirm('Delete this lesson and all its questions?')) return;
    await deleteLesson(lessonId);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderItems('lessons', ordered);
    setReordering(false);
    load();
  };

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (!level || !section) return <p className="text-gray-500">Not found.</p>;

  return (
    <div>
      <Breadcrumbs
        crumbs={[
          { label: 'Levels', to: '/levels' },
          { label: level.name, to: `/levels/${levelId}` },
          { label: section.name },
        ]}
      />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{section.name}</h1>
          <p className="text-sm text-gray-500">Lessons in this section</p>
        </div>
        {lessons.length > 1 && !reordering && (
          <button
            onClick={() => setReordering(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-200"
          >
            <ArrowUpDown className="h-4 w-4" />
            Reorder
          </button>
        )}
      </div>

      {reordering ? (
        <ReorderList
          items={lessons.map((l) => ({ id: l.id, title: l.name }))}
          onSave={handleReorderSave}
          onCancel={() => setReordering(false)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lessons.map((lesson) => (
            <ContentCard
              key={lesson.id}
              title={lesson.name}
              orderNumber={lesson.order_number}
              onClick={() => navigate(`/lessons/${lesson.id}`)}
              onEdit={() => openEdit(lesson)}
              onDelete={() => handleDelete(lesson.id)}
            />
          ))}
          <CreateBox label="Add Lesson" onClick={openCreate} />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Lesson' : 'Create Lesson'}
      >
        <form onSubmit={handleSubmit}>
          <FormField label="Name">
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Basic Phrases"
              required
            />
          </FormField>
          <div className="flex justify-end gap-2 mt-6">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
