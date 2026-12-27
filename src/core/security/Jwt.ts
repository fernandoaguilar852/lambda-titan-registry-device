/**
 * Jwt.ts — Verifica el access token (firmado por auth). Valida firma+expiración.
 * En asistencia el token es OPCIONAL en /register y /last (flujo kiosco del
 * empleado); en el resto de endpoints es obligatorio.
 */
import jwt from 'jsonwebtoken';
import config from '../config';

export interface AccessClaims {
  usuarioId: string;
  clienteId: string;
  rolId: string;
  nombre: string;
  email: string;
  activo: boolean;
  nombreRol: string;
  estadoPlan: string;
  diasActivos: number;
  permissions: string[];
  useInputOutputs: boolean;
  useControlTimes: boolean;
  jti: string;
  type: string;
  iat?: number;
  exp?: number;
}

export function verifyToken(token: string): AccessClaims {
  return jwt.verify(token, config.jwtSecret) as AccessClaims;
}

export function extractBearer(headers: Record<string, string | undefined> | null): string | null {
  if (!headers) return null;
  const raw = headers['authorization'] ?? headers['Authorization'] ?? '';
  return raw.startsWith('Bearer ') ? raw.slice(7).trim() : null;
}
