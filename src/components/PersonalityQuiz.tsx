import { useState } from 'react';
import { Loader2, Check, Sparkles, Brain, RefreshCw } from 'lucide-react';

interface PersonalityQuizProps {
  savedType: string | null;
  onSave: (personalityType: string, answers: number[]) => Promise<{ error: string | null }>;
}

interface QuizQuestion {
  question: string;
  options: { label: string; type: string; score: number }[];
}

const QUIZ: QuizQuestion[] = [
  {
    question: '新しい学習内容を始めるとき、あなたは？',
    options: [
      { label: 'まず全体像と地図を確認してから始めたい', type: '整理型', score: 2 },
      { label: 'とりあえず手を動かして試してみたい', type: '行動型', score: 2 },
      { label: '人や仲間と一緒に取り組みたい', type: '仲間型', score: 2 },
      { label: 'じっくり自分のペースで向き合いたい', type: '慎重型', score: 2 },
    ],
  },
  {
    question: '計画がうまくいかない日があったら？',
    options: [
      { label: '計画を見直して組み直す', type: '整理型', score: 2 },
      { label: '気にせず次の日たくさんやる', type: '行動型', score: 2 },
      { label: '友達に話してモチベーションを回復する', type: '仲間型', score: 2 },
      { label: '落ち込まず小さな一歩から戻る', type: '慎重型', score: 2 },
    ],
  },
  {
    question: 'モチベーションが上がるのはどんなとき？',
    options: [
      { label: 'きれいに整理されたノートや進捗を見たとき', type: '整理型', score: 2 },
      { label: '新しい問題に挑戦して解けたとき', type: '行動型', score: 2 },
      { label: '仲間と成果を共有できたとき', type: '仲間型', score: 2 },
      { label: '少しずつ確実に成長を実感したとき', type: '慎重型', score: 2 },
    ],
  },
  {
    question: 'テスト勉強では、どんなやり方が合っている？',
    options: [
      { label: '科目ごとに計画表を作って進める', type: '整理型', score: 2 },
      { label: '苦手な問題を集中攻坚する', type: '行動型', score: 2 },
      { label: '友達と教え合いながら進める', type: '仲間型', score: 2 },
      { label: '基礎から丁寧に復習する', type: '慎重型', score: 2 },
    ],
  },
  {
    question: '学習時間はどんなリズムで確保したい？',
    options: [
      { label: '毎日決まった時間にコツコツ', type: '整理型', score: 2 },
      { label: '気分が乗ったときに一気に', type: '行動型', score: 2 },
      { label: '仲間と約束した時間にきちんと', type: '仲間型', score: 2 },
      { label: '疲れない範囲で少しずつ', type: '慎重型', score: 2 },
    ],
  },
];

const TYPE_DESCRIPTIONS: Record<string, string> = {
  整理型: '計画的に物事を進めるのが得意なタイプ。きれいに整理された進捗やノートがモチベーションになります。計画表を細かく作って、チェックを付けながら進めるのがおすすめです。',
  行動型: 'まず動いてみることで学べるタイプ。新しい問題への挑戦や集中的な取り組みが得意です。問題演習中心の計画や、得意分野への挑戦タスクを入れると力を発揮します。',
  仲間型: '仲間と一緒に学ぶことで力が出るタイプ。教え合いや成果の共有がモチベーションになります。コミュニティ機能や、誰かに宣言した目標を計画に組み込むのがおすすめです。',
  慎重型: 'じっくり着実に進めるのが得意なタイプ。基礎の徹底や小さな成功の積み重ねが自信になります。無理のない分量と復習日を計画に入れると継続しやすくなります。',
};

function computeResult(answers: number[]): string {
  const counts: Record<string, number> = {
    整理型: 0, 行動型: 0, 仲間型: 0, 慎重型: 0,
  };
  answers.forEach((choice, i) => {
    const opt = QUIZ[i]?.options[choice];
    if (opt) counts[opt.type] += opt.score;
  });
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best?.[0] ?? '整理型';
}

export function PersonalityQuiz({ savedType, onSave }: PersonalityQuizProps) {
  const [step, setStep] = useState<'intro' | 'quiz' | 'result'>(savedType ? 'result' : 'intro');
  const [answers, setAnswers] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const result = savedType ?? computeResult(answers);

  const answer = (questionIndex: number, choice: number) => {
    const next = [...answers];
    next[questionIndex] = choice;
    setAnswers(next);
  };

  const submit = async () => {
    if (answers.length < QUIZ.length || answers.some((a) => a === undefined)) {
      setError('すべての質問に答えてください');
      return;
    }
    setBusy(true);
    setError(null);
    const type = computeResult(answers);
    const res = await onSave(type, answers);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setStep('result');
  };

  const retake = () => {
    setAnswers([]);
    setStep('quiz');
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-9 h-9 bg-violet-50 rounded-xl flex items-center justify-center">
          <Brain className="w-5 h-5 text-teal-600" />
        </div>
        <div>
          <h2 className="font-bold text-gray-800">性格診断</h2>
          <p className="text-xs text-gray-400">あなたに合った学習計画をAIが提案するために使います</p>
        </div>
      </div>

      {step === 'intro' && (
        <div className="text-center py-4">
          <p className="text-sm text-gray-500 leading-relaxed mb-5">
            5つの質問に答えるだけで、あなたの学習スタイルがわかります。<br />
            結果はAIが学習計画やアドバイスを personal にするために使います。
          </p>
          <button
            onClick={() => setStep('quiz')}
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 px-5 rounded-xl transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            診断を始める
          </button>
        </div>
      )}

      {step === 'quiz' && (
        <div className="space-y-5">
          {QUIZ.map((q, qi) => (
            <div key={qi}>
              <p className="text-sm font-medium text-gray-700 mb-2">
                <span className="text-teal-600 font-bold mr-1">Q{qi + 1}.</span>
                {q.question}
              </p>
              <div className="space-y-1.5">
                {q.options.map((opt, oi) => {
                  const selected = answers[qi] === oi;
                  return (
                    <button
                      key={oi}
                      onClick={() => answer(qi, oi)}
                      className={`w-full text-left text-sm rounded-xl px-3.5 py-2.5 border transition-colors ${
                        selected
                          ? 'bg-teal-50 border-teal-400 text-teal-800 font-medium'
                          : 'bg-white border-gray-200 text-gray-600 hover:border-teal-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button
            onClick={submit}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl transition-colors"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {busy ? '保存中...' : '結果を見る'}
          </button>
        </div>
      )}

      {step === 'result' && (
        <div className="text-center py-2">
          <p className="text-xs text-gray-400 mb-2">あなたの学習タイプ</p>
          <div className="inline-flex items-center gap-2 bg-teal-50 border border-teal-200 rounded-full px-5 py-2 mb-4">
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span className="font-bold text-teal-700">{result}</span>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed mb-4">
            {TYPE_DESCRIPTIONS[result] ?? ''}
          </p>
          <p className="text-xs text-gray-400 mb-4">
            この結果はAIの学習計画づくりやチャットのアドバイスに自動で反映されます。
          </p>
          <button
            onClick={retake}
            className="inline-flex items-center gap-1.5 text-sm text-teal-600 font-medium hover:text-teal-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            もう一度診断する
          </button>
        </div>
      )}
    </div>
  );
}
