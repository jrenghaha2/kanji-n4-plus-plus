import { useEffect, useState } from 'react';
import {
  getLoadedReibunFuriganaIndex,
  loadReibunFuriganaIndex,
  maskRubySegmentsForEx2k,
  parseFuriganaMarkup,
  type RubySegment,
} from '../utils/reibunFurigana';

export function useReibunFuriganaIndex(enabled: boolean): Map<string, string> | null {
  const [index, setIndex] = useState<Map<string, string> | null>(() =>
    getLoadedReibunFuriganaIndex()
  );

  useEffect(() => {
    if (!enabled || index) return;
    let active = true;
    void loadReibunFuriganaIndex().then(loaded => {
      if (active) setIndex(loaded);
    });
    return () => {
      active = false;
    };
  }, [enabled, index]);

  return enabled ? index : null;
}

interface ReibunTextProps {
  text: string;
  showFurigana: boolean;
  maskedForQuiz?: {
    originalEx: string;
    targetSurface: string;
    maskedEx: string;
  };
  rtClassName?: string;
}

export function ReibunText({
  text,
  showFurigana,
  maskedForQuiz,
  rtClassName = 'text-[0.6em] font-medium text-indigo-600 dark:text-indigo-300 select-none',
}: ReibunTextProps) {
  const index = useReibunFuriganaIndex(showFurigana);

  if (!showFurigana || !index) {
    return <>{text}</>;
  }

  const lookupKey = maskedForQuiz ? maskedForQuiz.originalEx : text;
  const annotated = index.get(lookupKey);
  if (!annotated) {
    return <>{text}</>;
  }

  let segments: RubySegment[] = parseFuriganaMarkup(annotated);
  if (maskedForQuiz) {
    segments = maskRubySegmentsForEx2k(
      segments,
      maskedForQuiz.originalEx,
      maskedForQuiz.targetSurface,
      maskedForQuiz.maskedEx
    );
  }

  return (
    <>
      {segments.map((seg, idx) =>
        seg.ruby ? (
          <ruby key={idx}>
            {seg.text}
            <rt className={rtClassName}>{seg.ruby}</rt>
          </ruby>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}
