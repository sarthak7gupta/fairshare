/** Lightweight UPI VPA format check (not bank verification). */
export function validateVpa(vpa: string): string | null {
  const v = vpa.trim().toLowerCase();
  if (!v) return null;
  if (!/^[a-z0-9._-]{2,256}@[a-z0-9._-]{2,64}$/.test(v)) {
    return "UPI ID should look like name@bank (letters, numbers, dot, hyphen)";
  }
  return null;
}
