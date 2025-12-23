  import { useAudioRecorder, AudioModule } from "expo-audio";
  import { Platform } from "react-native";
  import { getApiUrl } from "./query-client";
  import type { LanguageCode } from "./types";
  
  export type VoiceState = "idle" | "listening" | "processing" | "error";
  
  interface TranscriptionResult {
    text: string;
    detected_language: string;
  }
  
  let audioRecorder: ReturnType<typeof useAudioRecorder> | null = null;
  let currentRecordingUri: string | null = null;
  let recordingStartTime: number | null = null;
  
  const MIN_RECORDING_DURATION_MS = 400;
  
  export async function requestMicrophonePermission(): Promise<boolean> {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      return status.granted;
    } catch (error) {
      console.error("Error requesting microphone permission:", error);
      return false;
    }
  }
  
  export async function checkMicrophonePermission(): Promise<{
    granted: boolean;
    canAskAgain: boolean;
  }> {
    try {
      const status = await AudioModule.getRecordingPermissionsAsync();
      return { granted: status.granted, canAskAgain: status.canAskAgain ?? true };
    } catch (error) {
      console.error("Error checking microphone permission:", error);
      return { granted: false, canAskAgain: true };
    }
  }
  
  export function setRecorder(recorder: ReturnType<typeof useAudioRecorder>) {
    audioRecorder = recorder;
  }
  
  export async function startRecording(): Promise<boolean> {
    try {
      if (!audioRecorder) {
        console.error("Recorder not initialized");
        return false;
      }
  
      recordingStartTime = Date.now();
      audioRecorder.record();
      return true;
    } catch (error) {
      console.error("Error starting recording:", error);
      return false;
    }
  }
  
  export async function stopRecording(): Promise<{ uri: string | null; durationMs: number }> {
    try {
      if (!audioRecorder) return { uri: null, durationMs: 0 };
  
      const durationMs = recordingStartTime ? Date.now() - recordingStartTime : 0;
      recordingStartTime = null;
  
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      currentRecordingUri = uri;
      return { uri, durationMs };
    } catch (error) {
      console.error("Error stopping recording:", error);
      recordingStartTime = null;
      return { uri: null, durationMs: 0 };
    }
  }
  
  export function getMinRecordingDuration(): number {
    return MIN_RECORDING_DURATION_MS;
  }
  
  export function isRecording(): boolean {
    return audioRecorder?.isRecording ?? false;
  }
  
  export async function transcribeAudio(
    audioUri: string,
    language: LanguageCode
  ): Promise<TranscriptionResult> {
    const apiUrl = getApiUrl();
    const url = new URL("/api/voice/transcribe", apiUrl).toString();
  
    const formData = new FormData();
  
    if (Platform.OS === "web") {
      const response = await fetch(audioUri);
      const blob = await response.blob();
      formData.append("audio", blob, "recording.webm");
    } else {
      const file = {
        uri: audioUri,
        type: "audio/m4a",
        name: "recording.m4a",
      } as any;
      formData.append("audio", file);
    }
  
    if (language && language !== "auto") {
      formData.append("language", language);
    }
  
    const transcriptionResponse = await fetch(url, {
      method: "POST",
      body: formData,
    });
  
    if (!transcriptionResponse.ok) {
      const responseText = await transcriptionResponse.text();
      console.error(`Transcription failed: ${transcriptionResponse.status} - ${responseText}`);
      let errorMessage = "Transcription failed";
      try {
        const errorJson = JSON.parse(responseText);
        errorMessage = errorJson.error || errorMessage;
      } catch {}
      throw new Error(errorMessage);
    }
  
    return transcriptionResponse.json();
  }
  
  export async function cleanupRecording(): Promise<void> {
    if (audioRecorder?.isRecording) {
      try {
        await audioRecorder.stop();
      } catch (e) {
      }
    }
    currentRecordingUri = null;
  }
  