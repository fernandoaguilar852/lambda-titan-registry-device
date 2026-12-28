import { RegisteredVehicleItemDTO } from './dtos/RegisteredVehicleDTO';

export interface IRegisteredVehicleRepository {
  /** Lectura por placa (para marcar el evento de la camara como Registrado/Visitante). */
  getByPlate(clientId: string, plate: string): Promise<RegisteredVehicleItemDTO | null>;
}
