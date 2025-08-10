# Microsoft Teams Real-Time Coaching System - Implementation Plan V2

## Executive Summary
Complete implementation plan for a real-time conversation coaching system for Microsoft Teams calls, using OpenAI Whisper for transcription and GPT-4 for context-aware coaching.

## Current State Analysis

### ✅ **Working Components**
1. **AudioCapture.js** - Captures microphone audio with validation
2. **WhisperTranscription.js** - Successfully transcribes low-level audio
3. **ConversationIntelligence.js** - Generates context-aware coaching
4. **ConfigManager.js** - Simple environment variable management
5. **interview-context.json** - Interview scenario configuration

### ❌ **Issues Identified**
1. Azure Speech Service fails with low audio levels
2. Dual STT architecture is over-engineered
3. No integrated main application
4. GUI server not connected to new components
5. Browser automation not integrated

### 🔧 **Technical Decisions**
- **Use OpenAI Whisper** instead of Azure Speech (proven to work)
- **Single audio stream** architecture (simpler, working)
- **5-second chunks** for near real-time transcription
- **Context-aware coaching** with interview-specific prompts

## Implementation Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Teams Browser                         │
│                  (Playwright Control)                    │
└────────────────────────┬─────────────────────────────────┘
                         │
┌────────────────────────▼─────────────────────────────────┐
│                  Audio Capture Layer                      │
│                                                          │
│  ┌──────────────┐              ┌──────────────┐        │
│  │ Microphone   │              │  BlackHole   │        │
│  │   Capture    │              │   (Future)   │        │
│  └──────┬───────┘              └──────────────┘        │
└─────────┼────────────────────────────────────────────────┘
          │ PCM Audio Frames
┌─────────▼────────────────────────────────────────────────┐
│               Transcription Layer                         │
│                                                          │
│  ┌──────────────────────────────────────────┐          │
│  │        OpenAI Whisper API                │          │
│  │    (5-second chunks, handles low audio)   │          │
│  └──────────────┬───────────────────────────┘          │
└─────────────────┼────────────────────────────────────────┘
                  │ Transcripts
┌─────────────────▼────────────────────────────────────────┐
│            Intelligence Layer                             │
│                                                          │
│  ┌─────────────────────────────────────────┐           │
│  │     Conversation Intelligence            │           │
│  │   (Context-aware coaching with GPT-4)   │           │
│  └──────────────┬──────────────────────────┘           │
└─────────────────┼────────────────────────────────────────┘
                  │ Coaching Guidance
┌─────────────────▼────────────────────────────────────────┐
│              Display Layer                                │
│                                                          │
│  ┌──────────────┐              ┌──────────────┐        │
│  │   Terminal   │              │   Web GUI    │        │
│  │   Display    │              │  (Optional)  │        │
│  └──────────────┘              └──────────────┘        │
└──────────────────────────────────────────────────────────┘
```

## Phase 1: Core Integration (IMMEDIATE)

### 1.1 Create Main Application Orchestrator
```javascript
// src/core/CoachingApp.js
- Initialize all components
- Wire audio → transcription → coaching pipeline
- Handle lifecycle management
- Display coaching in terminal
```

### 1.2 Components to Create:
- [ ] **CoachingApp.js** - Main orchestrator
- [ ] **TerminalDisplay.js** - Clean terminal UI for coaching
- [ ] **TranscriptBuffer.js** - Manage conversation flow

### 1.3 Integration Points:
- AudioCapture → WhisperTranscription (audio frames)
- WhisperTranscription → ConversationIntelligence (transcripts)
- ConversationIntelligence → TerminalDisplay (coaching)

## Phase 2: Teams Integration

### 2.1 Browser Automation
- [ ] Update browser.js to use existing profile
- [ ] Add Teams meeting detection
- [ ] Handle Teams audio permissions

### 2.2 Audio Pipeline
- [ ] Test with live Teams calls
- [ ] Optimize Whisper chunk duration (3-5 seconds)
- [ ] Add speaker differentiation logic

## Phase 3: Enhanced Features

### 3.1 Coaching Improvements
- [ ] Add coaching history tracking
- [ ] Implement coaching themes detection
- [ ] Add interview progress tracking

### 3.2 Display Enhancements
- [ ] Terminal dashboard with sections
- [ ] Audio level indicators
- [ ] Transcript history view
- [ ] Coaching effectiveness metrics

## Phase 4: Production Ready

### 4.1 Reliability
- [ ] Add reconnection logic
- [ ] Handle API failures gracefully
- [ ] Implement local caching

### 4.2 Configuration
- [ ] Add config file for scenarios
- [ ] Support multiple interview contexts
- [ ] Add coaching style preferences

## Implementation Steps

### Step 1: Create Main Application (30 mins)
```bash
1. Create src/core/CoachingApp.js
2. Create src/display/TerminalDisplay.js
3. Update src/main.js to use new architecture
4. Test with mock Teams call
```

### Step 2: Integrate Components (20 mins)
```bash
1. Wire AudioCapture → WhisperTranscription
2. Connect WhisperTranscription → ConversationIntelligence
3. Display coaching in terminal
4. Test end-to-end flow
```

### Step 3: Teams Browser Integration (20 mins)
```bash
1. Update browser automation
2. Test with live Teams call
3. Optimize transcription timing
4. Verify coaching relevance
```

### Step 4: Polish & Test (20 mins)
```bash
1. Add error handling
2. Improve terminal display
3. Test edge cases
4. Document usage
```

## Key Files to Create/Modify

### New Files:
1. `src/core/CoachingApp.js` - Main orchestrator
2. `src/display/TerminalDisplay.js` - Terminal UI
3. `src/core/TranscriptBuffer.js` - Conversation management

### Modify:
1. `src/main.js` - Use new architecture
2. `src/automation/browser.js` - Teams integration
3. `src/core/WhisperTranscription.js` - Optimize timing

## Configuration Updates

### .env Requirements:
```
OPENAI_API_KEY=your_key_here
# Azure Speech keys no longer required
```

### interview-context.json:
- Already configured for Senior AI Architect role
- Can be customized per interview

## Success Metrics

1. **Transcription Success**: >90% of speech captured
2. **Coaching Latency**: <7 seconds from speech to coaching
3. **Coaching Relevance**: Context-specific to interview
4. **System Stability**: No crashes during 30-min calls

## Risk Mitigation

1. **API Rate Limits**: Implement exponential backoff
2. **Audio Issues**: Add audio level monitoring
3. **Network Failures**: Cache and retry logic
4. **Cost Management**: Monitor API usage

## Testing Plan

1. **Unit Tests**: Each component in isolation
2. **Integration Tests**: Full pipeline test
3. **Live Call Test**: 30-minute Teams call
4. **Edge Cases**: Silence, noise, multiple speakers

## Next Actions

1. ✅ Review this plan
2. 🚀 Start Phase 1 implementation
3. 📊 Test with live Teams call
4. 🔧 Iterate based on results

## Time Estimate

- **Phase 1**: 1.5 hours (Core Integration)
- **Phase 2**: 1 hour (Teams Integration)
- **Phase 3**: 2 hours (Enhanced Features)
- **Phase 4**: 2 hours (Production Ready)

**Total**: ~6.5 hours for complete system

## Immediate Next Step

Create `CoachingApp.js` to orchestrate all components into a working system.