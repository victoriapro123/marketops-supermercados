import { randomBytes, scrypt as derive, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(derive);

export async function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');
    const key = await scrypt(password, salt, 64);
    return `scrypt:${salt}:${key.toString('hex')}`;
}

export async function checkPassword(password, stored) {
    const [algorithm, salt, hash] = (stored || '').split(':');
    if (algorithm !== 'scrypt' || !salt || !hash) return false;
    const key = await scrypt(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return key.length === expected.length && timingSafeEqual(key, expected);
}

export const randomToken = () => randomBytes(32).toString('hex');
export const tokenHash = (value) => createHash('sha256').update(value).digest('hex');
