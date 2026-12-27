/**
 * BlacklistCheckRepository.ts — Verifica la lista negra por documento (GSI1 de
 * Titan-Blacklist), solo entradas ACTIVAS. Ante ausencia devuelve false.
 */
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import dynamo from '../core/utils/DynamoClient';
import config from '../core/config';
import { IBlacklistCheckRepository } from './IBlacklistCheckRepository';

export class BlacklistCheckRepository implements IBlacklistCheckRepository {
  private readonly table = config.tables.blacklist;

  async isBlacklistedByDocument(clientId: string, documentNumber: string): Promise<boolean> {
    if (!clientId || !documentNumber) return false;
    const res = await dynamo.send(
      new QueryCommand({
        TableName: this.table,
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        FilterExpression: '#status = :s',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':pk': `CLIENT#${clientId}#DOC#${documentNumber}`,
          ':s': 'active',
        },
      }),
    );
    return (res.Items?.length ?? 0) > 0;
  }
}
