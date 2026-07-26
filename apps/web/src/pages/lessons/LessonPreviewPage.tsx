import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import {
  getLesson,
  getQuestions,
  getMcqOptions,
  getFillInBlankData,
  getConstructSentenceWordBank,
  getMatchPairs,
  getTypingData,
} from "../../lib/api";
import type {
  Lesson,
  Question,
  McqOption,
  FillInBlankData,
  ConstructSentenceWordBank,
  MatchPairData,
  TypingData,
} from "@repo/shared";
import { ChevronLeft, X, CheckCircle, XCircle } from "lucide-react";

type QuestionWithData = Question & {
  mcq_options?: McqOption[];
  fill_in_blank_data?: FillInBlankData[];
  construct_sentence_word_bank?: ConstructSentenceWordBank[];
  match_pairs_data?: MatchPairData[];
  typing_data?: TypingData[];
};

export function LessonPreviewPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<QuestionWithData[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  const [simulating, setSimulating] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<any>(null);
  
  // Specific states for complex question types
  const [constructAnswer, setConstructAnswer] = useState<ConstructSentenceWordBank[]>([]);
  const [activeLeftMatch, setActiveLeftMatch] = useState<MatchPairData | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Array<{left: number; right: number}>>([]);
  // Randomizing arrays for preview
  const [randomizedWords, setRandomizedWords] = useState<ConstructSentenceWordBank[]>([]);
  const [shuffledMatchesLeft, setShuffledMatchesLeft] = useState<MatchPairData[]>([]);
  const [shuffledMatchesRight, setShuffledMatchesRight] = useState<MatchPairData[]>([]);

  const [isChecked, setIsChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const initQuestionState = (idx: number) => {
    if (idx >= questions.length) return;
    const q = questions[idx];
    if (q.question_type === 'construct_sentence') {
      const words = [...(q.construct_sentence_word_bank || [])].sort(() => Math.random() - 0.5);
      setRandomizedWords(words);
      setConstructAnswer([]);
    } else if (q.question_type === 'match_pairs') {
      const pairs = [...(q.match_pairs_data || [])];
      setShuffledMatchesLeft([...pairs].sort(() => Math.random() - 0.5));
      setShuffledMatchesRight([...pairs].sort(() => Math.random() - 0.5));
      setMatchedPairs([]);
      setActiveLeftMatch(null);
    }
  };

  useEffect(() => {
    if (simulating && questions.length > 0) {
      initQuestionState(currentIdx);
    }
  }, [simulating, currentIdx, questions]);

  useEffect(() => {
    if (!lessonId) return;
    const load = async () => {
      setLoading(true);
      try {
        const l = await getLesson(Number(lessonId));
        setLesson(l);
        const qs = await getQuestions(Number(lessonId));

        // Fetch data for all questions
        const qsWithData: QuestionWithData[] = await Promise.all(
          qs.map(async (q) => {
            const res: QuestionWithData = { ...q };
            try {
              switch (q.question_type) {
                case "mcq":
                  res.mcq_options = await getMcqOptions(q.id);
                  break;
                case "fill_in_blank":
                  res.fill_in_blank_data = [await getFillInBlankData(q.id)];
                  break;
                case "construct_sentence":
                  res.construct_sentence_word_bank =
                    await getConstructSentenceWordBank(q.id);
                  break;
                case "match_pairs":
                  res.match_pairs_data = await getMatchPairs(q.id);
                  break;
                case "typing":
                  res.typing_data = [await getTypingData(q.id)];
                  break;
              }
            } catch (e) {
              console.error("Failed to load data for question", q.id, e);
            }
            return res;
          }),
        );

        setQuestions(qsWithData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [lessonId]);

  if (loading)
    return <div className="text-gray-500 p-8">{t("lesson.preview.loading")}</div>;
  if (!lesson) return <div className="text-gray-500 p-8">{t("lesson.preview.notFound")}</div>;

  const handleStart = () => {
    setSimulating(true);
    setCurrentIdx(0);
    resetState();
  };

  const resetState = () => {
    setSelectedAnswer(null);
    setIsChecked(false);
    setIsCorrect(false);
  };

  const handleCheck = () => {
    const q = questions[currentIdx];
    let correct = false;

    if (q.question_type === "mcq") {
      correct = selectedAnswer?.is_correct === true;
    } else if (q.question_type === "fill_in_blank") {
      const correctAns = q.fill_in_blank_data?.[0]?.correct_answer?.toLowerCase().trim() || "";
      correct = (selectedAnswer || "").toLowerCase().trim() === correctAns;
    } else if (q.question_type === "construct_sentence") {
      const correctOrder = [...(q.construct_sentence_word_bank || [])]
        .filter(w => !w.is_distractor)
        .sort((a, b) => a.correct_position - b.correct_position)
        .map(w => w.word.trim().toLowerCase());
        
      const userOrder = constructAnswer.map(w => w.word.trim().toLowerCase());
      correct = correctOrder.join(" ") === userOrder.join(" ");
    } else if (q.question_type === "match_pairs") {
      // correct is simply if they matched all items
      const expectedTotal = q.match_pairs_data?.length || 0;
      let matchesCorrect = 0;
      
      matchedPairs.forEach(m => {
         const leftData = shuffledMatchesLeft[m.left];
         const rightData = shuffledMatchesRight[m.right];
         if (leftData && rightData && leftData.id === rightData.id) {
            matchesCorrect++;
         }
      });
      correct = matchesCorrect === expectedTotal && matchesCorrect > 0;
    } else if (q.question_type === "typing") {
      const correctAns = q.typing_data?.[0]?.correct_indonesian?.toLowerCase().trim() || "";
      correct = (selectedAnswer || "").toLowerCase().trim() === correctAns;
    } else {
      correct = !!selectedAnswer;
    }

    setIsCorrect(correct);
    setIsChecked(true);
  };

  const isCheckDisabled = () => {
    const q = questions[currentIdx];
    if (q?.question_type === "construct_sentence") {
      return constructAnswer.length === 0;
    }
    if (q?.question_type === "match_pairs") {
      const totalPairs = q.match_pairs_data?.length || 0;
      return matchedPairs.length < totalPairs || totalPairs === 0;
    }
    return !selectedAnswer;
  };

  const handleNext = () => {
    if (currentIdx < questions.length) {
      setCurrentIdx((c) => c + 1);
      resetState();
    }
  };

  const renderSimContent = () => {
    if (currentIdx >= questions.length) {
      return (
        <div className="flex flex-col items-center justify-center h-full space-y-4">
          <h2 className="text-2xl font-bold text-emerald-600">
            {t("lesson.preview.complete")}
          </h2>
          <button
            onClick={() => setSimulating(false)}
            className="px-6 py-3 bg-blue-500 text-white rounded-xl font-bold"
          >
            {t("lesson.preview.backToSummary")}
          </button>
        </div>
      );
    }

    const q = questions[currentIdx];

    return (
      <div className="flex flex-col h-full relative">
        <h2 className="text-xl font-bold mb-4">
          {q.question_text || t("lesson.preview.typeTranslation")}
        </h2>

        <div className="flex-1">
          {q.question_type === "mcq" && (
            <div className="space-y-3">
              {q.mcq_options?.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => !isChecked && setSelectedAnswer(opt)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition ${
                    selectedAnswer?.id === opt.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 bg-white hover:border-blue-200"
                  } ${isChecked && opt.is_correct ? "border-emerald-500 bg-emerald-50" : ""}
                    ${isChecked && selectedAnswer?.id === opt.id && !opt.is_correct ? "border-red-500 bg-red-50" : ""}`}
                >
                  {opt.option_text}
                </button>
              ))}
            </div>
          )}

          {q.question_type === "fill_in_blank" && (
            <div className="space-y-4">
              <div className="w-full text-center p-4 rounded-xl border-2 border-gray-200 bg-white">
                <span className="text-gray-700 text-lg">
                  {q.question_text?.split(/_{2,}/)[0]}
                </span>
                <input
                  type="text"
                  placeholder={t("lesson.preview.typeHere")}
                  className="mx-2 px-3 py-1 border-b-2 border-blue-500 outline-none w-32 text-center"
                  value={selectedAnswer || ""}
                  onChange={(e) => setSelectedAnswer(e.target.value)}
                  disabled={isChecked}
                />
                <span className="text-gray-700 text-lg">
                  {q.question_text?.split(/_{2,}/).slice(1).join(" ")}
                </span>
              </div>
            </div>
          )}

          {q.question_type === "construct_sentence" && (
            <div className="space-y-6">
              <div className="p-4 min-h-24 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50 flex flex-wrap gap-2 items-center justify-center">
                {constructAnswer.length === 0 && <p className="text-gray-400">{t("lesson.preview.tapWords")}</p>}
                {constructAnswer.map((w, i) => (
                  <button
                    key={i}
                    disabled={isChecked}
                    onClick={() => {
                      setConstructAnswer(constructAnswer.filter((_, idx) => idx !== i));
                      setRandomizedWords([...randomizedWords, w]);
                    }}
                    className="px-4 py-2 bg-blue-100 text-blue-800 rounded-lg shadow-sm border border-blue-200 font-medium"
                  >
                    {w.word}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                {randomizedWords.map((w, i) => (
                  <button
                    key={i}
                    disabled={isChecked}
                    onClick={() => {
                      setRandomizedWords(randomizedWords.filter((_, idx) => idx !== i));
                      setConstructAnswer([...constructAnswer, w]);
                    }}
                    className="px-4 py-2 bg-white text-gray-800 rounded-lg shadow-sm border border-gray-200 font-medium"
                  >
                    {w.word}
                  </button>
                ))}
              </div>
            </div>
          )}

          {q.question_type === "match_pairs" && (
            <div className="flex justify-between gap-4">
              <div className="flex-1 space-y-2">
                {shuffledMatchesLeft.map((left, i) => {
                  const isMatched = matchedPairs.some(m => m.left === i);
                  const isSelected = activeLeftMatch?.id === left.id;
                  return (
                    <button
                      key={`l-${i}`}
                      disabled={isChecked || isMatched}
                      onClick={() => setActiveLeftMatch(left)}
                      className={`w-full p-4 rounded-xl border-2 transition text-center font-medium ${
                        isMatched
                          ? "bg-gray-100 border-gray-200 text-gray-400 opacity-50"
                          : isSelected
                          ? "bg-blue-100 border-blue-500 text-blue-800"
                          : "bg-white border-gray-300 text-gray-800 hover:border-blue-300"
                      }`}
                    >
                      {left.dutch_word}
                    </button>
                  );
                })}
              </div>
              <div className="flex-1 space-y-2">
                {shuffledMatchesRight.map((right, i) => {
                  const isMatched = matchedPairs.some(m => m.right === i);
                  return (
                    <button
                      key={`r-${i}`}
                      disabled={isChecked || isMatched || !activeLeftMatch}
                      onClick={() => {
                        const leftIdx = shuffledMatchesLeft.findIndex(l => l.id === activeLeftMatch?.id);
                        if (leftIdx > -1) {
                          setMatchedPairs([...matchedPairs, { left: leftIdx, right: i }]);
                          setActiveLeftMatch(null);
                        }
                      }}
                      className={`w-full p-4 rounded-xl border-2 transition text-center font-medium ${
                        isMatched
                          ? "bg-gray-100 border-gray-200 text-gray-400 opacity-50"
                          : "bg-white border-gray-300 text-gray-800 hover:border-blue-300"
                      }`}
                    >
                      {right.indonesian_word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {q.question_type === "typing" && (
            <div className="space-y-4">
              <div className="w-full text-center p-4 rounded-xl border-2 border-gray-200 bg-white">
                <input
                  type="text"
                  placeholder={t("lesson.preview.typeTranslation")}
                  className="w-full p-3 border-b-2 border-blue-500 outline-none text-center text-lg"
                  value={selectedAnswer || ""}
                  onChange={(e) => setSelectedAnswer(e.target.value)}
                  disabled={isChecked}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footers */}
        <div className="mt-4 pt-4 border-t border-gray-100 min-h-[100px] flex flex-col justify-end">
          {isChecked ? (
            <div
              className={`p-4 rounded-xl mb-4 ${isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"} flex items-center justify-between`}
            >
              <div className="flex items-center gap-2 font-bold">
                {isCorrect ? (
                  <CheckCircle className="h-6 w-6" />
                ) : (
                  <XCircle className="h-6 w-6" />
                )}
                {isCorrect ? t("lesson.preview.correct") : t("lesson.preview.incorrect")}
              </div>
              <button
                onClick={handleNext}
                className={`px-6 py-2 rounded-xl text-white font-bold ${isCorrect ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}
              >
                {currentIdx === questions.length - 1 ? t("lesson.preview.finish") : t("lesson.preview.next")}
              </button>
            </div>
          ) : (
            <button
              onClick={handleCheck}
              disabled={isCheckDisabled()}
              className="w-full py-4 rounded-2xl bg-blue-500 disabled:bg-gray-300 hover:bg-blue-600 text-white font-bold text-lg transition text-center mb-4"
            >
              {t("lesson.preview.check")}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-2rem)] py-8">
      <div className="w-full max-w-[390px] mb-4 flex items-center justify-between">
        <button
          onClick={() => navigate("/levels")}
          className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-800 transition"
        >
          <ChevronLeft className="h-4 w-4" /> {t("lesson.preview.levels")}
        </button>
        <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-full uppercase tracking-wider">
          {t("lesson.preview.mobilePreview")}
        </span>
      </div>

      <div className="w-full max-w-[390px] h-[844px] bg-gray-50 border-[8px] border-gray-900 rounded-[3rem] overflow-hidden shadow-2xl flex flex-col relative">
        <div className="absolute top-0 inset-x-0 h-6 flex justify-center z-50 pointer-events-none">
          <div className="w-32 h-6 bg-gray-900 rounded-b-2xl"></div>
        </div>

        <div className="h-14 mt-6 px-4 flex items-center justify-between z-40 bg-white">
          <button
            onClick={() => {
              setSimulating(false);
              resetState();
            }}
            className="p-2 hover:bg-gray-100 rounded-full transition text-gray-400"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex-1 mx-4 h-3 bg-gray-200 rounded-full overflow-hidden relative">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{
                width: `${(currentIdx / (questions.length || 1)) * 100}%`,
              }}
            ></div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-white p-5 pt-8">
          {!simulating ? (
            <div className="flex flex-col h-full">
              <h2 className="text-2xl font-extrabold text-gray-800 mb-4 leading-tight">
                {lesson.name}
              </h2>
              <p className="text-gray-500 text-sm mb-6">
                {t("lesson.preview.description")}
              </p>
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex-1">
                <h3 className="font-bold text-blue-800 mb-2">
                  {t("lesson.preview.questions", { count: questions.length })}
                </h3>
                <ul className="space-y-2 text-blue-700 text-sm overflow-y-auto max-h-[400px]">
                  {questions.map((q, i) => (
                    <li
                      key={q.id}
                      className="flex flex-col gap-1 pb-2 border-b border-blue-100 last:border-0"
                    >
                      <div className="flex gap-2 items-center">
                        <span className="font-semibold">{i + 1}.</span>
                        <span className="uppercase text-[10px] tracking-wider bg-blue-200 px-1.5 py-0.5 rounded text-blue-800 font-bold">
                          {q.question_type}
                        </span>
                      </div>
                      <span className="text-gray-700 line-clamp-1">
                        {q.question_text || t("lesson.preview.audioVisual")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8">
                <button
                  onClick={handleStart}
                  className="w-full py-4 rounded-2xl bg-blue-500 hover:bg-blue-600 text-white font-bold text-lg shadow-sm shadow-blue-500/20 transition active:scale-95 duration-100 text-center"
                >
                  {t("lesson.preview.start")}
                </button>
              </div>
            </div>
          ) : (
            renderSimContent()
          )}
        </div>

        <div className="h-8 bg-white flex justify-center items-end pb-2 pointer-events-none">
          <div className="w-32 h-1 bg-gray-300 rounded-full"></div>
        </div>
      </div>
    </div>
  );
}
