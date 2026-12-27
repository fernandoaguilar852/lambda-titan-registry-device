/**
 * BiometricDeviceRepository.ts — DynamoDB de Titan-BiometricDevices.
 *   PK = SN (numero de serie), SK = METADATA.
 *   GSI1 (filtrado via Scan, igual que el resto de repos de esta lambda):
 *   GSI1PK = CLIENT#{clientId} — listar los dispositivos de una empresa.
 */
import { GetCommand, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys, METADATA } from '../core/utils/Keys';
import { QUERIES } from '../core/utils/Constans';
import { BiometricDeviceItemDTO } from './dtos/BiometricDeviceDTO';
import { IBiometricDeviceRepository } from './IBiometricDeviceRepository';

export class BiometricDeviceRepository implements IBiometricDeviceRepository {
  private readonly table = config.tables.biometricDevices;

  async getBySn(sn: string): Promise<BiometricDeviceItemDTO | null> {
    const res = await dynamo.send(
      new GetCommand({ TableName: this.table, Key: { PK: Keys.devicePK(sn), SK: METADATA } }),
    );
    const item = res.Item as BiometricDeviceItemDTO | undefined;
    if (!item || item.deleted_at) return null;
    return item;
  }

  async listByClient(clientId: string): Promise<BiometricDeviceItemDTO[]> {
    const items: BiometricDeviceItemDTO[] = [];
    let lastKey: Record<string, unknown> | undefined;
    do {
      const res = await dynamo.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression: QUERIES.DEVICE_LIST_BY_CLIENT_FILTER,
          ExpressionAttributeValues: { ':gsi1pk': Keys.deviceGSI1PK(clientId) },
          ExclusiveStartKey: lastKey,
        }),
      );
      items.push(...((res.Items as BiometricDeviceItemDTO[]) ?? []).filter((i) => !i.deleted_at));
      lastKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (lastKey);
    return items;
  }

  async create(item: BiometricDeviceItemDTO): Promise<void> {
    await dynamo.send(
      new PutCommand({ TableName: this.table, Item: item, ConditionExpression: QUERIES.DEVICE_CREATE_CONDITION }),
    );
  }

  async put(item: BiometricDeviceItemDTO): Promise<void> {
    await dynamo.send(new PutCommand({ TableName: this.table, Item: item }));
  }

  async softDelete(sn: string, deletedAt: string): Promise<void> {
    const current = await this.getBySn(sn);
    if (!current) return;
    await this.put({ ...current, is_active: false, deleted_at: deletedAt, updated_at: deletedAt });
  }

  async touch(sn: string, seenAt: string, recordAt?: string): Promise<void> {
    const current = await this.getBySn(sn);
    if (!current) return;
    await this.put({
      ...current,
      last_seen_at: seenAt,
      last_record_at: recordAt ?? current.last_record_at,
      updated_at: seenAt,
    });
  }
}
