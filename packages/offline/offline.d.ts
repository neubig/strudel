/*
offline.d.ts - TypeScript declarations for offline audio rendering
Copyright (C) 2024 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
*/

import { Pattern } from '@strudel/core';

/**
 * Configuration options for offline rendering
 */
export interface OfflineRenderOptions {
  /** Sample rate for the offline context (default: 44100) */
  sampleRate?: number;
  /** Number of channels (default: 2 for stereo) */
  numberOfChannels?: number;
  /** Duration to render in seconds */
  duration: number;
  /** Cycles per second (tempo) - default: 0.5 */
  cps?: number;
  /** Use clean mode for reliable audio generation (recommended: true) */
  cleanMode?: boolean;
  /** Maximum polyphony for audio engine */
  maxPolyphony?: number;
  /** Whether to disable audio worklets (recommended for Node.js) */
  disableWorklets?: boolean;
}

/**
 * Result of offline rendering
 */
export interface OfflineRenderResult {
  /** The rendered audio buffer */
  audioBuffer: AudioBuffer;
  /** Duration of the rendered audio in seconds */
  duration: number;
  /** Sample rate of the rendered audio */
  sampleRate: number;
  /** Number of channels in the rendered audio */
  numberOfChannels: number;
}

/**
 * Result of offline rendering with raw channel data
 */
export interface OfflineRenderResultWithChannelData extends OfflineRenderResult {
  /** Raw channel data as Float32Arrays */
  channelData: Float32Array[];
}

/**
 * Initialize Strudel for offline rendering
 */
export function initOfflineStrudel(options?: { miniAllStrings?: boolean }): Promise<boolean>;

/**
 * Create an offline REPL for pattern evaluation
 */
export function createOfflineRepl(offlineContext: OfflineAudioContext, options?: any): any;

/**
 * Render a Strudel pattern to an AudioBuffer using OfflineAudioContext
 */
export function renderPattern(
  patternCode: string,
  options: OfflineRenderOptions
): Promise<OfflineRenderResult>;

/**
 * Render a Strudel pattern and return raw audio data as Float32Arrays
 */
export function renderPatternToFloat32Arrays(
  patternCode: string,
  options: OfflineRenderOptions
): Promise<OfflineRenderResultWithChannelData>;

/**
 * Utility function to convert AudioBuffer to WAV format
 */
export function audioBufferToWav(audioBuffer: AudioBuffer): ArrayBuffer;

declare module '@strudel/core' {
  interface Pattern {
    /**
     * Render this pattern offline to an AudioBuffer
     */
    renderOffline(options: OfflineRenderOptions): Promise<OfflineRenderResult>;
  }
}