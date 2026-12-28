/**
 * RegisteredVehicleRepository.ts — Lectura (solo getByPlate) de
 * Titan-RegisteredVehicles, para saber si la placa detectada por la camara ANPR
 * esta en el catalogo de pertenencia (empleado o Unidad dueños). Esta lambda
 * NO administra ese catalogo (eso vive en lambda-titan-unidades-vehiculos).
 */
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys, METADATA } from '../core/utils/Keys';
import { RegisteredVehicleItemDTO } from './dtos/RegisteredVehicleDTO';
import { IRegisteredVehicleRepository } from './IRegisteredVehicleRepository';

export class RegisteredVehicleRepository implements IRegisteredVehicleRepository {
  private readonly table = config.tables.registeredVehicles;

  async getByPlate(clientId: string, plate: string): Promise<RegisteredVehicleItemDTO | null> {
    const res = await dynamo.send(
      new GetCommand({ TableName: this.table, Key: { PK: Keys.regVehiclePK(clientId, plate), SK: METADATA } }),
    );
    const item = res.Item as RegisteredVehicleItemDTO | undefined;
    if (!item || item.deleted_at || !item.is_active) return null;
    return item;
  }
}
