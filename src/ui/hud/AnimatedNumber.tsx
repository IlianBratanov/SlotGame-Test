import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { formatMoney } from '../../core/format';

/**
  * A number that "counts" up when it increases.
 *
  * React re-renders ONCE when value changes. The intermediate values (60 per second)
  * are written by GSAP directly to the DOM via a ref, without React.
 *
  * That's why React renders an EMPTY <span> and never writes its text. If it rendered
  * {formatMoney(value)}, on every new value the DOM would first show the final amount,
  * and only then would the animation start from the old one (a flash).
 */
export function AnimatedNumber({
  value,
  animate = true,
  duration = 0.8,
}: {
  value: number;
  /** false → the new value is shown immediately (e.g. when the balance loads). */
  animate?: boolean;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef({ n: value });

  // The initial text is written before the browser paints the frame.
  useLayoutEffect(() => {
    ref.current!.textContent = formatMoney(shown.current.n);
  }, []);

  useEffect(() => {
    const el = ref.current!;
    const render = () => (el.textContent = formatMoney(shown.current.n));

    // A decrease (the bet) is shown immediately. An increase counts up only if requested.
    if (!animate || value < shown.current.n) {
      shown.current.n = value;
      render();
      return;
    }
    const tween = gsap.to(shown.current, { n: value, duration, ease: 'power1.out', onUpdate: render });
    return () => {
      tween.kill();
    };
    // animate is deliberately not a dependency: its value at the moment value changes is what counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return <span ref={ref} />;
}
