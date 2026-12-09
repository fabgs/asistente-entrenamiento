import AVFoundation
import AudioToolbox
import Foundation

/**
 * The start beep of the sprints on iOS (1.8.8), the same tone as SprintBeep.kt: 2 kHz for 250 ms,
 * and a vibration. Setting a start runs an audio engine and schedules the tone on the clock of the
 * audio hardware, so it sounds at its instant whatever the JavaScript is doing. The engine running
 * (silence until the tone) is also what lets it sound with the phone locked: that needs `audio` in
 * UIBackgroundModes (app.json). `.playback` sounds with the silent switch on, as the alarm stream
 * does on Android, and it mixes with the music of another app without stopping it.
 */
final class SprintBeep {
  static let shared = SprintBeep()

  private static let toneHz = 2_000.0
  private static let toneSeconds = 0.25
  private static let sampleRate = 44_100.0
  /** A start this far in the past still sounds (the call came a moment late); an older one is a sprint already running. */
  private static let lateSeconds = 0.3
  /** From this long before its instant, a beep is left to sound: cancelling no longer cuts it. */
  private static let dueSeconds = 0.3
  /** A change of output (headphones) sets the start again, this many times at most for one start. */
  private static let maxRearms = 3

  private let queue = DispatchQueue(label: "entreno.sprint-beep", qos: .userInteractive)
  private let engine = AVAudioEngine()
  private let player = AVAudioPlayerNode()
  private var tone: AVAudioPCMBuffer?
  /** The start that should sound, epoch ms; -1 with none. */
  private var armed: Double = -1
  /** The last start that sounded (or was sounding when it was cancelled): never twice. */
  private var played: Double = -1
  /** Changes with every start set or cancelled: what an older one left pending does nothing. */
  private var generation = 0
  private var rearmsLeft = 0

  private init() {
    NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
      // Headphones plugged or unplugged: the engine has stopped, with the tone still to sound.
      self?.queue.async { self?.rearm() }
    }
  }

  /** The beep at `goAt` (epoch ms). Idempotent for the same start. */
  func schedule(goAt: Double) {
    queue.async {
      if self.armed == goAt || self.played == goAt { return }
      self.rearmsLeft = Self.maxRearms
      self.arm(goAt)
    }
  }

  func cancel() {
    queue.async { self.disarm() }
  }

  private func arm(_ goAt: Double) {
    disarm()
    let delay = goAt / 1000 - Date().timeIntervalSince1970
    if delay < -Self.lateSeconds { return }
    generation += 1
    let mine = generation
    do {
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
      try session.setActive(true)
      let buffer = try wire()
      // Whatever an older start left scheduled (the engine stopped under it) must not sound too.
      player.stop()
      if !engine.isRunning { try engine.start() }
      // The sound leaves the speaker (or the headphones) `outputLatency` after it is played.
      let wait = max(0, delay - session.outputLatency)
      let at = AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: wait))
      player.scheduleBuffer(buffer, at: at, options: [], completionHandler: nil)
      player.play()
      NSLog("[sprint] pitido en %.2f s (latencia de salida %.0f ms)", delay, session.outputLatency * 1000)
    } catch {
      // Not armed: the next call for this start tries again.
      NSLog("[sprint] no se pudo preparar el pitido: %@", error.localizedDescription)
      silence()
      return
    }
    armed = goAt
    let wait = max(0, delay)
    queue.asyncAfter(deadline: .now() + wait) { [weak self] in
      guard let self = self, self.generation == mine else { return }
      self.played = goAt
      AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
    }
    queue.asyncAfter(deadline: .now() + wait + Self.toneSeconds + 0.5) { [weak self] in
      guard let self = self, self.generation == mine else { return }
      self.silence()
    }
  }

  private func disarm() {
    guard armed >= 0 else { return }
    let goAt = armed
    armed = -1
    // Also called when the sprint starts, with its beep sounding: that one ends by itself.
    if Date().timeIntervalSince1970 >= goAt / 1000 - Self.dueSeconds {
      played = goAt
      return
    }
    generation += 1
    silence()
  }

  private func rearm() {
    guard armed >= 0, rearmsLeft > 0 else { return }
    let goAt = armed
    // Already sounding or about to: setting it again would only cut it.
    if Date().timeIntervalSince1970 >= goAt / 1000 - Self.dueSeconds { return }
    rearmsLeft -= 1
    armed = -1
    generation += 1
    arm(goAt)
  }

  private func silence() {
    player.stop()
    if engine.isRunning { engine.stop() }
    try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
  }

  /** The tone, made once, and the player that plays it connected to the output. */
  private func wire() throws -> AVAudioPCMBuffer {
    if let tone = tone { return tone }
    let frames = AVAudioFrameCount(Self.sampleRate * Self.toneSeconds)
    guard
      let format = AVAudioFormat(standardFormatWithSampleRate: Self.sampleRate, channels: 1),
      let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames),
      let channels = buffer.floatChannelData
    else {
      throw SprintBeepError()
    }
    buffer.frameLength = frames
    let samples = channels[0]
    let count = Int(frames)
    // 5 ms of fade at each end: a tone cut dry clicks.
    let ramp = Self.sampleRate * 0.005
    for i in 0..<count {
      let fade = min(1.0, Double(min(i, count - 1 - i)) / ramp)
      samples[i] = Float(sin(2 * Double.pi * Self.toneHz * Double(i) / Self.sampleRate) * fade * 0.8)
    }
    engine.attach(player)
    engine.connect(player, to: engine.mainMixerNode, format: format)
    tone = buffer
    return buffer
  }
}

private struct SprintBeepError: LocalizedError {
  var errorDescription: String? { "no hay formato de audio para el tono" }
}
