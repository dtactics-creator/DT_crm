import { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Field from '../ui/Field';
import Input from '../ui/Input';
import Textarea from '../ui/Textarea';
import Button from '../ui/Button';
import { SearchableSelect } from '../ui/SearchableSelect';
import { toOptions } from '../../hooks/useMasters';
import { useCreateTaskTimeLog } from '../../hooks/useTasks';
import type { Task, MasterItem } from '../../types';

export default function TaskUpdateModal({
  open,
  onClose,
  task,
  masters,
  saving,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  task: Task | null;
  masters: MasterItem[] | undefined;
  saving: boolean;
  onSubmit: (data: { task_id: string; update_note: string; status_to?: string }) => void;
}) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [error, setError] = useState('');

  const createTimeLog = useCreateTaskTimeLog();
  const statusOpts = toOptions(masters, 'task_status');

  useEffect(() => {
    if (open && task) {
      setNote('');
      setStatus(task.status);
      setLogDate(new Date().toISOString().slice(0, 10));
      setStartTime('');
      setEndTime('');
      setError('');
    }
  }, [open, task]);

  if (!task) return null;

  const handleSubmit = async () => {
    if (!note.trim()) {
      setError('Please provide a work update description.');
      return;
    }
    if (startTime && endTime) {
      await createTimeLog.mutateAsync({
        task_id: task.id,
        log_date: logDate,
        start_time: startTime,
        end_time: endTime,
        notes: note.trim(),
      });
    }
    onSubmit({
      task_id: task.id,
      update_note: note.trim(),
      status_to: status,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Post Work Update"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={saving}>
            Submit Update
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-[12.5px] font-medium text-muted-fg -mt-1 mb-2">
          Task: <span className="font-semibold text-brand-600">{task.task_no || 'Task'}</span> · {task.title}
        </p>

        <Field label="Work Progress Note" required error={error}>

          <Textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (error) setError('');
            }}
            placeholder="Describe what you worked on, API progress, code changes, or blockers…"
            rows={4}
            autoFocus
          />
        </Field>

        <Field label="Task Status">
          <SearchableSelect
            value={status}
            onChange={(v) => setStatus(v)}
            options={statusOpts}
            placeholder="Select Status"
          />
        </Field>

        <div className="pt-2 border-t border-app/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-subtle-fg mb-2.5">
            Log Time Spent (optional)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Field label="Date">
              <Input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} />
            </Field>
            <Field label="Start Time">
              <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
            <Field label="End Time">
              <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}
