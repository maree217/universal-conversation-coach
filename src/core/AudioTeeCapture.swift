#!/usr/bin/swift

import Foundation
import AVFoundation
import CoreAudio
import AudioToolbox
import os.log

@available(macOS 14.2, *)
class AudioTeeCapture {
    private let logger = Logger(subsystem: "com.coaching.audiotee", category: "AudioCapture")
    
    private var audioEngine: AVAudioEngine?
    private var outputNode: AVAudioOutputNode?
    private var tapNode: AVAudioNode?
    private var isCapturing = false
    
    // Configuration
    private let sampleRate: Double = 16000.0
    private let channelCount: UInt32 = 1  // Mono for speech recognition
    private let bufferSize: UInt32 = 1024
    
    // Output handling
    typealias AudioDataHandler = (Data) -> Void
    private var audioDataHandler: AudioDataHandler?
    
    init() {
        setupAudioEngine()
    }
    
    deinit {
        stopCapturing()
    }
    
    private func setupAudioEngine() {
        audioEngine = AVAudioEngine()
        guard let engine = audioEngine else {
            logger.error("Failed to create AVAudioEngine")
            return
        }
        
        outputNode = engine.outputNode
        logger.info("Audio engine initialized successfully")
    }
    
    func startCapturing(handler: @escaping AudioDataHandler) -> Bool {
        guard !isCapturing else {
            logger.warning("Already capturing audio")
            return false
        }
        
        guard let engine = audioEngine else {
            logger.error("Audio engine not initialized")
            return false
        }
        
        audioDataHandler = handler
        
        do {
            // Request audio recording permission
            let audioSession = AVAudioSession.sharedInstance()
            try audioSession.setCategory(.playAndRecord, mode: .default)
            try audioSession.setActive(true)
            
            // Create Core Audio Tap for system audio
            if #available(macOS 14.2, *) {
                try setupCoreAudioTap()
            } else {
                logger.error("Core Audio Taps require macOS 14.2 or later")
                return false
            }
            
            // Start the audio engine
            try engine.start()
            isCapturing = true
            
            logger.info("Started capturing system audio via Core Audio Taps")
            return true
            
        } catch {
            logger.error("Failed to start audio capture: \\(error.localizedDescription)")
            return false
        }
    }
    
    @available(macOS 14.2, *)
    private func setupCoreAudioTap() throws {
        guard let engine = audioEngine, let outputNode = outputNode else {
            throw AudioCaptureError.engineNotInitialized
        }
        
        // Get the default output device
        let defaultOutputDevice = AVAudioSession.sharedInstance().currentRoute.outputs.first
        
        // Create audio format for capture
        let format = AVAudioFormat(
            commonFormat: .pcmFormatInt16,
            sampleRate: sampleRate,
            channels: channelCount,
            interleaved: false
        )
        
        guard let audioFormat = format else {
            throw AudioCaptureError.invalidFormat
        }
        
        // Install tap on output node to capture system audio
        outputNode.installTap(onBus: 0, bufferSize: bufferSize, format: audioFormat) { [weak self] (buffer, time) in
            self?.processAudioBuffer(buffer)
        }
        
        logger.info("Core Audio Tap installed successfully")
    }
    
    private func processAudioBuffer(_ buffer: AVAudioPCMBuffer) {
        guard let audioDataHandler = audioDataHandler else { return }
        
        // Convert AVAudioPCMBuffer to Data
        guard let channelData = buffer.int16ChannelData else { return }
        
        let frameLength = Int(buffer.frameLength)
        let channelCount = Int(buffer.format.channelCount)
        
        var audioData = Data()
        
        // Convert Int16 samples to Data (PCM 16-bit format)
        for frame in 0..<frameLength {
            for channel in 0..<channelCount {
                let sample = channelData[channel][frame]
                var sampleData = sample.littleEndian
                audioData.append(Data(bytes: &sampleData, count: MemoryLayout<Int16>.size))
            }
        }
        
        // Send audio data to handler
        if !audioData.isEmpty {
            audioDataHandler(audioData)
        }
    }
    
    func stopCapturing() {
        guard isCapturing else { return }
        
        audioEngine?.stop()
        outputNode?.removeTap(onBus: 0)
        
        isCapturing = false
        audioDataHandler = nil
        
        logger.info("Stopped capturing system audio")
    }
    
    var isActive: Bool {
        return isCapturing
    }
}

// MARK: - Error Types
enum AudioCaptureError: Error, LocalizedError {
    case engineNotInitialized
    case invalidFormat
    case tapInstallationFailed
    case permissionDenied
    
    var errorDescription: String? {
        switch self {
        case .engineNotInitialized:
            return "Audio engine not initialized"
        case .invalidFormat:
            return "Invalid audio format"
        case .tapInstallationFailed:
            return "Failed to install audio tap"
        case .permissionDenied:
            return "Audio recording permission denied"
        }
    }
}

// MARK: - CLI Interface
if #available(macOS 14.2, *) {
    let capture = AudioTeeCapture()
    
    // Handle audio data
    let success = capture.startCapturing { audioData in
        // Output audio data to stdout in chunks
        let stdout = FileHandle.standardOutput
        
        // Create metadata header
        let metadata = [
            "timestamp": Date().timeIntervalSince1970,
            "sampleRate": 16000,
            "channels": 1,
            "format": "pcm_s16le",
            "dataSize": audioData.count
        ]
        
        do {
            let jsonData = try JSONSerialization.data(withJSONObject: metadata)
            let jsonString = String(data: jsonData, encoding: .utf8) ?? ""
            
            // Output format: JSON metadata + newline + binary audio data
            stdout.write(jsonString.data(using: .utf8) ?? Data())
            stdout.write("\\n".data(using: .utf8) ?? Data())
            stdout.write(audioData)
            
        } catch {
            print("Error serializing metadata: \\(error)", to: &standardError)
        }
    }
    
    if success {
        print("🎤 AudioTee started - capturing system audio via Core Audio Taps", to: &standardError)
        print("Press Ctrl+C to stop...", to: &standardError)
        
        // Keep running until interrupted
        let runLoop = RunLoop.current
        let source = DispatchSource.makeSignalSource(signal: SIGINT, queue: .main)
        
        source.setEventHandler {
            print("\\n🛑 Stopping AudioTee...", to: &standardError)
            capture.stopCapturing()
            exit(0)
        }
        
        source.resume()
        signal(SIGINT, SIG_IGN)
        
        while capture.isActive {
            runLoop.run(until: Date().addingTimeInterval(0.1))
        }
        
    } else {
        print("❌ Failed to start AudioTee", to: &standardError)
        exit(1)
    }
    
} else {
    print("❌ AudioTee requires macOS 14.2 or later for Core Audio Taps", to: &standardError)
    exit(1)
}

var standardError = TextOutputStream.stderr

extension TextOutputStream {
    static var stderr = StandardErrorOutputStream()
}

struct StandardErrorOutputStream: TextOutputStream {
    func write(_ string: String) {
        fputs(string, stderr)
    }
}