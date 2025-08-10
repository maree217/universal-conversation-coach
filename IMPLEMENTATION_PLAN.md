# Teams Real-Time Guidance Assistant - Implementation Plan

This document outlines the step-by-step plan to build the application, set up the development environment, and structure the project.

## Phase 1: Environment Setup & Core Scaffolding (This is what we'll do now)

**Goal:** Prepare the development environment and create a structured, runnable project skeleton.

**Steps:**

1.  **Install System Dependencies:**
    *   Node.js (v18 or higher)
    *   Homebrew (for installing audio tools on macOS)
    *   BlackHole (virtual audio device for macOS)
    *   FFmpeg (for audio processing)

2.  **VS Code Extensions:**
    *   **ESLint:** For code quality and consistency.
    *   **Prettier - Code formatter:** To automatically format code.
    *   **EditorConfig for VS Code:** To maintain consistent coding styles across different editors.
    *   **DotENV:** For syntax highlighting of `.env` files.
    *   **(Optional) Mermaid Editor:** For live-previewing the diagrams in `ARCHITECTURE_OPTION3.md`.

3.  **Project Scaffolding:**
    *   Initialize `npm` and create `package.json`.
    *   Create a directory structure to separate concerns (e.g., `src`, `config`, `scripts`).
    *   Create configuration files for environment variables and application settings.
    *   Set up basic linting and formatting rules.
    *   Create a `README.md` with setup and usage instructions.
    *   Add a `.gitignore` file to exclude unnecessary files from version control.

## Phase 2: Milestone M0 - M1 (Authentication & Local Mic Capture)

**Goal:** Achieve a state where the application can launch Teams, persist a login session, and capture audio from the user's microphone.

**Steps:**

1.  **Implement M0 (Env Setup):**
    *   Enhance the `launchTeams.js` script to be more robust.
    *   Load configuration from the newly created config files.

2.  **Implement M1 (Local Mic Capture):**
    *   Add a library like `node-microphone` or `mic`.
    *   Create a new module `src/audio/mic-capture.js`.
    *   Implement logic to start, stop, and stream audio from the default microphone.
    *   Write a test script in `scripts/test-mic.js` that records 5 seconds of audio to a `.wav` file to prove it works.

## Phase 3: Milestone M2 - M4 (Remote Audio & Transcription)

**Goal:** Capture remote audio, synchronize it with the local mic, and get a live transcript.

**Steps:**

1.  **Implement M2 (Remote Audio Capture):**
    *   Create `src/audio/remote-capture.js` using `ffmpeg` to capture from the BlackHole device.
    *   Write a test script `scripts/test-remote-audio.js`.

2.  **Implement M3 (Dual Channel Sync):**
    *   Create a new module `src/audio/sync.js` to handle the two audio streams. This is a complex step and will require significant effort.

3.  **Implement M4 (Streaming STT):**
    *   Add the Azure Speech SDK.
    *   Create `src/transcription/azure-streamer.js`.
    *   Connect the synchronized audio stream to Azure for live transcription.
    *   Log the transcribed text to the console.

## Phase 4: Milestone M5 - M7 (Guidance, UI & Polish)

**Goal:** Generate guidance from the transcript, display it in a UI, and add privacy features.

**Steps:**

1.  **Implement M5 (Basic Guidance):**
    *   Integrate with Azure OpenAI.
    *   Create `src/guidance/llm-provider.js`.
    *   Send transcripts to the LLM and log the guidance.

2.  **Implement UI Overlay:**
    *   Set up an Electron project for the UI.
    *   Use Inter-Process Communication (IPC) to send guidance from the Node.js backend to the Electron UI.

3.  **Implement M7 (Privacy Layer):**
    *   Add redaction logic to the transcription pipeline.

## GitHub Repositories & Boilerplate

We will not be cloning a single repository, as this project is a unique combination of technologies. Instead, we are building from a clean slate and integrating best-in-class libraries for each specific task.

The current project structure, created in the next steps, will serve as our boilerplate. The key libraries we will use are:
*   **Playwright:** For browser automation.
*   **FFmpeg:** For audio capture.
*   **Azure Speech SDK:** For transcription.
*   **Azure OpenAI:** For guidance.
*   **Electron:** For the UI.

This phased approach allows us to tackle the highest-risk items first and ensure we have a working foundation before moving on to more complex features.
