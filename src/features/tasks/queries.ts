import { AssignmentStatus, EventStatus, TaskStatus } from "@/generated/prisma/client";
import { db } from "@/server/db";

const confirmedCount = {
  _count: {
    select: { assignments: { where: { status: AssignmentStatus.CONFIRMED } } },
  },
} as const;

export async function getVolunteerTasksPageData(volunteerId: string) {
  const [myAssignments, openTasks] = await Promise.all([
    db.taskAssignment.findMany({
      where: { volunteerId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        note: true,
        createdAt: true,
        task: {
          select: {
            id: true,
            title: true,
            description: true,
            mode: true,
            status: true,
            requiredVolunteers: true,
            ...confirmedCount,
            event: {
              select: {
                id: true,
                title: true,
                status: true,
                startsAt: true,
                city: true,
                cityObj: { select: { name: true, arabic: true } },
                organizer: {
                  select: {
                    name: true,
                    organizerProfile: { select: { orgName: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.task.findMany({
      where: {
        status: TaskStatus.OPEN,
        event: { status: { in: [EventStatus.PUBLISHED, EventStatus.ONGOING] } },
      },
      orderBy: [{ event: { startsAt: "asc" } }, { createdAt: "asc" }],
      take: 30,
      select: {
        id: true,
        title: true,
        description: true,
        mode: true,
        status: true,
        requiredVolunteers: true,
        ...confirmedCount,
        assignments: {
          where: { volunteerId },
          select: { id: true, status: true },
        },
        event: {
          select: {
            id: true,
            title: true,
            category: true,
            startsAt: true,
            city: true,
            cityObj: { select: { name: true, arabic: true } },
            district: { select: { arabic: true } },
            organizer: {
              select: {
                name: true,
                organizerProfile: { select: { orgName: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  return { myAssignments, openTasks };
}

export async function getOrganizerTasksPageData(
  organizerId: string,
  statusFilter?: TaskStatus,
) {
  const [tasks, total, open, confirmedSlots, pendingApps] = await Promise.all([
    db.task.findMany({
      where: {
        event: { organizerId },
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      orderBy: [{ event: { startsAt: "asc" } }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        mode: true,
        status: true,
        requiredVolunteers: true,
        ...confirmedCount,
        assignments: {
          where: {
            status: { in: [AssignmentStatus.PENDING, AssignmentStatus.CONFIRMED] },
          },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            status: true,
            note: true,
            volunteer: { select: { id: true, name: true, email: true } },
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            status: true,
            startsAt: true,
            city: true,
            cityObj: { select: { arabic: true } },
          },
        },
      },
    }),
    db.task.count({ where: { event: { organizerId } } }),
    db.task.count({ where: { event: { organizerId }, status: TaskStatus.OPEN } }),
    db.taskAssignment.count({
      where: {
        status: AssignmentStatus.CONFIRMED,
        task: { event: { organizerId } },
      },
    }),
    db.taskAssignment.count({
      where: {
        status: AssignmentStatus.PENDING,
        task: { event: { organizerId } },
      },
    }),
  ]);

  return {
    tasks,
    stats: { total, open, confirmedSlots, pendingApps },
  };
}

export async function getAdminTasksPageData(statusFilter?: TaskStatus) {
  const [tasks, total, open, confirmedSlots, pendingApps] = await Promise.all([
    db.task.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        description: true,
        mode: true,
        status: true,
        requiredVolunteers: true,
        ...confirmedCount,
        assignments: {
          where: {
            status: { in: [AssignmentStatus.PENDING, AssignmentStatus.CONFIRMED] },
          },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            status: true,
            volunteer: { select: { name: true, email: true } },
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            status: true,
            category: true,
            startsAt: true,
            city: true,
            cityObj: { select: { arabic: true } },
            organizer: {
              select: {
                name: true,
                organizerProfile: { select: { orgName: true } },
              },
            },
          },
        },
      },
    }),
    db.task.count(),
    db.task.count({ where: { status: TaskStatus.OPEN } }),
    db.taskAssignment.count({ where: { status: AssignmentStatus.CONFIRMED } }),
    db.taskAssignment.count({ where: { status: AssignmentStatus.PENDING } }),
  ]);

  return {
    tasks,
    stats: { total, open, confirmedSlots, pendingApps },
  };
}
