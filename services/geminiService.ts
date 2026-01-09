
import { GoogleGenAI, Type } from "@google/genai";
import { VideoClip } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeVideoForClips = async (
  file: File,
  onProgress: (progress: number) => void
): Promise<VideoClip[]> => {
  onProgress(5); 

  try {
    // 1. Upload Phase
    console.log("Starting upload...");
    let uploadResult;
    try {
        uploadResult = await ai.files.upload({
          file: file,
          config: { 
            displayName: file.name,
            mimeType: file.type || 'video/mp4'
          }
        });
    } catch (e: any) {
        console.error("Upload error details:", e);
        if (e.toString().includes('413')) {
            throw new Error("Video file is too large. Please upload a file smaller than 2GB.");
        }
        if (e.toString().includes('network') || e.toString().includes('fetch')) {
             throw new Error("Network error during upload. Please check your internet connection.");
        }
        throw new Error("Failed to upload video to Gemini. Please try again.");
    }

    // Robustly handle response structure
    const uploadedFile = (uploadResult as any).file || uploadResult;

    if (!uploadedFile || !uploadedFile.uri) {
      console.error("Unexpected upload result:", uploadResult);
      throw new Error("Upload succeeded but file URI was missing. Please try again.");
    }

    const fileUri = uploadedFile.uri;
    const fileName = uploadedFile.name;

    onProgress(30); 
    let currentProgress = 30;

    // 2. Processing Phase (Polling)
    let fileState = uploadedFile.state;
    const startTime = Date.now();
    const MAX_WAIT_TIME = 10 * 60 * 1000; // 10 minutes timeout

    while (fileState === 'PROCESSING') {
      // Check for timeout
      if (Date.now() - startTime > MAX_WAIT_TIME) {
        throw new Error("Video processing timed out on server. The file might be too complex or large.");
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
      
      try {
          const currentFile = await ai.files.get({ name: fileName });
          fileState = currentFile.state;
          console.log("File processing state:", fileState);
      } catch (e) {
          console.warn("Status check failed, retrying...", e);
          // Don't throw immediately on status check fail, could be transient
      }
      
      if (currentProgress < 45) {
        currentProgress += 1;
        onProgress(currentProgress);
      }
    }

    if (fileState === 'FAILED') {
      throw new Error("Video processing failed on Gemini servers. The video format might be unsupported or the file corrupted.");
    }

    onProgress(50); 

    // 3. Generation Phase
    let response;
    try {
        response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: [
            {
              parts: [
                {
                  text: `Analyze this video and identify 3-5 high-quality, potentially viral segments. 
                  For each segment, provide:
                  1. A catchy title.
                  2. A brief summary of why it's interesting.
                  3. Start and end timestamps in seconds.
                  4. A virality score from 1-100.
                  
                  Focus on moments with high emotional energy, key insights, or surprising statements.`
                },
                {
                  fileData: {
                    mimeType: uploadedFile.mimeType || file.type || 'video/mp4',
                    fileUri: fileUri
                  }
                }
              ]
            }
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  startTime: { type: Type.NUMBER },
                  endTime: { type: Type.NUMBER },
                  viralityScore: { type: Type.NUMBER }
                },
                required: ["title", "description", "startTime", "endTime", "viralityScore"]
              }
            }
          }
        });
    } catch (e: any) {
        console.error("Generation error:", e);
        if (e.message && e.message.includes('SAFETY')) {
            throw new Error("The video analysis was blocked by safety filters.");
        }
        throw new Error("AI analysis failed. Service might be temporarily unavailable.");
    }

    onProgress(90);

    const text = response.text;
    if (!text) throw new Error("AI returned an empty response. It might have been blocked.");

    try {
        const clipsData = JSON.parse(text);
        return clipsData.map((clip: any, index: number) => ({
          ...clip,
          id: `clip-${index}-${Date.now()}`
        }));
    } catch (e) {
        console.error("JSON Parse Error. Raw text:", text);
        throw new Error("AI response was not in the expected format. Please try again.");
    }

  } catch (error: any) {
    console.error("Final Analysis Error:", error);
    // Ensure we return a clean error message
    throw new Error(error.message || "An unexpected error occurred during analysis.");
  }
};
