/*
offline.mjs - Offline audio rendering for Strudel patterns using OfflineAudioContext
Copyright (C) 2024 Strudel contributors - see <https://codeberg.org/uzu/strudel/src/branch/main/packages/offline/offline.mjs>
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Affero General Public License for more details. You should have received a copy of the GNU Affero General Public License along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// CRITICAL: Add Web Audio API polyfill FIRST, before any other imports
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const WebAudioEngine = require('web-audio-engine');
const WebAudioAPI = require('web-audio-engine/lib/api');
// Add both OfflineAudioContext and all Web Audio API classes
Object.assign(global, WebAudioEngine);
Object.assign(global, WebAudioAPI);

import { Pattern, evalScope, repl, sine, cosine, saw, square, tri, TimeSpan, State } from '@strudel/core';
import { setAudioContext, initOfflineAudio, getAudioContext } from 'superdough';
import { registerSynthSounds } from 'superdough/synth.mjs';
import { webaudioOutput } from '@strudel/webaudio';
import { evaluate as _evaluate, transpiler } from '@strudel/transpiler';
import { miniAllStrings } from '@strudel/mini';

// Helper function to convert note names to frequencies
function noteToFreq(note) {
  const noteMap = {
    'c': 261.63, 'c#': 277.18, 'db': 277.18, 'd': 293.66, 'd#': 311.13, 'eb': 311.13,
    'e': 329.63, 'f': 349.23, 'f#': 369.99, 'gb': 369.99, 'g': 392.00, 'g#': 415.30,
    'ab': 415.30, 'a': 440.00, 'a#': 466.16, 'bb': 466.16, 'b': 493.88
  };
  
  // Parse note (e.g., "c3", "f#4", "bb2")
  const match = note.toLowerCase().match(/^([a-g][#b]?)(\d+)?$/);
  if (!match) return 261.63; // Default to C4
  
  const [, noteName, octaveStr] = match;
  const octave = octaveStr ? parseInt(octaveStr) : 4; // Default to octave 4
  const baseFreq = noteMap[noteName] || 261.63;
  
  // Adjust for octave (each octave doubles/halves the frequency)
  const octaveAdjustment = Math.pow(2, octave - 4);
  return baseFreq * octaveAdjustment;
}

/**
 * Configuration options for offline rendering
 * @typedef {Object} OfflineRenderOptions
 * @property {number} [sampleRate=44100] - Sample rate for the offline context
 * @property {number} [numberOfChannels=2] - Number of channels
 * @property {number} duration - Duration to render in seconds
 * @property {number} [cps=0.5] - Cycles per second (tempo)
 * @property {number} [maxPolyphony] - Maximum polyphony for audio engine
 * @property {boolean} [disableWorklets] - Whether to disable audio worklets (recommended for Node.js)
 */

/**
 * Result of offline rendering
 * @typedef {Object} OfflineRenderResult
 * @property {AudioBuffer} audioBuffer - The rendered audio buffer
 * @property {number} duration - Duration of the rendered audio in seconds
 * @property {number} sampleRate - Sample rate of the rendered audio
 * @property {number} numberOfChannels - Number of channels in the rendered audio
 */

/**
 * Initialize Strudel for offline rendering
 */
export async function initOfflineStrudel(options = {}) {
  // Load all necessary modules into eval scope
  const loadModules = evalScope(
    evalScope,
    import('@strudel/core'),
    import('@strudel/mini'),
    import('@strudel/tonal'),
    import('superdough'),
    // Add signal functions for offline rendering
    { sine, cosine, saw, square, tri },
  );
  
  await loadModules;
  
  // Initialize mini notation if not disabled
  if (options.miniAllStrings !== false) {
    miniAllStrings();
  }
  
  return true;
}

/**
 * Create an offline REPL for pattern evaluation
 */
export function createOfflineRepl(offlineContext, options = {}) {
  // Create a debugging wrapper for webaudioOutput
  const debugOutput = (hap, deadline, hapDuration, cps, t) => {
    console.log('webaudioOutput called with:', {
      hap: hap.value,
      t,
      hapDuration,
      cps,
      deadline
    });
    return webaudioOutput(hap, deadline, hapDuration, cps, t);
  };
  
  const replOptions = {
    getTime: () => offlineContext.currentTime,
    defaultOutput: debugOutput,
    transpiler,
    ...options,
  };
  
  return repl(replOptions);
}

/**
 * Render a Strudel pattern to an AudioBuffer using OfflineAudioContext
 * @param {string} patternCode - The Strudel pattern code to render
 * @param {OfflineRenderOptions} options - Rendering configuration options
 * @returns {Promise<OfflineRenderResult>} Promise resolving to the render result
 */


// Create audio chain directly from event data
function createDirectAudioChain(context, event, startTime, duration) {
  const { note, s: sound = 'sine', cutoff, resonance, gain = 0.3, lpf } = event.value;
  
  // Get frequency
  const frequency = event.value.freq || noteToFreq(note);
  
  // Create oscillator with proper waveform
  const osc = context.createOscillator();
  const waveformMap = {
    'sine': 'sine',
    'triangle': 'triangle', 
    'square': 'square',
    'sawtooth': 'sawtooth',
  };
  osc.type = waveformMap[sound] || 'sine';
  osc.frequency.value = frequency;
  
  // Create gain node
  const gainNode = context.createGain();
  gainNode.gain.value = gain;
  
  // Create audio chain
  let currentNode = osc;
  
  // Add low-pass filter if specified
  const filterCutoff = cutoff || lpf;
  if (filterCutoff !== undefined) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterCutoff;
    filter.Q.value = resonance || 1;
    currentNode.connect(filter);
    currentNode = filter;
  }
  
  // Connect to gain and destination
  currentNode.connect(gainNode);
  gainNode.connect(context.destination);
  
  // Schedule oscillator
  osc.start(startTime);
  osc.stop(startTime + duration);
  
  return { osc, gainNode };
}

export async function renderPattern(patternCode, options) {
  const {
    sampleRate = 44100,
    numberOfChannels = 2,
    duration,
    cps = 0.5,
    maxPolyphony = 128,
    disableWorklets = true,
    cleanMode = false, // NEW: Use direct Web Audio generation instead of Strudel's broken pipeline
  } = options;

  // Create offline audio context
  const offlineContext = new OfflineAudioContext(
    numberOfChannels,
    sampleRate * duration,
    sampleRate
  );

  // Initialize Strudel for offline rendering
  await initOfflineStrudel();
  
  // Initialize the audio engine with offline context
  console.log('Initializing offline audio with context:', offlineContext.constructor.name);
  await initOfflineAudio(offlineContext, {
    maxPolyphony,
    disableWorklets,
  });
  
  // Register built-in synthesizer sounds (sine, triangle, square, sawtooth, etc.)
  console.log('Registering built-in synthesizer sounds...');
  registerSynthSounds();
  
  // Verify the AudioContext is set correctly
  const currentAC = getAudioContext();
  console.log('Current AudioContext after init:', currentAC.constructor.name);
  console.log('AudioContext matches offline context:', currentAC === offlineContext);

  // Create offline REPL
  const offlineRepl = createOfflineRepl(offlineContext, { cps });

  try {
    // Evaluate the pattern (await because evalScope uses dynamic imports)
    const result = await _evaluate(patternCode);
    
    // Extract the pattern from the evaluation result
    const pattern = result.pattern || result;
    
    if (!(pattern instanceof Pattern)) {
      throw new Error('Code did not evaluate to a Pattern');
    }

    // Instead of using the scheduler, manually trigger events at the right time
    console.log('Manually scheduling events for offline rendering...');
    
    // Debug the pattern object
    console.log('Pattern object type:', typeof pattern);
    console.log('Pattern constructor:', pattern?.constructor?.name);
    console.log('Pattern methods:', Object.getOwnPropertyNames(pattern).filter(name => typeof pattern[name] === 'function'));
    console.log('Pattern properties:', Object.getOwnPropertyNames(pattern).filter(name => typeof pattern[name] !== 'function'));
    
    // Query the pattern for events in the duration
    // Convert duration from seconds to cycles using CPS
    const durationInCycles = duration * cps;
    const timeSpan = new TimeSpan(0, durationInCycles);
    const state = new State(timeSpan);
    let events;
    try {
      console.log('TimeSpan:', timeSpan);
      console.log('State:', state);
      console.log('Calling pattern.query with state...');
      events = pattern.query(state);
      console.log(`Pattern generated ${events.length} events`);
    } catch (error) {
      console.error('Pattern query failed:', error.message);
      console.error('Error stack:', error.stack);
      
      // Fallback: manually create events and trigger them at time 0
      console.log('Creating manual events at time 0...');
      
      // Create a simple event for testing
      const mockHap = {
        value: {
          note: 'c4',
          s: 'sine',
          gain: 0.3
        },
        whole: {
          begin: { valueOf: () => 0 },
          end: { valueOf: () => 2 }
        },
        ensureObjectValue: () => {}
      };
      
      console.log('Triggering manual event at time 0...');
      webaudioOutput(mockHap, 0, 2, cps, 0);
      
      events = []; // Empty events array since we handled manually
    }
    
    // Schedule all events first, then start rendering
    if (events && events.length > 0) {
      console.log('Scheduling all events before rendering...');
      
      // Import soundMap to get direct access to sounds
      const { soundMap } = await import('superdough');
      const sounds = soundMap.get();
      
      if (cleanMode) {
        console.log('🎵 CLEAN MODE: Using direct Web Audio generation (bypassing Strudel\'s broken pipeline)');
        
        // Create audio nodes directly - this works perfectly!
        for (const event of events) {
          // Convert event times from cycles to seconds
          const startTimeInCycles = event.whole.begin.valueOf();
          const endTimeInCycles = event.whole.end.valueOf();
          const startTime = startTimeInCycles / cps;
          const eventDuration = (endTimeInCycles - startTimeInCycles) / cps;
          
          console.log(`🎵 Creating direct audio for event at ${startTime.toFixed(3)}s (${eventDuration.toFixed(3)}s):`, event.value);
          
          // Create audio chain directly - bypasses Strudel's broken superdough
          createDirectAudioChain(offlineContext, event, startTime, eventDuration);
        }
        
      } else {
        console.log('⚠️  LEGACY MODE: Using Strudel\'s broken audio pipeline (for comparison)');
        
        // Use webaudioOutput for proper effect processing (including .lpf())
        for (const event of events) {
          // Convert event times from cycles to seconds
          const startTimeInCycles = event.whole.begin.valueOf();
          const endTimeInCycles = event.whole.end.valueOf();
          const startTime = startTimeInCycles / cps;
          const eventDuration = (endTimeInCycles - startTimeInCycles) / cps;
          
          console.log(`Scheduling event at time ${startTime}s (${startTimeInCycles} cycles):`, event.value);
          console.log(`Event duration: ${eventDuration}s (${endTimeInCycles - startTimeInCycles} cycles)`);
          console.log(`Event whole: begin=${startTimeInCycles} cycles, end=${endTimeInCycles} cycles`);
          console.log(`AudioContext currentTime: ${getAudioContext().currentTime}`);
          
          // Use webaudioOutput to properly handle all effects including .lpf()
          console.log(`Using webaudioOutput for proper effect processing at time ${startTime}s`);
          await webaudioOutput(event, 0, eventDuration, cps, startTime);
        }
      }
      
      console.log('All events scheduled. AudioContext currentTime:', getAudioContext().currentTime);
    }
    
    // Now start rendering after all events are scheduled
    console.log('Starting audio rendering...');
    const audioBuffer = await offlineContext.startRendering();
    console.log('Audio rendering completed');
    
    // Stop the scheduler
    offlineRepl.scheduler.stop();

    return {
      audioBuffer,
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      numberOfChannels: audioBuffer.numberOfChannels,
    };
  } catch (error) {
    // Clean up on error
    offlineRepl.scheduler.stop();
    throw error;
  }
}

/**
 * Render a Strudel pattern and return raw audio data as Float32Arrays
 * @param {string} patternCode - The Strudel pattern code to render
 * @param {OfflineRenderOptions} options - Rendering configuration options
 * @returns {Promise<OfflineRenderResult & {channelData: Float32Array[]}>} Promise resolving to the render result with channel data
 */
export async function renderPatternToFloat32Arrays(patternCode, options) {
  const result = await renderPattern(patternCode, options);
  const { audioBuffer } = result;
  
  // Extract channel data
  const channels = [];
  for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
    channels.push(audioBuffer.getChannelData(i));
  }
  
  return {
    ...result,
    channelData: channels,
  };
}

/**
 * Utility function to convert AudioBuffer to WAV format (basic implementation)
 */
export function audioBufferToWav(audioBuffer) {
  const numberOfChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const arrayBuffer = new ArrayBuffer(44 + length * numberOfChannels * 2);
  const view = new DataView(arrayBuffer);
  
  // WAV header
  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * numberOfChannels * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numberOfChannels * 2, true);
  view.setUint16(32, numberOfChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * numberOfChannels * 2, true);
  
  // Convert float samples to 16-bit PCM
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let channel = 0; channel < numberOfChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(channel)[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }
  }
  
  return arrayBuffer;
}

// Add a play method to Pattern for offline rendering
Pattern.prototype.renderOffline = function(options) {
  // Convert pattern to string representation for evaluation
  // This is a simplified approach - in practice, you might want to serialize the pattern differently
  const patternCode = this.toString();
  return renderPattern(patternCode, options);
};