import { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { PlanReflection, StudyPlan, StudyPlanTask } from './types';
import { todayStr } from './dateUtils';

async function addTaskRecord(plan: StudyPlan, task: StudyPlanTask): Promise<string | null> {
  const { error } = await supabase.from('study_records').insert({
    // 予定日が過去〜今日ならその日で記録。未来の予定は今日の実績としてカウントする
    date: task.scheduledDate && task.scheduledDate <= todayStr() ? task.scheduledDate : todayStr(),
    subject: task.subject,
    minutes: task.targetMinutes,
    memo: plan.title,
    plan_task_id: task.id,
  });
  return error ? error.message : null;
}

async function removeTaskRecord(taskId: string): Promise<string | null> {
  const { error } = await supabase.from('study_records').delete().eq('plan_task_id', taskId);
  return error ? error.message : null;
}

interface PlanRow {
  id: string;
  title: string;
  goal: string | null;
  start_date: string;
  end_date: string | null;
  completed_at: string | null;
}

interface TaskRow {
  id: string;
  plan_id: string;
  subject: string;
  target_minutes: number;
  done: boolean;
  scheduled_date: string | null;
}

const TASK_COLUMNS = 'id, plan_id, subject, target_minutes, done, scheduled_date';
const PLAN_COLUMNS = 'id, title, goal, start_date, end_date, completed_at';

function toTask(row: TaskRow): StudyPlanTask {
  return {
    id: row.id,
    subject: row.subject,
    targetMinutes: row.target_minutes,
    done: row.done,
    scheduledDate: row.scheduled_date,
  };
}

export function useStudyPlans() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPlans = useCallback(async () => {
    if (!user) {
      setPlans([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const [plansRes, tasksRes] = await Promise.all([
      supabase.from('study_plans').select(PLAN_COLUMNS).eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('study_plan_tasks').select(TASK_COLUMNS).order('created_at', { ascending: true }),
    ]);

    if (plansRes.error) {
      console.error('Failed to load plans:', plansRes.error.message);
    }
    if (tasksRes.error) {
      console.error('Failed to load plan tasks:', tasksRes.error.message);
    }

    const planRows: PlanRow[] = plansRes.data ?? [];
    const taskRows: TaskRow[] = tasksRes.data ?? [];

    const tasksByPlan = new Map<string, StudyPlanTask[]>();
    for (const t of taskRows) {
      const arr = tasksByPlan.get(t.plan_id) ?? [];
      arr.push(toTask(t));
      tasksByPlan.set(t.plan_id, arr);
    }

    const plansData: StudyPlan[] = planRows.map((p) => ({
      id: p.id,
      title: p.title,
      goal: p.goal,
      startDate: p.start_date,
      endDate: p.end_date,
      completedAt: p.completed_at,
      tasks: tasksByPlan.get(p.id) ?? [],
    }));

    setPlans(plansData);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const createPlan = useCallback(
    async (plan: {
      title: string;
      goal?: string;
      startDate: string;
      endDate?: string;
      tasks: { subject: string; targetMinutes: number; scheduledDate?: string | null }[];
    }): Promise<{ error: string | null; plan?: StudyPlan }> => {
      const { data, error } = await supabase
        .from('study_plans')
        .insert({
          title: plan.title,
          goal: plan.goal || null,
          start_date: plan.startDate,
          end_date: plan.endDate || null,
        })
        .select(PLAN_COLUMNS)
        .single();

      if (error) return { error: error.message };

      const planRow = data as PlanRow;
      const newPlan: StudyPlan = {
        id: planRow.id,
        title: planRow.title,
        goal: planRow.goal,
        startDate: planRow.start_date,
        endDate: planRow.end_date,
        completedAt: planRow.completed_at,
        tasks: [],
      };

      if (plan.tasks.length > 0) {
        const { data: taskData, error: taskError } = await supabase
          .from('study_plan_tasks')
          .insert(
            plan.tasks.map((t) => ({
              plan_id: planRow.id,
              subject: t.subject,
              target_minutes: t.targetMinutes,
              scheduled_date: t.scheduledDate ?? null,
            })),
          )
          .select(TASK_COLUMNS);

        if (taskError) return { error: taskError.message };

        newPlan.tasks = (taskData as TaskRow[]).map(toTask);
      }

      setPlans((prev) => [newPlan, ...prev]);
      return { error: null, plan: newPlan };
    },
    [],
  );

  const toggleTask = useCallback(
    async (planId: string, taskId: string): Promise<{ error: string | null }> => {
      const plan = plans.find((p) => p.id === planId);
      const task = plan?.tasks.find((t) => t.id === taskId);
      if (!plan || !task) return { error: 'Task not found' };

      const newDone = !task.done;

      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: newDone } : t)),
              }
            : p,
        ),
      );

      const revert = () =>
        setPlans((prev) =>
          prev.map((p) =>
            p.id === planId
              ? {
                  ...p,
                  tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: task.done } : t)),
                }
              : p,
          ),
        );

      const { error } = await supabase
        .from('study_plan_tasks')
        .update({ done: newDone })
        .eq('id', taskId);

      if (error) {
        revert();
        return { error: error.message };
      }

      const syncError = newDone
        ? await addTaskRecord(plan, task)
        : await removeTaskRecord(taskId);

      if (syncError) {
        await supabase.from('study_plan_tasks').update({ done: task.done }).eq('id', taskId);
        revert();
        return { error: syncError };
      }

      // All tasks done -> archive the plan (keep it in records, hide from UI)
      if (newDone && plan.tasks.every((t) => t.id === taskId || t.done)) {
        const completedAt = new Date().toISOString();
        const { error: completeError } = await supabase
          .from('study_plans')
          .update({ completed_at: completedAt })
          .eq('id', planId);
        if (!completeError) {
          setPlans((prev) =>
            prev.map((p) => (p.id === planId ? { ...p, completedAt } : p)),
          );
        }
      }

      return { error: null };
    },
    [plans],
  );

  const reopenPlan = useCallback(
    async (planId: string): Promise<{ error: string | null }> => {
      const { error } = await supabase
        .from('study_plans')
        .update({ completed_at: null })
        .eq('id', planId);

      if (error) return { error: error.message };

      setPlans((prev) =>
        prev.map((p) => (p.id === planId ? { ...p, completedAt: null } : p)),
      );
      return { error: null };
    },
    [],
  );

  const saveReflection = useCallback(
    async (reflection: PlanReflection): Promise<{ error: string | null }> => {
      const { error } = await supabase.from('plan_reflections').upsert(
        {
          plan_id: reflection.planId,
          good_points: reflection.goodPoints,
          bad_points: reflection.badPoints,
          next_action: reflection.nextAction,
          rating: reflection.rating,
        },
        { onConflict: 'plan_id' },
      );
      return { error: error ? error.message : null };
    },
    [],
  );

  const addTask = useCallback(
    async (
      planId: string,
      subject: string,
      targetMinutes: number,
      scheduledDate: string | null = null,
    ): Promise<{ error: string | null }> => {
      const { data, error } = await supabase
        .from('study_plan_tasks')
        .insert({ plan_id: planId, subject, target_minutes: targetMinutes, scheduled_date: scheduledDate })
        .select(TASK_COLUMNS)
        .single();

      if (error) return { error: error.message };

      const newTask = toTask(data as TaskRow);

      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId ? { ...p, tasks: [...p.tasks, newTask] } : p,
        ),
      );

      return { error: null };
    },
    [],
  );

  const setTaskSchedule = useCallback(
    async (planId: string, taskId: string, scheduledDate: string | null): Promise<{ error: string | null }> => {
      const { error } = await supabase
        .from('study_plan_tasks')
        .update({ scheduled_date: scheduledDate })
        .eq('id', taskId);

      if (error) return { error: error.message };

      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, scheduledDate } : t)),
              }
            : p,
        ),
      );

      return { error: null };
    },
    [],
  );

  const deletePlan = useCallback(
    async (planId: string): Promise<{ error: string | null }> => {
      const { error } = await supabase.from('study_plans').delete().eq('id', planId);

      if (error) return { error: error.message };

      setPlans((prev) => prev.filter((p) => p.id !== planId));
      return { error: null };
    },
    [],
  );

  return { plans, loading, createPlan, toggleTask, addTask, setTaskSchedule, deletePlan, reopenPlan, saveReflection, reload: loadPlans };
}
