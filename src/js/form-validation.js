// Demo-request validation — pure functions shared by the browser (demo-form.js)
// and the Node server (server/routes/demo.js). Returns translation keys, never text.

export const ROLES = ['owner', 'principal', 'administrator', 'it', 'teacher', 'other'];
export const STUDENT_RANGES = ['under-250', '250-500', '500-1000', 'over-1000'];
export const LIMITS = { name: 100, school: 150, phone: 20, email: 254, message: 2000, interests: 10 };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS = /^\+?[0-9\s().-]+$/;

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');

/**
 * Validate and normalise a demo request.
 * @param {Record<string, unknown>} input  plain object (from FormData or JSON)
 * @returns {{ valid: boolean, errors: Record<string, string>, data: object, spam: boolean }}
 *          errors maps a field name to a translation key under "form.errors".
 */
export function validateDemoRequest(input = {}) {
  const errors = {};
  const data = {
    name: clean(input.name),
    school: clean(input.school),
    role: clean(input.role),
    phone: clean(input.phone),
    email: clean(input.email).toLowerCase(),
    students: clean(input.students),
    interests: (Array.isArray(input.interests) ? input.interests : input.interests ? [input.interests] : [])
      .map(clean)
      .filter(Boolean),
    message: typeof input.message === 'string' ? input.message.trim() : '',
    lang: input.lang === 'ar' ? 'ar' : 'en',
  };

  // Honeypot: real people never fill this hidden field.
  const spam = clean(input.company_website) !== '';

  if (!data.name) errors.name = 'nameRequired';
  else if (data.name.length < 2 || data.name.length > LIMITS.name) errors.name = 'nameLength';

  if (!data.school) errors.school = 'schoolRequired';
  else if (data.school.length < 2 || data.school.length > LIMITS.school) errors.school = 'schoolLength';

  if (!data.role) errors.role = 'roleRequired';
  else if (!ROLES.includes(data.role)) errors.role = 'invalidChoice';

  const digits = data.phone.replace(/\D/g, '');
  if (!data.phone) errors.phone = 'phoneRequired';
  else if (!PHONE_CHARS.test(data.phone) || digits.length < 7 || digits.length > 15 || data.phone.length > LIMITS.phone) {
    errors.phone = 'phoneInvalid';
  }

  if (!data.email) errors.email = 'emailRequired';
  else if (data.email.length > LIMITS.email || !EMAIL.test(data.email)) errors.email = 'emailInvalid';

  if (data.students && !STUDENT_RANGES.includes(data.students)) errors.students = 'invalidChoice';

  if (data.interests.length > LIMITS.interests || data.interests.some((id) => !/^[a-z0-9-]{1,30}$/.test(id))) {
    errors.interests = 'invalidChoice';
  }

  if (data.message.length > LIMITS.message) errors.message = 'messageLength';

  return { valid: Object.keys(errors).length === 0, errors, data, spam };
}

/** Validate a single field (used on blur in the browser). */
export function validateField(name, input) {
  return validateDemoRequest(input).errors[name] ?? null;
}
