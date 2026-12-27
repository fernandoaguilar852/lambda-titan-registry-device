/**
 * AttendanceRepository.ts — Escritura (solo lo necesario) de Titan-AttendanceRecords
 * para las marcaciones de PERSONAL que llegan del equipo ZKTeco. Misma tabla y
 * llaves que lambda-titan-attendance (PK=CLIENT#{cid}#EMPLOYEE#{eid},
 * SK=ATTENDANCE#{ts}#{id}).
 */
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { Keys } from '../core/utils/Keys';
import { QUERIES } from '../core/utils/Constans';
import { AttendanceItemDTO } from './dtos/AttendanceDTO';
import { IAttendanceRepository } from './IAttendanceRepository';

export class AttendanceRepository implements IAttendanceRepository {
  private readonly table = config.tables.attendance;

  async create(item: AttendanceItemDTO): Promise<void> {
    await dynamo.send(
      new PutCommand({ TableName: this.table, Item: item, ConditionExpression: QUERIES.ATTENDANCE_CREATE_CONDITION }),
    );
  }

  async getLast(clientId: string, employeeId: string): Promise<AttendanceItemDTO | null> {
    const res = await dynamo.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: QUERIES.ATTENDANCE_BY_EMPLOYEE_KEY,
        ExpressionAttributeValues: {
          ':pk': Keys.attendancePK(clientId, employeeId),
          ':sk': Keys.attendancePrefix(),
        },
        ScanIndexForward: false,
        Limit: 1,
      }),
    );
    const items = (res.Items as AttendanceItemDTO[]) ?? [];
    return items[0] ?? null;
  }

  async listByEmployee(clientId: string, employeeId: string): Promise<AttendanceItemDTO[]> {
    const res = await dynamo.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: QUERIES.ATTENDANCE_BY_EMPLOYEE_KEY,
        ExpressionAttributeValues: {
          ':pk': Keys.attendancePK(clientId, employeeId),
          ':sk': Keys.attendancePrefix(),
        },
      }),
    );
    return (res.Items as AttendanceItemDTO[]) ?? [];
  }
}
