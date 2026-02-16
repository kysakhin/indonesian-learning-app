import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Level, CreateLevel } from '@repo/shared';
import { getLevels, createLevel, updateLevel, deleteLevel, reorderItems } from '../../lib/api';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Modal } from '../../components/Modal';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { ArrowUpDown } from 'lucide-react';

export function LevelsPage() {
  const navigate = useNavigate();
  const [levels, setLevels] = useState<Level[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Level | null>(null);
  const [form, setForm] = useState({ name: '' });
  const [reordering, setReordering] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setLevels(await getLevels());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '' });
    setModalOpen(true);
  };

  const openEdit = (level: Level) => {
    setEditing(level);
    setForm({ name: level.name });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await updateLevel(editing.id, form);
    } else {
      const data: CreateLevel = { ...form, order_number: levels.length + 1 };
      await createLevel(data);
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this level and all its content?')) return;
    await deleteLevel(id);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderItems('levels', ordered);
    setReordering(false);
    load();
  };

  return (
    <div>
      <Breadcrumbs crumbs={[{ label: 'Levels' }]} />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Levels</h1>
        {levels.length > 1 && !reordering && (
          <button
            onClick={() => setReordering(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-200"
          >
            <ArrowUpDown className="h-4 w-4" />
            Reorder
          </button>
        )}
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : reordering ? (
        <ReorderList
          items={levels.map((l) => ({ id: l.id, title: l.name }))}
          onSave={handleReorderSave}
          onCancel={() => setReordering(false)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {levels.map((level) => (
            <ContentCard
              key={level.id}
              title={level.name}
              orderNumber={level.order_number}
              onClick={() => navigate(`/levels/${level.id}`)}
              onEdit={() => openEdit(level)}
              onDelete={() => handleDelete(level.id)}
            />
          ))}
          <CreateBox label="Add Level" onClick={openCreate} />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Level' : 'Create Level'}
      >
        <form onSubmit={handleSubmit}>
          <FormField label="Name">
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Beginner"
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
