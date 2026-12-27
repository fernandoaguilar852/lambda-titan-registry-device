/**
 * VehicleEventParser.ts — Parser TOLERANTE del evento que empuja la camara ANPR
 * (ej. Dahua ITC413) al detectar una placa.
 *
 * OJO — PENDIENTE DE CONFIRMAR: lo documentado publicamente de Dahua usa el
 * evento "TrafficJunction" enviado como multipart/form-data: un bloque de texto
 * tipo `Events[0].Code=TrafficJunction` / `Events[0].TrafficCar.PlateNumber=ABC123`
 * (formato clave=valor, una linea por campo) + una o mas fotos JPEG adjuntas
 * (snapshot del vehiculo y/o recorte de la placa). NO se pudo verificar el
 * formato exacto contra el SDK real del fabricante (eso lo confirma el
 * distribuidor antes de comprar el equipo). Por eso este parser es TOLERANTE:
 * busca "PlateNumber"/"plate" en CUALQUIER parte de texto que llegue (sea un
 * "field" o un "file" de texto), y junta TODAS las partes que parezcan imagen
 * (por Content-Type o por los bytes magicos de JPEG) como fotos, sin asumir
 * nombres de campo exactos. Ajustar las expresiones regulares cuando llegue la
 * documentacion/SDK real del equipo.
 */
import Busboy from 'busboy';

export interface ParsedVehicleEvent {
  plate: string | null;
  vehicleType: string | null;
  plateColor: string | null;
  /** Fotos en el orden que llegaron (se asume [0]=vehiculo, [1]=placa si hay 2). */
  photos: Buffer[];
  /** Todo el texto recibido, para diagnostico si el formato no calza. */
  rawText: string;
}

const PLATE_RE = /plate\s*[_]?\s*number\s*[=:]\s*["']?([A-Z0-9\- ]{4,12})["']?/i;
const VEHICLE_TYPE_RE = /vehicle\s*[_]?\s*type\s*[=:]\s*["']?([A-Za-z0-9_]+)["']?/i;
const PLATE_COLOR_RE = /plate\s*[_]?\s*color\s*[=:]\s*["']?([A-Za-z]+)["']?/i;

function isJpeg(buf: Buffer): boolean {
  return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function extractFromText(text: string, photos: Buffer[]): ParsedVehicleEvent {
  const plateMatch = text.match(PLATE_RE);
  const typeMatch = text.match(VEHICLE_TYPE_RE);
  const colorMatch = text.match(PLATE_COLOR_RE);
  return {
    plate: plateMatch ? plateMatch[1].trim().toUpperCase().replace(/\s+/g, '') : null,
    vehicleType: typeMatch ? typeMatch[1] : null,
    plateColor: colorMatch ? colorMatch[1] : null,
    photos,
    rawText: text,
  };
}

export function parseVehicleEvent(body: Buffer, contentType: string): Promise<ParsedVehicleEvent> {
  return new Promise((resolve, reject) => {
    // Si no es multipart (ej. terminan mandando JSON plano), se busca la placa
    // directo en el body como texto.
    if (!contentType || !contentType.toLowerCase().includes('multipart')) {
      resolve(extractFromText(body.toString('utf8'), []));
      return;
    }

    const textParts: string[] = [];
    const photos: Buffer[] = [];
    let bb: ReturnType<typeof Busboy>;
    try {
      bb = Busboy({ headers: { 'content-type': contentType } });
    } catch (e) {
      reject(e);
      return;
    }

    bb.on('field', (_name: string, val: string) => {
      textParts.push(val);
    });
    bb.on('file', (_name: string, stream: NodeJS.ReadableStream, info: { mimeType?: string }) => {
      const chunks: Buffer[] = [];
      stream.on('data', (c: Buffer) => chunks.push(c));
      stream.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isImage = (info.mimeType ?? '').startsWith('image/') || isJpeg(buf);
        if (isImage) photos.push(buf);
        else textParts.push(buf.toString('utf8'));
      });
    });
    bb.on('error', reject);
    bb.on('close', () => resolve(extractFromText(textParts.join('\n'), photos)));
    bb.end(body);
  });
}
