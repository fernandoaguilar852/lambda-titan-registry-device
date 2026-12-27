/**
 * S3Uploader.ts — Sube fotos (vehiculo, recorte de placa) a S3.
 * Multitenant: la key queda bajo una carpeta por empresa, nunca mezclada entre
 * clientes: titan/clientes/{clientId}/{nombreArchivo}.jpg
 */
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import config from '../config';

const s3 = new S3Client({ region: config.region });

// ~7MB de imagen cruda (suficiente para una foto de camara/celular comprimida;
// el body completo ya tiene un limite practico similar en local.ts/API Gateway).
const MAX_PHOTO_BYTES = 7 * 1024 * 1024;

export class PhotoValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'PhotoValidationError'; }
}

function assertSize(buffer: Buffer): void {
  if (buffer.length === 0) throw new PhotoValidationError('La foto esta vacia');
  if (buffer.length > MAX_PHOTO_BYTES) {
    throw new PhotoValidationError(`La foto supera el tamaño maximo permitido (${MAX_PHOTO_BYTES / 1024 / 1024}MB)`);
  }
}

/** Decodifica un data-URI o base64 plano de imagen; valida tamaño. */
function decodeBase64Photo(raw: string): Buffer {
  const base64 = raw.replace(/^data:image\/\w+;base64,/, '').trim();
  if (!base64) throw new PhotoValidationError('La foto esta vacia');
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch {
    throw new PhotoValidationError('La foto no es un base64 valido');
  }
  assertSize(buffer);
  return buffer;
}

/** Sube un Buffer de imagen YA DECODIFICADO (ej. el que entrega el parser
 * multipart de la camara) bajo titan/clientes/{clientId}/{fileName} y devuelve
 * la URL del objeto. SIEMPRE bajo la carpeta del client_id (multitenant). */
export async function uploadPhotoBuffer(clientId: string, fileName: string, buffer: Buffer): Promise<string> {
  assertSize(buffer);
  const key = `titan/clientes/${clientId}/${fileName}`;
  await s3.send(
    new PutObjectCommand({
      Bucket: config.s3BucketMedia,
      Key: key,
      Body: buffer,
      ContentType: 'image/jpeg',
    }),
  );
  return `https://${config.s3BucketMedia}.s3.${config.region}.amazonaws.com/${key}`;
}

/** Sube una foto en base64/data-URI bajo titan/clientes/{clientId}/{recordId}.jpg */
export async function uploadBase64Photo(clientId: string, recordId: string, rawPhoto: string): Promise<string> {
  const buffer = decodeBase64Photo(rawPhoto);
  return uploadPhotoBuffer(clientId, `${recordId}.jpg`, buffer);
}
