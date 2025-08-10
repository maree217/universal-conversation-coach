# Teams Real-Time Guidance Assistant

This project is a proof-of-concept for a real-time guidance assistant for Microsoft Teams calls, built using Node.js and browser automation.

## Architecture

For a detailed breakdown of the architecture, see [ARCHITECTURE_OPTION3.md](ARCHITECTURE_OPTION3.md).

## Implementation Plan

For the step-by-step implementation plan, see [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Prerequisites

- **Node.js**: v18 or higher.
- **Homebrew**: The missing package manager for macOS.
- **BlackHole**: A virtual audio driver for routing audio between applications.
- **SoX**: A command-line utility for audio processing, used by the `mic` library.

## Development Environment Setup

1.  **Install System Dependencies:**

    ```bash
    # Install Homebrew (if you don't have it)
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

    # Install BlackHole, SoX, and Node
    brew install blackhole-2ch
    brew install sox
    brew install node
    ```

2.  **Install Project Dependencies:**

    ```bash
    npm install
    ```

3.  **Configure Audio Devices:**
    *   Open the "Audio MIDI Setup" application on your Mac.
    *   Create a new "Multi-Output Device".
    *   In the Multi-Output Device, check the boxes for your main speakers (e.g., "MacBook Pro Speakers") and "BlackHole 2ch".
    *   Set this new Multi-Output Device as your system's default sound output. This ensures that all system audio is routed to both your speakers and the virtual BlackHole device, allowing our application to capture it.

4.  **Configure Environment Variables:**
    *   Create a file named `.env` in the root of the project.
    *   Copy the contents of `.env.example` into `.env`.
    *   Fill in the required API keys and settings.

## Running the Application

To launch the application, run the following command:

```bash
npm run start:teams
```

The first time you run this, a Chromium browser will open. You will need to log in to Microsoft Teams manually. Your session will be saved to the `./browser-profile` directory, so you won't need to log in again on subsequent runs.

## Streaming Transcription (Azure Speech SDK)

### Prerequisites
- Node.js
- Azure Speech resource (get key + region)
- SoX (for mic capture)

### Setup
1. Add your Azure Speech key and region to `config/default.json` or set as environment variables.
2. Install dependencies:

```sh
npm install microsoft-cognitiveservices-speech-sdk
```

### Run streaming transcription test

```sh
npm run test:stt
```

This will capture mic audio for 10 seconds and print interim/final transcripts in real time.

## Project Structure

-   `src/`: Main application source code.
    -   `main.js`: The entry point of the application.
    -   `automation/`: Code related to browser automation with Playwright.
    -   `audio/`: Modules for capturing and processing audio.
    -   `transcription/`: Code for interacting with the speech-to-text service.
    -   `guidance/`: Modules for generating guidance with the LLM.
    -   `ui/`: Code for the Electron-based UI overlay.
-   `config/`: Application configuration files.
-   `scripts/`: Helper scripts for testing and development.
-   `browser-profile/`: Stores the persistent browser session data. (This will be created on the first run).
-   `README.md`: This file.
-   `package.json`: Project dependencies and scripts.
-   `.gitignore`: Files and directories to be ignored by Git.
