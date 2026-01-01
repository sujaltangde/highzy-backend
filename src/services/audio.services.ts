import { spawn, ChildProcess } from 'child_process';

const MAX_AUDIO_SIZE = 5 * 1024 * 1024; // 5MB in bytes

async function compressAudio(audioBuffer: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-i', 'pipe:0',
        '-acodec', 'libmp3lame',
        '-ab', '96k', // Lower bitrate to reduce size
        '-ar', '44100',
        '-f', 'mp3',
        'pipe:1',
      ],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    );

    const chunks: Buffer[] = [];

    if (ffmpeg.stdin) {
      ffmpeg.stdin.write(audioBuffer);
      ffmpeg.stdin.end();
    }

    if (ffmpeg.stdout) {
      ffmpeg.stdout.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      ffmpeg.stdout.on('end', () => {
        const compressedAudio = Buffer.concat(chunks);
        resolve(compressedAudio);
      });
    }

    ffmpeg.stderr.on('data', () => {
      // ffmpeg outputs progress to stderr, ignore it
    });

    ffmpeg.on('error', (error: Error) => {
      console.error('ffmpeg error:', error);
      reject(new Error(`Failed to compress audio: ${error.message}`));
    });

    ffmpeg.on('close', (code: number | null) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg process failed with code: ${code}`));
      }
    });
  });
}

async function getVideoDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const ytDlp = spawn(
      'yt-dlp',
      [
        url,
        '--get-duration',
        '--no-playlist',
        '--quiet',
        '--no-warnings',
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    let durationOutput = '';

    if (ytDlp.stdout) {
      ytDlp.stdout.on('data', (chunk: Buffer) => {
        durationOutput += chunk.toString();
      });

      ytDlp.stdout.on('end', () => {
        // Parse duration in format HH:MM:SS or MM:SS
        const parts = durationOutput.trim().split(':').map(Number);
        let totalSeconds = 0;

        if (parts.length === 3) {
          // HH:MM:SS
          totalSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
        } else if (parts.length === 2) {
          // MM:SS
          totalSeconds = parts[0] * 60 + parts[1];
        } else if (parts.length === 1) {
          // SS
          totalSeconds = parts[0];
        }

        resolve(totalSeconds);
      });
    }

    ytDlp.on('error', (error: Error) => {
      reject(new Error(`Failed to get video duration: ${error.message}`));
    });

    ytDlp.on('close', (code: number | null) => {
      if (code !== 0) {
        reject(new Error(`Failed to get video duration. Process exited with code: ${code}`));
      }
    });
  });
}

export async function getAudioBlob(audioId: string): Promise<{ audioId: string; audio: Buffer; sizeInMB: number }> {
  const url = `https://www.youtube.com/watch?v=${audioId}`;
  
  // Check video duration first
  try {
    const duration = await getVideoDuration(url);
    const maxDurationSeconds = 7 * 60; // 7 minutes in seconds
    
    if (duration > maxDurationSeconds) {
      throw new Error('Please select a shorter audio. Maximum allowed duration is 7 minutes.');
    }
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error('Failed to check audio duration'));
  }

  return new Promise((resolve, reject) => {
    // Optimized yt-dlp command for speed and quality:
    // - Prefer lower bitrate formats to keep size down
    // - Use concurrent fragments for DASH streams (faster download)
    // - Quiet mode to reduce overhead
    // - No playlist processing
    // - Reduced retries for speed
    // - Socket timeout to avoid hanging
    const ytDlp: ChildProcess = spawn(
      'yt-dlp',
      [
        url,
        '-f', 'bestaudio[abr<=128][ext=m4a]/bestaudio[abr<=128][ext=mp3]/bestaudio[abr<=128]/bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio',
        '-o', '-',
        '--no-playlist',
        '--quiet',
        '--no-warnings',
        '--concurrent-fragments', '4',
        '--fragment-retries', '3',
        '--retries', '3',
        '--socket-timeout', '10',
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    const chunks: Buffer[] = [];

    // Collect audio data chunks
    if (ytDlp.stdout) {
      ytDlp.stdout.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      ytDlp.stdout.on('end', async () => {
        try {
          let audioBlob: Buffer = Buffer.concat(chunks);
          let sizeInMB = audioBlob.length / (1024 * 1024);

          // If audio is over 5MB, compress it
          if (audioBlob.length > MAX_AUDIO_SIZE) {
            console.log(`Audio size: ${sizeInMB.toFixed(2)}MB, compressing...`);
            const compressedAudio = await compressAudio(audioBlob);
            const compressedSizeInMB = compressedAudio.length / (1024 * 1024);
            console.log(`Compressed size: ${compressedSizeInMB.toFixed(2)}MB`);

            // If still over 5MB after compression, return error
            if (compressedAudio.length > MAX_AUDIO_SIZE) {
              reject(new Error(`Audio file is too large (${compressedSizeInMB.toFixed(2)}MB). Maximum allowed size is 5MB.`));
              return;
            }
            
            audioBlob = compressedAudio;
            sizeInMB = compressedSizeInMB;
          }

          resolve({
            audioId,
            audio: audioBlob,
            sizeInMB: Number(sizeInMB.toFixed(2)),
          });
        } catch (error) {
          reject(error instanceof Error ? error : new Error('Failed to process audio'));
        }
      });
    }

    // Handle errors
    if (ytDlp.stderr) {
      ytDlp.stderr.on('data', () => {
        // yt-dlp outputs progress to stderr, ignore it
      });
    }

    ytDlp.on('error', (error: Error) => {
      console.error('yt-dlp error:', error);
      reject(new Error(`Failed to start yt-dlp: ${error.message}`));
    });

    ytDlp.on('close', (code: number | null) => {
      if (code !== 0) {
        reject(new Error(`yt-dlp process failed with code: ${code}`));
      }
    });
  });
}

