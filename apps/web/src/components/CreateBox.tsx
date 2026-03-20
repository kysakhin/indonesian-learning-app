import { Plus } from 'lucide-react';

interface CreateBoxProps {
  label: string;
  onClick: () => void;
}

export function CreateBox({ label, onClick }: CreateBoxProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      className="flex min-h-32 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white transition hover:border-blue-400 hover:bg-blue-50"
    >
      <Plus className="h-8 w-8 text-gray-400" />
      <span className="text-sm font-medium text-gray-500">{label}</span>
    </button>
  );
}
