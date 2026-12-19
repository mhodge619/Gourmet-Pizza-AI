import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { Call, CallOptions, CallState } from "./engine";
import { Cart, TotalStub } from "./cart";
import { sessionOptions, type CartView, type Session } from "./session";

type EngineProps = { options: CallOptions; onReady: (call: Call) => void; onChange: (state: CallState) => void };
type Turn = { speaker: "Eric" | "You"; text: string };
// "paused" and "mic" get their own screen state; "error" covers everything else.
type Problem = { kind: "paused" | "mic" | "error"; text: string };
type Stage = "ready" | "mic" | "connecting" | "listening" | "speaking" | "connected" | "muted" | "text"
  | "ended" | "blocked" | "paused" | "error";

const unavailable = "Could not connect to Eric. Check your connection and try again.";
const voiceFailure = "Voice unavailable — use Text only";

const pill = "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const outline = pill + " border-2 border-brown bg-paper text-ink hover:bg-[#F3EBDD]";

// What the status card says for each stage. Plain words, written for the caller.
function stageCopy(stage: Stage, problem: Problem | undefined, ordered: boolean): [string, string] {
  switch (stage) {
    case "ready": return ["Ready when you are", "Tap Call Eric and talk like you're on the phone. No mic? Choose Text only."];
    case "mic": return ["Allow your microphone", "Your browser is asking to use the mic. Choose Allow to talk with Eric."];
    case "connecting": return ["Connecting to Eric…", "This takes a few seconds."];
    case "listening": return ["Eric is listening", "Go ahead and order. Items appear on your ticket as he adds them."];
    case "speaking": return ["Eric is speaking", "You can interrupt any time."];
    case "connected": return ["Connected", "Say hello to start your order."];
    case "muted": return ["Your mic is muted", "Eric can't hear you. Tap Unmute mic to keep ordering."];
    case "text": return ["Chatting with Eric", "Type your order in the box below the conversation."];
    case "ended": return ["Call ended", ordered ? "Your order was sent to the team for confirmation." : "No order was sent. Call again any time."];
    case "blocked": return ["Microphone blocked", "Allow the microphone for localhost (the icon at the left of the address bar), then call again. Or choose Text only."];
    case "paused": return ["Ordering is paused", "The shop isn't taking orders right now. Please try again a little later."];
    case "error": return ["Couldn't connect", problem?.text ?? unavailable];
  }
}

function StageIcon({ stage }: { stage: Stage }) {
  const live = stage === "listening" || stage === "speaking" || stage === "connected";
  const tone = stage === "blocked" || stage === "paused" || stage === "error" ? "bg-alert"
    : live || stage === "text" ? "bg-green" : stage === "muted" ? "bg-brown" : "bg-rail";
  return <span aria-hidden="true" className={"grid size-14 shrink-0 place-items-center rounded-full text-cream " + tone}>
    {stage === "speaking" || stage === "listening"
      ? <span className="flex h-6 items-center gap-[3px]">
        {[10, 18, 24, 14, 20].map((height, i) =>
          <span key={i} style={{ height, animationDelay: i * 120 + "ms" }}
            className={"w-[3px] rounded-full bg-cream " + (stage === "speaking" ? "motion-safe:animate-pulse" : "opacity-70")} />)}
      </span>
      : <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {stage === "mic" || stage === "muted" || stage === "blocked"
          ? <><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>{stage !== "mic" && <path d="M4 4l16 16"/>}</>
          : stage === "connecting" ? <path className="motion-safe:animate-spin origin-center" d="M12 3a9 9 0 1 0 9 9"/>
          : stage === "paused" ? <path d="M9 5v14M15 5v14"/>
          : stage === "error" ? <path d="M12 7v6M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>
          : stage === "ended" ? <path d="M5 12l5 5L20 7"/>
          : stage === "text" ? <path d="M4 5h16v11H8l-4 4Z"/>
          : <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>}
      </svg>}
  </span>;
}

export function Conversation() {
  const [sessionId, setSessionId] = useState("");
  const [cart, setCart] = useState<CartView>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<Problem>();
  const [starting, setStarting] = useState(false);
  const [askingMic, setAskingMic] = useState(false);
  const [textOnly, setTextOnly] = useState(false);
  const attempt = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const fail = (kind: Problem["kind"], text: string) => setProblem({ kind, text });

  // The voice library loads on demand (hover, focus or tap on Call / Text only),
  // which keeps the page fast to open. Until then the call is simply "disconnected".
  const [Engine, setEngine] = useState<ComponentType<EngineProps>>();
  const [live, setLive] = useState<CallState>({ status: "disconnected", isSpeaking: false, isListening: false, isMuted: false });
  const call = useRef<Call | undefined>(undefined);
  const engineReady = useRef<Promise<Call> | undefined>(undefined);
  const resolveEngine = useRef<((call: Call) => void) | undefined>(undefined);
  const onReady = useCallback((latest: Call) => {
    call.current = latest;
    resolveEngine.current?.(latest);
    resolveEngine.current = undefined;
  }, []);
  function loadEngine() {
    engineReady.current ??= import("./engine").then(module => new Promise<Call>(resolve => {
      resolveEngine.current = resolve;
      setEngine(() => module.default);
    }));
    // A failed download can be retried on the next tap.
    engineReady.current.catch(() => { engineReady.current = undefined; });
    return engineReady.current;
  }

  useEffect(() => () => attempt.current?.abort(), []);
  useEffect(() => {
    const panel = transcript.current;
    if (panel && followLatest.current) panel.scrollTop = panel.scrollHeight;
  }, [turns]);

  const options: CallOptions = {
    onMessage: ({ source, message }) => {
      setTurns(old => [...old, { speaker: source === "user" ? "You" : "Eric", text: message }]);
    },
    onConnect: () => setStarting(false),
    onDisconnect: details => {
      attempt.current?.abort();
      setStarting(false);
      if (details.reason === "error") fail("error", textOnly ? unavailable : voiceFailure);
    },
    onError: () => {
      setStarting(false);
      fail("error", textOnly ? unavailable : voiceFailure);
    },
  };
  const connected = live.status === "connected";
  const busy = starting || live.status === "connecting";
  const stage: Stage = connected
    ? (textOnly ? "text" : live.isMuted ? "muted" : live.isSpeaking ? "speaking" : live.isListening ? "listening" : "connected")
    : busy ? (askingMic ? "mic" : "connecting")
    : problem?.kind === "paused" ? "paused" : problem?.kind === "mic" ? "blocked"
    : problem ? "error" : sessionId ? "ended" : "ready";
  const [title, detail] = stageCopy(stage, problem, !!cart?.order_id);
  // While connected, a problem (e.g. a change that couldn't be verified) shows as an extra alert.
  const liveProblem = connected && problem ? problem.text : "";

  async function start(typing: boolean) {
    attempt.current?.abort();
    const controller = new AbortController();
    attempt.current = controller;
    const signal = controller.signal;
    setProblem(undefined);
    setStarting(true);
    setTextOnly(typing);
    const engine = loadEngine();
    // Check before asking for microphone access. The session route checks again.
    try {
      const kitchen = await fetch("/api/kitchen", { signal, cache: "no-store" });
      if (!kitchen.ok) throw new Error();
      const state = await kitchen.json();
      if (signal.aborted) return;
      if (!state.accepting_orders) {
        setStarting(false);
        fail("paused", "We're temporarily not taking orders");
        return;
      }
    } catch {
      if (signal.aborted) return;
      setStarting(false);
      fail("error", "Could not check kitchen availability. Please try again.");
      return;
    }
    if (!typing) {
      setAskingMic(true);
      try {
        // Release the permission check immediately. The SDK manages the live mic.
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
      } catch {
        if (signal.aborted) return;
        setStarting(false);
        fail("mic", voiceFailure + ". Check microphone access for localhost.");
        return;
      } finally {
        setAskingMic(false);
      }
    }
    if (signal.aborted) return;
    try {
      const response = await fetch(typing ? "/api/session?mode=text" : "/api/session", { signal, cache: "no-store" });
      const session: Session & { error?: string } = await response.json();
      if (signal.aborted) return;
      if (!response.ok) {
        setStarting(false);
        // 409 means staff paused ordering after the first check.
        if (response.status === 409) fail("paused", session.error || unavailable);
        else fail("error", typing ? session.error || unavailable : voiceFailure);
        return;
      }
      const conversation = await engine;
      if (signal.aborted) return;
      setSessionId(session.sessionId);
      followLatest.current = true;
      setCart(undefined);
      setTurns([]);
      setDraft("");
      conversation.startSession(sessionOptions(session, next => {
        if (!signal.aborted) setCart(next);
      }, () => {
        if (!signal.aborted) fail("error", "Could not verify the last change. Ask Eric to review the cart.");
      }, signal));
    } catch {
      if (signal.aborted) return;
      setStarting(false);
      fail("error", typing ? unavailable : voiceFailure);
    }
  }

  function end() {
    attempt.current?.abort();
    setStarting(false);
    setAskingMic(false);
    call.current?.endSession();
  }

  function send() {
    const text = draft.trim();
    if (!connected || !text) return;
    call.current?.sendUserMessage(text);
    setTurns(old => [...old, { speaker: "You", text }]);
    setDraft("");
  }

  const alertStage = stage === "blocked" || stage === "paused" || stage === "error";
  return <>
    <header className="mb-6 max-w-2xl">
      <h1 className="font-serif text-4xl leading-[1.1] font-bold text-green sm:text-5xl">Order with Eric</h1>
      <p className="mt-3 text-lg leading-7">Eric is an AI assistant. A team member confirms every order.</p>
      <p className="mt-1 text-brown">This call may be recorded and is processed by ElevenLabs.</p>
    </header>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-8">
      <section aria-label="Call" className="min-w-0">
        <div className={"flex items-center gap-4 rounded-2xl border-2 bg-paper p-4 sm:p-5 " + (alertStage ? "border-alert" : "border-tan")}>
          <StageIcon stage={stage} />
          <div className="min-w-0">
            <p role="status" className={"font-serif text-xl font-bold sm:text-2xl " + (alertStage ? "text-alert" : "text-ink")}>{title}</p>
            {alertStage
              ? <p role="alert" className="mt-1 leading-6">{detail}</p>
              : <p className="mt-1 leading-6 text-brown">{detail}</p>}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          {connected || busy
            ? <>
              <button className={pill + " min-h-14 grow bg-alert text-lg text-cream hover:bg-alert-dark sm:grow-0"} onClick={end}>
                {busy ? "Cancel" : textOnly ? "End chat" : "End call"}
              </button>
              {connected && !textOnly && <button className={outline + " min-h-14 grow sm:grow-0"} aria-pressed={live.isMuted}
                onClick={() => call.current?.setMuted(!live.isMuted)}>
                {live.isMuted ? "Unmute mic" : "Mute mic"}
              </button>}
            </>
            : <>
              <button className={pill + " min-h-16 w-full bg-green px-8 text-xl text-cream shadow-[0_3px_0_var(--color-green-dark)] hover:bg-green-dark sm:w-auto"}
                onClick={() => start(false)} onPointerEnter={() => void loadEngine()} onFocus={() => void loadEngine()}>
                <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                  <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2"/>
                </svg>
                Call Eric
              </button>
              <button className={outline + " min-h-16 w-full sm:w-auto"} onClick={() => start(true)}
                onPointerEnter={() => void loadEngine()} onFocus={() => void loadEngine()}>Text only</button>
            </>}
        </div>
        {liveProblem && <p role="alert" className="mt-4 rounded-xl border-2 border-alert bg-paper p-3 font-semibold text-alert">{liveProblem}</p>}

        <div className="mt-6 rounded-2xl border border-tan bg-paper">
          <h2 className="border-b border-tan px-5 py-3 font-serif text-lg font-bold">Conversation</h2>
          <div ref={transcript} role="log" aria-label="Conversation" tabIndex={0}
            onScroll={({ currentTarget: panel }) => {
              followLatest.current = panel.scrollHeight - panel.clientHeight - panel.scrollTop < 32;
            }}
            className="h-[clamp(14rem,38vh,28rem)] space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
            {!turns.length && <p className="grid h-full place-items-center px-6 text-center leading-7 text-brown">
              {busy || connected ? "Waiting for Eric…" : "What you and Eric say shows up here."}
            </p>}
            {turns.map(({ speaker, text }, i) => <div key={i} className={"w-fit max-w-[88%] rounded-2xl px-4 py-3 leading-6 [overflow-wrap:anywhere] " +
              (speaker === "You" ? "ml-auto rounded-br-sm bg-green text-cream" : "rounded-bl-sm bg-[#F3EBDD]")}>
              <p className="mb-0.5 text-sm font-bold">{speaker}</p>{text}
            </div>)}
          </div>
          <form className="flex gap-2 border-t border-tan p-3" onSubmit={event => { event.preventDefault(); send(); }}>
            <input aria-label="Message Eric" className="min-h-12 min-w-0 grow rounded-full border-2 border-tan bg-white px-4 placeholder:text-brown disabled:bg-cream"
              placeholder={connected ? "Type a message…" : "Start a call or chat to type"} disabled={!connected} value={draft}
              onChange={event => setDraft(event.target.value)} />
            <button className={pill + " bg-green text-cream hover:bg-green-dark"} disabled={!connected || !draft.trim()}>Send</button>
          </form>
        </div>
      </section>
      <Cart cart={cart} sessionId={sessionId} />
    </div>
    <TotalStub cart={cart} />
    {Engine && <Engine options={options} onReady={onReady} onChange={setLive} />}
  </>;
}
