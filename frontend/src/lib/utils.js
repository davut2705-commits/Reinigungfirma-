import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

// Format date to German format (DD.MM.YYYY)
export function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

// Format time to 24h format
export function formatTime(timeString) {
  if (!timeString) return '';
  return timeString;
}

// Format datetime to German format
export function formatDateTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Get status label in German
export function getStatusLabel(status) {
  const labels = {
    open: 'Offen',
    in_progress: 'In Bearbeitung',
    completed: 'Erledigt',
    pending: 'Ausstehend',
    paid: 'Bezahlt',
    overdue: 'Überfällig'
  };
  return labels[status] || status;
}

// Get status color class
export function getStatusClass(status) {
  const classes = {
    open: 'status-open',
    in_progress: 'status-in-progress',
    completed: 'status-completed',
    pending: 'status-open',
    paid: 'status-completed',
    overdue: 'bg-red-50 text-red-700 border-red-200'
  };
  return classes[status] || 'status-open';
}

// Format currency to EUR
export function formatCurrency(amount) {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR'
  }).format(amount);
}

// Format duration in minutes to readable format
export function formatDuration(minutes) {
  if (!minutes) return '-';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins}min`;
  }
  return `${mins}min`;
}

// Convert file to base64
export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}

// Get today's date in YYYY-MM-DD format
export function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

// Get role label in German
export function getRoleLabel(role) {
  const labels = {
    admin: 'Administrator',
    office: 'Büro',
    cleaner: 'Reinigungskraft'
  };
  return labels[role] || role;
}
