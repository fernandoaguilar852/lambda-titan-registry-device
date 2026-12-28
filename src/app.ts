import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { ALLOWED_HEADERS_VALUES, DEVICE_PERMS, VEHICLE_PERMS } from './core/utils/Constans';
import { SwaggerResponseBuilder } from './core/common/SwaggerResponseBuilder';
import { verifyToken, extractBearer, AccessClaims } from './core/security/Jwt';
import { BiometricRegistryController } from './controller/BiometricRegistryController';
import { BiometricRegistryBL, ForbiddenError } from './domain/BiometricRegistryBL';
import { BiometricDeviceRepository } from './repositories/BiometricDeviceRepository';
import { EmployeeRepository } from './repositories/EmployeeRepository';
import { AttendanceRepository } from './repositories/AttendanceRepository';
import { ClientRepository } from './repositories/ClientRepository';
import { VehicleRepository } from './repositories/VehicleRepository';
import { BlacklistCheckRepository } from './repositories/BlacklistCheckRepository';
import { RegisteredVehicleRepository } from './repositories/RegisteredVehicleRepository';
import { CreateDeviceRequestDTO, UpdateDeviceRequestDTO } from './repositories/dtos/BiometricDeviceDTO';
import { CreateVehicleManualRequestDTO, UpdateVehicleRequestDTO } from './repositories/dtos/VehicleDTO';

/**
 * Lambda Handler del Registro Biometrico (dispositivos ZKTeco + camaras ANPR).
 *
 * Dos canales de ingesta SIN JWT (el equipo se identifica con su SN/device_id,
 * pre-registrado en Titan-BiometricDevices):
 *   - /iclock/*                         -> ZKTeco (protocolo ADMS/iClock fijo
 *                                          por firmware; respuestas en TEXTO PLANO)
 *   - POST /v1/titan/biometrico/vehiculos/evento?sn=... -> camara ANPR (push propio
 *                                          del fabricante, configurable; respuesta JSON simple)
 *
 * El resto (CRUD de dispositivos, listar vehiculos) exige JWT igual que las
 * demas lambdas.
 */
export const lambdaHandler = async (
  event: APIGatewayProxyEvent,
  _context: Context,
): Promise<APIGatewayProxyResult> => {
  const cors = corsHeaders();
  try {
    const path = event.path;
    const method = event.httpMethod;
    const h = (event.headers ?? {}) as Record<string, string | undefined>;

    if (method === 'OPTIONS') {
      return build(200, cors, { ok: true });
    }

    const bl = new BiometricRegistryBL(
      new BiometricDeviceRepository(),
      new EmployeeRepository(),
      new AttendanceRepository(),
      new ClientRepository(),
      new VehicleRepository(),
      new BlacklistCheckRepository(),
      new RegisteredVehicleRepository(),
    );

    // --- Endpoint 1: ZKTeco (protocolo ADMS/iClock) — SIN JWT ---
    if (path.startsWith('/iclock/')) {
      return await handleAdms(event, bl);
    }

    // --- Endpoint 2: camara ANPR de vehiculos — SIN JWT ---
    const vehicleEvent = /^\/v1\/titan\/biometrico\/vehiculos\/evento$/;
    if (method === 'POST' && vehicleEvent.test(path)) {
      return await handleVehicleEvent(event, bl);
    }

    const messageUuid = h['message-uuid'] || h['Message-Uuid'] || randomUUID();
    const requestAppId = h['request-app-id'] || h['Request-App-Id'] || 'unknown';

    // --- Resto de rutas: token OBLIGATORIO ---
    let claims: AccessClaims | null = null;
    const token = extractBearer(h);
    if (token) {
      try {
        const c = verifyToken(token);
        if (c.type !== 'access') throw new Error('type');
        claims = c;
      } catch {
        return build(401, cors, SwaggerResponseBuilder.buildErrorResponse(
          401,
          [SwaggerResponseBuilder.buildErrorItem('BIO401', 'Token de acceso invalido')],
          messageUuid,
          requestAppId,
        ));
      }
    }
    const acting =
      claims && claims.rolId === 'superadmin'
        ? (h['x-client-id'] || h['X-Client-Id'] || claims.clienteId || '')
        : (claims?.clienteId || '');
    const needAuth = (): APIGatewayProxyResult | null =>
      (claims && acting) ? null : build(401, cors, SwaggerResponseBuilder.buildErrorResponse(
        401,
        [SwaggerResponseBuilder.buildErrorItem('BIO401', 'Token de acceso ausente o invalido')],
        messageUuid,
        requestAppId,
      ));

    // Permiso puntual (RBAC): el super-admin pasa siempre; los demas necesitan
    // el permiso exacto en su token (igual patron que la lambda de blacklist).
    const isSuper = claims?.rolId === 'superadmin';
    const permissions = Array.isArray(claims?.permissions) ? claims!.permissions : [];
    const denyPerm = (perm: string): APIGatewayProxyResult | null =>
      isSuper || permissions.includes(perm)
        ? null
        : build(403, cors, SwaggerResponseBuilder.buildErrorResponse(
            403,
            [SwaggerResponseBuilder.buildErrorItem('BIO403', 'No tienes permiso para esta accion')],
            messageUuid,
            requestAppId,
          ));

    const controller = new BiometricRegistryController(bl);
    const body = <T>() => JSON.parse(event.body || '{}') as T;

    const devices = /^\/v1\/titan\/biometrico\/devices$/;
    const deviceItem = /^\/v1\/titan\/biometrico\/devices\/([^/]+)$/;
    const vehicles = /^\/v1\/titan\/biometrico\/vehiculos$/;
    const vehicleItem = /^\/v1\/titan\/biometrico\/vehiculos\/([^/]+)$/;
    let m: RegExpMatchArray | null;

    if (method === 'POST' && devices.test(path)) {
      const denied = needAuth() ?? denyPerm(DEVICE_PERMS.CREAR); if (denied) return denied;
      return await controller.createDevice(acting, body<CreateDeviceRequestDTO>(), messageUuid, requestAppId);
    }
    if (method === 'GET' && devices.test(path)) {
      const denied = needAuth() ?? denyPerm(DEVICE_PERMS.VER); if (denied) return denied;
      return await controller.listDevices(acting, messageUuid, requestAppId);
    }
    if (method === 'GET' && (m = path.match(deviceItem))) {
      const denied = needAuth() ?? denyPerm(DEVICE_PERMS.VER); if (denied) return denied;
      return await controller.getDevice(acting, m[1], messageUuid, requestAppId);
    }
    if (method === 'PUT' && (m = path.match(deviceItem))) {
      const denied = needAuth() ?? denyPerm(DEVICE_PERMS.EDITAR); if (denied) return denied;
      return await controller.updateDevice(acting, m[1], body<UpdateDeviceRequestDTO>(), messageUuid, requestAppId);
    }
    if (method === 'DELETE' && (m = path.match(deviceItem))) {
      const denied = needAuth() ?? denyPerm(DEVICE_PERMS.ELIMINAR); if (denied) return denied;
      return await controller.deleteDevice(acting, m[1], messageUuid, requestAppId);
    }

    // --- Vehiculos: listado + CRUD manual (empresas sin camara ANPR) ---
    if (method === 'GET' && vehicles.test(path)) {
      const denied = needAuth() ?? denyPerm(VEHICLE_PERMS.VER); if (denied) return denied;
      return await controller.listVehicles(acting, messageUuid, requestAppId);
    }
    if (method === 'POST' && vehicles.test(path)) {
      const denied = needAuth() ?? denyPerm(VEHICLE_PERMS.CREAR); if (denied) return denied;
      return await controller.createVehicleManual(acting, body<CreateVehicleManualRequestDTO>(), claims!.usuarioId, messageUuid, requestAppId);
    }
    if (method === 'PUT' && (m = path.match(vehicleItem))) {
      const denied = needAuth() ?? denyPerm(VEHICLE_PERMS.EDITAR); if (denied) return denied;
      return await controller.updateVehicle(acting, m[1], body<UpdateVehicleRequestDTO>(), messageUuid, requestAppId);
    }
    if (method === 'DELETE' && (m = path.match(vehicleItem))) {
      const denied = needAuth() ?? denyPerm(VEHICLE_PERMS.ELIMINAR); if (denied) return denied;
      return await controller.deleteVehicle(acting, m[1], messageUuid, requestAppId);
    }

    const known = /^\/v1\/titan\/biometrico\/(devices|devices\/[^/]+|vehiculos|vehiculos\/[^/]+)$/;
    if (known.test(path)) {
      return build(405, cors, SwaggerResponseBuilder.buildErrorResponse(
        405,
        [SwaggerResponseBuilder.buildErrorItem('BIO405', 'Metodo HTTP no permitido para este endpoint')],
        messageUuid,
        requestAppId,
      ));
    }
    return build(404, cors, { error: 'Endpoint not found', path, method });
  } catch (e) {
    console.error('Error en lambdaHandler (registro-biometrico):', e);
    return build(500, cors, { error: 'Internal Server Error' });
  }
};

/**
 * handleAdms — Protocolo ADMS/iClock del equipo ZKTeco. Responde SIEMPRE 200
 * (incluso ante error interno) para que el equipo no entre en un bucle de
 * reintentos infinito; los errores reales quedan en los logs de CloudWatch.
 *   GET  /iclock/cdata?SN=xxx&options=all   -> handshake inicial
 *   POST /iclock/cdata?SN=xxx&table=ATTLOG  -> marcaciones (una por linea)
 *   GET  /iclock/getrequest?SN=xxx          -> comandos pendientes (ninguno, por ahora)
 *   POST /iclock/devicecmd                  -> el equipo confirma un comando
 */
async function handleAdms(event: APIGatewayProxyEvent, bl: BiometricRegistryBL): Promise<APIGatewayProxyResult> {
  const path = event.path;
  const method = event.httpMethod;
  const q = event.queryStringParameters ?? {};
  const sn = (q.SN || q.sn || '').trim();
  const textHeaders = { ...corsHeaders(), 'Content-Type': 'text/plain; charset=UTF-8' };
  const text = (statusCode: number, body: string): APIGatewayProxyResult => ({ statusCode, headers: textHeaders, body });

  try {
    if (!sn) return text(200, 'ERROR: SN requerido');

    if (method === 'GET' && /\/iclock\/cdata\/?$/.test(path)) {
      await bl.touchDevice(sn);
      const body = [
        `GET OPTION FROM: ${sn}`,
        'Stamp=0',
        'OpStamp=0',
        'ErrorDelay=60',
        'Delay=30',
        'TransTimes=00:00;23:59',
        'TransInterval=1',
        'Realtime=1',
        'Encrypt=0',
      ].join('\n');
      return text(200, body);
    }

    if (method === 'POST' && /\/iclock\/cdata\/?$/.test(path)) {
      const table = String(q.table || q.Table || '').toUpperCase();
      if (table !== 'ATTLOG') return text(200, 'OK'); // OPERLOG/USERINFO: se reconoce, no se procesa aun
      const { accepted, skipped } = await bl.ingestAttlog(sn, event.body ?? '');
      return text(200, `OK: ${accepted}`.concat(skipped ? ` (omitidas: ${skipped})` : ''));
    }

    if (method === 'GET' && /\/iclock\/getrequest\/?$/.test(path)) {
      return text(200, 'OK'); // sin comandos pendientes
    }

    if (method === 'POST' && /\/iclock\/devicecmd\/?$/.test(path)) {
      return text(200, 'OK');
    }

    return text(404, 'NOT FOUND');
  } catch (e) {
    if (e instanceof ForbiddenError) {
      console.warn('ADMS rechazado:', e.message);
    } else {
      console.error('Error ADMS (registro-biometrico):', e);
    }
    return text(200, 'ERROR'); // 200 para que el equipo no reintente en bucle
  }
}

/**
 * handleVehicleEvent — Push de la camara ANPR (ej. Dahua ITC413) al detectar una
 * placa. El SN/device_id de la camara va en el query string (configurado al
 * apuntar la camara a esta URL — ver notas en VehicleEventParser.ts sobre el
 * formato, pendiente de confirmar con el SDK real del distribuidor).
 */
async function handleVehicleEvent(event: APIGatewayProxyEvent, bl: BiometricRegistryBL): Promise<APIGatewayProxyResult> {
  const cors = corsHeaders();
  const q = event.queryStringParameters ?? {};
  const sn = (q.sn || q.SN || q.device_id || '').trim();
  try {
    if (!sn) return build(400, cors, { error: 'sn/device_id requerido en el query string' });

    const contentType = String(
      (event.headers ?? {})['content-type'] || (event.headers ?? {})['Content-Type'] || '',
    );
    const raw = event.body ?? '';
    const bodyBuffer = event.isBase64Encoded ? Buffer.from(raw, 'base64') : Buffer.from(raw, 'utf8');

    const result = await bl.ingestVehicleEvent(sn, bodyBuffer, contentType);
    return build(200, cors, { ok: result.accepted, plate: result.plate });
  } catch (e) {
    if (e instanceof ForbiddenError) {
      console.warn('Evento de vehiculo rechazado:', e.message);
      return build(200, cors, { ok: false, error: e.message }); // 200: no reintentar en bucle
    }
    console.error('Error en evento de vehiculo:', e);
    return build(200, cors, { ok: false });
  }
}

function corsHeaders(): Record<string, string> {
  return {
    'Content-Type': ALLOWED_HEADERS_VALUES.CONTENT_TYPE,
    'Access-Control-Allow-Headers': ALLOWED_HEADERS_VALUES.ALLOWED_HEADERS,
    'Access-Control-Allow-Origin': ALLOWED_HEADERS_VALUES.ALLOW_ORIGIN,
    'Access-Control-Allow-Methods': ALLOWED_HEADERS_VALUES.ALLOWED_METHODS,
  };
}

function build(statusCode: number, headers: Record<string, string>, body: unknown): APIGatewayProxyResult {
  return { statusCode, headers, body: JSON.stringify(body) };
}
