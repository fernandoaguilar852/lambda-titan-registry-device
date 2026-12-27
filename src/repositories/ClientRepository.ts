/**
 * ClientRepository.ts — Lectura de Titan-Clients solo para validar que el
 * Módulo 1 (Asistencia) está activo en la empresa (useInputOutputs).
 */
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys, METADATA } from '../core/utils/Keys';
import { ClientItemDTO } from './dtos/AttendanceDTO';
import { IClientRepository } from './IClientRepository';

export class ClientRepository implements IClientRepository {
  private readonly table = config.tables.clients;

  async getById(clientId: string): Promise<ClientItemDTO | null> {
    const res = await dynamo.send(
      new GetCommand({ TableName: this.table, Key: { PK: Keys.clientPK(clientId), SK: METADATA } }),
    );
    const item = res.Item as ClientItemDTO | undefined;
    if (!item || item.deleted_at) return null;
    return item;
  }
}
