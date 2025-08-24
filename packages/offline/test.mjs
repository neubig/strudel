/*
test.mjs - Test offline Strudel rendering
Copyright (C) 2024 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
*/

import { OfflineAudioContext, RenderingAudioContext, api } from 'web-audio-engine';
import { renderPattern, audioBufferToWav } from './offline.mjs';
import { writeFileSync } from 'fs';

// Make AudioContext and OfflineAudioContext available globally
global.AudioContext = RenderingAudioContext;
global.OfflineAudioContext = OfflineAudioContext;

// Make all Web Audio API classes available globally
Object.keys(api).forEach(key => {
  global[key] = api[key];
});

async function test() {
  try {
    console.log('Testing offline Strudel rendering...');
    
    // Test with built-in sine oscillator
    const patternCode = `note("c3").sound("sine").gain(0.3)`;
    
    // Render options
    const options = {
      duration: 4, // 4 seconds to hear the pattern
      sampleRate: 44100,
      numberOfChannels: 2,
      cps: 1, // 1 cycle per second
      disableWorklets: true, // Disable worklets for Node.js
    };
    
    console.log('Creating OfflineAudioContext...');
    const offlineContext = new OfflineAudioContext(
      options.numberOfChannels,
      options.sampleRate * options.duration,
      options.sampleRate
    );
    
    console.log('Rendering pattern...');
    const result = await renderPattern(patternCode, options);
    
    console.log('Rendering complete!');
    console.log(`Duration: ${result.duration}s`);
    console.log(`Sample rate: ${result.sampleRate}Hz`);
    console.log(`Channels: ${result.numberOfChannels}`);
    console.log(`Buffer length: ${result.audioBuffer.length} samples`);
    
    // Convert to WAV and save
    console.log('Converting to WAV...');
    const wavData = audioBufferToWav(result.audioBuffer);
    writeFileSync('test-output.wav', Buffer.from(wavData));
    
    console.log('Audio saved to test-output.wav');
    console.log('Test completed successfully!');
    
  } catch (error) {
    console.error('Error during test:', error);
    console.error('Stack trace:', error.stack);
    process.exit(1);
  }
}

// Run the test
test();