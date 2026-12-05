import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { formatMoney } from '../../core/format';

/**
 * Число, което "брои" нагоре при увеличение.
 *
 * React се ре-рендерира ВЕДНЪЖ, когато value се смени. Междинните стойности (60 на секунда)
 * GSAP ги пише директно в DOM-а през ref, без React да участва.
 */
export function AnimatedNumber({ value, duration = 0.8 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef({ n: value });

  useEffect(() => {
    const el = ref.current!;
    const render = () => (el.textContent = formatMoney(shown.current.n));

    // Намаление (залогът) се показва веднага. Увеличение (печалба) се брои.
    if (value < shown.current.n) {
      shown.current.n = value;
      render();
      return;
    }
    const tween = gsap.to(shown.current, { n: value, duration, ease: 'power1.out', onUpdate: render });
    return () => {
      tween.kill();
    };
  }, [value, duration]);

  return <span ref={ref}>{formatMoney(value)}</span>;
}
