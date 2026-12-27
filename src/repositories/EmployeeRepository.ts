/**
 * EmployeeRepository.ts — Lectura (solo listByClient) de Titan-Employees, para
 * identificar al empleado por su PIN cuando llega una marcación del ZKTeco
 * (igual que identifyByPin en lambda-titan-attendance: bcrypt contra pin_hash).
 */
import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys, METADATA } from '../core/utils/Keys';
import { QUERIES } from '../core/utils/Constans';
import { EmployeeItemDTO } from './dtos/AttendanceDTO';
import { IEmployeeRepository } from './IEmployeeRepository';

export class EmployeeRepository implements IEmployeeRepository {
  private readonly table = config.tables.employees;

  async listByClient(clientId: string): Promise<EmployeeItemDTO[]> {
    const items: EmployeeItemDTO[] = [];
    let lastKey: Record<string, unknown> | undefined;
    do {
      const res = await dynamo.send(
        new ScanCommand({
          TableName: this.table,
          FilterExpression: QUERIES.EMPLOYEE_LIST_BY_CLIENT_FILTER,
          ExpressionAttributeValues: { ':pfx': Keys.employeePrefix(clientId), ':sk': METADATA },
          ExclusiveStartKey: lastKey,
        }),
      );
      items.push(...((res.Items as EmployeeItemDTO[]) ?? []));
      lastKey = res.LastEvaluatedKey as Record<string, unknown> | undefined;
    } while (lastKey);
    return items;
  }
}
