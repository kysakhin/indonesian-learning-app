import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import type { Level, Section, CreateSection } from '@repo/shared';
import { getLevel, getSections, createSection, updateSection, deleteSection, reorderItems } from '../../lib/api';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Modal } from '../../components/Modal';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { ArrowUpDown } from 'lucide-react';

export function LevelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const levelId = Number(id);

  const [level, setLevel] = useState<Level | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Section | null>(null);
  const [form, setForm] = useState({ name: '' });
  const [reordering, setReordering] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [l, s] = await Promise.all([getLevel(levelId), getSections(levelId)]);
      setLevel(l);
      setSections(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [levelId]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '' });
    setModalOpen(true);
  };

  const openEdit = (section: Section) => {
    setEditing(section);
    setForm({ name: section.name });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await updateSection(editing.id, form);
    } else {
      const data: CreateSection = { ...form, level_id: levelId, order_number: sections.length + 1 };
      await createSection(data);
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (sectionId: number) => {
    if (!confirm('Delete this section and all its content?')) return;
    await deleteSection(sectionId);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderItems('sections', ordered);
    setReordering(false);
    load();
  };

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (!level) return <p className="text-gray-500">Level not found.</p>;

  return (
    <div>
      <Breadcrumbs
        crumbs={[
          { label: 'Levels', to: '/levels' },
          { label: level.name },
        ]}
      />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{level.name}</h1>
          <p className="text-sm text-gray-500">Sections in this level</p>
        </div>
        {sections.length > 1 && !reordering && (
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
          items={sections.map((s) => ({ id: s.id, title: s.name }))}
          onSave={handleReorderSave}
          onCancel={() => setReordering(false)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section) => (
            <ContentCard
              key={section.id}
              title={section.name}
              orderNumber={section.order_number}
              onClick={() => navigate(`/levels/${levelId}/sections/${section.id}`)}
              onEdit={() => openEdit(section)}
              onDelete={() => handleDelete(section.id)}
            />
          ))}
          <CreateBox label="Add Section" onClick={openCreate} />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Section' : 'Create Section'}
      >
        <form onSubmit={handleSubmit}>
          <FormField label="Name">
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Greetings"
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
