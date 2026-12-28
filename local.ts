/**
 * local.ts — Runner LOCAL de la Lambda de Registro Biometrico (sin Docker, sin AWS).
 * Uso:  npm run local   ->  http://localhost:3000   (usar PORT=3015 si el 3000 esta ocupado)
 */
import express, { Request, Response } from 'express';
import cors from 'cors';
import type { APIGatewayProxyEvent } from 'aws-lambda';

process.env.DYNAMODB_ENDPOINT = process.env.DYNAMODB_ENDPOINT ?? 'http://localhost:8000';
process.env.AWS_REGION = process.env.AWS_REGION ?? 'us-east-1';
process.env.AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID ?? 'local';
process.env.AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY ?? 'local';
process.env.DYNAMODB_TABLE_ATTENDANCE = process.env.DYNAMODB_TABLE_ATTENDANCE ?? 'Titan-AttendanceRecords-dev';
process.env.DYNAMODB_TABLE_EMPLOYEES = process.env.DYNAMODB_TABLE_EMPLOYEES ?? 'Titan-Employees-dev';
process.env.DYNAMODB_TABLE_CLIENTS = process.env.DYNAMODB_TABLE_CLIENTS ?? 'Titan-Clients-dev';
process.env.DYNAMODB_TABLE_BLACKLIST = process.env.DYNAMODB_TABLE_BLACKLIST ?? 'Titan-Blacklist-dev';
process.env.DYNAMODB_TABLE_BIOMETRIC_DEVICES = process.env.DYNAMODB_TABLE_BIOMETRIC_DEVICES ?? 'Titan-BiometricDevices-dev';
process.env.DYNAMODB_TABLE_VEHICLE_RECORDS = process.env.DYNAMODB_TABLE_VEHICLE_RECORDS ?? 'Titan-VehicleRecords-dev';
process.env.DYNAMODB_TABLE_REGISTERED_VEHICLES = process.env.DYNAMODB_TABLE_REGISTERED_VEHICLES ?? 'Titan-RegisteredVehicles-dev';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'titanllavesecret2026**tokenauth';
process.env.S3_BUCKET_MEDIA = process.env.S3_BUCKET_MEDIA ?? 'titan-dev-hidrasoft';

import { lambdaHandler } from './src/app';

const PORT = Number(process.env.PORT ?? 3000);
const app = express();
app.use(cors());

// El ZKTeco manda texto plano tab-separado, NO JSON: hay que capturarlo ANTES
// del parser JSON generico (si no, el body llega vacio).
app.use('/iclock', express.text({ type: () => true, limit: '2mb' }));
// La camara ANPR manda multipart binario (texto + foto(s)): se captura como
// Buffer crudo, igual que llegaria por API Gateway con isBase64Encoded.
app.use('/v1/titan/biometrico/vehiculos/evento', express.raw({ type: () => true, limit: '10mb' }));
app.use(express.json({ limit: '2mb' }));

function toEvent(req: Request): APIGatewayProxyEvent {
  const hasBody = req.method !== 'GET' && req.method !== 'DELETE';
  const isAdms = req.path.startsWith('/iclock');
  const isVehicleEvent = req.path === '/v1/titan/biometrico/vehiculos/evento';

  let body: string | null = null;
  let isBase64Encoded = false;
  if (isVehicleEvent && Buffer.isBuffer(req.body)) {
    body = req.body.toString('base64');
    isBase64Encoded = true;
  } else if (isAdms) {
    body = typeof req.body === 'string' ? req.body : '';
  } else if (hasBody) {
    body = JSON.stringify(req.body ?? {});
  }

  return {
    httpMethod: req.method,
    path: req.path,
    headers: req.headers as Record<string, string>,
    pathParameters: null,
    queryStringParameters: Object.keys(req.query).length ? (req.query as Record<string, string>) : null,
    body,
    isBase64Encoded,
    requestContext: {} as APIGatewayProxyEvent['requestContext'],
  } as unknown as APIGatewayProxyEvent;
}

app.all('/v1/titan/biometrico/devices', handle);
app.all('/v1/titan/biometrico/devices/:sn', handle);
app.all('/v1/titan/biometrico/vehiculos', handle);
app.all('/v1/titan/biometrico/vehiculos/evento', handle);
app.all('/v1/titan/biometrico/vehiculos/:id', handle);
// Protocolo ADMS/iClock del equipo ZKTeco — sin JWT.
app.all('/iclock/cdata', handle);
app.all('/iclock/getrequest', handle);
app.all('/iclock/devicecmd', handle);

async function handle(req: Request, res: Response): Promise<void> {
  try {
    const result = await lambdaHandler(toEvent(req), {} as never);
    res.status(result.statusCode);
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, String(v));
    }
    res.send(result.body ?? '');
  } catch (e) {
    console.error('local runner error:', e);
    res.status(500).json({ error: 'Internal Server Error (local runner)' });
  }
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`\n  Lambda REGISTRO-BIOMETRICO (local) -> http://localhost:${PORT}`);
  console.log(`  DynamoDB: ${process.env.DYNAMODB_ENDPOINT}\n`);
});
