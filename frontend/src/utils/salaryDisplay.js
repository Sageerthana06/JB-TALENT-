export function splitSalaryDetails(salaryText) {
  const raw = String(salaryText || '').trim();
  if (!raw) return { base: '', benefit: '' };
  const plusIndex = raw.indexOf('+');
  if (plusIndex === -1) return { base: raw, benefit: '' };
  const base = raw.slice(0, plusIndex).trim();
  const rest = raw.slice(plusIndex + 1).trim();
  const benefit = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : '';
  return { base: base || raw, benefit };
}
