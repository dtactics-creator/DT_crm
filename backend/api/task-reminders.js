import { supabase, preflight, fail } from './_lib.js';
import { requirePermission } from './_permissions.js';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const user = await requirePermission(req, res, 'tasks.view');
  if (!user) return;

  try {
    const today = new Date().toISOString().slice(0, 10);

    const { data: tasks, error } = await supabase
      .from('dt_tasks')
      .select('id, task_no, title, assigned_employee_id, scheduled_date, start_date, start_time, end_time')
      .is('deleted_at', null)
      .not('assigned_employee_id', 'is', null)
      .or(`scheduled_date.eq.${today},start_date.eq.${today}`);

    if (error) throw error;
    if (!tasks || tasks.length === 0) return res.status(200).json({ sent: 0 });

    const { data: existingNotifs } = await supabase
      .from('dt_notifications')
      .select('user_id, title')
      .gte('created_at', `${today}T00:00:00Z`);

    const sentSet = new Set((existingNotifs || []).map((n) => `${n.user_id}::${n.title}`));

    const toInsert = [];
    for (const t of tasks) {
      const title = `Task Scheduled Today: ${t.task_no || t.title}`;
      const key = `${t.assigned_employee_id}::${title}`;
      if (sentSet.has(key)) continue;

      const slot = t.start_time && t.end_time
        ? ` (${String(t.start_time).slice(0, 5)}–${String(t.end_time).slice(0, 5)})`
        : '';
      toInsert.push({
        user_id: t.assigned_employee_id,
        title,
        description: `${t.title}${slot}`,
        color: '#3366ff',
        link: '/tasks',
        is_read: false,
      });
      sentSet.add(key);
    }

    if (toInsert.length > 0) {
      await supabase.from('dt_notifications').insert(toInsert);
    }

    return res.status(200).json({ sent: toInsert.length });
  } catch (err) {
    return fail(res, 500, err.message);
  }
}

