const STORAGE_KEY = 'hospitalos_sheets_webhook_url';

const envUrl = () =>
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_SHEETS_WEBHOOK_URL) || '';

export const googleSheetsService = {
  getWebhookUrl: (): string => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) || '' : '';
    return (saved || envUrl()).trim();
  },

  setWebhookUrl: (url: string): void => {
    if (typeof window === 'undefined') return;
    const clean = url.trim();
    if (clean) {
      window.localStorage.setItem(STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  },

  isConfigured: (): boolean => {
    const url = googleSheetsService.getWebhookUrl();
    return url.startsWith('https://script.google.com/');
  },

  appendRow: async (
    sheet: 'SensorReadings' | 'Alerts' | 'StaffLogs' | 'MedicineLogs',
    payload: Record<string, unknown>
  ): Promise<boolean> => {
    const url = googleSheetsService.getWebhookUrl();
    if (!url) return false;

    try {
      // Apps Script Web Apps do not return CORS headers for application/json preflight.
      // Using no-cors + text/plain reliably delivers the JSON payload to doPost(e).
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          sheet,
          timestamp: new Date().toISOString(),
          ...payload,
        }),
      });
      return true;
    } catch (error) {
      console.error('[GoogleSheets] Failed to send row:', error);
      return false;
    }
  },

  downloadCsv: (filename: string, headers: string[], rows: (string | number | boolean | undefined | null)[][]): void => {
    const escape = (val: unknown) => {
      const s = val == null ? '' : String(val);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  },
};
