// Generate a verification hash for exam authenticity
export async function generateExamHash(examId: string, examNumber: string, patientCpf: string, examDate: string): Promise<string> {
  const payload = `SW-EXAM:${examId}:${examNumber}:${patientCpf}:${examDate}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(payload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  // Return first 16 chars uppercase formatted as XXXX-XXXX-XXXX-XXXX
  const short = hashHex.substring(0, 16).toUpperCase();
  return `${short.slice(0,4)}-${short.slice(4,8)}-${short.slice(8,12)}-${short.slice(12,16)}`;
}

export function formatVerificationCode(hash: string): string {
  return `SW-${hash}`;
}
