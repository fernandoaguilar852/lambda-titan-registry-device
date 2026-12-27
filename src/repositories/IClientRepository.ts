import { ClientItemDTO } from './dtos/AttendanceDTO';

export interface IClientRepository {
  getById(clientId: string): Promise<ClientItemDTO | null>;
}
