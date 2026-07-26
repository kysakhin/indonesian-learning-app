import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { getLevel, getSection } from "../../lib/api";
import { getLevelTerms, getSectionTerms } from "../../lib/terms";
import type { TermCard } from "@repo/shared";
import { Breadcrumbs } from "../../components/Breadcrumbs";
import { Volume2 } from "lucide-react";

export function VocabularyPage() {
  const [params] = useSearchParams();
  const scope = params.get("scope") as "level" | "section";
  const idStr = params.get("id");
  const id = Number(idStr);

  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState<TermCard[]>([]);
  const [title, setTitle] = useState<string>("");
  const [bcSubtitle, setBcSubtitle] = useState<{ label: string; to: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (!scope || !idStr || isNaN(id)) {
      setError(t("vocabulary.error"));
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        setLoading(true);
        if (scope === "level") {
          const l = await getLevel(id);
          setTitle(t("vocabulary.pageTitle", { name: l.name }));
          setTerms(await getLevelTerms(id));
        } else {
          const s = await getSection(id);
          const l = await getLevel(s.level_id);
          setTitle(t("vocabulary.pageTitle", { name: s.name }));
          setBcSubtitle({ label: l.name, to: `/levels` });
          setTerms(await getSectionTerms(id));
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : t("vocabulary.metaError");
        console.error(err);
        setError(message);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [scope, idStr, id, t]);

  const handlePlayAudio = (url: string | null | undefined) => {
    if (!url) return;
    const a = new Audio(url);
    a.play().catch((err) => console.error("Audio playback error:", err));
  };

  const crumbs = [
    { label: t("common.curriculum"), to: "/levels" },
  ];
  if (bcSubtitle) crumbs.push(bcSubtitle);
  crumbs.push({ label: t("vocabulary.title"), to: "" });

  if (loading) {
    return <div className="p-8 text-center text-gray-500">{t("vocabulary.loading")}</div>;
  }

  if (error) {
    return <div className="p-8 text-center text-red-500">{error}</div>;
  }

  return (
    <div className="pb-12 max-w-4xl mx-auto">
      <Breadcrumbs crumbs={crumbs} />
      <div className="mt-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
        <p className="text-sm text-gray-600 mt-1">{t("vocabulary.termsCount", { count: terms.length })}</p>
      </div>

      {terms.length === 0 ? (
        <div className="p-8 text-center bg-gray-50 rounded-xl text-gray-500 border border-gray-200">
          {t("vocabulary.empty")}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {terms.map((term, index) => (
            <div key={index} className="flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
             
              {/* Question/Dutch specific styling */}
              <div className="flex-1 p-4 bg-gray-50 border-b border-gray-100 flex items-start justify-between gap-4">
                <span className="font-semibold text-lg text-gray-800 leading-snug">
                  {term.term}
                </span>
                {term.term_audio_url && (
                  <button 
                    onClick={() => handlePlayAudio(term.term_audio_url)}
                    className="p-2 -mt-2 -mr-2 text-blue-500 hover:bg-blue-50 rounded-full transition-colors"
                    title={t("vocabulary.playTerm")}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Answer/Indonesian specific styling */}
              <div className="flex-1 p-4 flex items-start justify-between gap-4">
                <span className="text-gray-700 leading-snug">
                  {term.definition}
                </span>
                {term.definition_audio_url && (
                  <button 
                    onClick={() => handlePlayAudio(term.definition_audio_url)}
                    className="p-2 -mt-2 -mr-2 text-emerald-500 hover:bg-emerald-50 rounded-full transition-colors flex-shrink-0"
                    title={t("vocabulary.playDefinition")}
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
