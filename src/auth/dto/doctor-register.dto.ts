// Form fields for POST /auth/doctor/register (multipart)
// fullName, email, password, phone (must match OTP), bio, specialization (comma-separated),
// experienceInYears, clinicName, clinicAddress, perSessionRate,
// availability (JSON: [{ dayOfWeek, startTime, endTime }]), profilePic, medicalLicenseDocument

export interface DoctorRegisterBody {
  fullName: string;
  email?: string;
  password: string;
  phone: string;
  bio?: string;
  specialization?: string;       // e.g. "Cardiology, General Medicine"
  experienceInYears?: string;
  clinicName?: string;
  clinicAddress?: string;
  perSessionRate?: string;
  availability?: string;         // JSON array: [{"dayOfWeek":1,"startTime":"09:00","endTime":"17:00"}]
  // profilePic, medicalLicenseDocument = files
}

export interface DoctorAvailabilitySlot {
  dayOfWeek: number;  // 0=Sun .. 6=Sat
  startTime: string;  // "09:00"
  endTime: string;    // "17:00"
}
