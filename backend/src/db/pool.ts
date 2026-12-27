import { createPool } from 'mysql2/promise';

export function createMysqlPool(url: string) {
  return createPool({ uri: url, connectionLimit: 5 });
}
