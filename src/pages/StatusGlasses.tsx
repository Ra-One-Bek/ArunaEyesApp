import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useWebSerial } from "../features/serial/useWebSerial";
import { SerialStatusBadge } from "../features/serial/SerialStatusBadge";
import { getLastSpokenText } from "../features/navigation/tts";
import Header from "./Header";

function speakRu(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.localStorage.setItem("eyesapp:lastSpokenText", text);
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ru-RU";
  window.speechSynthesis.speak(u);
}

export default function StatusGlasses() {
  const navigate = useNavigate();
  const serial = useWebSerial(9600);

  const [log, setLog] = useState<string[]>([]);
  const pushLog = (s: string) => setLog((p) => [s, ...p].slice(0, 30));

  function repeatLastMessage() {
    const lastMessage = getLastSpokenText();

    if (!lastMessage.trim()) {
      const msg = "Пока нет подсказки, которую можно повторить.";
      pushLog(`INFO: ${msg}`);
      speakRu(msg);
      return;
    }

    pushLog(`REPEAT: ${lastMessage}`);
    speakRu(lastMessage);
  }

  async function onConnect() {
    try {
      await serial.connect();
      pushLog("OK: Порт открыт (9600).");
      speakRu("Очки подключены.");
    } catch (e: any) {
      pushLog(`ERROR: Ошибка подключения: ${e?.message ?? String(e)}`);
    }
  }

  async function onStart() {
    try {
      await serial.start((line) => {
        pushLog(`CMD: ${line}`);
        const cmd = line.trim().toUpperCase();

        if (cmd === "WHERE_AM_I") {
          speakRu("Показываю, где вы находитесь.");
          navigate("/nav?mode=where");
          return;
        }

        if (cmd === "BUILD_ROUTE") {
          speakRu("Открываю навигацию.");
          navigate("/nav?mode=voice-route");
          return;
        }

        if (cmd === "REPEAT") {
          repeatLastMessage();
          return;
        }

        if (cmd === "SOS") {
          const msg = "СОС. Нужна помощь.";
          speakRu(msg);
          pushLog(`SOS: ${msg}`);
          return;
        }

        pushLog(`INFO: Неизвестная команда: ${cmd}`);
      });
    } catch (e: any) {
      pushLog(`ERROR: Ошибка чтения: ${e?.message ?? String(e)}`);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <div className="mx-auto max-w-4xl px-4 py-6 space-y-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Статус очков</h1>
              <p className="text-sm text-slate-600">Arduino/ESP подключение через Web Serial</p>
            </div>
            <SerialStatusBadge state={serial.state} />
          </div>

          {!serial.supported ? (
            <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-100">
              Web Serial недоступен. Откройте приложение в Chrome или Edge на ПК и запустите локальный сервер.
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={onConnect}
              disabled={!serial.supported || serial.state !== "disconnected"}
              className={[
                "rounded-xl px-3 py-2 text-sm font-semibold transition",
                !serial.supported || serial.state !== "disconnected"
                  ? "cursor-not-allowed bg-slate-200 text-slate-500"
                  : "bg-slate-900 text-white hover:bg-slate-800",
              ].join(" ")}
            >
              Подключить очки
            </button>

            <button
              onClick={onStart}
              disabled={serial.state !== "connected"}
              className={[
                "rounded-xl px-3 py-2 text-sm font-semibold transition",
                serial.state !== "connected"
                  ? "cursor-not-allowed bg-slate-200 text-slate-500"
                  : "bg-emerald-600 text-white hover:bg-emerald-700",
              ].join(" ")}
            >
              Слушать команды
            </button>

            <button
              onClick={() => serial.stop()}
              className="rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition"
            >
              Остановить
            </button>

            <button
              onClick={() => serial.disconnect()}
              className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 transition"
            >
              Отключить
            </button>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
            Команды кнопки: 1 нажатие - WHERE_AM_I, 2 нажатия - BUILD_ROUTE, 3 нажатия - REPEAT.
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="text-sm font-semibold text-slate-900">Лог</div>
          <div className="mt-2 h-[220px] overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-800 ring-1 ring-slate-200">
            {log.length ? log.map((l, i) => <div key={i}>{l}</div>) : <span className="text-slate-500">Пока пусто...</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

