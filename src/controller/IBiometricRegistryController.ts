/** IBiometricRegistryController.ts — Contrato del controller del Registro Biometrico. */
import { APIGatewayProxyResult } from 'aws-lambda';
import { CreateDeviceRequestDTO, UpdateDeviceRequestDTO } from '../repositories/dtos/BiometricDeviceDTO';
import { CreateVehicleManualRequestDTO, UpdateVehicleRequestDTO } from '../repositories/dtos/VehicleDTO';

export interface IBiometricRegistryController {
  createDevice(clientId: string, data: CreateDeviceRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  listDevices(clientId: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  getDevice(clientId: string, sn: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  updateDevice(clientId: string, sn: string, data: UpdateDeviceRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  deleteDevice(clientId: string, sn: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  listVehicles(clientId: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  createVehicleManual(clientId: string, data: CreateVehicleManualRequestDTO, createdBy: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  updateVehicle(clientId: string, recordId: string, data: UpdateVehicleRequestDTO, mu: string, ra: string): Promise<APIGatewayProxyResult>;
  deleteVehicle(clientId: string, recordId: string, mu: string, ra: string): Promise<APIGatewayProxyResult>;
}
