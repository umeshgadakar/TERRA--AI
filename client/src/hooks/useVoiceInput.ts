import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoiceInput(onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const isSpeechInputSupported = Boolean(SpeechRecognitionCtor);
  const isTtsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (isTtsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isTtsSupported]);

  const toggleListening = useCallback(() => {
    setVoiceError(null);

    if (!SpeechRecognitionCtor) {
      setVoiceError(
        'Voice input is not supported in this browser. Try Chrome or Edge for speech-to-text.'
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition: SpeechRecognitionInstance = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      let combined = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          combined += event.results[i][0].transcript + ' ';
        }
      }
      if (combined.trim()) {
        onTranscript(combined.trim());
      }
    };

    recognition.onerror = (event: any) => {
      setVoiceError(`Voice recognition error: ${event.error || 'permission denied'}`);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [SpeechRecognitionCtor, isListening, onTranscript]);

  const speakMessage = useCallback(
    (messageId: string, text: string) => {
      if (!isTtsSupported) return;

      if (speakingMessageId === messageId) {
        window.speechSynthesis.cancel();
        setSpeakingMessageId(null);
        return;
      }

      window.speechSynthesis.cancel();
      const plain = text
        .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
        .replace(/[#*_`>|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.rate = 1;
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [isTtsSupported, speakingMessageId]
  );

  return {
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    isSpeechInputSupported,
    isTtsSupported,
    speakingMessageId,
    toggleListening,
    speakMessage,
  };
}
