import crypto from 'node:crypto';
import { CallStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface PortalBreakdownItem {
  portalId: string;
  portalName: string;
  totalCalls: number;
  answeredCalls: number;
  dtmfCalls: number;
  totalDurationSec: number;
  totalCostInr: number;
}

export interface AdminStatsResponse {
  totalCalls: number;
  answeredCalls: number;
  answerRatePct: number;
  dtmfCalls: number;
  keypadActionPct: number;
  totalDurationSec: number;
  totalMinutes: number;
  totalCostInr: number;
  portalBreakdown: PortalBreakdownItem[];
}

export function generatePortalApiKey(portalName: string): string {
  const slug = portalName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 12);
  return `vh_live_${slug || 'portal'}_${crypto.randomBytes(16).toString('hex')}`;
}

export async function getAdminStats(): Promise<AdminStatsResponse> {
  const [portals, groupedByPortal, totalAgg, answeredCount, dtmfCount] = await Promise.all([
    prisma.portal.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.callLog.groupBy({
      by: ['portalId'],
      _count: { _all: true },
      _sum: { durationSec: true, estimatedCostInr: true },
    }),
    prisma.callLog.aggregate({
      _count: { _all: true },
      _sum: { durationSec: true, estimatedCostInr: true },
    }),
    prisma.callLog.count({
      where: {
        OR: [
          { status: CallStatus.ANSWERED },
          { status: CallStatus.COMPLETED },
          { durationSec: { gt: 0 } },
        ],
      },
    }),
    prisma.callLog.count({
      where: {
        digitPressed: { not: null },
      },
    }),
  ]);

  const [answeredByPortal, dtmfByPortal] = await Promise.all([
    prisma.callLog.groupBy({
      by: ['portalId'],
      where: {
        OR: [
          { status: CallStatus.ANSWERED },
          { status: CallStatus.COMPLETED },
          { durationSec: { gt: 0 } },
        ],
      },
      _count: { _all: true },
    }),
    prisma.callLog.groupBy({
      by: ['portalId'],
      where: { digitPressed: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const statsMap = new Map(groupedByPortal.map((item) => [item.portalId, item]));
  const answeredMap = new Map(answeredByPortal.map((item) => [item.portalId, item._count._all]));
  const dtmfMap = new Map(dtmfByPortal.map((item) => [item.portalId, item._count._all]));

  const portalBreakdown: PortalBreakdownItem[] = portals.map((portal) => {
    const group = statsMap.get(portal.id);
    return {
      portalId: portal.id,
      portalName: portal.name,
      totalCalls: group?._count._all ?? 0,
      answeredCalls: answeredMap.get(portal.id) ?? 0,
      dtmfCalls: dtmfMap.get(portal.id) ?? 0,
      totalDurationSec: group?._sum.durationSec ?? 0,
      totalCostInr: Number((group?._sum.estimatedCostInr ?? 0).toFixed(2)),
    };
  });

  const totalCalls = totalAgg._count._all;
  const totalDurationSec = totalAgg._sum.durationSec ?? 0;
  const totalCostInr = Number((totalAgg._sum.estimatedCostInr ?? 0).toFixed(2));
  const answerRatePct = totalCalls > 0 ? Number(((answeredCount / totalCalls) * 100).toFixed(1)) : 0;
  const keypadActionPct =
    answeredCount > 0 ? Number(((dtmfCount / answeredCount) * 100).toFixed(1)) : 0;

  return {
    totalCalls,
    answeredCalls: answeredCount,
    answerRatePct,
    dtmfCalls: dtmfCount,
    keypadActionPct,
    totalDurationSec,
    totalMinutes: Number((totalDurationSec / 60).toFixed(2)),
    totalCostInr,
    portalBreakdown,
  };
}

export interface ListCallsFilters {
  page: number;
  limit: number;
  q?: string;
  portalId?: string;
  status?: CallStatus;
  digitPressed?: string;
}

export async function listAdminCalls(filters: ListCallsFilters) {
  const where: Prisma.CallLogWhereInput = {};

  if (filters.portalId) {
    where.portalId = filters.portalId;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.digitPressed) {
    where.digitPressed = filters.digitPressed;
  }
  if (filters.q) {
    where.OR = [
      { phone: { contains: filters.q, mode: 'insensitive' } },
      { referenceId: { contains: filters.q, mode: 'insensitive' } },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;

  const [items, total] = await Promise.all([
    prisma.callLog.findMany({
      where,
      skip,
      take: filters.limit,
      orderBy: { createdAt: 'desc' },
      include: {
        portal: { select: { id: true, name: true } },
        webhookDeliveries: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    }),
    prisma.callLog.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}
