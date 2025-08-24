# Offline Strudel Rendering - Usage Examples

This document demonstrates how to use the `@strudel/offline` package to render Strudel patterns to audio files without a browser.

## Basic Usage

```javascript
import { renderPattern, audioBufferToWav } from '@strudel/offline';
import { writeFileSync } from 'fs';

async function renderExample() {
  // Define your Strudel pattern
  const patternCode = `s('bd hh sd hh').fast(2)`;
  
  // Configure rendering options
  const options = {
    duration: 4,        // 4 seconds
    sampleRate: 44100,  // 44.1kHz
    numberOfChannels: 2, // Stereo
    cps: 1,             // 1 cycle per second (tempo)
  };
  
  // Render the pattern
  const result = await renderPattern(patternCode, options);
  
  // Convert to WAV and save
  const wavData = audioBufferToWav(result.audioBuffer);
  writeFileSync('output.wav', Buffer.from(wavData));
  
  console.log('Audio rendered and saved!');
}

renderExample();
```

## Advanced Usage with Custom OfflineAudioContext

```javascript
import { initOfflineAudio, createOfflineRepl } from '@strudel/offline';
import { evaluate } from '@strudel/transpiler';

async function advancedRender() {
  // Create offline audio context
  const offlineContext = new OfflineAudioContext(2, 44100 * 8, 44100);
  
  // Initialize Strudel with offline context
  await initOfflineAudio(offlineContext, {
    maxPolyphony: 64,
    disableWorklets: true, // Recommended for Node.js
  });
  
  // Create offline REPL
  const repl = createOfflineRepl(offlineContext, { cps: 0.5 });
  
  // Evaluate and start pattern
  const pattern = evaluate(`s('bd sd').stack(s('hh*8'))`);
  repl.scheduler.setPattern(pattern, true);
  repl.scheduler.start();
  
  // Render audio
  const audioBuffer = await offlineContext.startRendering();
  
  // Clean up
  repl.scheduler.stop();
  
  return audioBuffer;
}
```

## Node.js Environment Setup

For Node.js environments, you'll need to provide Web Audio API implementations:

```bash
npm install web-audio-api
# or
npm install node-web-audio-api
```

Then in your code:

```javascript
// For web-audio-api
import { AudioContext } from 'web-audio-api';
global.AudioContext = AudioContext;

// You may need to implement OfflineAudioContext
class OfflineAudioContext extends AudioContext {
  constructor(numberOfChannels, length, sampleRate) {
    super();
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
  }
  
  async startRendering() {
    // Your rendering logic here
    return this.createBuffer(this.numberOfChannels, this.length, this.sampleRate);
  }
}

global.OfflineAudioContext = OfflineAudioContext;
```

## Pattern Examples

### Simple Drum Pattern
```javascript
const result = await renderPattern(
  `s('bd sd bd sd')`,
  { duration: 4, cps: 2 }
);
```

### Melodic Pattern
```javascript
const result = await renderPattern(
  `note('c3 e3 g3 c4').s('piano')`,
  { duration: 8, cps: 1 }
);
```

### Complex Pattern with Effects
```javascript
const result = await renderPattern(
  `s('bd*2 sd hh*4').jux(rev).lpf(sine.range(200, 2000))`,
  { duration: 8, cps: 1.5 }
);
```

## TypeScript Support

The package includes full TypeScript definitions:

```typescript
import { renderPattern, OfflineRenderOptions, OfflineRenderResult } from '@strudel/offline';

const options: OfflineRenderOptions = {
  duration: 8,
  sampleRate: 48000,
  numberOfChannels: 2,
  cps: 0.5,
  maxPolyphony: 64,
  disableWorklets: true,
};

const result: OfflineRenderResult = await renderPattern(
  `s('bd sd').stack(s('hh*8'))`,
  options
);
```

## Limitations

1. **AudioWorklets**: Disabled by default in Node.js environments as they may not be supported
2. **Sample Loading**: Ensure sample files are accessible if your patterns use samples
3. **Memory Usage**: Large patterns or long durations may require significant memory
4. **Web Audio API**: Requires a polyfill or implementation for Node.js environments

## Browser vs Node.js

### Browser Usage
In browsers, the package works with the native Web Audio API:

```javascript
// Browser - uses native OfflineAudioContext
const result = await renderPattern(patternCode, options);
```

### Node.js Usage
In Node.js, you need to provide Web Audio API implementations:

```javascript
// Node.js - requires polyfill
import { AudioContext } from 'web-audio-api';
global.AudioContext = AudioContext;
// ... setup OfflineAudioContext polyfill

const result = await renderPattern(patternCode, options);
```