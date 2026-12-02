import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, RefreshCw, RotateCcw, X } from 'lucide-react';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAttachPhoto: (file: File) => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onAttachPhoto,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Camera capture is not supported in this browser or context (requires HTTPS or localhost).'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsReady(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to access camera: ${err.message}`
          : 'Camera access was denied or no camera device was found.'
      );
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (isOpen && !capturedDataUrl) {
      startCamera();
    } else if (!isOpen) {
      stopCamera();
      setCapturedDataUrl(null);
      setError(null);
    }
    return () => {
      if (!isOpen) stopCamera();
    };
  }, [isOpen, capturedDataUrl, startCamera, stopCamera]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedDataUrl(dataUrl);
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedDataUrl(null);
  };

  const handleAttach = async () => {
    if (!capturedDataUrl) return;
    const res = await fetch(capturedDataUrl);
    const blob = await res.blob();
    const file = new File(
      [blob],
      `camera-photo-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`,
      { type: 'image/jpeg' }
    );
    onAttachPhoto(file);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[var(--bg-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-black/10 px-4 py-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-500" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Take a Photo
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
                aria-label="Close camera"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              {error ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-rose-300">
                  <p>{error}</p>
                </div>
              ) : capturedDataUrl ? (
                <img
                  src={capturedDataUrl}
                  alt="Captured preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              {capturedDataUrl ? (
                <>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center gap-2 rounded-xl border border-black/15 px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={handleAttach}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Attach to Chat
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-black/15 px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Flip Camera
                  </button>
                  <button
                    type="button"
                    disabled={!isReady || Boolean(error)}
                    onClick={handleCapture}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Capture
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
