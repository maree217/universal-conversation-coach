# Codebase Refactor Plan

## Current Issues
1. **Over-engineered dual STT streams** - Should be single conversation stream
2. **No audio validation** - System doesn't know if it's capturing real audio
3. **Configuration complexity** - Unnecessary config abstraction
4. **God object main.js** - Mixed responsibilities
5. **No error visibility** - Failures are silent

## New Simplified Architecture

### Core Principle: **Single Responsibility + Fail Fast + Visible Errors**

```
CoachingApp
├── AudioCapture (single microphone input with validation)
├── SpeechTranscription (single STT session)
├── ConversationCoach (context-aware coaching)
├── DisplayManager (terminal output formatting)
└── ConfigManager (simple env var loading)
```

## Refactored Components

### 1. **AudioCapture** (Simplified)
- Single microphone input (forget BlackHole for now)
- Audio level validation (fail if no audio detected)
- Visual audio level feedback
- Direct FFmpeg integration

### 2. **SpeechTranscription** (Single Session)
- One Azure STT session for entire conversation
- Speaker detection via audio analysis (not dual streams)
- Clear error messages on failure
- Transcript confidence scoring

### 3. **ConversationCoach** (Context-Aware)
- Keep current JSON context loading
- Simple OpenAI integration
- Course correction logic
- Interview-focused prompts

### 4. **DisplayManager** (Clean CLI)
- Terminal-based coaching display
- Audio level visualization
- Clear error messages
- Session statistics

### 5. **ConfigManager** (Direct)
- Direct environment variable access
- No config file abstraction
- Validation at startup
- Clear missing dependency errors

## Implementation Strategy

### Phase 1: **Audio Foundation (Get Microphone Working)**
1. Simple microphone capture with visual feedback
2. Audio level validation (fail if silent)
3. Test transcription with known working audio

### Phase 2: **Clean Transcription Pipeline**
1. Single Azure STT session
2. Clear transcription display
3. Confidence scoring
4. Error visibility

### Phase 3: **Context-Aware Coaching**
1. Interview context loading (already working)
2. Simple OpenAI coaching prompts
3. Terminal display formatting

### Phase 4: **Dual Audio (If Needed)**
1. BlackHole configuration helper
2. Multi-speaker detection
3. Enhanced coaching based on speaker differentiation

## Success Criteria
✅ **Can capture real microphone audio with visual confirmation**
✅ **Can transcribe speech accurately with confidence scores** 
✅ **Can generate context-aware coaching based on transcripts**
✅ **Clear error messages when things fail**
✅ **Simple, maintainable codebase**

## Files to Refactor
- `src/main.js` → Split into focused components
- `src/config/config.js` → Simplify to direct env vars
- `src/audio/mic-capture.js` → Add audio validation
- `src/transcription/azure-streamer.js` → Single session design
- Create `src/core/CoachingApp.js` → Main orchestrator
- Create `src/display/TerminalDisplay.js` → Clean CLI output