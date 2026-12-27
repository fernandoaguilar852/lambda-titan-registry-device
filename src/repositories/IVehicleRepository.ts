import { VehicleRecordItemDTO } from './dtos/VehicleDTO';

export interface IVehicleRepository {
  create(item: VehicleRecordItemDTO): Promise<void>;
  /** Último registro de esa placa (para decidir si toca entrada o salida). */
  getLastByPlate(clientId: string, plate: string): Promise<VehicleRecordItemDTO | null>;
  /** Todos los registros de esa placa (para el chequeo de duplicados por
   * reintento de la camara). */
  listByPlate(clientId: string, plate: string): Promise<VehicleRecordItemDTO[]>;
  /** Listado de la empresa (mas recientes primero), para la vista del front. */
  listByClient(clientId: string): Promise<VehicleRecordItemDTO[]>;
  /** Busca un registro por su id (para editar/eliminar desde el CRUD manual). */
  findById(clientId: string, recordId: string): Promise<VehicleRecordItemDTO | null>;
  /** Sobrescribe un registro existente (edicion). */
  put(item: VehicleRecordItemDTO): Promise<void>;
  deleteByKey(pk: string, sk: string): Promise<void>;
}
