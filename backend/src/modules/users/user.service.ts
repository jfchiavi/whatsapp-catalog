import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { Role, type Prisma } from '@prisma/client';

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  branchId: true,
  tenantId: true,
  active: true,
  createdAt: true,
  branch: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

const assertBranchBelongsToTenant = async (
  branchId: string | null | undefined,
  tenantId: string
) => {
  if (!branchId) return;
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, tenantId, active: true },
    select: { id: true },
  });
  if (!branch) {
    throw new AppError('Branch not found in this tenant', 400, 'BRANCH_NOT_FOUND');
  }
};

const assertRoleBranchRequirement = (
  role: Role,
  branchId: string | null | undefined
) => {
  if ((role === 'SELLER' || role === 'BRANCH_MANAGER') && !branchId) {
    throw new AppError(
      'Seller and branch manager users require an active branch',
      400,
      'BRANCH_REQUIRED_FOR_ROLE'
    );
  }
};

export const createUser = async (data: {
  name: string;
  email: string;
  password: string;
  role: Role;
  branchId?: string;
  active?: boolean;
  tenantId: string;
}) => {
  const existing = await prisma.user.findFirst({
    where: { email: data.email, tenantId: data.tenantId },
  });

  if (existing) {
    throw new AppError(
      'User with this email already exists in this tenant',
      409,
      'USER_EXISTS'
    );
  }

  assertRoleBranchRequirement(data.role, data.branchId);
  await assertBranchBelongsToTenant(data.branchId, data.tenantId);

  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: await hashPassword(data.password),
      role: data.role,
      branchId: data.branchId,
      active: data.active ?? true,
      tenantId: data.tenantId,
    },
    select: userSelect,
  });
};

export type UserFilters = {
  role?: Role;
  branchId?: string;
  search?: string;
  active?: boolean;
};

export const getUsers = async (
  tenantId: string | null,
  filters: UserFilters = {}
) => {
  const where: Prisma.UserWhereInput = {};

  if (tenantId) {
    where.tenantId = tenantId;
  }
  if (filters.role) where.role = filters.role;
  if (filters.branchId) where.branchId = filters.branchId;
  if (filters.active !== undefined) where.active = filters.active;
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: userSelect,
    orderBy: { createdAt: 'desc' },
  });
};

export const getUserById = async (id: string, tenantId: string) => {
  const user = await prisma.user.findFirst({
    where: { id, tenantId },
    select: userSelect,
  });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  return user;
};

export const updateUser = async (
  id: string,
  tenantId: string,
  data: {
    name?: string;
    email?: string;
    password?: string;
    role?: Role;
    branchId?: string | null;
    active?: boolean;
  }
) => {
  const user = await prisma.user.findFirst({ where: { id, tenantId } });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  if (data.email && data.email !== user.email) {
    const emailExists = await prisma.user.findFirst({
      where: { email: data.email, tenantId, id: { not: id } },
    });
    if (emailExists) {
      throw new AppError('Email already in use', 409, 'EMAIL_EXISTS');
    }
  }

  const nextRole = data.role ?? user.role;
  const nextBranchId =
    data.branchId === undefined ? user.branchId : data.branchId;

  assertRoleBranchRequirement(nextRole, nextBranchId);
  await assertBranchBelongsToTenant(nextBranchId, tenantId);

  return prisma.user.update({
    where: { id },
    data: {
      ...(data.name === undefined ? {} : { name: data.name }),
      ...(data.email === undefined ? {} : { email: data.email }),
      ...(data.password === undefined
        ? {}
        : { password: await hashPassword(data.password) }),
      ...(data.role === undefined ? {} : { role: data.role }),
      ...(data.branchId === undefined ? {} : { branchId: data.branchId }),
      ...(data.active === undefined ? {} : { active: data.active }),
    },
    select: userSelect,
  });
};

export const deleteUser = async (id: string, tenantId: string) => {
  const user = await prisma.user.findFirst({ where: { id, tenantId } });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  return prisma.user.update({
    where: { id },
    data: { active: false },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
};
