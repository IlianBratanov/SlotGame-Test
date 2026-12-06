import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { formatMoney } from '../../core/format';

/**
 * Число, което "брои" нагоре при увеличение.
 *
 * React се ре-рендерира ВЕДНЪЖ, когато value се смени. Междинните стойности (60 на секунда)
 * GSAP ги пише директно в DOM-а през ref, без React да участва.
 *
 * Затова React рендерира ПРАЗЕН <span> и никога не пише текста в него. Ако рендерираше
 * {formatMoney(value)}, при всяка нова стойност DOM-ът първо щеше да покаже крайната сума,
 * а чак после анимацията да тръгне от старата (мигване).
 */
export function AnimatedNumber({
  value,
  animate = true,
  duration = 0.8,
}: {
  value: number;
  /** false → новата стойност се показва веднага (например при зареждане на баланса). */
  animate?: boolean;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef({ n: value });

  // Първоначалният текст се пише преди браузърът да нарисува кадъра.
  useLayoutEffect(() => {
    ref.current!.textContent = formatMoney(shown.current.n);
  }, []);

  useEffect(() => {
    const el = ref.current!;
    const render = () => (el.textContent = formatMoney(shown.current.n));

    // Намаление (залогът) се показва веднага. Увеличение се брои, само ако е поискано.
    if (!animate || value < shown.current.n) {
      shown.current.n = value;
      render();
      return;
    }
    const tween = gsap.to(shown.current, { n: value, duration, ease: 'power1.out', onUpdate: render });
    return () => {
      tween.kill();
    };
    // animate нарочно не е в зависимостите: важи стойността му в момента, в който value се смени.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return <span ref={ref} />;
}
