import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, PhoneOff, Send, Volume2 } from 'lucide-react';
import type { Planogram, StoreLocation } from '../shared/types.ts';

interface VoiceCopilotViewProps {
  stores: StoreLocation[];
  planograms: Planogram[];
}

interface TranscriptEntry {
  id: string;
  role: 'rep' | 'copilot' | 'system';
  text: string;
}

function floatTo16BitPcmBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < float32.length; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

const SUGGESTED_PROMPTS = [
  'What is our target Share-of-Shelf and active promo mechanic for this display?',
  'Which SKUs belong on the Eye-Level shelf and at what promo price?',
  'Summarize any open critical stockout or compliance alerts for this store.',
];

export function VoiceCopilotView({ stores, planograms }: VoiceCopilotViewProps) {
  const [storeId, setStoreId] = useState(stores[0]?.id || '');
  const [planogramId, setPlanogramId] = useState(planograms[0]?.id || '');
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micMutedRef = useRef(false);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  function appendTranscript(role: TranscriptEntry['role'], chunkText: string) {
    if (!chunkText) return;
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && role !== 'system') {
        const updated = [...prev];
        updated[updated.length - 1] = { ...last, text: `${last.text}${chunkText}` };
        return updated;
      }
      return [...prev, { id: `${Date.now()}-${Math.random()}`, role, text: chunkText }];
    });
  }

  function clearAudioQueue() {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }

  function playPcm24kChunk(base64Audio: string) {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const samples = base64PcmToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  }

  function stopSession() {
    clearAudioQueue();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close();
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setMicActive(false);
    setConnectionState('idle');
  }

  async function startSession() {
    if (connectionState !== 'idle') return;
    setErrorMsg(null);
    setConnectionState('connecting');

    try {
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live-voice?storeId=${encodeURIComponent(
        storeId
      )}&planogramId=${encodeURIComponent(planogramId)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as {
          ready?: boolean;
          audio?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          interrupted?: boolean;
          error?: string;
        };

        if (msg.ready) {
          setConnectionState('connected');
          appendTranscript('system', 'Voice session connected. Speak or send a field question below.');
        }
        if (msg.audio) {
          playPcm24kChunk(msg.audio);
        }
        if (msg.inputTranscript) {
          appendTranscript('rep', msg.inputTranscript);
        }
        if (msg.outputTranscript) {
          appendTranscript('copilot', msg.outputTranscript);
        }
        if (msg.interrupted) {
          clearAudioQueue();
        }
        if (msg.error) {
          setErrorMsg(msg.error);
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection error during live voice session.');
        stopSession();
      };

      ws.onclose = () => {
        setConnectionState('idle');
        setMicActive(false);
      };

      // Attempt microphone capture (16kHz PCM) cleanly; text input remains available if mic is denied
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const inputCtx = new AudioContext({ sampleRate: 16000 });
        inputAudioCtxRef.current = inputCtx;
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (micMutedRef.current) return;
          const currentWs = wsRef.current;
          if (!currentWs || currentWs.readyState !== WebSocket.OPEN) return;
          const base64Pcm = floatTo16BitPcmBase64(e.inputBuffer.getChannelData(0));
          currentWs.send(JSON.stringify({ audio: base64Pcm }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
        setMicActive(true);
      } catch {
        setMicActive(false);
        appendTranscript(
          'system',
          'Microphone unavailable or permission denied — you can type questions below to hear spoken responses.'
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start voice session.');
      stopSession();
    }
  }

  function sendTextQuestion(promptText?: string) {
    const msg = (promptText ?? textInput).trim();
    if (!msg || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ text: msg }));
    appendTranscript('rep', msg);
    if (!promptText) {
      setTextInput('');
    }
  }

  const selectedStore = stores.find((s) => s.id === storeId);
  const selectedPlanogram = planograms.find((p) => p.id === planogramId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Session Context & Controls */}
      <div className="lg:col-span-5 border border-slate-200 bg-white">
        <div className="px-4 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Hands-Free Field Voice Session</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time two-way audio briefing powered by Gemini Live API
          </p>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <label htmlFor="voice-store" className="block text-xs font-medium text-slate-700 mb-1">
              Store Context
            </label>
            <select
              id="voice-store"
              disabled={connectionState !== 'idle'}
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="voice-planogram" className="block text-xs font-medium text-slate-700 mb-1">
              Planogram &amp; Pricing Scope
            </label>
            <select
              id="voice-planogram"
              disabled={connectionState !== 'idle'}
              value={planogramId}
              onChange={(e) => setPlanogramId(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50"
            >
              {planograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {selectedStore && selectedPlanogram && (
            <div className="border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                Loaded Context: {selectedStore.name} · {selectedPlanogram.clientBrand}
              </div>
              <div className="text-slate-600">
                Target SoS: <span className="font-mono tabular-nums">{selectedPlanogram.targetShareOfShelfPct}%</span>{' '}
                · {selectedPlanogram.activePromotionMechanic}
              </div>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-2">
            {connectionState === 'idle' ? (
              <button
                type="button"
                onClick={() => void startSession()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors"
              >
                <Mic className="h-4 w-4" />
                <span>Start Voice Conversation</span>
              </button>
            ) : connectionState === 'connecting' ? (
              <button
                type="button"
                disabled
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-700 opacity-75"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Connecting Audio Stream...</span>
              </button>
            ) : (
              <>
                {micActive && (
                  <button
                    type="button"
                    onClick={() => setMicMuted((prev) => !prev)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold border transition-colors ${
                      micMuted
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    <span>{micMuted ? 'Mic Muted' : 'Mic Live'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopSession}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 transition-colors"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>End Session</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Live Audio Transcript & Quick Prompts */}
      <div className="lg:col-span-7 border border-slate-200 bg-white flex flex-col min-h-[440px]">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Live Voice Transcript</h3>
          </div>
          <span
            className={`text-xs font-medium ${
              connectionState === 'connected'
                ? 'text-emerald-700'
                : connectionState === 'connecting'
                ? 'text-amber-700'
                : 'text-slate-500'
            }`}
          >
            {connectionState === 'connected'
              ? micActive
                ? 'Connected · 16kHz Mic / 24kHz Audio'
                : 'Connected · Audio Output Active'
              : connectionState === 'connecting'
              ? 'Connecting'
              : 'Standby'}
          </span>
        </div>

        <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px]">
          {transcript.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                Start a live voice conversation while walking the retail aisle.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ask hands-free questions about target shelf facings, expected promo prices, competitor pricing benchmarks, or open store alerts.
              </p>
            </div>
          ) : (
            transcript.map((entry) => (
              <div
                key={entry.id}
                className={`p-3 border text-sm ${
                  entry.role === 'rep'
                    ? 'border-blue-200 bg-blue-50/40 ml-8'
                    : entry.role === 'copilot'
                    ? 'border-slate-200 bg-slate-50 mr-8'
                    : 'border-slate-200 bg-white text-xs text-slate-500'
                }`}
              >
                {entry.role !== 'system' && (
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">
                    {entry.role === 'rep' ? 'Field Rep' : 'ShelfScope Copilot'}
                  </div>
                )}
                <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{entry.text}</p>
              </div>
            ))
          )}
        </div>

        {/* Suggested prompts & text fallback */}
        <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/50">
          {connectionState === 'connected' && (
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendTextQuestion(prompt)}
                  className="text-left text-[11px] px-2.5 py-1 border border-slate-200 bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendTextQuestion();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              disabled={connectionState !== 'connected'}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                connectionState === 'connected'
                  ? 'Type a question or speak into your microphone...'
                  : 'Start voice session to speak or send questions...'
              }
              className="flex-1 border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 focus:outline-none focus:border-blue-700"
            />
            <button
              type="submit"
              disabled={connectionState !== 'connected' || !textInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
