import { useState } from 'react';
import { Loader2, X, Check, Sparkles, PartyPopper } from 'lucide-react';
import { PlanReflection } from '@/lib/types';

interface PlanReflectionModalProps {
  reflection: PlanReflection;
  onClose: () => void;
  onSave: (reflection: PlanReflection) => Promise<{ error: string | null }>;
  onAskAi?: (reflection: PlanReflection) => void;
}

const RATING_OPTIONS = [
  { value: 5, label: 'とても良かった' },
  { value: 4, label: '良かった' },
  { value: 3, label: '普通' },
  { value: 2, label: 'いまいち' },
  { value: 1, label: '悪かった' },
];

export function PlanReflectionModal({ reflection, onClose, onSave, onAskAi }: PlanReflectionModalProps) {
  const [goodPoints, setGoodPoints] = useState('');
  const [badPoints, setBadPoints] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [rating, setRating] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await onSave({ ...reflection, goodPoints, badPoints, nextAction, rating });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 px-4"
      onClick={busy ? undefined : onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-800 flex items-center gap-2">
            <PartyPopper className="w-5 h-5 text-amber-500" />
            学習計画を完了！
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" disabled={busy}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-gray-500 mb-1">
          「{reflection.planTitle}」をすべて達成しました。
        </p>
        <p className="text-xs text-gray-400 mb-4">
          {reflection.totalTasks}タスク・合計{reflection.totalMinutes}分
          を完了し、学習記録には残っています。この計画は一覧からは解放されました。
        </p>

        <div className="mb-4">
          <label className="text-sm font-medium text-gray-600 mb-2 block">
            この計画はどうでしたか？
          </label>
          <div className="flex flex-wrap gap-1.5">
            {RATING_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setRating(opt.value)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  rating === opt.value
                    ? 'bg-teal-50 border-teal-400 text-teal-700 font-medium'
                    : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 mb-4">
          <div>
            <label className="text-sm font-medium text-gray-600 mb-1 block">良かった点</label>
            <textarea
              value={goodPoints}
              onChange={(e) => setGoodPoints(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="例: 朝の時間に勉強できた、量がちょうどよかった"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent resize-none"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-600 mb-1 block">うまくいかなかった点</label>
            <textarea
              value={badPoints}
              onChange={(e) => setBadPoints(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="例: 夜は疲れていてできなかった、英語が多すぎた"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent resize-none"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-600 mb-1 block">次に試したいこと</label>
            <textarea
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="例: 次は夜だけでなく昼にも分散させたい"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent resize-none"
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-500 mb-3">{error}</p>}

        <div className="flex gap-2">
          <button
            onClick={submit}
            disabled={busy}
            className="flex-1 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4" />
                振り返りを保存
              </>
            )}
          </button>
          {onAskAi && (
            <button
              onClick={() => onAskAi({ ...reflection, goodPoints, badPoints, nextAction, rating })}
              disabled={busy}
              className="px-4 border border-teal-200 text-teal-700 font-bold py-2.5 rounded-xl hover:bg-teal-50 transition-colors flex items-center gap-1.5"
              title="この振り返りをAIに渡して次の計画の相談をする"
            >
              <Sparkles className="w-4 h-4" />
              AIに相談
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
