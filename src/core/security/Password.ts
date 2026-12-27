/**
 * Password.ts — Verificación de PIN con bcrypt (el PIN del empleado se guarda
 * hasheado, igual que en auth). Solo se usa para validar el PIN en el fichaje.
 */
import bcrypt from 'bcryptjs';

export function verifyPin(plainPin: string, hash: string): boolean {
  if (!plainPin || !hash) return false;
  return bcrypt.compareSync(plainPin, hash);
}
