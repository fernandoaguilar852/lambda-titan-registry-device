/**
 * RegisteredVehicleDTO.ts — Forma MÍNIMA de lectura de Titan-RegisteredVehicles
 * (solo lectura). Esta lambda no administra el catálogo de pertenencia (eso
 * vive en lambda-titan-unidades-vehiculos); solo necesita saber, al recibir el
 * evento de la cámara, si la placa está registrada (y de quién es), para marcar
 * el registro de entrada/salida como "Registrado" o "Visitante".
 */
export interface RegisteredVehicleItemDTO {
  plate: string;
  client_id: string;
  owner_type: string; // 'employee' | 'unit'
  owner_id: string;
  is_active: boolean;
  deleted_at?: string;
}
