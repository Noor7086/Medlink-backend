export const ROLES = ['PATIENT', 'DOCTOR', 'DRIVER', 'ADMIN'] as const;
export type RegisterRole = (typeof ROLES)[number];

export class RegisterDto {
  role: RegisterRole;
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
}
