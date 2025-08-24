/*
example.mjs - Example usage of offline Strudel rendering
Copyright (C) 2024 Strudel contributors
This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
*/

import { renderPattern, audioBufferToWav } from './offline.mjs';
import { writeFileSync } from 'fs';

async function example() {
  try {
    console.log('Rendering Strudel pattern offline...');
    
    // Simple pattern code
    const patternCode = `s('bd hh sd hh').fast(2)`;
    
    // Render options
    const options = {
      duration: 4, // 4 seconds
      sampleRate: 44100,
      numberOfChannels: 2,
      cps: 1, // 1 cycle per second
    };
    
    // Render the pattern
    const result = await renderPattern(patternCode, options);
    
    console.log('Rendering complete!');
    console.log(`Duration: ${result.duration}s`);
    console.log(`Sample rate: ${result.sampleRate}Hz`);
    console.log(`Channels: ${result.numberOfChannels}`);
    
    // Convert to WAV and save
    const wavData = audioBufferToWav(result.audioBuffer);
    writeFileSync('output.wav', Buffer.from(wavData));
    
    console.log('Audio saved to output.wav');
    
  } catch (error) {
    console.error('Error rendering pattern:', error);
  }
}

// Run the example if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  example();
}