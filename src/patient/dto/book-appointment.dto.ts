export class BookAppointmentDto {
  doctorId: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:mm
  endTime: string;    // HH:mm
  description?: string; // reason
}
