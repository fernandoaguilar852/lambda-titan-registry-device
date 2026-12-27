import { AttendanceItemDTO } from './dtos/AttendanceDTO';

export interface IAttendanceRepository {
  create(item: AttendanceItemDTO): Promise<void>;
  /** Último registro del empleado (para decidir si toca entrada o salida). */
  getLast(clientId: string, employeeId: string): Promise<AttendanceItemDTO | null>;
  /** Todos los registros del empleado (para el chequeo de duplicados por
   * reintento del equipo). */
  listByEmployee(clientId: string, employeeId: string): Promise<AttendanceItemDTO[]>;
}
