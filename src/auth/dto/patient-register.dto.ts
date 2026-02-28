// Form fields for POST /auth/register/patient (multipart/form-data)
// fullName, email?, phone?, password, gender?, dob?, weight?, bloodGroup?,
// emergencyFullName, emergencyContactNumber, profilePic? (file)

export interface PatientRegisterBody {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
  gender?: string;
  dob?: string;       // ISO date e.g. 1990-01-15
  weight?: string;     // kg, will parse to number
  bloodGroup?: string;
  emergencyFullName: string;
  emergencyContactNumber: string;
}
