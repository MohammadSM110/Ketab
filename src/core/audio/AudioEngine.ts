/**
 * KetabGap - Real-Time Audio Engine
 * Combines LiveKit WebRTC client with browser Web Audio API for real microphone capture,
 * local audio metering, multi-user speaker management, and remote track playback.
 */

import {
  Room as LiveKitRoom,
  RoomEvent,
  LocalAudioTrack,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
  Track,
  ConnectionState,
} from 'livekit-client';
import { logger } from '../logger/logger';

export interface AudioEngineCallbacks {
  onAudioLevel?: (level: number) => void;
  onSpeakingChange?: (isSpeaking: boolean) => void;
  onParticipantConnected?: (identity: string) => void;
  onParticipantDisconnected?: (identity: string) => void;
  onConnectionStateChanged?: (state: ConnectionState) => void;
  onError?: (err: Error) => void;
}

export class AudioEngine {
  private livekitRoom: LiveKitRoom | null = null;
  private localAudioTrack: LocalAudioTrack | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private animFrameId: number | null = null;
  private isMuted: boolean = true;
  private callbacks: AudioEngineCallbacks = {};
  private remoteAudioElements: Map<string, HTMLAudioElement> = new Map();

  constructor(callbacks?: AudioEngineCallbacks) {
    if (callbacks) {
      this.callbacks = callbacks;
    }
  }

  /**
   * Initializes local microphone capture and real-time audio analysis
   */
  public async initMicrophone(): Promise<boolean> {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('دستگاه ضبط صدا (میکروفون) در این مرورگر یا دستگاه پشتیبانی نمی‌شود.');
      }

      // Request actual microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.mediaStream = stream;

      // Initialize Web Audio API Analyser for real volume analysis
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioContext = new AudioCtx();
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume().catch(() => {});
      }
      const source = this.audioContext.createMediaStreamSource(stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.5;
      source.connect(this.analyser);

      this.isMuted = false;

      // Start volume level loop after marking unmuted
      this.startAudioMeter();

      // Create LiveKit LocalAudioTrack from media stream
      const tracks = stream.getAudioTracks();
      if (tracks.length > 0) {
        this.localAudioTrack = new LocalAudioTrack(tracks[0]);
      }

      logger.info('AudioEngine', 'Real microphone stream initialized successfully');
      return true;
    } catch (error) {
      const errObj = error instanceof Error ? error : new Error(String(error));
      const expectedErrorNames = new Set([
        'NotFoundError',
        'NotAllowedError',
        'NotReadableError',
        'OverconstrainedError',
        'AbortError',
      ]);
      if (
        expectedErrorNames.has(errObj.name) ||
        errObj.message.includes('پشتیبانی نمی‌شود')
      ) {
        logger.warn('AudioEngine', 'Microphone unavailable or permission denied', errObj.message);
      } else {
        logger.error('AudioEngine', 'Failed to access microphone', errObj);
      }
      this.callbacks.onError?.(errObj);
      return false;
    }
  }

  /**
   * Continuously measures audio frequency levels from the microphone
   */
  private startAudioMeter(): void {
    if (!this.analyser || this.isMuted) return;

    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const checkLevel = () => {
      if (!this.analyser || this.isMuted) {
        this.animFrameId = null;
        this.callbacks.onAudioLevel?.(0);
        this.callbacks.onSpeakingChange?.(false);
        return;
      }

      this.analyser.getByteFrequencyData(dataArray);

      // Compute average volume level
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const average = sum / dataArray.length;
      const normalizedLevel = Math.min(1, average / 128); // 0.0 to 1.0

      const isSpeaking = normalizedLevel > 0.08;

      this.callbacks.onAudioLevel?.(normalizedLevel);
      this.callbacks.onSpeakingChange?.(isSpeaking);

      this.animFrameId = requestAnimationFrame(checkLevel);
    };

    this.animFrameId = requestAnimationFrame(checkLevel);
  }

  /**
   * Connect to LiveKit Room if server credentials and token are available
   */
  public async connectLiveKit(url: string, token: string): Promise<boolean> {
    try {
      this.livekitRoom = new LiveKitRoom({
        adaptiveStream: true,
        dynacast: true,
      });

      this.livekitRoom.on(RoomEvent.ParticipantConnected, (p: RemoteParticipant) => {
        logger.info('AudioEngine', `Participant joined LiveKit: ${p.identity}`);
        this.callbacks.onParticipantConnected?.(p.identity);
      });

      this.livekitRoom.on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
        logger.info('AudioEngine', `Participant left LiveKit: ${p.identity}`);
        this.callbacks.onParticipantDisconnected?.(p.identity);
      });

      this.livekitRoom.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        logger.info('AudioEngine', `LiveKit connection state: ${state}`);
        this.callbacks.onConnectionStateChanged?.(state);
      });

      // Handle incoming remote audio tracks: play them in document
      this.livekitRoom.on(
        RoomEvent.TrackSubscribed,
        (track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          if (track.kind === Track.Kind.Audio) {
            logger.info('AudioEngine', `Subscribed to audio track from ${participant.identity}`);
            const el = track.attach();
            el.id = `remote-audio-${participant.identity}`;
            document.body.appendChild(el);
            this.remoteAudioElements.set(participant.identity, el);
          }
        }
      );

      this.livekitRoom.on(
        RoomEvent.TrackUnsubscribed,
        (track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
          track.detach().forEach((el) => el.remove());
          this.remoteAudioElements.delete(participant.identity);
        }
      );

      await this.livekitRoom.connect(url, token);

      // If local audio is ready and not muted, publish track to room
      if (this.localAudioTrack && !this.isMuted) {
        await this.livekitRoom.localParticipant.publishTrack(this.localAudioTrack);
      }

      logger.info('AudioEngine', `Connected to LiveKit room: ${this.livekitRoom.name}`);
      return true;
    } catch (err) {
      logger.warn('AudioEngine', 'LiveKit connection failed, fallback to local Web Audio & WebSockets', err);
      return false;
    }
  }

  /**
   * Mute or Unmute the microphone
   */
  public setMuted(muted: boolean): void {
    this.isMuted = muted;

    if (this.mediaStream) {
      this.mediaStream.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
    }

    if (this.localAudioTrack) {
      if (muted) {
        this.localAudioTrack.mute();
      } else {
        this.localAudioTrack.unmute();
      }
    }

    if (muted) {
      if (this.animFrameId !== null) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = null;
      }
      this.callbacks.onAudioLevel?.(0);
      this.callbacks.onSpeakingChange?.(false);
    } else {
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
      if (this.analyser && this.animFrameId === null) {
        this.startAudioMeter();
      }
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Disconnect and release all audio hardware resources
   */
  public destroy(): void {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    if (this.livekitRoom) {
      Promise.resolve(this.livekitRoom.disconnect()).catch(() => {});
      this.livekitRoom = null;
    }

    // Clean up all remote audio elements
    this.remoteAudioElements.forEach((el) => el.remove());
    this.remoteAudioElements.clear();

    this.localAudioTrack = null;
    this.analyser = null;
    logger.info('AudioEngine', 'Audio engine resources cleaned up');
  }
}
