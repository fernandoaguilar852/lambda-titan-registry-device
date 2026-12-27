/**
 * VehicleRepository.ts — DynamoDB de Titan-VehicleRecords.
 *   PK = CLIENT#{cid}#VEHICLE#{placa}, SK = RECORD#{ts}#{id}
 *   GSI1 por fecha (CLIENT#{cid}#DATE#{date}), igual patron que Attendance.
 */
import { PutCommand, QueryCommand, ScanCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys } from '../core/utils/Keys';
import { QUERIES } from '../core/utils/Constans';
import { VehicleRecordItemDTO } from './dtos/VehicleDTO';
import { IVehicleRepository } from './IVehicleRepository';

export class VehicleRepository implements IVehicleRepository {
  private readonly table = config.tables.vehicleRecords;

  async create(item: VehicleRecordItemDTO): Promise<void> {
    await dynamo.send(
      new PutCommand({ TableName: this.table, Item: item, ConditionExpression: QUERIES.VEHICLE_CREATE_CONDITION }),
    );
  }

  async getLastByPlate(clientId: string, plate: string): Promise<VehicleRecordItemDTO | null> {
    const res = await dynamo.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: QUERIES.VEHICLE_BY_PLATE_KEY,
        ExpressionAttributeValues: {
          ':pk': Keys.vehiclePK(clientId, plate),
          ':sk': Keys.vehicleRecordPrefix(),
        },
        ScanIndexForward: false,
        Limit: 1,
      }),
    );
    const items = (res.Items as VehicleRecordItemDTO[]) ?? [];
    return items[0] ?? null;
  }

  async listByPlate(clientId: string, plate: string): Promise<VehicleRecordItemDTO[]> {
    const res = await dynamo.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: QUERIES.VEHICLE_BY_PLATE_KEY,
        ExpressionAttributeValues: {
          ':pk': Keys.vehiclePK(clientId, plate),
          ':sk': Keys.vehicleRecordPrefix(),
        },
      }),
    );
    return (res.Items as VehicleRecordItemDTO[]) ?? [];
  }

  async listByClient(clientId: string): Promise<VehicleRecordItemDTO[]> {
    const items: VehicleRecordItemDTO[] = [];
    let lastKey: Record<string, unknown> | undefined;
    do {
      const res = await dynamo.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression: QUERIES.VEHICLE_LIST_BY_CLIENT_FILTER,
          ExpressionAttributeValues: {
            ':pfx': Keys.vehiclePrefix(clientId),
            ':sk': Keys.vehicleRecordPrefix(),
          },
          ExclusiveStartKey: lastKey,
        }),
      );
      items.push(...((res.Items as VehicleRecordItemDTO[]) ?? []));
      lastKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (lastKey);
    return items;
  }

  async findById(clientId: string, recordId: string): Promise<VehicleRecordItemDTO | null> {
    const all = await this.listByClient(clientId);
    return all.find((r) => r.id === recordId) ?? null;
  }

  async put(item: VehicleRecordItemDTO): Promise<void> {
    await dynamo.send(new PutCommand({ TableName: this.table, Item: item }));
  }

  async deleteByKey(pk: string, sk: string): Promise<void> {
    await dynamo.send(new DeleteCommand({ TableName: this.table, Key: { PK: pk, SK: sk } }));
  }
}
