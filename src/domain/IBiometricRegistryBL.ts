/**
 * IBiometricRegistryBL.ts — Contrato de la logica de negocio del Registro Biometrico.
 */
import { CreateDeviceRequestDTO, UpdateDeviceRequestDTO } from '../repositories/dtos/BiometricDeviceDTO';
import { CreateVehicleManualRequestDTO, UpdateVehicleRequestDTO } from '../repositories/dtos/VehicleDTO';
import { DeviceView, VehicleRecordView } from './models/BiometricRegistryDomain';

export interface IBiometricRegistryBL {
  // --- Dispositivos (CRUD, con JWT) ---
  createDevice(clientId: string, data: CreateDeviceRequestDTO): Promise<DeviceView>;
  listDevices(clientId: string): Promise<DeviceView[]>;
  getDeviceBySn(clientId: string, sn: string): Promise<DeviceView>;
  updateDevice(clientId: string, sn: string, data: UpdateDeviceRequestDTO): Promise<DeviceView>;
  deleteDevice(clientId: string, sn: string): Promise<{ sn: string; deleted: boolean }>;

  // --- Endpoint 1: ZKTeco (protocolo ADMS/iClock, SIN JWT) ---
  /** Handshake (GET /iclock/cdata): valida que el SN este registrado y activo. */
  touchDevice(sn: string): Promise<void>;
  /** POST /iclock/cdata?table=ATTLOG: procesa las marcaciones del cuerpo (tab-separated). */
  ingestAttlog(sn: string, rawBody: string): Promise<{ accepted: number; skipped: number }>;

  // --- Endpoint 2: camara ANPR de vehiculos (push propio, SIN JWT) ---
  ingestVehicleEvent(sn: string, rawBody: Buffer, contentType: string): Promise<{ accepted: boolean; plate: string | null }>;
  /** Historial de vehiculos de la empresa (mas recientes primero). */
  listVehicles(clientId: string): Promise<VehicleRecordView[]>;

  // --- CRUD manual de vehiculos (empresas sin camara ANPR instalada), con JWT ---
  registerVehicleManual(clientId: string, data: CreateVehicleManualRequestDTO, createdBy: string): Promise<VehicleRecordView>;
  updateVehicle(clientId: string, recordId: string, data: UpdateVehicleRequestDTO): Promise<VehicleRecordView>;
  deleteVehicle(clientId: string, recordId: string): Promise<{ id: string; deleted: boolean }>;
}
