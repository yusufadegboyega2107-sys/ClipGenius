
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { VideoClip } from '../types';

let ffmpeg: FFmpeg | null = null;

export const initFFmpeg = async () => {
  if (ffmpeg) return ffmpeg;
  
  ffmpeg = new FFmpeg();
  
  // Load ffmpeg-core from unpkg
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
  
  try {
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });
  } catch (e) {
    console.error("Failed to load FFmpeg:", e);
    throw new Error("Failed to initialize video processing engine. Please check your network connection.");
  }
  
  return ffmpeg;
};

export const exportClipToFile = async (
  originalFile: File,
  clip: VideoClip,
  format: 'mp4' | 'mov',
  introFile: File | null,
  outroFile: File | null,
  onProgress: (progress: number) => void
): Promise<Blob> => {
  const ffmpegInstance = await initFFmpeg();
  if (!ffmpegInstance) throw new Error("FFmpeg not initialized");

  const inputName = 'input.mp4';
  const introName = introFile ? `intro${introFile.name.substring(introFile.name.lastIndexOf('.'))}` : '';
  const outroName = outroFile ? `outro${outroFile.name.substring(outroFile.name.lastIndexOf('.'))}` : '';
  const outputName = `output.${format}`;
  const trimmedName = 'trimmed.mp4';

  try {
    onProgress(10);
    
    // Write Main File
    await ffmpegInstance.writeFile(inputName, await fetchFile(originalFile));
    
    // Write Intro/Outro if they exist
    if (introFile) await ffmpegInstance.writeFile(introName, await fetchFile(introFile));
    if (outroFile) await ffmpegInstance.writeFile(outroName, await fetchFile(outroFile));

    onProgress(20);

    // 1. Trim the main clip first
    // Use stream copy for speed, but if we are concatenating later, we might encounter issues.
    // However, re-encoding the whole main clip is slow. Let's try to stream copy the trim first.
    const duration = clip.endTime - clip.startTime;
    await ffmpegInstance.exec([
      '-ss', clip.startTime.toString(),
      '-i', inputName,
      '-t', duration.toString(),
      '-c', 'copy', // Stream copy for speed
      '-avoid_negative_ts', 'make_zero', // Fix timestamps
      trimmedName
    ]);

    onProgress(40);

    // If no intro/outro, we are done (but we need to rename trimmed to output if that's the result)
    if (!introFile && !outroFile) {
        // Just move trimmed to output
        // We might want to re-containerize to the requested format if it changed (mp4 vs mov)
        if (format !== 'mp4') {
             await ffmpegInstance.exec(['-i', trimmedName, outputName]);
        } else {
             await ffmpegInstance.exec(['-i', trimmedName, '-c', 'copy', outputName]);
        }
    } else {
        // Complex Filter Logic
        // We use the trimmed clip as the reference for resolution.
        // We use scale2ref to match intro/outro to trimmed clip.
        // We assume standard audio (aac) exists on main clip.
        
        const inputs = [];
        let filterComplex = "";
        let inputIdx = 0;

        // Intro
        if (introFile) {
            const isImage = introFile.type.startsWith('image/');
            if (isImage) {
                // Loop image for 3 seconds
                inputs.push('-loop', '1', '-t', '3', '-i', introName);
                // Also need silence for audio stream
                inputs.push('-f', 'lavfi', '-t', '3', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
            } else {
                inputs.push('-i', introName);
            }
        }

        // Main Clip (Trimmed)
        inputs.push('-i', trimmedName);

        // Outro
        if (outroFile) {
            const isImage = outroFile.type.startsWith('image/');
             if (isImage) {
                inputs.push('-loop', '1', '-t', '3', '-i', outroName);
                inputs.push('-f', 'lavfi', '-t', '3', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
            } else {
                inputs.push('-i', outroName);
            }
        }

        // Build Filter Graph
        // The trimmed clip is always one of the inputs.
        // Let's identify the index of the main clip in the input list.
        // If intro exists (video), main is 1. If intro (image), main is 2.
        
        let mainVIdx = -1;
        let mainAIdx = -1;
        let introVIdx = -1;
        let introAIdx = -1;
        let outroVIdx = -1;
        let outroAIdx = -1;
        let currIdx = 0;

        if (introFile) {
            introVIdx = currIdx++;
            if (introFile.type.startsWith('image/')) {
                introAIdx = currIdx++;
            } else {
                introAIdx = introVIdx; // Assumes video has audio
            }
        }

        mainVIdx = currIdx++;
        mainAIdx = mainVIdx;

        if (outroFile) {
            outroVIdx = currIdx++;
            if (outroFile.type.startsWith('image/')) {
                outroAIdx = currIdx++;
            } else {
                outroAIdx = outroVIdx;
            }
        }

        // Scaling chains
        // [intro][main]scale2ref[intro_s][main_ref]
        // If outro: [outro][main_ref]scale2ref[outro_s][main_final]
        // Setsar=1 ensures square pixels to avoid distortion
        
        let cmd = "";
        let concatNodes = "";
        let n = 1; // main
        if (introFile) n++;
        if (outroFile) n++;

        // Intro Processing
        if (introFile) {
             // Scale intro against main
             cmd += `[${introVIdx}:v][${mainVIdx}:v]scale2ref=flags=bicubic[v0_ref][main_ref1];`;
             cmd += `[v0_ref]setsar=1[v0_final];`;
             concatNodes += `[v0_final][${introAIdx}:a]`;
        } else {
             // If no intro, we just alias main for potential next step or just use it
        }

        // Outro Processing
        if (outroFile) {
            const mainSource = introFile ? `[main_ref1]` : `[${mainVIdx}:v]`;
            cmd += `[${outroVIdx}:v]${mainSource}scale2ref=flags=bicubic[v2_ref][main_final_v];`;
            cmd += `[v2_ref]setsar=1[v2_final];`;
            // If intro existed, main_final_v is the main clip scaled (if needed) or passed through. 
            // If no intro, main_final_v is scaled against outro.
        }

        // Main Clip Finalizing
        // If we did scale2ref, the main clip stream name changed.
        let mainStreamName = `[${mainVIdx}:v]`;
        if (introFile && outroFile) mainStreamName = `[main_final_v]`;
        else if (introFile) mainStreamName = `[main_ref1]`;
        else if (outroFile) mainStreamName = `[main_final_v]`;

        // Ensure SAR 1 for main clip too to match others
        cmd += `${mainStreamName}setsar=1[main_final_sar];`;
        
        // Assemble Concat
        if (introFile) {
            // Already added intro to concatNodes
        }
        concatNodes += `[main_final_sar][${mainAIdx}:a]`;
        if (outroFile) {
             concatNodes += `[v2_final][${outroAIdx}:a]`;
        }
        
        cmd += `${concatNodes}concat=n=${n}:v=1:a=1[v][a]`;

        onProgress(60);
        
        await ffmpegInstance.exec([
            ...inputs,
            '-filter_complex', cmd,
            '-map', '[v]',
            '-map', '[a]',
            '-c:v', 'libx264',
            '-preset', 'ultrafast', // Speed over compression
            outputName
        ]);
    }

    onProgress(90);

    // Read result
    const data = await ffmpegInstance.readFile(outputName);
    onProgress(100);
    
    // Cleanup
    try {
        await ffmpegInstance.deleteFile(inputName);
        await ffmpegInstance.deleteFile(trimmedName);
        await ffmpegInstance.deleteFile(outputName);
        if (introFile) await ffmpegInstance.deleteFile(introName);
        if (outroFile) await ffmpegInstance.deleteFile(outroName);
    } catch (e) { console.warn("Cleanup warning", e); }

    return new Blob([data], { type: `video/${format}` });
  } catch (error) {
    console.error("Export error details:", error);
    throw new Error("Failed to export clip. Please ensure your intro/outro files are compatible.");
  }
};
