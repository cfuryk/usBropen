import { Button } from 'konsta/react'

interface Props {
  currentHole: number;
  totalHoles: number;
  onPrev: () => void;
  onNext: () => void;
  allScored?: boolean;
  onReview?: () => void;
  strokes?: number;
}

export function HoleNavigation({
  currentHole,
  totalHoles,
  onPrev,
  onNext,
  allScored,
  onReview,
  strokes = 0,
}: Props) {
  const onLast = currentHole === totalHoles;
  const showReview = allScored && onLast;

  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        small
        rounded
        tonal
        onClick={onPrev}
        disabled={currentHole === 1}
      >
        ← Prev
      </Button>
      {strokes > 0 ? (
        <div className="flex items-center gap-1.5 text-xs text-brand">
          <span className="flex gap-0.5">
            {Array.from({ length: strokes }).map((_, i) => (
              <span
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-brand inline-block"
              />
            ))}
          </span>
          <span>
            {strokes} stroke{strokes > 1 ? "s" : ""}
          </span>
        </div>
      ) : (
        <span />
      )}
      {showReview ? (
        <Button
          small
          rounded
          colors={{ fillBgIos: 'bg-danger' }}
          onClick={onReview}
        >
          Review Round
        </Button>
      ) : (
        <Button
          small
          rounded
          onClick={onNext}
          disabled={onLast}
        >
          Next →
        </Button>
      )}
    </div>
  );
}
