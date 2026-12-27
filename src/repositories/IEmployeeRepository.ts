import { EmployeeItemDTO } from './dtos/AttendanceDTO';

export interface IEmployeeRepository {
  /** Empleados activos de la empresa (para identificar por PIN, igual que
   * identifyByPin en lambda-titan-attendance). */
  listByClient(clientId: string): Promise<EmployeeItemDTO[]>;
}
