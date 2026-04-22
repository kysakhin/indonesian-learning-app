import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { GrammarTopic, CreateGrammarTopic } from '@repo/shared';
import {
  getGrammarTopics,
  createGrammarTopic,
  updateGrammarTopic,
  deleteGrammarTopic,
  reorderGrammarTopics,
} from '../../lib/api.grammar';
import { ContentCard } from '../../components/ContentCard';
import { CreateBox } from '../../components/CreateBox';
import { Modal } from '../../components/Modal';
import { FormField, Input, Button } from '../../components/FormField';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ReorderList } from '../../components/ReorderList';
import { ArrowUpDown } from 'lucide-react';

export function GrammarTopicsPage() {
  const navigate = useNavigate();
  const [topics, setTopics] = useState<GrammarTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GrammarTopic | null>(null);
  const [form, setForm] = useState({ name: '' });
  const [reordering, setReordering] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setTopics(await getGrammarTopics());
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

  const openEdit = (topic: GrammarTopic) => {
    setEditing(topic);
    setForm({ name: topic.name });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await updateGrammarTopic(editing.id, { name: form.name });
    } else {
      const data: CreateGrammarTopic = { name: form.name, order_number: topics.length + 1 };
      await createGrammarTopic(data);
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this grammar topic and all its questions?')) return;
    await deleteGrammarTopic(id);
    load();
  };

  const handleReorderSave = async (ordered: { id: number; order_number: number }[]) => {
    await reorderGrammarTopics(ordered);
    setReordering(false);
    load();
  };

  return (
    <div>
      <Breadcrumbs crumbs={[{ label: 'Grammar' }]} />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Grammar Topics</h1>
        {topics.length > 1 && !reordering && (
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
        <p className="text-gray-500">Loading…</p>
      ) : reordering ? (
        <ReorderList
          items={topics.map((t) => ({ id: t.id, title: t.name }))}
          onSave={handleReorderSave}
          onCancel={() => setReordering(false)}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {topics.map((topic) => (
            <ContentCard
              key={topic.id}
              title={topic.name}
              orderNumber={topic.order_number}
              onClick={() => navigate(`/grammar/${topic.id}`)}
              onEdit={() => openEdit(topic)}
              onDelete={() => handleDelete(topic.id)}
            />
          ))}
          <CreateBox label="Add Grammar Topic" onClick={openCreate} />
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Topic' : 'Create Grammar Topic'}
      >
        <form onSubmit={handleSubmit}>
          <FormField label="Topic Name">
            <Input
              value={form.name}
              onChange={(e) => setForm({ name: e.target.value })}
              placeholder="e.g. Articles, Verb Conjugation"
              required
            />
          </FormField>
          <div className="mt-6 flex justify-end gap-2">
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
