# @strudel/offline

Offline audio rendering for Strudel patterns using OfflineAudioContext. Enables server-side rendering of Strudel patterns to audio files without requiring a browser environment.

## Features

- Render Strudel patterns to AudioBuffer using OfflineAudioContext
- Server-side audio generation (Node.js compatible)
- TypeScript support with full type definitions
- Export to WAV format
- Clean mode for reliable audio generation

## Installation

```bash
npm install @strudel/offline
```

## Basic Usage

```javascript
import { renderPattern, audioBufferToWav } from '@strudel/offline';
import { writeFileSync } from 'fs';

// Render a Strudel pattern
const result = await renderPattern('note("c4 d4 e4 f4").sound("sine")', {
  duration: 4,
  cleanMode: true // Recommended for reliable audio generation
});

// Save as WAV file
const wavData = audioBufferToWav(result.audioBuffer);
writeFileSync('output.wav', Buffer.from(wavData));
```

## TypeScript Usage

```typescript
import { renderPattern, OfflineRenderOptions, OfflineRenderResult } from '@strudel/offline';

const options: OfflineRenderOptions = {
  duration: 8,
  cleanMode: true, // Recommended for reliable audio generation
  cps: 0.5
};

const result: OfflineRenderResult = await renderPattern(
  'note("c4 e4 g4").sound("sawtooth").lpf(400)',
  options
);
```

## API Reference

### `renderPattern(patternCode: string, options: OfflineRenderOptions): Promise<OfflineRenderResult>`

Renders a Strudel pattern to an AudioBuffer.

**Parameters:**
- `patternCode`: String containing the Strudel pattern code
- `options`: Configuration options for rendering

**Returns:** Promise resolving to an OfflineRenderResult containing the AudioBuffer and metadata.

### `renderPatternToFloat32Arrays(patternCode: string, options: OfflineRenderOptions): Promise<OfflineRenderResultWithChannelData>`

Same as `renderPattern` but also returns raw channel data as Float32Arrays.

### `audioBufferToWav(audioBuffer: AudioBuffer): ArrayBuffer`

Converts an AudioBuffer to WAV format data.

### `OfflineRenderOptions`

Configuration interface for rendering:

```typescript
interface OfflineRenderOptions {
  sampleRate?: number;        // Default: 44100
  numberOfChannels?: number;  // Default: 2
  duration: number;           // Required: duration in seconds
  cps?: number;              // Default: 0.5 (cycles per second)
  cleanMode?: boolean;       // Default: false (set true for reliable audio)
  maxPolyphony?: number;     // Default: 128
  disableWorklets?: boolean; // Default: true (recommended for Node.js)
}
```

## Node.js Considerations

When using in Node.js environments:

1. **Clean Mode**: Set `cleanMode: true` for reliable audio generation
2. **AudioWorklets**: Set `disableWorklets: true` (default) as AudioWorklets may not work in Node.js
3. **Memory**: Large patterns or long durations may require significant memory

## Examples

### Basic Examples

```javascript
// Simple melody
const result = await renderPattern(
  'note("c4 d4 e4 f4").sound("sine")',
  { duration: 4, cleanMode: true }
);

// With effects
const result = await renderPattern(
  'note("c4").sound("sawtooth").lpf(400)',
  { duration: 2, cleanMode: true }
);

// Complex pattern
const result = await renderPattern(
  'note("<[c2 c3]*4 [f2 f3]*4>").sound("sawtooth").lpf("200 1000")',
  { duration: 4, cleanMode: true }
);
```

## License

AGPL-3.0-or-later - see LICENSE file for details.