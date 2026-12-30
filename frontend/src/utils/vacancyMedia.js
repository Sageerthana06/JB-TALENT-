const DEFAULT_POSTER_BY_TITLE = [
  [/human\s+resources|\bhr\b/i, '/images/vacancies/human-resources-officer.webp'],
  [/business\s+development/i, '/images/vacancies/business-development-officer.webp'],
  [/business\s+admin/i, '/images/vacancies/business-administrative-officer.webp'],
  [/office\s+assistant/i, '/images/vacancies/office-assistant.webp'],
  [/tailoring\s+teacher/i, '/images/vacancies/tailoring-teacher.webp'],
  [/tailor|bella\s+design/i, '/images/vacancies/tailors-bella-design.webp'],
  [/digital\s+services|graphic\s+design/i, '/images/vacancies/digital-services-graphic-design-officer.webp'],
];

export const DEFAULT_VACANCY_PLACEHOLDER = '/images/vacancies/placeholders/general-vacancy-placeholder.svg';

/**
 * Use the uploaded vacancy image first, falling back to role match or placeholder.
 */
export function resolveVacancyCardImage(job = {}) {
  const raw = String(job?.imageUrl || job?.image_url || '').trim();
  if (raw) return raw;

  const title = String(job?.title || '');
  const matched = DEFAULT_POSTER_BY_TITLE.find(([pattern]) => pattern.test(title));
  return matched ? matched[1] : DEFAULT_VACANCY_PLACEHOLDER;
}
