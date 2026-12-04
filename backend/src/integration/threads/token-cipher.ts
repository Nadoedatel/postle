import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';

const algorithm = 'aes-256-gcm';

// В базе хранится шифротекст; случайный IV делает каждое шифрование уникальным, а tag проверяет целостность.
export function encryptThreadsAccessToken(accessToken: string) {
  const initializationVector = randomBytes(12);
  const cipher = createCipheriv(
    algorithm,
    getEncryptionKey(),
    initializationVector,
  );
  const encryptedToken = Buffer.concat([
    cipher.update(accessToken, 'utf8'),
    cipher.final(),
  ]);

  return [
    'v1',
    initializationVector.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encryptedToken.toString('base64url'),
  ].join('.');
}

export function assertThreadsTokenEncryptionKey() {
  getEncryptionKey();
}

export function decryptThreadsAccessToken(encryptedAccessToken: string) {
  const [version, encodedInitializationVector, encodedAuthTag, encodedToken] =
    encryptedAccessToken.split('.');

  if (
    version !== 'v1' ||
    !encodedInitializationVector ||
    !encodedAuthTag ||
    !encodedToken
  ) {
    throw new ServiceUnavailableException(
      'Не удалось прочитать сохранённый токен Threads',
    );
  }

  try {
    const decipher = createDecipheriv(
      algorithm,
      getEncryptionKey(),
      Buffer.from(encodedInitializationVector, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(encodedAuthTag, 'base64url'));

    return Buffer.concat([
      decipher.update(Buffer.from(encodedToken, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new ServiceUnavailableException(
      'Не удалось расшифровать токен Threads. Проверьте THREADS_TOKEN_ENCRYPTION_KEY',
    );
  }
}

function getEncryptionKey() {
  // AES-256-GCM требует ровно 32 байта ключа, закодированного в Base64.
  const encodedKey = process.env.THREADS_TOKEN_ENCRYPTION_KEY;

  if (!encodedKey) {
    throw new ServiceUnavailableException(
      'Не задан THREADS_TOKEN_ENCRYPTION_KEY',
    );
  }

  const key = Buffer.from(encodedKey, 'base64');

  if (key.length !== 32) {
    throw new ServiceUnavailableException(
      'THREADS_TOKEN_ENCRYPTION_KEY должен содержать 32 байта в Base64',
    );
  }

  return key;
}
