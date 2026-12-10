export function formatINR(amount = 0) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatMoney(inrAmount = 0) {
  return formatINR(Math.round(Number(inrAmount) || 0));
}

export function isEventLiveNow(event) {
  if (!event) return false;
  if (['draft', 'completed', 'cancelled'].includes(event.status)) return false;
  if (!event.startDate || !event.endDate) return false;
  const now = Date.now();
  return now >= new Date(event.startDate).getTime() && now <= new Date(event.endDate).getTime();
}

export const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB

export function readValidatedUploadFile(file, { allowPdf = true } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    const allowed = allowPdf
      ? ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
      : ['image/jpeg', 'image/jpg', 'image/png'];
    const normalizedType = String(file.type || '').toLowerCase();
    const ext = (file.name || '').split('.').pop()?.toLowerCase();
    const validExt = allowPdf ? ['jpg', 'jpeg', 'png', 'pdf'].includes(ext) : ['jpg', 'jpeg', 'png'].includes(ext);

    if ((!normalizedType && !validExt) || (normalizedType && !allowed.includes(normalizedType))) {
      reject(new Error(allowPdf ? 'Only JPEG, PNG, and PDF files are allowed.' : 'Only JPEG and PNG images are allowed.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error(`File "${file.name}" exceeds the 1 MB upload limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        fileName: file.name,
        mimeType: normalizedType === 'image/jpg' ? 'image/jpeg' : normalizedType || (ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg'),
        fileContentBase64: String(reader.result || '')
      });
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const EVENT_IMAGE_PRESETS = [
  { label: 'Bengaluru Tech Conference', url: '/images/events/ai-summit-bengaluru.jpg' },
  { label: 'Mumbai Live Concert', url: '/images/events/mumbai-concert.jpg' },
  { label: 'Bengaluru Design Exhibition', url: '/images/events/design-week-bengaluru.jpg' },
  { label: 'New Delhi Convention Hall', url: '/images/events/founders-conclave-delhi.jpg' },
  { label: 'Hyderabad Cinema Premiere', url: '/images/events/cinema-premiere-hyderabad.jpg' },
  { label: 'Virtual Symposium Studio', url: '/images/events/medtech-symposium.jpg' }
];
