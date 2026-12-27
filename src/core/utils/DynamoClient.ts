/**
 * DynamoClient.ts — Cliente único de DynamoDB (se crea una vez por contenedor).
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import config from '../config';

function buildBaseClient(): DynamoDBClient {
  if (config.isLocal()) {
    return new DynamoDBClient({
      region: config.region,
      endpoint: config.dynamoEndpoint,
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    });
  }
  return new DynamoDBClient({ region: config.region });
}

const documentClient = DynamoDBDocumentClient.from(buildBaseClient(), {
  marshallOptions: { removeUndefinedValues: true, convertClassInstanceToMap: true },
});

export default documentClient;
