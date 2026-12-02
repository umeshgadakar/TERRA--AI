import { useCallback, useEffect, useRef, useState } from 'react';

const BOTTOM_THRESHOLD_PX = 96;

export function useSmartScroll(deps: {
  messageCount: number;
  streamingText: string;
  isStreaming: boolean;
  conversationId?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef<boolean>(true);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const checkIsNearBottom = useCallback((el: HTMLDivElement): boolean => {
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    return distanceFromBottom <= BOTTOM_THRESHOLD_PX;
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const nearBottom = checkIsNearBottom(el);
    shouldAutoScrollRef.current = nearBottom;
    setShowScrollButton(!nearBottom);
  }, [checkIsNearBottom]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = containerRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior,
    });
  }, []);

  // Reset to bottom when switching conversations
  useEffect(() => {
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
    const id = requestAnimationFrame(() => {
      const el = containerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => cancelAnimationFrame(id);
  }, [deps.conversationId]);

  // Follow new messages or streaming tokens ONLY if user is already near bottom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (shouldAutoScrollRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: deps.isStreaming ? 'auto' : 'smooth',
      });
      setShowScrollButton(false);
    } else {
      const nearBottom = checkIsNearBottom(el);
      setShowScrollButton(!nearBottom);
    }
  }, [deps.messageCount, deps.streamingText, deps.isStreaming, checkIsNearBottom]);

  return {
    containerRef,
    showScrollButton,
    handleScroll,
    scrollToBottom,
  };
}
