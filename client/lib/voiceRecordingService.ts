import { useAudioRecorder, AudioModule } from "expo-audio";
import * as FileSystem from "expo-file-system";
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

    audioRecorder.record();
    return true;
  } catch (error) {
    console.error("Error starting recording:", error);
    return false;
  }
}

export async function stopRecording(): Promise<string | null> {
  try {
    if (!audioRecorder) return null;

    await audioRecorder.stop();
    const uri = audioRecorder.uri;
    currentRecordingUri = uri;
    return uri;
  } catch (error) {
    console.error("Error stopping recording:", error);
    return null;
  }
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
    const fileInfo = await FileSystem.getInfoAsync(audioUri);
    if (!fileInfo.exists) {
      throw new Error("Audio file not found");
    }

    const FileClass = (FileSystem as any).File;
    if (FileClass) {
      const file = new FileClass(audioUri);
      formData.append("audio", file);
    } else {
      formData.append("audio", {
        uri: audioUri,
        type: "audio/m4a",
        name: "recording.m4a",
      } as any);
    }
  }

  if (language && language !== "auto") {
    formData.append("language", language);
  }

  const transcriptionResponse = await fetch(url, {
    method: "POST",
    body: formData,
  });

  if (!transcriptionResponse.ok) {
    const error = await transcriptionResponse.json().catch(() => ({}));
    throw new Error(error.error || "Transcription failed");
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
