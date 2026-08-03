// Helper to prepare files for fast server upload
// If audio decoding is supported by browser, compresses audio to 16kHz WAV
// Otherwise passes original file to server-side multi-threaded ffmpeg pipeline

export async function prepareFileForUpload(
  file: File,
  onStatusUpdate?: (status: string) => void
): Promise<File> {
  const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi|flv|3gp)$/i.test(file.name);
  
  if (!isVideo) {
    return file;
  }

  // Attempt Web Audio API decoding first (for WebM, OGG, WAV, MP3, M4A)
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      const audioContext = new AudioCtx();
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      if (onStatusUpdate) {
        onStatusUpdate("جاري تجهيز وتنسيق الصوت لضمان المعالجة السريعة...");
      }

      const wavBlob = audioBufferToWavBlob(audioBuffer, 16000);
      const originalName = file.name.replace(/\.[^/.]+$/, "");
      const cleanFileName = `${originalName}.wav`;

      console.log(
        `[Client WebAudio Success] Original: ${(file.size / (1024 * 1024)).toFixed(2)}MB -> Compressed WAV: ${(
          wavBlob.size / (1024 * 1024)
        ).toFixed(2)}MB`
      );

      return new File([wavBlob], cleanFileName, { type: "audio/wav" });
    }
  } catch {
    // Direct browser WebAudio decoding skipped for video container,
    // fallback immediately to fast server-side ffmpeg extraction
  }

  return file;
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

function audioBufferToWavBlob(audioBuffer: AudioBuffer, targetSampleRate = 16000): Blob {
  const numOfChan = 1; // Mono
  const duration = audioBuffer.duration;
  const totalSamples = Math.floor(duration * targetSampleRate);

  const bufferLength = 44 + totalSamples * 2;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numOfChan, true);
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true);
  view.setUint16(32, numOfChan * 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, totalSamples * 2, true);

  const srcSampleRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;
  const channelData: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channelData.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const srcIndex = Math.floor(i * (srcSampleRate / targetSampleRate));
    let sample = 0;
    for (let c = 0; c < numChannels; c++) {
      sample += channelData[c][srcIndex] || 0;
    }
    sample = sample / numChannels;
    sample = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([view], { type: "audio/wav" });
}
