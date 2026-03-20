import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { answerAppQuestion, rejectOffTopic, summarizeRecognizedText } from "../features/mini-ai/assistant";
import Header from "./Header";

type Command =
  | { type: "build_route" }
  | { type: "repeat" }
  | { type: "where_am_i" }
  | { type: "unknown"; raw: string };

function normalize(text: string) {
  return text.trim().toLowerCase().replace(/ё/g, "е");
}

function parseCommand(text: string): Command {
  const t = normalize(text);

  if (t.includes("постро") && t.includes("маршрут")) return { type: "build_route" };
  if (t.includes("повтор")) return { type: "repeat" };
  if (t.includes("где я")) return { type: "where_am_i" };

  return { type: "unknown", raw: text };
}

function speakRu(text: string) {
  if (typeof window === "undefined") return;
  if (!("speechSynthesis" in window)) return;

  window.localStorage.setItem("eyesapp:lastSpokenText", text);
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ru-RU";
  u.rate = 1;
  u.pitch = 1;
  window.speechSynthesis.speak(u);
}

function stopSpeak() {
  if (typeof window === "undefined") return;
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

type SpeechRecognitionType = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: any) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: any) => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognition(): { new (): SpeechRecognitionType } | null {
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export default function AiAssistantPage() {
  const navigate = useNavigate();

  const [listening, setListening] = useState(false);
  const [userText, setUserText] = useState("");
  const [assistantText, setAssistantText] = useState("");
  const [miniAiText, setMiniAiText] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionType | null>(null);

  const canUseSTT = useMemo(() => {
    if (typeof window === "undefined") return false;
    return !!getSpeechRecognition();
  }, []);

  useEffect(() => {
    if (!canUseSTT) return;

    const SR = getSpeechRecognition();
    if (!SR) return;

    const rec = new SR();
    rec.lang = "ru-RU";
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (e: any) => {
      const result = e.results?.[e.results.length - 1];
      if (!result) return;

      const transcript = String(result[0]?.transcript ?? "");
      const isFinal = Boolean(result.isFinal);

      setUserText(transcript);
      setMiniAiText(summarizeRecognizedText(transcript));

      if (isFinal) {
        void handleFinalTranscript(transcript);
      }
    };

    rec.onerror = (e: any) => {
      setError(`Ошибка распознавания речи: ${e?.error ?? "unknown"}`);
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;

    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, [canUseSTT]);

  function startListening() {
    setError(null);
    setHint("Скажи: «построй маршрут», «повтори», «где я» или спроси о функциях приложения");
    setUserText("");
    setMiniAiText("");

    try {
      recognitionRef.current?.start();
      setListening(true);
    } catch {
      setError("Не удалось запустить микрофон. Проверь разрешения браузера.");
      setListening(false);
    }
  }

  function stopAll() {
    setError(null);
    setHint(null);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    stopSpeak();
    setListening(false);
  }

  function repeatAnswer() {
    if (!assistantText.trim()) {
      setHint("Пока нет ответа, который можно повторить.");
      return;
    }
    speakRu(assistantText);
  }

  async function handleFinalTranscript(transcript: string) {
    setHint(null);
    const cmd = parseCommand(transcript);

    if (cmd.type === "repeat") {
      if (!assistantText.trim()) {
        const msg = "Пока нечего повторять.";
        setAssistantText(msg);
        speakRu(msg);
      } else {
        speakRu(assistantText);
      }
      return;
    }

    if (cmd.type === "build_route") {
      const msg = "Открываю экран навигации. Скажи «маршрут точка А до точка Б» или введи адреса вручную.";
      setAssistantText(msg);
      speakRu(msg);
      navigate("/nav?mode=voice-route");
      return;
    }

    if (cmd.type === "where_am_i") {
      if (!("geolocation" in navigator)) {
        const msg = "Геолокация не поддерживается в этом браузере.";
        setAssistantText(msg);
        speakRu(msg);
        return;
      }

      const msgWait = "Сейчас узнаю ваше местоположение...";
      setAssistantText(msgWait);
      speakRu(msgWait);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(5);
          const lng = pos.coords.longitude.toFixed(5);
          const msg = `Вы находитесь примерно здесь: широта ${lat}, долгота ${lng}.`;
          setAssistantText(msg);
          speakRu(msg);
        },
        () => {
          const msg = "Не получилось получить местоположение. Проверь разрешение геолокации.";
          setAssistantText(msg);
          speakRu(msg);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
      return;
    }

    const appAnswer = answerAppQuestion(transcript);
    const msg = appAnswer ?? rejectOffTopic();
    setAssistantText(msg);
    speakRu(msg);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <div className="mx-auto w-full max-w-4xl px-4 py-6">
        <header className="mb-5">
          <h1 className="text-2xl font-semibold text-slate-900">Голосовой ассистент</h1>
          <p className="text-sm text-slate-600">Ограниченный мини-ИИ для функций приложения</p>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <button
                type="button"
                onClick={startListening}
                disabled={!canUseSTT || listening}
                className={[
                  "w-full rounded-xl px-3 py-2 text-sm font-semibold transition",
                  !canUseSTT || listening
                    ? "cursor-not-allowed bg-slate-200 text-slate-500"
                    : "bg-slate-900 text-white hover:bg-slate-800",
                ].join(" ")}
              >
                Начать говорить
              </button>

              <button
                type="button"
                onClick={repeatAnswer}
                className="w-full rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Повторить ответ
              </button>

              <button
                type="button"
                onClick={stopAll}
                className="w-full rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                Остановить
              </button>

              {!canUseSTT ? (
                <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-100">
                  Браузер не поддерживает распознавание речи. Лучше использовать Chrome или Edge.
                </div>
              ) : null}

              {listening ? (
                <div className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-100">
                  Слушаю...
                </div>
              ) : null}

              {hint ? (
                <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
                  {hint}
                </div>
              ) : null}

              {error ? (
                <div className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100">
                  {error}
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="text-sm font-semibold text-slate-900">Распознанный текст</div>
              <div className="mt-2 min-h-[80px] rounded-xl bg-slate-50 p-3 text-sm text-slate-800 ring-1 ring-slate-200">
                {userText ? userText : <span className="text-slate-500">Пока пусто...</span>}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="text-sm font-semibold text-slate-900">Краткий пересказ мини-ИИ</div>
              <div className="mt-2 min-h-[80px] rounded-xl bg-sky-50 p-3 text-sm text-slate-800 ring-1 ring-sky-100">
                {miniAiText ? miniAiText : <span className="text-slate-500">Пока пусто...</span>}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="text-sm font-semibold text-slate-900">Ответ ассистента</div>
              <div className="mt-2 min-h-[120px] rounded-xl bg-slate-50 p-3 text-sm text-slate-800 ring-1 ring-slate-200">
                {assistantText ? assistantText : <span className="text-slate-500">Пока пусто...</span>}
              </div>
            </div>

            <div className="text-xs text-slate-500">
              Мини-ИИ отвечает только по функциям приложения: навигация, местоположение, повтор подсказки и помощь по использованию.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
