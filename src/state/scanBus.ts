/**
 * Prosty kanał przekazania wyniku skanowania z ekranu skanera do ekranu,
 * który go otworzył (dziennik, edytor przepisu, zapasy…).
 */
type Handler = (productId: number) => void;
let pending: Handler | null = null;

export const scanBus = {
  expect(h: Handler) {
    pending = h;
  },
  resolve(productId: number) {
    const h = pending;
    pending = null;
    h?.(productId);
    return !!h;
  },
  has() {
    return pending != null;
  },
  clear() {
    pending = null;
  },
};
