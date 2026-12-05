/** 1234567.891 → "1 234 567.89". Без Intl, за да не зависи от локала на браузъра. */
export function formatMoney(value: number): string {
  const [int, dec] = value.toFixed(2).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${dec}`;
}
