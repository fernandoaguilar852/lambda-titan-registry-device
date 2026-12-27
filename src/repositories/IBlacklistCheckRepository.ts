/**
 * IBlacklistCheckRepository.ts — Verificación (solo lectura) contra la lista negra,
 * POR DOCUMENTO. La usa el registro de asistencia: si el documento del empleado
 * está en lista negra activa, no puede fichar.
 */
export interface IBlacklistCheckRepository {
  isBlacklistedByDocument(clientId: string, documentNumber: string): Promise<boolean>;
}
