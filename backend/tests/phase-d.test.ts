import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { comparePassword, generateAccessToken } from '../src/lib/auth';
import {
  createUser,
  getUsers,
  updateUser,
} from '../src/modules/users/user.service';
import {
  createNotification,
  getNotifications,
} from '../src/modules/notifications/notifications.service';
import {
  addToCart,
  getOrCreateCart,
  setCartBranch,
  submitCart,
} from '../src/modules/cart/cart.service';
import { confirmOrder, updateOrderStatus } from '../src/modules/orders/order.service';
import { GET as usersGET } from '../src/app/api/users/route';

describe('Phase D users and notifications', () => {
  const suffix = Date.now().toString();
  const tenantId = `phase-d-${suffix}`;
  const otherTenantId = `phase-d-other-${suffix}`;
  let branchId = '';
  let otherBranchId = '';
  let adminId = '';
  let sellerId = '';
  let productId = '';
  let variantId = '';

  beforeAll(async () => {
    await prisma.tenant.createMany({
      data: [
        { id: tenantId, name: 'Phase D Tenant', slug: tenantId, countryCode: 'BO' },
        { id: otherTenantId, name: 'Phase D Other', slug: otherTenantId, countryCode: 'BO' },
      ],
    });
    const branch = await prisma.branch.create({
      data: { name: 'Phase D Branch', type: 'physical', tenantId },
    });
    const otherBranch = await prisma.branch.create({
      data: { name: 'Phase D Other Branch', type: 'physical', tenantId: otherTenantId },
    });
    branchId = branch.id;
    otherBranchId = otherBranch.id;

    const admin = await createUser({
      tenantId,
      name: 'Phase D Admin',
      email: `phase-d-admin-${suffix}@test.com`,
      password: 'secret123',
      role: 'ADMIN',
    });
    adminId = admin.id;

    const product = await prisma.product.create({
      data: { name: 'Phase D Product', tenantId, active: true },
    });
    productId = product.id;
    const variant = await prisma.variant.create({
      data: {
        productId,
        tenantId,
        sku: `PHASE-D-${suffix}`,
        price: 100,
        cost: 40,
      },
    });
    variantId = variant.id;
    await prisma.stock.create({
      data: { tenantId, variantId, branchId, quantity: 10 },
    });
  });

  afterAll(async () => {
    await prisma.saleItem.deleteMany({ where: { tenantId } });
    await prisma.sale.deleteMany({ where: { tenantId } });
    await prisma.orderItem.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.cartItem.deleteMany({ where: { tenantId } });
    await prisma.cart.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.notification.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId: { in: [tenantId, otherTenantId] } } });
    await prisma.branch.deleteMany({ where: { tenantId: { in: [tenantId, otherTenantId] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
    await prisma.$disconnect();
  });

  it('requires an active branch for sellers and branch managers', async () => {
    await expect(
      createUser({
        tenantId,
        name: 'No Branch Seller',
        email: `no-branch-${suffix}@test.com`,
        password: 'secret123',
        role: 'SELLER',
      })
    ).rejects.toMatchObject({ code: 'BRANCH_REQUIRED_FOR_ROLE' });

    await expect(
      createUser({
        tenantId,
        name: 'Cross Tenant Seller',
        email: `cross-branch-${suffix}@test.com`,
        password: 'secret123',
        role: 'SELLER',
        branchId: otherBranchId,
      })
    ).rejects.toMatchObject({ code: 'BRANCH_NOT_FOUND' });
  });

  it('updates user role, branch, active state and password with validation', async () => {
    const seller = await createUser({
      tenantId,
      name: 'Phase D Seller',
      email: `phase-d-seller-${suffix}@test.com`,
      password: 'secret123',
      role: 'SELLER',
      branchId,
    });
    sellerId = seller.id;

    await expect(
      updateUser(seller.id, tenantId, { branchId: null })
    ).rejects.toMatchObject({ code: 'BRANCH_REQUIRED_FOR_ROLE' });

    const updated = await updateUser(seller.id, tenantId, {
      name: 'Phase D Seller Updated',
      role: 'BRANCH_MANAGER',
      branchId,
      active: false,
      password: 'newpass123',
    });
    expect(updated.name).toBe('Phase D Seller Updated');
    expect(updated.role).toBe('BRANCH_MANAGER');
    expect(updated.active).toBe(false);

    const stored = await prisma.user.findUnique({ where: { id: seller.id } });
    expect(stored?.password).not.toBe('newpass123');
    expect(await comparePassword('newpass123', stored!.password)).toBe(true);
  });

  it('lists all tenant users for admins and applies role/search/active filters', async () => {
    const token = generateAccessToken({
      userId: adminId,
      role: 'ADMIN',
      tenantId,
      branchId: null,
    });
    const headers = { Authorization: `Bearer ${token}` };

    const allResponse = await usersGET(
      new NextRequest('http://localhost/api/users', { headers })
    );
    expect(allResponse.status).toBe(200);
    const allUsers = (await allResponse.json()).data as Array<{ id: string; role: string }>;
    expect(allUsers.map((user) => user.id)).toEqual(
      expect.arrayContaining([adminId, sellerId])
    );
    expect(allUsers.some((user) => user.role === 'SELLER')).toBe(false);

    const filteredResponse = await usersGET(
      new NextRequest(
        `http://localhost/api/users?role=BRANCH_MANAGER&search=Updated&active=false`,
        { headers }
      )
    );
    expect(filteredResponse.status).toBe(200);
    const filtered = (await filteredResponse.json()).data as Array<{ id: string }>;
    expect(filtered.map((user) => user.id)).toEqual([sellerId]);

    const serviceFiltered = await getUsers(tenantId, {
      role: 'BRANCH_MANAGER',
      active: false,
    });
    expect(serviceFiltered.map((user) => user.id)).toEqual([sellerId]);
  });

  it('paginates notifications and filters by type', async () => {
    for (let index = 0; index < 3; index += 1) {
      await createNotification({
        tenantId,
        type: 'SYSTEM',
        title: `System ${index}`,
        message: `Message ${index}`,
      });
    }

    const firstPage = await getNotifications(tenantId, adminId, {
      type: 'SYSTEM',
      page: 1,
      pageSize: 2,
    });
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.meta).toMatchObject({ page: 1, pageSize: 2, total: 3 });

    const secondPage = await getNotifications(tenantId, adminId, {
      type: 'SYSTEM',
      page: 2,
      pageSize: 2,
    });
    expect(secondPage.items).toHaveLength(1);
    expect(secondPage.meta.page).toBe(2);
  });

  it('creates real ORDER_CREATED and ORDER_UPDATED notifications during order flow', async () => {
    const cart = await getOrCreateCart(tenantId, `phase-d-session-${suffix}`);
    await addToCart(tenantId, cart.id, variantId, 1);
    await setCartBranch(tenantId, cart.id, branchId);
    const order = await submitCart(
      tenantId,
      cart.id,
      'Phase D Customer',
      '59170000000'
    );

    const created = await getNotifications(tenantId, adminId, {
      type: 'ORDER_CREATED',
    });
    expect(created.meta.total).toBeGreaterThanOrEqual(1);
    expect(
      created.items.some((item) => item.title.includes(order.id.slice(0, 8)))
    ).toBe(true);

    await updateOrderStatus(tenantId, order.id, 'contacted');
    await updateOrderStatus(tenantId, order.id, 'confirmed');
    await confirmOrder(tenantId, order.id, adminId);

    const updated = await getNotifications(tenantId, adminId, {
      type: 'ORDER_UPDATED',
    });
    expect(updated.meta.total).toBeGreaterThanOrEqual(3);
    expect(
      updated.items.some((item) => item.title.includes(order.id.slice(0, 8)))
    ).toBe(true);
  });
});
