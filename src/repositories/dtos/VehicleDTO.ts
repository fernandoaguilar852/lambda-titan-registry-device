/**
 * VehicleDTO.ts — DTOs de Registro de Vehiculos (tabla Titan-VehicleRecords).
 * Entrada/salida de vehiculos detectados por una camara ANPR (ej. Dahua ITC413):
 * la camara reconoce la placa LOCALMENTE y empuja el evento (placa + foto(s)) por
 * HTTP, igual de espiritu que el ZKTeco con la huella. PK por placa (alterna
 * entrada/salida igual que personal/visitantes), SK por timestamp+id.
 *
 * OJO: el formato EXACTO del push de la camara (nombres de campo, si vienen 1 o
 * 2 fotos, multipart vs JSON) esta pendiente de confirmar con el SDK real del
 * distribuidor (Dahua). Lo documentado publicamente usa el evento "TrafficJunction"
 * con un bloque de texto tipo Events[0].TrafficCar.PlateNumber=... + una o mas
 * fotos JPEG adjuntas (vehiculo + recorte de la placa). El parser de ingesta
 * (ver VehicleEventParser.ts) es TOLERANTE a variaciones; ajustar cuando llegue
 * la documentacion real del equipo.
 */

export interface VehicleRecordItemDTO {
  PK: string; // CLIENT#{cid}#VEHICLE#{placa}
  SK: string; // RECORD#{ts}#{id}
  GSI1PK: string; // CLIENT#{cid}#DATE#{date}
  GSI1SK: string; // RECORD#{ts}
  id: string;
  client_id: string;
  plate: string;
  record_type: string; // entrada | salida (se alterna, igual que personal/visitantes)
  timestamp: string;
  vehicle_type: string | null; // si la camara lo reporta (auto/moto/etc)
  plate_color: string | null;
  photo_url: string | null; // foto general del vehiculo (subida a S3)
  plate_photo_url: string | null; // recorte de la placa (subida a S3), si la camara la manda aparte
  device_sn: string | null; // SN/device_id de la camara que genero el evento; null si fue manual
  // Si lo registro/edito una PERSONA desde el portal (sin camara), aqui queda su
  // usuarioId (trazabilidad). null cuando el origen es la camara.
  created_by: string | null;
  // true si la placa estaba en el catalogo Titan-RegisteredVehicles (empleado o
  // Unidad dueños) al momento del evento — false = vehiculo "visitante" (no
  // registrado). Se resuelve una sola vez al crear el registro (no se
  // recalcula despues, es una foto del momento).
  is_registered: boolean;
  owner_type: string | null; // 'employee' | 'unit', si is_registered=true
  owner_id: string | null;
  notes: string | null;
  created_at: string;
}

/** Body para registrar manualmente la entrada/salida de un vehiculo DESDE EL
 * PORTAL (empresas que no instalan camara ANPR). Lo registra un usuario con
 * permiso vehiculos:crear. */
export interface CreateVehicleManualRequestDTO {
  plate: string;
  vehicle_type?: string;
  record_type?: string; // entrada | salida; si no llega, se alterna automaticamente
  notes?: string;
}

/** Body para EDITAR un registro de vehiculo ya creado (manual o de camara). */
export interface UpdateVehicleRequestDTO {
  vehicle_type?: string;
  plate_color?: string;
  record_type?: string;
  notes?: string;
}
