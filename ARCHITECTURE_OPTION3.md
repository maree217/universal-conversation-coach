## Option 3: WebDriver / Automated Browser Architecture (Real‑Time Personal Guidance Assistant)

> IMPORTANT: Recording or analyzing conversations may create legal, contractual, and ethical obligations (e.g., consent, privacy, workplace policy, data residency). Always obtain required consent and comply with organizational policies and law. This document is purely technical and assumes compliant, transparent usage.

### Goal
Launch a dedicated automated Chromium/Edge instance for Microsoft Teams meetings that:
1. Persists authenticated session (reducing repeated logins / MFA after first trust). 
2. Captures (a) microphone (local) audio and (b) remote meeting audio in near real time. 
3. Streams audio for transcription + semantic enrichment. 
4. Produces adaptive, low-latency guidance surfaced locally (never visible to other participants). 
5. Minimizes detection risk (no bot participant), while remaining policy‑compliant.

### High-Level Component Map
| Layer | Responsibility | Key Tech Choices |
|-------|----------------|------------------|
| Orchestrator / Controller | Launch & supervise browser automation, pipeline lifecycle, health monitoring | Node.js (TypeScript) service process |
| Browser Automation | Navigate Teams, ensure meeting join, maintain session, DOM event hooks | Playwright (preferred) or Puppeteer |
| Session Persistence | Store cookies, localStorage, MSAL tokens, conditional access artifacts | Playwright persistent context directory (encrypted at rest locally) |
| Audio Capture: Local Mic | Capture raw PCM from system mic before Teams ingestion (optional branching for noise metrics) | CoreAudio (macOS) via `sox` / `ffmpeg`, or Node native addon (e.g., `mic`, `node-portaudio`) |
| Audio Capture: Remote Stream | Capture remote participant audio rendered by browser | Virtual output device routing (e.g., BlackHole / Loopback) + loopback aggregate device; OR system-level screen/audio capture API; fallback: hardware loopback |
| Audio Synchronization | Align channels, segment, voice activity detection (VAD), diarization heuristics | `webrtcvad` via WASM, `pyannote.audio` (server), or `silero-vad` |
| Transcription Engine | Low-latency streaming STT | Azure Speech SDK (streaming), Whisper streaming server (faster-whisper) |
| Conversation State Store | Rolling context window, embeddings cache, guidance history | In-memory + Lite persistent (SQLite/`better-sqlite3`) |
| LLM Guidance Engine | Generate coaching suggestions, question prompts, sentiment cues | Azure OpenAI (GPT-4o mini), fallback local (Llama.cpp) |
| Risk / Compliance Filters | Redact PII before persistence, policy guardrails | Regex + Presidio + classification LLM |
| UI Overlay | Floating, always-on-top local window or translucent overlay; keyboard toggle | Electron overlay window or small native macOS SwiftUI helper |
| Metrics & Logging | Latency, token usage, error traces | OpenTelemetry + local JSON logs |

### Sequence (Happy Path)
1. User runs `npm run start:teams`.
2. Orchestrator checks for persisted profile directory (e.g., `./browser-profile`). If first run, launches Playwright with empty profile → user completes login + MFA manually (one-time). Tokens & cookies stored.
3. Meeting join: automation navigates to Teams web (`https://teams.microsoft.com/_#/calendarv2`), triggers “Meet now” or joins scheduled meeting via deep link.
4. Audio capture layer initializes: 
   - Local mic: starts PCM capture stream.
   - Remote audio: system output routed through virtual device, captured as second channel.
5. Streams merged into transcription pipeline: small rolling buffers (e.g., 1.5s windows) → VAD gate → send frames to STT.
6. Transcripts aggregated; each utterance enriched (speaker tag heuristic: RMS energy & echo cancellation residual + timing).
7. Guidance engine prompts LLM with (a) last N turns (b) role/instructions (c) interview goal profile -> returns suggestions.
8. Overlay updates with top 2–3 actionable suggestions; older suggestions decay.
9. After session end, ephemeral memory cleared (configurable retention), summary optionally generated.

### Detailed Sub-Architecture

#### A. Browser Automation & Persistence
Use Playwright persistent context:
```
chromium.launchPersistentContext('./browser-profile', {
  headless: false,
  args: [ '--use-fake-ui-for-media-stream', '--disable-features=AudioServiceOutOfProcess' ]
});
```
Why Playwright? Better isolation, auto-waiting, cross-browser abstraction, built-in tracing.

Persistence artifacts inside `browser-profile` include:
* Cookies (AAD, Teams) 
* localStorage (MSAL caches) 
* IndexedDB (token caches) 

Encryption: Optionally wrap directory with OS-level FileVault (macOS) + optional additional envelope encryption (libsodium) for token-bearing files after session end.

MFA Strategy:
* First launch: manual completion.
* Post-MFA: rely on refresh tokens until conditional access triggers new challenge.
* Detect re-auth pages → raise overlay alert for user action.

#### B. Audio Capture Approaches

| Approach | Description | Pros | Cons | When to Use |
|----------|-------------|------|------|-------------|
| Virtual Loopback Device | Install BlackHole (2ch / 16ch). Aggregate device combines Mic + Teams Output. Capture aggregate | Simple; unified capture | Mixed channels require software separation | Early PoC |
| Dual Device Capture | Capture mic directly + system output separately, sync via timestamps | Cleaner separation | Clock drift; resampling needed | Scaling; diarization |
| Browser Injection (Experimental) | Inject script to wrap `AudioContext.prototype.createMediaStreamDestination` etc. | Pure software, no OS driver | Fragile; obfuscation; potential breakage | R&D only |
| Screen/Tab Capture API | Use Chrome `getDisplayMedia` with audio, then capture via extension/native bridge | Fewer drivers | Permission prompts; extension complexity | Alternative to driver install |

Synchronization Tactics:
* Use monotonic timestamps (performance.now) at frame enqueue.
* Drift correction every N seconds (phase compare + resample using `soxr` / `rubberband` binding if >20ms).

#### C. Transcription Pipeline (Low Latency)
1. Frame size: 20–40ms PCM @16kHz mono per channel.
2. VAD gating: discard frames with p < 0.3 speech probability (WebRTC VAD).
3. Assemble utterances (silence > 600ms boundary).
4. Stream partials to Azure Speech WebSocket for rapid interim results (< 600ms expected).

Latency Budget (Target < 2.5s guidance):
| Stage | Target (ms) |
|-------|-------------|
| Capture buffer | 200 |
| VAD / segmentation | 50 |
| STT interim arrival | 600 |
| Enrichment + prompt build | 150 |
| LLM completion (short 50–120 tokens) | 1100 |
| Overlay render | 50 |

#### D. Guidance Engine Prompt Strategy
System template (example excerpt):
"You are a concise live interview coach. Provide at most three bullet suggestions. Focus on strategic insight, clarity, or follow-up questions. Avoid generic praise."

Dynamic context features:
* Current role (e.g., candidate, interviewer) 
* Conversation phase classifier (introduction / deep technical / behavioral / wrap-up) 
* Detected sentiment & hesitation markers (um/filler density) 
* Recency window (last 120–180 seconds transcripts) 

#### E. UI Overlay
Lightweight Electron window (frameless, always-on-top) with:
* Minimal latency updates (diff patching; React or Solid.js) 
* Color-coded suggestion types (Question / Clarify / Strengthen) 
* Hotkeys: toggle visibility (Cmd+Shift+K), pin/unpin, copy last summary.
* Privacy: local only; optional ephemeral on blur.

#### F. Security & Privacy Safeguards
* Local processing of raw audio (no storage of raw wave unless debug flag). 
* Redaction pass before logging transcripts (emails, numbers, names pattern detection). 
* Configurable off switch for any network LLM; fallback local model. 
* Audit log entries: hash of transcript segment, timestamp, operation classification.

### Risk Register & De-Risking Strategies

| Risk | Category | Impact | Likelihood | Early Indicator | Mitigation / Experiment | Fallback |
|------|----------|--------|-----------|-----------------|--------------------------|----------|
| Remote audio capture unreliable | Technical | High | High | Empty / low-energy remote channel | PoC 1: loopback device; PoC 2: dual capture; measure SNR | Switch to post-call summary mode |
| Browser update breaks DOM automation | Maintainability | Medium | High | Selector failures, timeouts | Use resilient locators (role, text), add heartbeat tests | Manual intervention script |
| MFA re-challenge invalidates session | Auth | Medium | Medium | Redirect to login.microsoftonline | Persist profile; detect login page; alert user to re-auth | CLI to reopen & wait |
| High transcription cost | Cost | Medium | Medium | Rising token/call cost metrics | Dynamic sampling (skip silence), compress guidance frequency | On-device STT (Whisper) |
| Latency > 3s reduces usefulness | UX | High | Medium | User dismisses suggestions | Short prompts, streaming STT, lower temp & max tokens | Summaries every N minutes |
| Privacy / compliance breach | Legal | Critical | Variable | Policy review flags, user concern | Obtain consent, configurable redaction, local-only mode | Disable capture of remote audio |
| Virtual audio device install friction | Adoption | Medium | Medium | User declines install | Provide alternative tab capture path | Reduced feature set (mic only) |
| Speaker diarization errors | Accuracy | Medium | Medium | Mis-attributed suggestions | Energy + timing heuristic; optional server diarization | Omit speaker labels |
| Token/context overflow in LLM | Reliability | Low | Medium | Truncation errors | Sliding window summarization | Smaller model / extractive summary |
| Memory / CPU stress on older laptops | Performance | Medium | Medium | High process CPU | Downsample audio (8k for remote), batch LLM calls | Disable live guidance; post segment |

### De-Risking Roadmap (Lean Experiments)
| Milestone | Success Criteria | Timebox | Notes |
|-----------|------------------|---------|-------|
| M0: Env Setup | Playwright launches Teams, manual login saved | 0.5d | Persistent profile dir |
| M1: Local Mic Capture | PCM frames streaming, <100ms jitter | 0.5d | Simple WAV writer test |
| M2: Remote Audio Capture | Distinct energy profile vs mic | 1d | BlackHole aggregate |
| M3: Dual Channel Sync | Drift < 30ms over 10 min | 1d | Resample if needed |
| M4: Streaming STT | Interim transcripts < 800ms latency | 1d | Azure Speech websockets |
| M5: Basic Guidance | 3 bullet suggestions updating live | 0.5d | Hard-coded system prompt |
| M6: Latency Optimization | End-to-end guidance < 2.5s p95 | 1d | Profiling & trims |
| M7: Privacy Layer | Redaction passes test set | 0.5d | Unit tests |

### Testing Without Another Participant
1. Start “Meet now” alone (captures mic path). 
2. Simulate remote channel:
   * Play prerecorded voice audio routed to virtual output tied into aggregate device (appears as remote for capture pipeline). 
   * Alternatively create second test tenant/account in Chrome guest profile & join (resource heavier). 
3. Validate channel separation by speaking while test clip silent and vice versa (RMS & spectral centroid divergence). 

### Authentication Persistence Implementation
* Use Playwright persistent context with dedicated profile directory.
* First run: manual login; script waits for Teams main app selector (e.g., `[data-tid="appBarTeams"]`). 
* On subsequent runs: skip login if cookie named `x-ms-refresh-token` (or presence of MSAL IndexedDB) exists.
* Re-auth detection: look for form with `#i0116` input; trigger overlay message.

### Data Flow (Textual Diagram)
```
Mic --> Capture Module --\
                           --> Buffer → VAD → Frame Queue → STT Stream → Transcript Store → LLM → Overlay
Remote Audio --> Capture --/
```

### Minimal Prompts / Guardrails
* System: limit length, avoid hallucinated factual claims about the remote party. 
* Add classification step: If low confidence (short utterance / noise), defer guidance to avoid churn.

### Telemetry / Observability
Metrics:
* capture_buffer_jitter_ms (histogram) 
* stt_latency_ms (p50/p95) 
* llm_latency_ms 
* guidance_tokens 
* redactions_per_minute 
* drift_correction_events

Logging Levels:
* INFO: lifecycle (launch, join, end) 
* DEBUG: timing metrics 
* TRACE: (disabled by default) raw interim transcripts (pre-redaction) 
* ERROR: failed STT segment, prompt failure

### Ethical & Policy Considerations
Even for personal coaching, many jurisdictions require notifying or obtaining consent before recording or analyzing others' audio. Provide explicit toggles to disable remote audio capture and clearly label any stored artifacts. Implement a “privacy light” indicator in overlay when capture active.

### Suggested Tech Stack (Initial)
| Function | Library |
|----------|---------|
| Automation | Playwright |
| Audio (mic) | `node-microphone` or `mic` (thin), possible migration to native addon |
| Audio (remote) | BlackHole + CoreAudio capture via `ffmpeg -f avfoundation` |
| STT | Azure Speech SDK streaming |
| VAD | `webrtcvad-wasm` |
| LLM | Azure OpenAI (GPT-4o mini for latency) |
| Overlay | Electron (bridge via IPC) |
| Store | SQLite (`better-sqlite3`) + JSON cache |

### Open Questions
1. Is fully in-browser audio interception (no virtual device) viable with acceptable stability? (Likely low viability) 
2. Diarization sufficiency with heuristic vs ML embedding model? 
3. Acceptable latency threshold for user satisfaction (A/B after M5). 
4. Local model fallback requirements (size, RAM). 

### Next Immediate Actions (Sprint 0)
* Initialize repo with Playwright script (persistent context) – DONE (see scaffold). 
* Add configuration file (YAML/JSON) for paths + device names. 
* Write PoC script to capture mic & aggregate device simultaneously and write 10s WAV each.
* Benchmark STT round trip with 30s prerecorded clip.

---
##### This architecture document should be iterated as experiments produce empirical metrics (especially capture reliability & latency).

## Architecture Review & Recommendations

### Strengths
- **Comprehensive scope**: Well-structured breakdown covering all major components from audio capture to UI overlay
- **Risk-aware planning**: Excellent risk register with specific mitigation strategies and fallbacks
- **Iterative approach**: Smart milestone-based development with clear success criteria
- **Privacy considerations**: Includes compliance safeguards, redaction, and local processing options

### Technical Concerns

#### Audio Architecture
- **Complexity**: Dual-channel audio capture with synchronization is ambitious - clock drift and resampling will be challenging
- **Platform dependency**: Heavy reliance on macOS-specific tools (BlackHole, CoreAudio) limits portability
- **Latency budget**: 2.5s total latency target is aggressive given the pipeline complexity

#### Browser Automation
- **Fragility**: Teams web UI changes frequently - DOM selectors will break regularly
- **Detection risk**: Despite claims of "minimizing detection", automated browser behavior has distinct patterns
- **Session persistence**: Storing auth tokens locally creates security risks

#### Scalability Issues
- **Resource intensive**: Multiple capture streams + real-time STT + LLM calls will strain older hardware
- **Cost**: Azure Speech + OpenAI API costs could escalate quickly with continuous usage

### Recommendations

1. **Start simpler**: Begin with mic-only capture to prove the guidance concept before tackling remote audio
2. **Fallback strategies**: Add more graceful degradation when components fail
3. **Testing framework**: Need automated tests for the brittle browser automation layer
4. **Security hardening**: Consider token encryption at rest, not just directory-level protection

### Missing Elements
- Error recovery procedures beyond basic fallbacks
- Performance monitoring and alerting
- User consent/notification UI design
- Cross-platform compatibility plan

**Overall Assessment**: The architecture is technically sound but ambitious. The phased approach and risk mitigation show good engineering judgment. 
