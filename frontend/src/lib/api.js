export const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : null;

export function initTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
  } catch {}
}

export function syncTgColors(heat) {
  const map = {
    light: '#16A6C4',
    medium: '#F7441A',
    hardcore: '#7A1CAC'
  };
  const hex = map[heat] || '#F7441A';
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', hex);
  try {
    tg?.setHeaderColor?.(hex);
    tg?.setBackgroundColor?.(hex);
  } catch {}
}

export function haptic(type = 'light') {
  try {
    if (!tg?.HapticFeedback) return;
    if (type === 'selection') tg.HapticFeedback.selectionChanged();
    else if (type === 'success' || type === 'error' || type === 'warning')
      tg.HapticFeedback.notificationOccurred(type);
    else tg.HapticFeedback.impactOccurred(type);
  } catch {}
}

export function getUser() {
  const u = tg?.initDataUnsafe?.user;
  if (u?.id) {
    return {
      id: u.id,
      name: [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || 'Игрок'
    };
  }
  let localId = Number(localStorage.getItem('spark_uid') || 0);
  if (!localId) {
    localId = Math.floor(100000 + Math.random() * 900000);
    localStorage.setItem('spark_uid', String(localId));
  }
  return { id: localId, name: localStorage.getItem('spark_name') || 'Игрок' };
}

export async function apiGet(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function apiPost(path, body = {}) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function connectRoomWs(code, onMessage) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/ws/room/${encodeURIComponent(code)}`);
  ws.onmessage = (ev) => {
    try {
      onMessage(JSON.parse(ev.data));
    } catch {}
  };
  return ws;
}

export function shareTelegramLink(url, text) {
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(shareUrl);
  } else {
    window.open(shareUrl, '_blank');
  }
}

export async function payStars(plan, userId, onToast) {
  haptic('medium');
  try {
    const res = await apiPost('/api/invoice', { plan, user_id: userId });
    if (res.invoice_url && tg?.openInvoice) {
      return new Promise((resolve) => {
        tg.openInvoice(res.invoice_url, (status) => {
          if (status === 'paid') {
            haptic('success');
            onToast?.('⚡ Оплата прошла успешно!');
            resolve(true);
          } else {
            resolve(false);
          }
        });
      });
    }
    if (res.demo) {
      onToast?.(res.message || 'Демо-оплата активирована');
      return true;
    }
    onToast?.(res.error || 'Не удалось создать счёт');
    return false;
  } catch {
    onToast?.('Откройте в Telegram для оплаты Stars');
    return false;
  }
}
