import { createPostgresStore } from 'facturas';
import { prisma } from '@/lib/prisma';

type StoreRow = { key?: string; value?: string };

/**
 * El SDK `facturas` trae su propio SQL para Postgres y recibe el query runner
 * del caller. Prisma separa las consultas que devuelven filas (`$queryRaw`) de
 * las que solo afectan filas (`$executeRaw`), así que se elige por la presencia
 * de `RETURNING`/`SELECT`.
 */
const isRowReturning = (text: string): boolean =>
  /^\s*SELECT\b/i.test(text) || /\bRETURNING\b/i.test(text);

const query = async (text: string, params: string[]): Promise<StoreRow[]> => {
  if (isRowReturning(text)) {
    return (await prisma.$queryRawUnsafe(text, ...params)) as StoreRow[];
  }

  await prisma.$executeRawUnsafe(text, ...params);
  return [];
};

/**
 * Store compartido en Postgres (`arca_store`): sostiene las claves de
 * idempotencia de emisión y los tickets WSAA entre procesos.
 */
export const createArcaStore = () => createPostgresStore({ query });
