import { IBiometricRegistryController } from './IBiometricRegistryController';
import { APIGatewayProxyResult } from 'aws-lambda';
import { IBiometricRegistryBL } from '../domain/IBiometricRegistryBL';
import { CreateDeviceRequestDTO, UpdateDeviceRequestDTO } from '../repositories/dtos/BiometricDeviceDTO';
import { CreateVehicleManualRequestDTO, UpdateVehicleRequestDTO } from '../repositories/dtos/VehicleDTO';
import { SwaggerResponseBuilder } from '../core/common/SwaggerResponseBuilder';
import { ValidationError, NotFoundError, ForbiddenError, ConflictError } from '../domain/BiometricRegistryBL';
import { ALLOWED_HEADERS_VALUES } from '../core/utils/Constans';

/** BiometricRegistryController — CRUD de dispositivos + listado de vehiculos
 * (con JWT). La ingesta de los equipos (/iclock/*, camara ANPR) NO pasa por
 * aqui: responde texto plano / ack simple directo desde app.ts. */
export class BiometricRegistryController implements IBiometricRegistryController {
  constructor(private readonly bl: IBiometricRegistryBL) {}

  async createDevice(clientId: string, data: CreateDeviceRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(201, await this.bl.createDevice(clientId, data), mu, ra, 'Dispositivo registrado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async listDevices(clientId: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, { devices: await this.bl.listDevices(clientId) }, mu, ra);
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async getDevice(clientId: string, sn: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, await this.bl.getDeviceBySn(clientId, sn), mu, ra);
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async updateDevice(clientId: string, sn: string, data: UpdateDeviceRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, await this.bl.updateDevice(clientId, sn, data), mu, ra, 'Dispositivo actualizado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async deleteDevice(clientId: string, sn: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, await this.bl.deleteDevice(clientId, sn), mu, ra, 'Dispositivo eliminado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async listVehicles(clientId: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, { vehicles: await this.bl.listVehicles(clientId) }, mu, ra);
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async createVehicleManual(clientId: string, data: CreateVehicleManualRequestDTO, createdBy: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(201, await this.bl.registerVehicleManual(clientId, data, createdBy), mu, ra, 'Registro de vehiculo creado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async updateVehicle(clientId: string, recordId: string, data: UpdateVehicleRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, await this.bl.updateVehicle(clientId, recordId, data), mu, ra, 'Registro de vehiculo actualizado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  async deleteVehicle(clientId: string, recordId: string, mu: string, ra: string): Promise<APIGatewayProxyResult> {
    try {
      return this.ok(200, await this.bl.deleteVehicle(clientId, recordId), mu, ra, 'Registro de vehiculo eliminado exitosamente');
    } catch (e) { return this.handleError(e, mu, ra); }
  }

  // --------------------------------------------------------------------------
  private ok<T>(statusCode: number, data: T, mu: string, ra: string, details = 'Operacion exitosa'): APIGatewayProxyResult {
    const response = SwaggerResponseBuilder.buildSuccessResponse(statusCode, data, mu, ra, '0000', 'Success', details);
    return { statusCode, headers: this.cors(), body: JSON.stringify(response) };
  }

  private handleError(error: unknown, mu: string, ra: string): APIGatewayProxyResult {
    console.error('Error in BiometricRegistryController:', error);
    if (error instanceof ValidationError) return this.err(400, 'BIO400', error.message, mu, ra);
    if (error instanceof ForbiddenError) return this.err(403, 'BIO403', error.message, mu, ra);
    if (error instanceof NotFoundError) return this.err(404, 'BIO404', error.message, mu, ra);
    if (error instanceof ConflictError) return this.err(409, 'BIO409', error.message, mu, ra);
    return this.err(500, 'BIO500', 'Error interno del servidor', mu, ra);
  }

  private err(statusCode: number, code: string, detail: string, mu: string, ra: string): APIGatewayProxyResult {
    const response = SwaggerResponseBuilder.buildErrorResponse(
      statusCode, [SwaggerResponseBuilder.buildErrorItem(code, detail)], mu, ra,
    );
    return { statusCode, headers: this.cors(), body: JSON.stringify(response) };
  }

  private cors(): Record<string, string> {
    return {
      'Content-Type': ALLOWED_HEADERS_VALUES.CONTENT_TYPE,
      'Access-Control-Allow-Headers': ALLOWED_HEADERS_VALUES.ALLOWED_HEADERS,
      'Access-Control-Allow-Origin': ALLOWED_HEADERS_VALUES.ALLOW_ORIGIN,
      'Access-Control-Allow-Methods': ALLOWED_HEADERS_VALUES.ALLOWED_METHODS,
    };
  }
}
