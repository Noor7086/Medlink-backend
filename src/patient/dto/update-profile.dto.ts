// Form fields for PATCH /patient/profile (multipart: profilePic optional)
export interface UpdatePatientProfileBody {
  fullName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;   // YYYY-MM-DD
  gender?: string;
  bloodGroup?: string;
  address?: string;
}
