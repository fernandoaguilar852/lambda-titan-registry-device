/**
 * AttendanceDTO.ts — DTOs de Asistencia (Titan-AttendanceRecords, solo ESCRITURA
 * de entrada/salida de personal desde el dispositivo ZKTeco) y de lectura de
 * Empleado/Cliente (mismas tablas que usa lambda-titan-attendance).
 */

export interface AttendanceItemDTO {
  PK: string; // CLIENT#{cid}#EMPLOYEE#{eid}
  SK: string; // ATTENDANCE#{ts}#{id}
  GSI1PK: string;
  GSI1SK: string;
  id: string;
  client_id: string;
  employee_id: string;
  record_type: string; // entrada | salida
  timestamp: string;
  auth_method: string; // 'device' (ZKTeco u otro equipo biometrico)
  notes?: string | null;
  device_sn?: string | null; // SN del equipo que genero el registro
  created_at: string;
}

export interface EmployeeItemDTO {
  PK: string;
  SK: string;
  id: string;
  client_id: string;
  document_number: string;
  employee_type: string; // planta | externo
  full_name: string;
  pin_hash: string;
  has_attendance_access: boolean;
  is_active: boolean;
  deleted_at?: string;
}

export interface ClientItemDTO {
  id: string;
  useInputOutputs: boolean;
  deleted_at?: string;
}
