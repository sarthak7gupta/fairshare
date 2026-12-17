export const PASSWORD_REQUIREMENTS_HINT =
  "At least 8 characters with an uppercase letter, a number, and a special character";

export function validatePassword(password: string): string | null {
  if (password.length < 8) return PASSWORD_REQUIREMENTS_HINT;
  if (!/[A-Z]/.test(password)) return PASSWORD_REQUIREMENTS_HINT;
  if (!/[0-9]/.test(password)) return PASSWORD_REQUIREMENTS_HINT;
  if (!/[^A-Za-z0-9]/.test(password)) return PASSWORD_REQUIREMENTS_HINT;
  return null;
}
