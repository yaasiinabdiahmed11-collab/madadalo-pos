// Simple polling for new orders and playing a beep sound
let lastCheck = Date.now();
async function pollOrders() {
  try {
    const res = await fetch(`/api/orders/new?since=${lastCheck}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.orders && data.orders.length) {
      // play beep
      const audio = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=');
      audio.play().catch(() => {});
      lastCheck = Date.now();
    }
  } catch (e) {
    // ignore
  }
}
setInterval(pollOrders, 4000);
